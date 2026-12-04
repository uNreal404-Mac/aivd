#!/usr/bin/env node
/**
 * Posts a daily SEO & GEO traffic + crawler brief to a dedicated Feishu bot.
 * Runs from .github/workflows/seo-geo-report.yml; only reads D1, never mutates the site.
 *
 *   node scripts/seo-geo-report.mjs             send yesterday's brief once after 09:00 Beijing time
 *   node scripts/seo-geo-report.mjs --force     send yesterday's brief now even if already sent
 *   node scripts/seo-geo-report.mjs --sample    send a sample brief with example numbers
 *   add --dry-run to print the Feishu card JSON instead of posting
 *
 * Env (credentials only from env / GitHub Secrets):
 *   CLOUDFLARE_API_TOKEN       token with D1 Read (required, else exits 0)
 *   CLOUDFLARE_ACCOUNT_ID      Cloudflare account id (required, else exits 0)
 *   SEO_D1_DATABASE_ID         production D1 id once aivd.ai launches (falls back to SITE_D1_DATABASE_ID / preview D1)
 *   SEO_SITE_URL               public site URL shown in links (default: https://aivd-preview.pages.dev until prod cutover)
 *   FEISHU_SEO_WEBHOOK_URL     dedicated Feishu bot webhook for SEO/GEO team
 *   FEISHU_WEBHOOK_SECRET      optional custom-bot signing secret
 *   SEO_GEO_STATE_FILE         state file for daily dedup (default .seo-geo-state/state.json)
 *   SEO_GEO_DAILY_HOUR         Beijing hour after which the daily brief goes out (default 9)
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { postFeishuWebhook, redactSecrets } from "./feishu-notify.mjs";
import { beijingDate, mdSafe } from "./site-ops-cards.mjs";
import { SITE_URL as DEFAULT_SITE_URL, makeD1 } from "./site-ops-report.mjs";
import { NO_AUDIENCE, collectCrawls, isNonSearchGoogleHost, isPassThroughSource, loadInternalAudience, publicUser } from "./internal-audience.mjs";
import { fetchGscSummary } from "./gsc.mjs";

const HOUR = 3600;
const DAY = 24 * HOUR;
const BEIJING = 8 * HOUR;

const AI_SOURCE_RE =
  /^(?:chatgpt|perplexity|claude|gemini|copilot|grok|deepseek|kimi)$/i;
const AI_HOST_RE =
  /(?:^|\.)(?:chatgpt\.com|chat\.openai\.com|perplexity\.ai|claude\.ai|gemini\.google\.com|copilot\.microsoft\.com|grok\.com|deepseek\.com|kimi\.com|kimi\.moonshot\.cn)$/i;
const SEARCH_SOURCE_RE =
  /^(?:google|bing|yahoo|duckduckgo|baidu|yandex)$/i;
const SEARCH_HOST_RE =
  /(?:^|\.)(?:google|bing|yahoo|duckduckgo|baidu|yandex)\./i;

export function isAiSource(source) {
  const s = String(source ?? "").trim();
  return AI_SOURCE_RE.test(s) || AI_HOST_RE.test(s);
}

export function isOrganicSearchSource(source) {
  const s = String(source ?? "").trim();
  // accounts.google.com (a sign-in return) and other Google properties are not search.
  if (isPassThroughSource(s) || isNonSearchGoogleHost(s)) return false;
  return SEARCH_SOURCE_RE.test(s) || SEARCH_HOST_RE.test(s);
}

const isMissingTable = (error) => /no such table/i.test(String(error?.message || error));

async function optional(query, sql, params, flag) {
  try {
    return await query(sql, params);
  } catch (error) {
    if (isMissingTable(error)) {
      if (flag) flag.available = false;
      return [];
    }
    throw error;
  }
}

/** Collect one Beijing day of SEO/GEO traffic, referral, conversion and bot_crawl metrics. */
export async function collectSeoGeoStats(query, from, to, audience = NO_AUDIENCE) {
  const p = [from, to];
  const traffic = { available: true };
  // The team's own browsers and accounts (scripts/internal-audience.mjs).
  const adminIds = new Set(audience.browsers);
  const teamUsers = new Set(audience.users);

  const pageRows = await optional(
    query,
    `SELECT anonymous_id AS anonymousId, user_id AS userId, properties
     FROM analytics_events
     WHERE event_name='page_view' AND occurred_at>=? AND occurred_at<?`,
    p,
    traffic,
  );

  // Real crawler visits only: probes sent under a crawler's name are dropped.
  const crawls = traffic.available ? await collectCrawls(query, from, to) : { bots: [], paths: [], dropped: 0 };

  const signupsRow = await query(`SELECT count(*) AS total FROM user WHERE createdAt>=? AND createdAt<? AND ${publicUser("id")}`, [...p, audience.usersJson]);
  const paymentsRow = await query(
    `SELECT count(DISTINCT c.user_id) AS paidUsers, count(DISTINCT coalesce(c.order_no, c.trans_no)) AS orders
     FROM credit_transactions c
     WHERE c.trans_type IN ('ORDER_PAY','SUBSCRIPTION') AND c.created_at>=? AND c.created_at<? AND ${publicUser("c.user_id")}`,
    [...p, audience.usersJson],
  );

  const visitorSource = new Map();
  const visitorLanding = new Map();
  const sourceVisitors = new Map();
  const sourceViews = new Map();
  const landingVisitors = new Map();
  const allVisitors = new Set();
  const organicVisitors = new Set();
  const aiVisitors = new Set();
  let pageViews = 0;

  for (const row of pageRows) {
    if (row.anonymousId && adminIds.has(row.anonymousId)) continue;
    if (row.userId && teamUsers.has(row.userId)) continue;
    let props = {};
    try {
      props = row.properties ? JSON.parse(row.properties) : {};
    } catch {
      props = {};
    }
    const pagePath = String(props.path || "/");
    if (/\/(?:admin(?:\/|$|-login))/.test(pagePath)) continue;

    pageViews += 1;
    const vid = row.anonymousId || (row.userId ? `user:${row.userId}` : `anon:${pageViews}`);
    allVisitors.add(vid);

    const rawSource = String(props.utm_source || props.source || "").trim();
    const source = rawSource && !isPassThroughSource(rawSource) ? rawSource : "直接访问/未知";
    if (!visitorSource.has(vid)) {
      visitorSource.set(vid, source);
      visitorLanding.set(vid, pagePath);
    }
    const firstSource = visitorSource.get(vid);
    if (isAiSource(firstSource)) aiVisitors.add(vid);
    else if (isOrganicSearchSource(firstSource)) organicVisitors.add(vid);

    sourceViews.set(firstSource, (sourceViews.get(firstSource) || 0) + 1);
    if (!sourceVisitors.has(firstSource)) sourceVisitors.set(firstSource, new Set());
    sourceVisitors.get(firstSource).add(vid);

    const firstLanding = visitorLanding.get(vid);
    if (!landingVisitors.has(firstLanding)) landingVisitors.set(firstLanding, new Set());
    landingVisitors.get(firstLanding).add(vid);
  }

  const topSources = [...sourceVisitors.entries()]
    .map(([label, set]) => ({ label, visitors: set.size, views: sourceViews.get(label) || 0 }))
    .sort((a, b) => b.visitors - a.visitors || b.views - a.views)
    .slice(0, 6);

  const topLandings = [...landingVisitors.entries()]
    .map(([pathName, set]) => ({ path: pathName, visitors: set.size }))
    .sort((a, b) => b.visitors - a.visitors || a.path.localeCompare(b.path))
    .slice(0, 6);

  const bots = crawls.bots;
  const totalBotHits = bots.reduce((sum, b) => sum + b.hits, 0);
  const aiBotHits = bots
    .filter((b) => /^(?:GPTBot|OAI-SearchBot|ChatGPT-User|PerplexityBot|ClaudeBot)$/i.test(b.bot))
    .reduce((sum, b) => sum + b.hits, 0);

  return {
    trafficAvailable: traffic.available,
    visitors: allVisitors.size,
    pageViews,
    organicVisitors: organicVisitors.size,
    aiVisitors: aiVisitors.size,
    signups: Number(signupsRow[0]?.total ?? 0),
    paidUsers: Number(paymentsRow[0]?.paidUsers ?? 0),
    orders: Number(paymentsRow[0]?.orders ?? 0),
    topSources,
    topLandings,
    bots,
    totalBotHits,
    aiBotHits,
    topBotPaths: crawls.paths.slice(0, 6),
    droppedBotHits: crawls.dropped,
  };
}

