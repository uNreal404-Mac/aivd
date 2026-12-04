// Feishu cards for what users run into on the site and for the admin numbers.
// Pure functions only; scripts/site-ops-report.mjs reads D1 and posts them.
//
//   「用户报错同步」  failed generations, API errors and page errors since the
//                     last check, merged by feature + model + reason so one
//                     broken model is one line, not fifty.
//   「后台数据日报」  yesterday (Beijing calendar day) in numbers: visits,
//                     sign-ups, generations, payments, credits, failure reasons.
//   「新收款」        each payment, refund and dispute since the last check,
//                     with the paying user's first-visit source.
//
// Privacy: users appear only as a short id (#3fa9c2). Emails, URLs and long
// tokens are scrubbed out of error text before it reaches the group.

import { growthHighlights } from "./growth-stats.mjs";
import { insightLines } from "./daily-insights.mjs";
import { userGrowthLines } from "./user-growth.mjs";
const HOUR = 3600;
const BEIJING = 8 * HOUR;

export const FEATURE_LABELS = { video: "视频生成", image: "图片生成", audio: "音频生成" };

/** Ordered: the first match names the reason. */
export const REASONS = [
  { key: "user_credits", label: "用户积分不足", test: /insufficient credits\. required/i },
  { key: "provider_balance", label: "上游账户余额不足", test: /balance|insufficient (?:account|fund|quota)|credits? (?:are |is )?(?:not enough|insufficient)|余额不足|quota exceeded/i },
  { key: "content", label: "内容审核未通过", test: /content|safety|nsfw|policy|moderation|sensitive|违规|审核/i },
  { key: "aspect", label: "画面比例不支持", test: /aspect[_ ]?ratio/i },
  { key: "timeout", label: "生成超时 / 卡住被回收", test: /time(?:d)?\s?out|timeout|stuck|reconcil|expired|超时/i },
  { key: "busy", label: "模型服务繁忙或限流", test: /overload|busy|rate.?limit|capacity|too many requests|\b429\b|\b503\b|\b502\b/i },
  { key: "input", label: "参考图 / 素材读取失败", test: /image.?url|download|fetch failed|invalid (?:url|image)|unsupported (?:image|file|format)|file size|too large/i },
  { key: "auth", label: "上游接口鉴权失败（密钥无效或过期）", test: /unauthori[sz]ed|forbidden|invalid api key|\b401\b|\b403\b/i },
];

const PROVIDER_PREFIX = /^\s*(?:error:\s*)?(?:kie|evolink|fal|replicate|sandbase|provider)\b[^:]{0,24}:\s*/i;

