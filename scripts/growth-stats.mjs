// Acquisition numbers for one Beijing day, read from the site's D1 database:
// visitors, where they came from, where they landed, who signed up, who generated
// for the first time, countries and languages, and search / AI crawler visits.
//
// Built only on what the site already records:
//   analytics_events page_view   { path, source (referrer host or utm_source), utm_*, country, device }
//   analytics_events admin_opened  marks team browsers; they and the accounts used in them are left out
//                                  (scripts/internal-audience.mjs)
//   analytics_events bot_crawl   { bot, path }
//   user (createdAt, isAdmin, registrationCountry), videos, credit_transactions
// Used by scripts/feishu-table-sync.mjs (获客数据 / 获客明细) and the 后台数据日报 card.

import { NO_AUDIENCE, PUBLIC_EVENT, audienceParams, collectCrawls, isNonSearchGoogleHost, isPassThroughSource, publicUser } from "./internal-audience.mjs";

/** Channel of a page_view source. Order matters: AI before search (gemini.google.com). */
export const CHANNELS = ["搜索", "AI 引擎", "社媒", "广告", "外链", "直接访问"];

const AI = /(?:^|\.)(?:chatgpt\.com|chat\.openai\.com|openai\.com|perplexity\.ai|claude\.ai|gemini\.google\.com|bard\.google\.com|copilot\.microsoft\.com|grok\.com|deepseek\.com|kimi\.com|kimi\.moonshot\.cn|doubao\.com|yuanbao\.tencent\.com|you\.com|phind\.com|meta\.ai)$|^(?:chatgpt|openai|perplexity|claude|gemini|copilot|grok|deepseek|kimi|doubao|yuanbao|metaai)$/i;
const SEARCH = /(?:^|\.)(?:google|bing|yahoo|duckduckgo|baidu|yandex|sogou|so|naver|ecosia|brave|startpage)\.[a-z.]+$|^(?:google|bing|yahoo|duckduckgo|baidu|yandex|sogou|naver)$/i;
const SOCIAL = /(?:^|\.)(?:x\.com|twitter\.com|t\.co|facebook\.com|fb\.com|instagram\.com|threads\.net|reddit\.com|youtube\.com|youtu\.be|tiktok\.com|linkedin\.com|lnkd\.in|pinterest\.com|weibo\.com|xiaohongshu\.com|xhslink\.com|douyin\.com|bilibili\.com|zhihu\.com|discord\.com|discord\.gg|t\.me|telegram\.org|producthunt\.com|news\.ycombinator\.com|v2ex\.com|weixin\.qq\.com|mp\.weixin\.qq\.com)$|^(?:x|twitter|facebook|fb|instagram|threads|reddit|youtube|tiktok|linkedin|pinterest|weibo|xiaohongshu|xhs|douyin|bilibili|zhihu|discord|telegram|producthunt|hackernews|wechat|weixin)$/i;
const PAID = /^(?:cpc|ppc|paid|paidsocial|paid_social|ads?|display|cpm)$/i;
// utm_medium values the team's own links carry (see 拉流量 thread): they decide the channel
// when the source alone would not (a directory or a WeChat group has no well-known host).
const MEDIUM_SOCIAL = /^(?:social|community|moments|group|dm)$/i;
/** Directory and listing sites that often strip utm parameters: shown as 目录站 by their host. */
const DIRECTORY_HOSTS = /(?:^|\.)(?:alternativeto\.net|saashub\.com|futuretools\.io|theresanaiforthat\.com|toolify\.ai|openfuture\.ai|stackshare\.io|nxgntools\.com|aitools\.inc|peerpush\.com|findstack\.com|selecthub\.com|comparecamp\.com|oecd\.ai|crunchbase\.com|wellfound\.com|tracxn\.com|gust\.com|uneed\.best|betalist\.com|aixploria\.com|futurepedia\.io|topai\.tools|once\.tools|digitalcreatorai\.com)$/i;
export const isDirectoryHost = (source) => DIRECTORY_HOSTS.test(String(source ?? "").trim());
export const MEDIUM_LABELS = { directory: "目录站", social: "社媒", community: "论坛问答", content: "自发文章", referral: "其他外链", cpc: "广告", moments: "微信朋友圈", group: "微信群", dm: "微信私信", email: "邮件" };