function fmtNum(n) {
  return Number(n || 0).toLocaleString("en-US");
}

function delta(now, before) {
  if (before == null) return "";
  const diff = Number(now || 0) - Number(before || 0);
  const arrow = diff > 0 ? `↑${fmtNum(diff)}` : diff < 0 ? `↓${fmtNum(-diff)}` : "持平";
  return `<font color="grey">（前日 ${fmtNum(before)}，${arrow}）</font>`;
}

export function buildAlerts(day, siteUrl) {
  const alerts = [];
  const isPreview = /preview|\.pages\.dev/i.test(siteUrl);
  if (isPreview) {
    alerts.push("当前播报绑定预览站（`noindex`）；切 `https://aivd.ai` 正式域并配置 `SEO_D1_DATABASE_ID` / `SEO_SITE_URL` 后将自动切换正式收录数据");
  } else {
    const hasBingOrOai = day.bots.some((b) => /^(?:Bingbot|OAI-SearchBot|ChatGPT-User)$/i.test(b.bot) && b.hits > 0);
    if (day.totalBotHits === 0) {
      alerts.push("⚠️ 昨日未监测到任何搜索/AI 爬虫：立即运行 `verify_geo.py https://aivd.ai` 检查 Cloudflare 防护与 `robots.txt`");
    } else if (!hasBingOrOai) {
      alerts.push("昨日未见 Bing / OpenAI 爬虫：运行 `pnpm seo:indexnow https://aivd.ai` 主动推送 sitemap 加速 ChatGPT Search 索引");
    }
    if (day.aiVisitors > 0) {
      alerts.push(`🔥 GEO 已产生 ${fmtNum(day.aiVisitors)} 位 AI 搜索访客：立刻用 ChatGPT/Perplexity 实测热门落地页并补强对比表格`);
    }
  }
  if (day.visitors >= 30 && day.signups / day.visitors < 0.03) {
    alerts.push(`访客→注册率偏低（${day.signups}/${day.visitors}）：重点排查热门落地页首屏体验与注册免费积分引导`);
  }
  if (alerts.length === 0) {
    alerts.push("抓取与流量表现正常：继续按 30 天作战图推进目录外链与新模型对比页");
  }
  return alerts;
}