/** Error text that is safe to show in a group chat. */
export function scrubError(raw, max = 140) {
  let text = String(raw ?? "").replace(/\s+/g, " ").trim();
  text = text.replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "[邮箱]");
  text = text.replace(/https?:\/\/\S+/g, "[链接]");
  text = text.replace(/\b(?:sk|pk|rk|key|token|bearer)[-_ ]?[A-Za-z0-9_-]{12,}\b/gi, "[密钥]");
  text = text.replace(/\b[A-Za-z0-9_-]{32,}\b/g, "[…]");
  text = mdSafe(text);
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/** Keeps Feishu's lark_md from reading * _ ~ ` < > as markup in text users or providers wrote. */
export function mdSafe(value) {
  return String(value ?? "").replace(/[*_~`<>]/g, " ").replace(/ {2,}/g, " ").trim();
}

/** Same message with ids and numbers taken out, so repeats of one problem group together. */
export function normalizeError(raw) {
  return scrubError(String(raw ?? "").replace(PROVIDER_PREFIX, ""), 80)
    .toLowerCase()
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, "#")
    .replace(/\d+(?:\.\d+)?/g, "#")
    .trim();
}

export function classifyError(raw) {
  const text = String(raw ?? "").replace(PROVIDER_PREFIX, "");
  const hit = REASONS.find((r) => r.test.test(text));
  if (hit) return { key: hit.key, label: hit.label };
  const normalized = normalizeError(text);
  return { key: `other:${normalized || "empty"}`, label: normalized ? "其他错误" : "没有错误信息" };
}

/** "#3fa9c2": never a name or an email. */
export function shortUser(userId) {
  return userId ? `#${String(userId).slice(0, 6)}` : "访客";
}

/** "12-02 14:05" in Beijing time. */
export function beijing(unixSeconds, withDate = true) {
  const iso = new Date((Number(unixSeconds) + BEIJING) * 1000).toISOString();
  return withDate ? `${iso.slice(5, 10)} ${iso.slice(11, 16)}` : iso.slice(11, 16);
}

/** "2026-11-30" for the Beijing calendar day containing `unixSeconds`. */
export function beijingDate(unixSeconds) {
  return new Date((unixSeconds + BEIJING) * 1000).toISOString().slice(0, 10);
}

function parseJson(value) {
  if (!value) return {};
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch {
    return {};
  }
}

/**
 * One problem a user hit, from either source:
 *  - a failed generation (videos row): { kind: "generation", mediaType, model, error, userId, at }
 *  - a site error event (analytics_events client_error / api_error):
 *    { kind: "client_error" | "api_error", properties, userId, at }
 */
export function toIncident(row) {
  if (row.kind === "generation") {
    const reason = classifyError(row.error);
    return {
      kind: "generation",
      feature: FEATURE_LABELS[row.mediaType] || FEATURE_LABELS.video,
      where: null,
      model: row.model || "未知模型",
      provider: row.provider ? String(row.provider) : null,
      reason,
      sample: scrubError(String(row.error ?? "").replace(PROVIDER_PREFIX, "")) || "（没有错误信息）",
      userId: row.userId || null,
      at: Number(row.at),
    };
  }
  const props = parseJson(row.properties);
  const message = props.message || props.reason || "";
  const status = props.status ? `HTTP ${props.status}` : "";
  const reason = classifyError([status, message].filter(Boolean).join(" "));
  const api = row.kind === "api_error";
  return {
    kind: row.kind,
    feature: props.feature ? FEATURE_LABELS[props.feature] || String(props.feature) : api ? "接口报错" : "页面报错",
    where: (api ? props.endpoint : props.path) || props.path || null,
    model: props.model || null,
    reason: api && status && reason.key.startsWith("other:") ? { key: `${reason.key}:${status}`, label: `${status} 接口出错` } : reason,
    sample: scrubError([status, message].filter(Boolean).join(" ")) || "（没有错误信息）",
    userId: row.userId || null,
    at: Number(row.at),
  };
}

export function groupKey(incident) {
  return [incident.kind, incident.feature, incident.where ?? "", incident.model ?? "", incident.provider ?? "", incident.reason.key].join("|");
}

/** Incidents merged into groups, biggest first. */
export function groupIncidents(incidents) {
  const groups = new Map();
  for (const item of incidents) {
    const key = groupKey(item);
    const group = groups.get(key) ?? { key, ...item, count: 0, users: new Set(), first: item.at, last: item.at };
    group.count += 1;
    group.users.add(item.userId || "guest");
    group.first = Math.min(group.first, item.at);
    if (item.at >= group.last) {
      group.last = item.at;
      group.sample = item.sample;
    }
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => b.count - a.count || b.last - a.last);
}

function card(title, template, sections) {
  return {
    msg_type: "interactive",
    card: {
      config: { wide_screen_mode: true },
      header: { template, title: { tag: "plain_text", content: title } },
      elements: sections.filter(Boolean).flatMap((content, index) => [
        ...(index ? [{ tag: "hr" }] : []),
        { tag: "div", text: { tag: "lark_md", content } },
      ]),
    },
  };
}

const SERIOUS = new Set(["provider_balance", "auth"]);

/** "kie"、"SandBase"：the upstream a generation went to, as people in the group call it. */
export function providerName(provider) {
  const p = String(provider ?? "").trim().toLowerCase();
  if (!p) return "";
  return { kie: "kie", sandbase: "SandBase", evolink: "Evolink", fal: "fal", replicate: "Replicate" }[p] ?? String(provider);
}

/** The reason as the group should read it: upstream problems name the upstream. */
export function reasonText(group) {
  const name = providerName(group.provider);
  if (group.reason.key === "provider_balance") return name ? `上游 ${name} 账户余额不足，需要给 ${name} 充值` : "上游账户余额不足，需要充值";
  if (group.reason.key === "auth") return name ? `上游 ${name} 鉴权失败（密钥无效或过期）` : group.reason.label;
  return group.reason.label;
}

/** "刚刚" / "7 分钟前" / "2 小时 5 分钟前" / "1 天前". */
export function ago(seconds) {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return "刚刚";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} 分钟前`;
  const h = Math.floor(m / 60);
  if (h < 24) return m % 60 ? `${h} 小时 ${m % 60} 分钟前` : `${h} 小时前`;
  return `${Math.floor(h / 24)} 天前`;
}

/**
 * Which deployment was live at `unixSeconds`. `deployments` are
 * { at, cfNumber, version } sorted oldest first (version like "1.43" or null).
 */
export function liveAt(deployments, unixSeconds) {
  let live = null;
  for (const d of deployments ?? []) if (d.at <= unixSeconds) live = d;
  return live;
}

export function versionLabel(d) {
  if (!d) return "";
  return d.version ? `v${d.version}` : d.cfNumber ? `Cloudflare #${d.cfNumber}` : "";
}

/**
 * 「用户报错同步」. Every line says when it last happened (clock time and how long ago)
 * and on which version; errors from before the latest release are marked as such and
 * never shown as 持续中. `seenRecently` holds group keys announced in the last hour.
 */
export function buildErrorCard({ from, to, incidents, seenRecently = new Set(), maxGroups = 8, siteUrl, now = to, deployments = [] }) {
  const groups = groupIncidents(incidents);
  const current = deployments.length ? deployments[deployments.length - 1] : null;
  const isOld = (g) => Boolean(current && g.last < current.at);
  const fresh = groups.filter((g) => !isOld(g));
  const old = groups.filter(isOld);
  const users = new Set(incidents.map((i) => i.userId || "guest"));
  const failedGens = incidents.filter((i) => i.kind === "generation").length;
  const pageErrors = incidents.length - failedGens;
  const seriousNow = fresh.filter((g) => SERIOUS.has(g.reason.key));

  const head = [
    `检查范围：${beijing(from)} – ${beijing(to, false)}（北京时间），卡片发出于 ${beijing(now, false)}`,
    `共 **${incidents.length}** 次，涉及 ${users.size} 位用户` +
      [failedGens ? `生成失败 ${failedGens}` : "", pageErrors ? `页面/接口报错 ${pageErrors}` : ""].filter(Boolean).map((s) => ` · ${s}`).join(""),
  ];
  if (current) head.push(`当前线上：${versionLabel(current)}（${beijing(current.at)} 上线）`);
  if (current && !fresh.length) {
    head.push(`✅ 这些报错都发生在 ${versionLabel(current)} 上线之前，属于旧版本，新版本上线后还没有再出现`);
  } else if (seriousNow.length) {
    head.push(`⚠️ ${reasonText(seriousNow[0])}。在这个问题解决前，用这个模型的用户都生成不了，请尽快处理`);
  }

  const line = (g) => {
    const title = [g.feature, g.where, g.model].filter(Boolean).map(mdSafe).join(" · ");
    const ongoing = seenRecently.has(g.key) && !isOld(g) ? "（持续中，上一张卡片也有）" : "";
    const who = g.users.size > 1 ? `${g.users.size} 位用户` : `1 位用户 ${shortUser([...g.users][0] === "guest" ? null : [...g.users][0])}`;
    const span = g.count > 1 ? `${beijing(g.first)} 到 ${beijing(g.last, false)}` : beijing(g.last);
    const ver = liveAt(deployments, g.last);
    const verText = !current ? "" : isOld(g)
      ? `版本：发生在 ${versionLabel(ver) || "旧版本"}，早于 ${versionLabel(current)} 上线（${beijing(current.at, false)}），是旧版本的报错`
      : `版本：发生在当前线上 ${versionLabel(current)}`;
    return [
      `**${title}**${ongoing}`,
      `原因：${reasonText(g)}，共 **${g.count} 次**，${who}`,
      `时间：${span}，最后一次在 ${ago(now - g.last)}`,
      verText,
      `<font color="grey">报错原文：${g.sample}</font>`,
    ].filter(Boolean).join("\n");
  };

  const sections = [head.join("\n")];
  const shownFresh = fresh.slice(0, maxGroups);
  const shownOld = old.slice(0, Math.max(0, maxGroups - shownFresh.length));
  if (shownFresh.length) sections.push((current ? "**当前版本的报错**\n\n" : "") + shownFresh.map(line).join("\n\n"));
  if (shownOld.length) sections.push(`**上线前的旧报错**（${versionLabel(current)} 上线后没有再出现）\n\n${shownOld.map(line).join("\n\n")}`);
  const hidden = groups.length - shownFresh.length - shownOld.length;
  if (hidden > 0) sections.push(`另有 ${hidden} 类报错，次数较少`);
  sections.push(`<font color="grey">时间都是北京时间。同类报错（同一功能、模型、原因）合并成一条；用户只显示编号，不含邮箱。${siteUrl ? `后台：${siteUrl}/zh/admin` : ""}</font>`);

  const title = seriousNow.length ? "用户报错同步 · 需要处理" : current && !fresh.length ? "用户报错同步 · 上线前的旧报错" : "用户报错同步";
  const template = seriousNow.length ? "red" : current && !fresh.length ? "grey" : "orange";
  return card(title, template, sections);
}

function fmtNum(n) {
  return Number(n || 0).toLocaleString("en-US");
}

function pct(part, whole) {
  return whole ? `${Math.round((part / whole) * 1000) / 10}%` : "—";
}

/** "（前一天 12，↑3）" */
function delta(now, before) {
  if (before == null) return "";
  const diff = Number(now || 0) - Number(before || 0);
  const arrow = diff > 0 ? `↑${fmtNum(diff)}` : diff < 0 ? `↓${fmtNum(-diff)}` : "持平";
  return `<font color="grey">（前一天 ${fmtNum(before)}，${arrow}）</font>`;
}

/**
 * 「后台数据日报」. `day` and `prev` are the outputs of collectDailyStats for
 * yesterday and the day before; `prev` may be undefined.
 */
export function buildDailyCard({ date, day, prev, siteUrl, growth, prevGrowth, insights, users, prevUsers, siteLabel = "预览站" }) {
  const p = prev ?? {};
  const sections = [];

  sections.push(`${date}（北京时间 00:00–24:00）`);

  // What the team watches first: how many strangers signed up and what they did next.
  if (users) sections.push([`**用户增长**`, ...userGrowthLines(users, { growth, prevUsers })].join("\n"));

  if (insights?.length) sections.push([`**诊断与建议**`, ...insightLines(insights)].join("\n"));

  const traffic = day.trafficAvailable
    ? [
        `访客 **${fmtNum(day.visitors)}** ${delta(day.visitors, prev && p.visitors)}`,
        `页面浏览 ${fmtNum(day.pageViews)} · 打开生成器 ${fmtNum(day.generatorOpens)} · 看定价 ${fmtNum(day.pricingViews)}`,
        day.sources?.length ? `来源：${day.sources.map((s) => `${mdSafe(s.label)} ${fmtNum(s.total)}`).join(" · ")}` : "",
      ]
    : ["访问数据：线上还没有埋点表（analytics_events），先跳过"];
  sections.push([`**访问**`, ...traffic].filter(Boolean).join("\n"));

  if (growth) sections.push([`**获客**`, ...growthHighlights(growth, prevGrowth)].join("\n"));

  sections.push([
    `**用户**`,
    `新注册 **${fmtNum(day.signups)}** ${delta(day.signups, prev && p.signups)} · 累计 ${fmtNum(day.totalUsers)}`,
    `当天生成过的用户 ${fmtNum(day.generationUsers)} · 新注册当天就生成的 ${fmtNum(day.signupsGenerated)}`,
  ].join("\n"));

  const gen = [
    `**生成**`,
    `提交 **${fmtNum(day.jobs)}** ${delta(day.jobs, prev && p.jobs)} · 成功 ${fmtNum(day.completed)} · 失败 ${fmtNum(day.failed)} · 成功率 ${pct(day.completed, day.completed + day.failed)}`,
  ];
  if (day.stuck) gen.push(`⚠️ 超过 30 分钟还没结束的任务 ${fmtNum(day.stuck)} 个`);
  if (day.byMedia?.length) gen.push(`按类型：${day.byMedia.map((m) => `${FEATURE_LABELS[m.label] || m.label} ${fmtNum(m.total)}（失败 ${fmtNum(m.failed)}）`).join(" · ")}`);
  if (day.byModel?.length) gen.push(`热门模型：${day.byModel.map((m) => `${mdSafe(m.label)} ${fmtNum(m.total)}${m.failed ? `（失败 ${fmtNum(m.failed)}）` : ""}`).join(" · ")}`);
  if (day.blocked?.length) gen.push(`被拦下没提交：${day.blocked.map((b) => `${mdSafe(b.label)} ${fmtNum(b.total)}`).join(" · ")}`);
  sections.push(gen.join("\n"));

  sections.push([
    `**付费和积分**`,
    `付费 **${fmtNum(day.paidUsers)}** 人 / ${fmtNum(day.payments)} 笔 ${delta(day.payments, prev && p.payments)} · 购得积分 ${fmtNum(day.creditsBought)}`,
    day.trafficAvailable ? `发起支付 ${fmtNum(day.checkoutUsers)} 人` : "",
    `消耗积分 ${fmtNum(day.creditsSpent)} · 赠送/调整 ${fmtNum(day.creditsGranted)}`,
  ].filter(Boolean).join("\n"));

  if (day.failureReasons?.length) {
    sections.push([`**失败原因**`, ...day.failureReasons.map((r) => `- ${mdSafe(r.label)}：${fmtNum(r.total)} 次${r.models ? `（${mdSafe(r.models)}）` : ""}`)].join("\n"));
  }
  if (day.siteErrors) sections.push(`页面/接口报错 ${fmtNum(day.siteErrors)} 次`);

  const team = day.team;
  const teamLine = team && (team.pageViews || team.signups || team.jobs)
    ? `另有团队自己：浏览 ${fmtNum(team.pageViews)} 次 · 注册 ${fmtNum(team.signups)} 个 · 生成 ${fmtNum(team.jobs)} 次（失败 ${fmtNum(team.failed)}），不计入上面的数字。`
    : "";
  sections.push(`<font color="grey">数据来自${siteLabel}数据库，按北京时间切天；已剔除团队自己的 ${fmtNum(team?.browsers ?? 0)} 个浏览器和 ${fmtNum(team?.accounts ?? 0)} 个账号（打开过后台的浏览器及其登录过的账号），「失败原因」和卡住任务仍包含团队的。${teamLine}${siteUrl ? `详见后台：${siteUrl}/zh/admin/analytics` : ""}</font>`);

  return card(siteLabel === "预览站" ? "后台数据日报" : `${siteLabel} · 后台数据日报`, "blue", sections);
}

/** Failure reasons of a day's failed generations, merged by reason. */
export function failureReasons(rows, max = 5) {
  const byReason = new Map();
  for (const row of rows) {
    const reason = classifyError(row.error);
    const label = reason.key.startsWith("other:") ? `其他：${normalizeError(row.error) || "没有错误信息"}` : reasonText({ reason, provider: row.provider });
    const entry = byReason.get(label) ?? { label, total: 0, models: new Map() };
    entry.total += 1;
    entry.models.set(row.model, (entry.models.get(row.model) ?? 0) + 1);
    byReason.set(label, entry);
  }
  return [...byReason.values()]
    .sort((a, b) => b.total - a.total)
    .slice(0, max)
    .map((r) => ({
      label: r.label,
      total: r.total,
      models: [...r.models.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([m, n]) => `${m} ${n}`).join("、"),
    }));
}

/** "Pro Monthly" out of "Stripe payment: Pro Monthly" / "Creem payment: …". */
export function productOf(remark) {
  const text = String(remark ?? "").replace(/^\s*(?:stripe|creem)\s+payment:\s*/i, "").trim();
  return mdSafe(text) || "未知产品";
}

/** "$19.90", "19.90 EUR"; "" when the checkout amount was not recorded. */
export function money(value, currency) {
  const n = Number(value);
  if (value == null || value === "" || !Number.isFinite(n)) return "";
  const code = String(currency || "USD").toUpperCase();
  return code === "USD" ? `$${n.toFixed(2)}` : `${n.toFixed(2)} ${mdSafe(code)}`;
}

/** "当天" / "3 天" between a visitor's first visit and a later moment. */
function took(fromSeconds, toSeconds) {
  const days = Math.floor((Number(toSeconds) - Number(fromSeconds)) / (24 * HOUR));
  return days < 1 ? "当天" : `${days} 天`;
}

/**
 * 「新收款」: every payment (ORDER_PAY / SUBSCRIPTION) and every Stripe refund or dispute
 * since the last run, one block each, with where the paying user first came from.
 * `payments` are fetchPayments rows; `team` holds the team's own user ids.
 * Users appear only as a short id, never a name or an email.
 */
export function buildPaymentCard({ from, to, payments, team = new Set(), siteUrl, siteLabel = "预览站", now = to, max = 10 }) {
  const paid = payments.filter((p) => p.kind === "payment");
  const back = payments.filter((p) => p.kind !== "payment");
  const totals = new Map();
  for (const p of paid) if (money(p.amount, p.currency)) totals.set(String(p.currency || "USD").toUpperCase(), (totals.get(String(p.currency || "USD").toUpperCase()) ?? 0) + Number(p.amount));
  const sum = [...totals.entries()].map(([code, n]) => money(n, code)).join(" + ");
  const credits = paid.reduce((n, p) => n + Number(p.credits || 0), 0);

  const head = [`北京时间 ${beijing(from)} – ${beijing(to, false)}，卡片发出于 ${beijing(now, false)}`];
  if (paid.length) head.push(`收款 **${paid.length} 笔**${sum ? `，合计 **${sum}**` : ""}，发出 ${fmtNum(credits)} 积分`);
  if (back.length) head.push(`退款 / 拒付 **${back.length} 笔**，扣回 ${fmtNum(back.reduce((n, p) => n + Math.abs(Number(p.credits || 0)), 0))} 积分`);

  const where = (a, at) => {
    if (!a) return "来源：没有访问记录（可能挡了统计脚本，或在统计上线前来的）";
    const parts = [a.channel, a.source !== a.channel ? a.source : "", a.medium, a.campaign ? `活动 ${a.campaign}` : "", a.landing ? `落地页 ${a.landing}` : "", a.country, a.device]
      .filter((s) => s && s !== "未知").map(mdSafe);
    return `来源：${parts.join(" · ")}\n用时：第一次来访是 ${beijing(a.firstSeen)}，${took(a.firstSeen, at)}后付款`;
  };

  const line = (p) => {
    const who = `${shortUser(p.userId)}${team.has(p.userId) ? "（团队内部账号）" : ""}`;
    if (p.kind !== "payment") {
      const what = p.kind === "dispute" ? "拒付" : "退款";
      return [
        `**${who} · ${what}**`,
        `扣回 ${fmtNum(Math.abs(Number(p.credits || 0)))} 积分 · 原订单：${productOf(p.originalRemark)}`,
        `时间：${beijing(p.at)}`,
        p.kind === "dispute" ? "⚠️ 拒付要在 Stripe 后台查看，并在 Stripe 给的期限内回应" : "",
      ].filter(Boolean).join("\n");
    }
    const nth = Number(p.earlier || 0) + 1;
    const label = p.type === "SUBSCRIPTION"
      ? (nth > 1 ? `订阅续费（第 ${nth} 次付费）` : "首次付费 · 订阅")
      : (nth > 1 ? `第 ${nth} 次付费` : "首次付费");
    const amount = money(p.amount, p.currency);
    return [
      `**${who} · ${label}**`,
      `产品：${productOf(p.remark)} · +${fmtNum(p.credits)} 积分${amount ? ` · ${amount}` : ""}`,
      `时间：${beijing(p.at)}`,
      where(p.attribution, p.at),
    ].join("\n");
  };

  const sections = [head.join("\n")];
  const shown = payments.slice(-max);
  sections.push(shown.map(line).join("\n\n"));
  if (payments.length > shown.length) sections.push(`另有更早的 ${payments.length - shown.length} 笔，见后台`);
  sections.push(`<font color="grey">用户只显示编号，不含邮箱。金额是 Stripe 结账时记下的实付金额，没记下的不写；退款只写扣回的积分。来源是这个用户第一次来网站时的渠道。${siteUrl ? `后台：${siteUrl}/zh/admin` : ""}</font>`);

  const title = paid.length && back.length ? "新收款 · 含退款" : paid.length ? "新收款" : "退款 / 拒付";
  const template = paid.length && back.length ? "orange" : paid.length ? "green" : "red";
  return card(`${siteLabel} · ${title}`, template, sections);
}