export function channelOf({ source, utmMedium } = {}) {
  const s = String(source ?? "").trim().toLowerCase();
  if (utmMedium && PAID.test(String(utmMedium))) return "广告";
  // Coming back from a sign-in or payment page is the same visit, not a new source.
  if (!s || s === "直接访问" || s === "direct" || s === "(direct)" || isPassThroughSource(s)) return "直接访问";
  if (isNonSearchGoogleHost(s)) return "外链";
  if (AI.test(s)) return "AI 引擎";
  if (SEARCH.test(s)) return "搜索";
  if (SOCIAL.test(s)) return "社媒";
  if (utmMedium && MEDIUM_SOCIAL.test(String(utmMedium))) return "社媒";
  return "外链";
}

/** "/zh/pricing" → "中文"; the site has en (no prefix) and zh. */
export function languageOf(path) {
  const m = String(path ?? "").match(/^\/(zh|en|ja|ko|es|fr|de|pt|ru)(?:\/|$)/i);
  const code = m ? m[1].toLowerCase() : "en";
  return { zh: "中文", en: "英文", ja: "日文", ko: "韩文", es: "西语", fr: "法语", de: "德语", pt: "葡语", ru: "俄语" }[code];
}

/** Landing pages grouped without the locale prefix and trailing slash: "/zh/video/" → "/video". */
export function landingOf(path) {
  const p = String(path ?? "/").split("?")[0].replace(/^\/(?:zh|en)(?=\/|$)/i, "").replace(/\/+$/, "");
  return p || "/";
}

const COUNTRY_NAMES = (() => {
  try {
    const names = new Intl.DisplayNames(["zh-CN"], { type: "region" });
    return (code) => names.of(code) || code;
  } catch {
    return (code) => code;
  }
})();

export function countryOf(code) {
  const c = String(code ?? "").toUpperCase();
  return /^[A-Z]{2}$/.test(c) && c !== "XX" && c !== "T1" ? COUNTRY_NAMES(c) : "未知";
}

const isMissing = (error) => /no such (?:table|column)/i.test(String(error?.message || error));

async function tryQuery(query, sql, params) {
  try {
    return { rows: await query(sql, params), ok: true };
  } catch (error) {
    if (isMissing(error)) return { rows: [], ok: false };
    throw error;
  }
}

/** Source label of a visit: sign-in / payment hops read as direct. */
export const sourceLabel = (value) => {
  const s = String(value || "").trim();
  return !s || isPassThroughSource(s) ? "直接访问" : s;
};

function tally(items, key, extra) {
  const map = new Map();
  for (const item of items) {
    const label = key(item);
    const entry = map.get(label) ?? { label, visitors: 0, signups: 0 };
    entry.visitors += extra?.visitors ? extra.visitors(item) : 1;
    map.set(label, entry);
  }
  return map;
}

const sorted = (map) => [...map.values()].sort((a, b) => b.visitors - a.visitors || b.signups - a.signups || String(a.label).localeCompare(String(b.label)));

/**
 * One day [from, to) of acquisition numbers. available=false when the site has no
 * analytics_events table yet (then only sign-ups and first generations are filled).
 */