export function buildSeoGeoCard({ date, day, prev, siteUrl, gsc }) {
  const p = prev ?? {};
  const prevBotMap = new Map((prev?.bots ?? []).map((b) => [b.bot, b.hits]));
  const sections = [];

  sections.push(`${date}（北京时间 00:00–24:00）`);

  sections.push(
    [
      "**流量与转化（已排除管理员）**",
      `独立访客 **${fmtNum(day.visitors)}** ${delta(day.visitors, prev && p.visitors)} · 浏览量 **${fmtNum(day.pageViews)}** ${delta(day.pageViews, prev && p.pageViews)}`,
      `自然搜索 **${fmtNum(day.organicVisitors)}** ${delta(day.organicVisitors, prev && p.organicVisitors)} · AI 搜索（GEO）**${fmtNum(day.aiVisitors)}** ${delta(day.aiVisitors, prev && p.aiVisitors)}`,
      `新注册 **${fmtNum(day.signups)}** ${delta(day.signups, prev && p.signups)} · 付费 **${fmtNum(day.paidUsers)}** 人 / ${fmtNum(day.orders)} 单 ${delta(day.orders, prev && p.orders)}`,
    ].join("\n"),
  );

  const botLines = [
    "**搜索 & AI 爬虫抓取（7 大 Bot）**",
    `总抓取 **${fmtNum(day.totalBotHits)}** 次 ${delta(day.totalBotHits, prev && p.totalBotHits)} · 其中 AI 爬虫 **${fmtNum(day.aiBotHits)}** 次 ${delta(day.aiBotHits, prev && p.aiBotHits)}`,
  ];
  if (day.bots.length) {
    for (const b of day.bots) {
      botLines.push(`- **${mdSafe(b.bot)}**：${fmtNum(b.hits)} 次（覆盖 ${fmtNum(b.uniquePaths)} 页）${prev ? delta(b.hits, prevBotMap.get(b.bot) ?? 0) : ""}`);
    }
  } else {
    botLines.push("- 昨日暂无爬虫抓取记录");
  }
  if (day.topBotPaths.length) {
    botLines.push(
      `热门被抓路径：${day.topBotPaths.map((x) => `${mdSafe(x.path)} (${fmtNum(x.hits)})`).join(" · ")}`,
    );
  }
  sections.push(botLines.join("\n"));

  const sourceLines = ["**来源与热门落地页**"];
  sourceLines.push(
    day.topSources.length
      ? `来源：${day.topSources.map((s) => `${mdSafe(s.label)} ${fmtNum(s.visitors)}人/${fmtNum(s.views)}PV`).join(" · ")}`
      : "来源：暂无记录",
  );
  sourceLines.push(
    day.topLandings.length
      ? `落地页：${day.topLandings.map((l) => `${mdSafe(l.path)} (${fmtNum(l.visitors)})`).join(" · ")}`
      : "落地页：暂无记录",
  );
  sections.push(sourceLines.join("\n"));

  if (gsc?.status === "ok") {
    const t = gsc.totals;
    const ctrPct = `${(t.ctr * 100).toFixed(1)}%`;
    const gscLines = [
      `**Google Search Console（${gsc.from} ~ ${gsc.to}）**`,
      `展示 **${fmtNum(t.impressions)}** · 点击 **${fmtNum(t.clicks)}** · 点击率 **${ctrPct}** · 平均排名 **${t.position || "-"}**`,
    ];
    if (gsc.queries?.length) {
      gscLines.push(
        `热门词：${gsc.queries.slice(0, 3).map((q) => `${mdSafe(q.key)} (${fmtNum(q.clicks)}点/${fmtNum(q.impressions)}展)`).join(" · ")}`,
      );
    }
    if (gsc.pages?.length) {
      gscLines.push(
        `热门页：${gsc.pages.slice(0, 3).map((p) => {
          let label = p.key;
          try { label = new URL(p.key).pathname || "/"; } catch { /* keep raw */ }
          return `${mdSafe(label)} (${fmtNum(p.clicks)}点/${fmtNum(p.impressions)}展)`;
        }).join(" · ")}`,
      );
    }
    sections.push(gscLines.join("\n"));
  } else if (gsc?.status === "error") {
    sections.push(`**Google Search Console**\n读取失败：${mdSafe(gsc.message)}`);
  }

  const alerts = buildAlerts(day, siteUrl);
  sections.push(["**今日优化动作提示**", ...alerts.map((a) => `- ${a}`)].join("\n"));

  sections.push(`<font color="grey">增长看板：${siteUrl}/zh/admin/growth</font>`);

  const elements = [];
  sections.forEach((content, index) => {
    if (index > 0) elements.push({ tag: "hr" });
    elements.push({ tag: "div", text: { tag: "lark_md", content } });
  });

  return {
    msg_type: "interactive",
    card: {
      config: { wide_screen_mode: true },
      header: {
        title: { tag: "plain_text", content: "SEO & GEO 流量与爬虫日报" },
        template: day.aiVisitors > 0 || day.totalBotHits > 0 ? "turquoise" : "blue",
      },
      elements,
    },
  };
}