export async function collectGrowthStats(query, from, to, audience = NO_AUDIENCE) {
  const p = [from, to, ...audienceParams(audience)];
  const us = [from, to, audience.usersJson];

  // First page view of each public visitor that day: where they came from and landed.
  const firsts = await tryQuery(query, `
    WITH pv AS (
      SELECT coalesce(anonymous_id, 'u:' || user_id) v, properties p, occurred_at t, id
      FROM analytics_events
      WHERE event_name='page_view' AND occurred_at>=? AND occurred_at<?
        AND ${PUBLIC_EVENT}
    ), ranked AS (SELECT v, p, row_number() OVER (PARTITION BY v ORDER BY t, id) r FROM pv)
    SELECT v AS visitor,
      json_extract(p,'$.source') AS source, json_extract(p,'$.utm_source') AS utmSource,
      json_extract(p,'$.utm_medium') AS utmMedium, json_extract(p,'$.utm_campaign') AS utmCampaign,
      json_extract(p,'$.path') AS path, json_extract(p,'$.country') AS country, json_extract(p,'$.device') AS device
    FROM ranked WHERE r=1`, p);
  const available = firsts.ok;

  const pageViews = Number((await tryQuery(query, `SELECT count(*) total FROM analytics_events
    WHERE event_name='page_view' AND occurred_at>=? AND occurred_at<? AND ${PUBLIC_EVENT}`, p)).rows[0]?.total ?? 0);
  const newVisitors = Number((await tryQuery(query, `SELECT count(*) total FROM (
      SELECT coalesce(anonymous_id, 'u:' || user_id) v, min(occurred_at) m FROM analytics_events
      WHERE event_name='page_view' AND ${PUBLIC_EVENT}
      GROUP BY v) WHERE m>=? AND m<?`, [...audienceParams(audience), from, to])).rows[0]?.total ?? 0);
  const engaged = Number((await tryQuery(query, `SELECT count(DISTINCT coalesce(anonymous_id, 'u:' || user_id)) total FROM analytics_events
    WHERE event_name='stayed_15s' AND occurred_at>=? AND occurred_at<? AND ${PUBLIC_EVENT}`, p)).rows[0]?.total ?? 0);
  const crawls = (await collectCrawls(query, from, to)).bots;

  // The source is the one on a visitor's first page view ever. A returning visitor's later
  // page views can carry a first-touch cookie that was written after a Google sign-in.
  const origins = new Map();
  if (firsts.rows.length) {
    const first = await tryQuery(query, `WITH ranked AS (
        SELECT coalesce(anonymous_id, 'u:' || user_id) v, properties p,
          row_number() OVER (PARTITION BY coalesce(anonymous_id, 'u:' || user_id) ORDER BY occurred_at, id) r
        FROM analytics_events
        WHERE event_name='page_view' AND coalesce(anonymous_id, 'u:' || user_id) IN (SELECT value FROM json_each(?)))
      SELECT v, json_extract(p,'$.source') AS source, json_extract(p,'$.utm_source') AS utmSource, json_extract(p,'$.utm_medium') AS utmMedium
      FROM ranked WHERE r=1`, [JSON.stringify(firsts.rows.map((r) => r.visitor))]);
    for (const r of first.rows) origins.set(r.v, r);
  }

  const visits = firsts.rows.map((row) => ({ ...row, ...(origins.get(row.visitor) ?? {}) })).map((r) => ({
    visitor: r.visitor,
    channel: channelOf({ source: r.source || r.utmSource, utmMedium: r.utmMedium }),
    source: sourceLabel(r.utmSource || r.source),
    landing: landingOf(r.path),
    language: languageOf(r.path),
    country: countryOf(r.country),
    device: r.device || "未知",
  }));

  // Sign-ups (team accounts left out), attributed to the first page view ever of a browser they used.
  let signupRows = await tryQuery(query, `SELECT u.id, u.registrationCountry AS country,
      (SELECT e.anonymous_id FROM analytics_events e WHERE e.user_id=u.id AND e.anonymous_id IS NOT NULL ORDER BY e.occurred_at, e.id LIMIT 1) AS anon
    FROM user u WHERE u.createdAt>=? AND u.createdAt<? AND ${publicUser("u.id")}`, us);
  if (!signupRows.ok) {
    // Databases from before registrationCountry; analytics_events may be missing too.
    signupRows = await tryQuery(query, `SELECT u.id, NULL AS country,
        (SELECT e.anonymous_id FROM analytics_events e WHERE e.user_id=u.id AND e.anonymous_id IS NOT NULL ORDER BY e.occurred_at, e.id LIMIT 1) AS anon
      FROM user u WHERE u.createdAt>=? AND u.createdAt<? AND ${publicUser("u.id")}`, us);
  }
  if (!signupRows.ok) {
    signupRows = await tryQuery(query, `SELECT u.id, NULL AS country, NULL AS anon FROM user u WHERE u.createdAt>=? AND u.createdAt<? AND ${publicUser("u.id")}`, us);
  }
  const anons = signupRows.rows.map((r) => r.anon).filter(Boolean);
  const origin = new Map();
  if (anons.length && available) {
    const rows = (await tryQuery(query, `WITH ranked AS (
        SELECT anonymous_id a, properties p, row_number() OVER (PARTITION BY anonymous_id ORDER BY occurred_at, id) r
        FROM analytics_events WHERE event_name='page_view' AND anonymous_id IN (SELECT value FROM json_each(?)))
      SELECT a, json_extract(p,'$.source') source, json_extract(p,'$.utm_source') utmSource, json_extract(p,'$.utm_medium') utmMedium,
        json_extract(p,'$.path') path, json_extract(p,'$.country') country, json_extract(p,'$.device') device FROM ranked WHERE r=1`, [JSON.stringify(anons)])).rows;
    for (const r of rows) origin.set(r.a, r);
  }
  const signups = signupRows.rows.map((u) => {
    const o = origin.get(u.anon);
    return {
      channel: o ? channelOf({ source: o.source || o.utmSource, utmMedium: o.utmMedium }) : "未知",
      source: o ? sourceLabel(o.utmSource || o.source) : "未知",
      landing: o ? landingOf(o.path) : "未知",
      language: o ? languageOf(o.path) : "未知",
      country: countryOf(u.country || o?.country),
      device: o?.device || "未知",
    };
  });

  const firstGenerations = Number((await query(`SELECT count(*) total FROM (
      SELECT v.user_id, min(v.created_at) m FROM videos v WHERE ${publicUser("v.user_id")} GROUP BY v.user_id)
    WHERE m>=? AND m<?`, [audience.usersJson, from, to]))[0]?.total ?? 0);
  const firstPayments = Number((await query(`SELECT count(*) total FROM (
      SELECT c.user_id, min(c.created_at) m FROM credit_transactions c
      WHERE c.trans_type IN ('ORDER_PAY','SUBSCRIPTION') AND ${publicUser("c.user_id")} GROUP BY c.user_id)
    WHERE m>=? AND m<?`, [audience.usersJson, from, to]))[0]?.total ?? 0);

  const breakdown = (key) => {
    const map = tally(visits, (v) => v[key]);
    for (const s of signups) {
      const entry = map.get(s[key]) ?? { label: s[key], visitors: 0, signups: 0 };
      entry.signups += 1;
      map.set(s[key], entry);
    }
    return sorted(map);
  };
  const isAiBot = (bot) => /GPTBot|OAI-SearchBot|ChatGPT|ClaudeBot|Claude|Perplexity|Gemini|Bytespider|CCBot|Meta-External|Amazonbot/i.test(bot);

  return {
    available,
    visitors: visits.length,
    newVisitors,
    pageViews,
    engaged,
    signups: signups.length,
    firstGenerations,
    firstPayments,
    channels: breakdown("channel"),
    sources: breakdown("source"),
    landings: breakdown("landing"),
    countries: breakdown("country"),
    languages: breakdown("language"),
    devices: breakdown("device"),
    aiCrawls: crawls.filter((c) => isAiBot(c.bot)).reduce((n, c) => n + Number(c.hits), 0),
    searchCrawls: crawls.filter((c) => !isAiBot(c.bot)).reduce((n, c) => n + Number(c.hits), 0),
    crawlers: crawls.map((c) => ({ label: c.bot, total: Number(c.hits), paths: c.uniquePaths })),
  };
}

export const pctOf = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0);
const top = (list, n = 3, field = "visitors") => list.filter((x) => x[field] > 0).slice(0, n).map((x) => `${x.label} ${x[field]}`).join("、");

/** Short lines for the 后台数据日报 card: what grew and where traffic came from. */
export function growthHighlights(day, prev) {
  if (!day) return [];
  const change = (now, before) => {
    if (before === undefined || before === null) return "";
    if (!before) return now ? "（前一天 0）" : "";
    const d = Math.round(((now - before) / before) * 100);
    return d > 0 ? `（↑${d}%）` : d < 0 ? `（↓${-d}%）` : "（持平）";
  };
  const lines = [];
  if (day.available) {
    lines.push(`访客 **${day.visitors}** ${change(day.visitors, prev?.visitors)} · 新访客 ${day.newVisitors} · 浏览 ${day.pageViews} · 停留超 15 秒 ${day.engaged}`);
    const mix = day.channels.filter((c) => c.visitors).map((c) => `${c.label} ${c.visitors}（${pctOf(c.visitors, day.visitors)}%）`).join(" · ");
    if (mix) lines.push(`渠道：${mix}`);
    const prevChannel = new Map((prev?.channels ?? []).map((c) => [c.label, c.visitors]));
    const rising = day.channels
      .map((c) => ({ label: c.label, gain: c.visitors - (prevChannel.get(c.label) ?? 0) }))
      .filter((c) => c.gain > 0)
      .sort((a, b) => b.gain - a.gain)[0];
    if (rising && prev) lines.push(`涨得最多：${rising.label} +${rising.gain}`);
    const sources = day.sources.filter((s) => s.label !== "直接访问");
    if (sources.length) lines.push(`来源 Top：${top(sources)}`);
    if (day.landings.length) lines.push(`落地页 Top：${top(day.landings)}`);
    if (day.countries.length) lines.push(`国家 Top：${top(day.countries)} · 语言：${top(day.languages, 2)}`);
  } else {
    lines.push("访客数据：这个库还没有埋点表（analytics_events）");
  }
  lines.push(`注册 **${day.signups}** ${change(day.signups, prev?.signups)} · 访客→注册 ${pctOf(day.signups, day.visitors)}% · 首次生成 ${day.firstGenerations} · 首次付费 ${day.firstPayments}`);
  const signupChannels = day.channels.filter((c) => c.signups).map((c) => `${c.label} ${c.signups}`).join("、");
  if (signupChannels) lines.push(`注册来自：${signupChannels}`);
  if (day.aiCrawls || day.searchCrawls) lines.push(`爬虫抓取：AI ${day.aiCrawls} 次 · 搜索引擎 ${day.searchCrawls} 次`);
  return lines;
}