export function planDaily(now, state, dailyHour = 9) {
  const dayStart = Math.floor((now + BEIJING) / DAY) * DAY - BEIJING;
  const yesterday = beijingDate(dayStart - DAY);
  const afterHour = now - dayStart >= dailyHour * HOUR;
  if (!afterHour || state.lastDailyDate === yesterday) return null;
  return { from: dayStart - DAY, to: dayStart, date: yesterday };
}

function readState(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return {};
  }
}

function writeState(file, state) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(state, null, 2)}\n`);
}

export function sampleStats(scale = 1) {
  const s = (n) => Math.round(n * scale);
  return {
    trafficAvailable: true,
    visitors: s(186),
    pageViews: s(492),
    organicVisitors: s(74),
    aiVisitors: s(19),
    signups: s(22),
    paidUsers: s(3),
    orders: s(4),
    topSources: [
      { label: "google", visitors: s(61), views: s(170) },
      { label: "chatgpt", visitors: s(12), views: s(38) },
      { label: "bing", visitors: s(13), views: s(31) },
      { label: "perplexity", visitors: s(7), views: s(24) },
      { label: "reddit", visitors: s(29), views: s(82) },
    ],
    topLandings: [
      { path: "/models/seedance-2-5", visitors: s(48) },
      { path: "/", visitors: s(41) },
      { path: "/alternatives/higgsfield", visitors: s(27) },
      { path: "/models/wan-3-0", visitors: s(22) },
      { path: "/compare/veo-3-1-vs-kling-4-0", visitors: s(16) },
    ],
    bots: [
      { bot: "Googlebot", hits: s(142), uniquePaths: 54 },
      { bot: "Bingbot", hits: s(68), uniquePaths: 42 },
      { bot: "OAI-SearchBot", hits: s(31), uniquePaths: 21 },
      { bot: "GPTBot", hits: s(24), uniquePaths: 19 },
      { bot: "PerplexityBot", hits: s(18), uniquePaths: 14 },
      { bot: "ChatGPT-User", hits: s(11), uniquePaths: 8 },
      { bot: "ClaudeBot", hits: s(9), uniquePaths: 7 },
    ],
    totalBotHits: s(303),
    aiBotHits: s(93),
    topBotPaths: [
      { path: "/models/seedance-2-5", hits: s(46), bots: 5 },
      { path: "/llms.txt", hits: s(28), bots: 4 },
      { path: "/sitemap.xml", hits: s(22), bots: 5 },
      { path: "/alternatives/higgsfield", hits: s(19), bots: 4 },
      { path: "/", hits: s(17), bots: 6 },
    ],
  };
}

export async function main(argv = process.argv.slice(2), env = process.env, fetchImpl = fetch) {
  const dryRun = argv.includes("--dry-run");
  const sample = argv.includes("--sample");
  const force = argv.includes("--force");
  const now = Math.floor(Date.now() / 1000);
  const siteUrl = (env.SEO_SITE_URL?.trim() || DEFAULT_SITE_URL).replace(/\/+$/, "");

  const send = async (card) => {
    if (dryRun) {
      console.log(JSON.stringify(card, null, 2));
      return;
    }
    const result = await postFeishuWebhook(card, {
      env: { ...env, FEISHU_WEBHOOK_URL: env.FEISHU_SEO_WEBHOOK_URL?.trim() || env.FEISHU_WEBHOOK_URL },
      fetchImpl,
    });
    console.log(result.skipped ? result.reason : `已发到 ${result.sentTo} 个飞书群`);
  };

  if (sample) {
    const dayStart = Math.floor((now + BEIJING) / DAY) * DAY - BEIJING;
    await send(
      buildSeoGeoCard({
        date: `${beijingDate(dayStart - DAY)}（配置连通示例）`,
        day: sampleStats(1),
        prev: sampleStats(0.8),
        siteUrl: "https://aivd.ai",
      }),
    );
    return;
  }

  if (!env.CLOUDFLARE_API_TOKEN || !env.CLOUDFLARE_ACCOUNT_ID) {
    console.log("未配置 CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID，跳过 SEO/GEO 日报");
    return;
  }

  const stateFile = env.SEO_GEO_STATE_FILE || ".seo-geo-state/state.json";
  const state = readState(stateFile);
  const dailyHour =
    Number.isFinite(Number(env.SEO_GEO_DAILY_HOUR)) && env.SEO_GEO_DAILY_HOUR !== ""
      ? Number(env.SEO_GEO_DAILY_HOUR)
      : 9;
  let due = planDaily(now, state, dailyHour);
  if (force && !due) {
    const dayStart = Math.floor((now + BEIJING) / DAY) * DAY - BEIJING;
    due = { from: dayStart - DAY, to: dayStart, date: beijingDate(dayStart - DAY) };
  }
  if (!due) {
    console.log("今日 SEO/GEO 日报尚未到点或已发送，跳过");
    return;
  }

  const dbEnv = {
    ...env,
    SITE_D1_DATABASE_ID: env.SEO_D1_DATABASE_ID?.trim() || env.SITE_D1_DATABASE_ID?.trim(),
  };
  const query = makeD1(dbEnv, fetchImpl);
  const audience = await loadInternalAudience(query, env);
  const day = await collectSeoGeoStats(query, due.from, due.to, audience);
  const prev = await collectSeoGeoStats(query, due.from - DAY, due.from, audience);
  const gsc = await fetchGscSummary({ env, days: 28, now, fetchImpl });
  await send(buildSeoGeoCard({ date: due.date, day, prev, siteUrl, gsc }));
  state.lastDailyDate = due.date;
  writeState(stateFile, state);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(redactSecrets(error?.stack || String(error)));
    process.exit(1);
  });
}
