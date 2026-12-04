// Feishu cards for what users run into on the site and for the admin numbers.
// Pure functions only; scripts/site-ops-report.mjs reads D1 and posts them.
//
//   「用户报错同步」  failed generations, API errors and page errors since the
//                     last check, merged by feature + model + reason so one
//                     broken model is one line, not fifty.
//   「后台数据日报」  yesterday (Beijing calendar day) in numbers: visits,
//                     sign-ups, generations, payments, credits, failure reasons.
//
// Privacy: users appear only as a short id (#3fa9c2). Emails, URLs and long
// tokens are scrubbed out of error text before it reaches the group.

import { channelLabel } from "./visitor-journeys.mjs";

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

const CHANNEL_ORDER = ["搜索", "AI 引擎", "社媒", "广告", "外链", "直接访问"];
const MARK = { red: "🔴", yellow: "🟡", green: "🟢", info: "ℹ️" };
const verdict = (now, before, good = "变好") => (before == null ? "" : now > before ? good : now < before ? (good === "变好" ? "变差" : "变好") : "持平");
const compare = (label, now, before) => `${label} **${fmtNum(now)}**${before == null ? "" : `（前一天 ${fmtNum(before)}，${verdict(now, before)}）`}`;

/** 来到网站 → 付费, counted over a list of visitors (see visitor-journeys.mjs). */
export function funnelSteps(visitors) {
  const count = (test) => visitors.filter(test).length;
  return [
    ["来到网站", visitors.length],
    ["留下来多看", count((v) => v.stayed || v.pageViews > 1 || v.openedGenerator || v.sawPricing || v.userId)],
    ["看了生成器或定价", count((v) => v.openedGenerator || v.sawPricing || v.userId)],
    ["注册", count((v) => v.userId)],
    ["生成", count((v) => v.generations > 0)],
    ["付费", count((v) => v.paid)],
  ];
}

/**
 * 「后台数据日报」, conclusions first: one sentence, the three things that matter, what to do
 * today, where visitors came from and where they dropped off. The raw numbers come last and
 * short; the detail lives in the data table. `day` and `prev` are collectDailyStats outputs,
 * `visitors` the last 7 days from collectVisitors and `dayNumber` the Beijing day reported on.
 */
export function buildDailyCard({ date, day, prev, siteUrl, growth, insights, users, prevUsers, visitors, backlinks, dayNumber, siteLabel = "预览站" }) {
  const p = prev ?? {};
  const sections = [];
  const signups = users ? users.newUsers : day.signups;
  const prevSignups = users ? prevUsers?.newUsers : prev && p.signups;

  const headline = day.trafficAvailable
    ? `这一天来了 **${fmtNum(day.visitors)}** 个访客${prev ? `（前一天 ${fmtNum(p.visitors)}，${verdict(day.visitors, p.visitors)}）` : ""}，注册 **${fmtNum(signups)}** 人，生成 **${fmtNum(day.jobs)}** 次，付费 **${fmtNum(day.paidUsers)}** 人。`
    : `这一天注册 **${fmtNum(signups)}** 人，生成 **${fmtNum(day.jobs)}** 次，付费 **${fmtNum(day.paidUsers)}** 人。`;
  sections.push(`${date}（北京时间 00:00–24:00）\n${headline}`);

  const top = (insights ?? []).slice(0, 3);
  if (top.length) {
    sections.push([`**最重要的 ${top.length} 件事**`, ...top.map((i, n) => `${n + 1}. ${MARK[i.level]} **${i.text}**\n　依据：${i.basis}`)].join("\n"));
    const actions = [...new Set(top.map((i) => i.action).filter(Boolean))];
    if (actions.length) sections.push([`**今天该做什么**`, ...actions.map((a, n) => `${n + 1}. ${a}`)].join("\n"));
  } else {
    sections.push(`**最重要的事**\n没有发现需要处理的问题。`);
  }

  if (prev) {
    sections.push([
      `**和前一天比**`,
      [day.trafficAvailable ? compare("访客", day.visitors, p.visitors) : "", compare("注册", signups, prevSignups), compare("生成", day.jobs, p.jobs), compare("付费人数", day.paidUsers, p.paidUsers)].filter(Boolean).join(" · "),
    ].join("\n"));
  }

  if (visitors) {
    const on = (n) => visitors.filter((v) => v.days?.includes(n));
    const thatDay = dayNumber == null ? visitors : on(dayNumber);
    const dayBefore = dayNumber == null ? null : on(dayNumber - 1);
    const tally = (list, key) => {
      const map = new Map();
      for (const v of list) { const k = key(v); if (k) map.set(k, (map.get(k) ?? 0) + 1); }
      return map;
    };
    const ranked = (map, max) => [...map].sort((x, y) => y[1] - x[1]).slice(0, max);
    const change = (now, before) => (before == null ? "" : now > before ? `，比前一天多 ${fmtNum(now - before)}` : now < before ? `，比前一天少 ${fmtNum(before - now)}` : "，和前一天一样");

    // 访客从哪来: every channel, with the day before and the 7-day total, then what each one sent.
    const dayChannels = tally(thatDay, (v) => v.channel);
    const prevChannels = dayBefore ? tally(dayBefore, (v) => v.channel) : null;
    const weekChannels = tally(visitors, (v) => v.channel);
    const lines = [`**访客从哪来**（这一天 ${fmtNum(thatDay.length)} 人${dayBefore ? change(thatDay.length, dayBefore.length) : ""}）`];
    for (const channel of CHANNEL_ORDER) {
      const now = dayChannels.get(channel) ?? 0;
      const week = weekChannels.get(channel) ?? 0;
      if (!now && !week && !(prevChannels?.get(channel))) continue;
      const list = thatDay.filter((v) => v.channel === channel);
      const signed = list.filter((v) => v.userId).length;
      const from = channel === "直接访问" ? "" : ranked(tally(list, (v) => v.source), 4).map(([label, total]) => `${mdSafe(label)} ${fmtNum(total)}`).join("、");
      lines.push(`- ${channelLabel(channel)}：**${fmtNum(now)}** 人${prevChannels ? change(now, prevChannels.get(channel) ?? 0) : ""}；近 7 天 ${fmtNum(week)} 人${signed ? `；其中注册 ${fmtNum(signed)} 人` : ""}${from ? `（${from}）` : ""}`);
    }
    const silent = CHANNEL_ORDER.filter((c) => !(weekChannels.get(c))).map(channelLabel);
    if (silent.length) lines.push(`近 7 天一个人都没带来的渠道：${silent.join("、")}`);
    sections.push(lines.join("\n"));

    // 访客看了什么: where they landed, where they are, what they opened.
    const detail = [`**访客看了什么**（这一天）`];
    const landings = ranked(tally(thatDay, (v) => v.landing), 5);
    if (landings.length) detail.push(`最先打开的页面：${landings.map(([label, total]) => `${mdSafe(label)} ${fmtNum(total)} 人`).join("、")}`);
    const countries = ranked(tally(thatDay, (v) => v.country), 5);
    if (countries.length) detail.push(`国家或地区：${countries.map(([label, total]) => `${mdSafe(label)} ${fmtNum(total)}`).join("、")}`);
    const devices = ranked(tally(thatDay, (v) => v.device), 3);
    if (devices.length) detail.push(`设备：${devices.map(([label, total]) => `${mdSafe(label)} ${fmtNum(total)}`).join("、")}`);
    if (thatDay.length) {
      const one = thatDay.filter((v) => !(v.stayed || v.pageViews > 1 || v.openedGenerator || v.sawPricing || v.userId)).length;
      detail.push(`只看一页就走 ${fmtNum(one)} 人（${pct(one, thatDay.length)}） · 打开生成器 ${fmtNum(thatDay.filter((v) => v.openedGenerator).length)} 人 · 看了定价 ${fmtNum(thatDay.filter((v) => v.sawPricing).length)} 人`);
      sections.push(detail.join("\n"));
    }

    // 外链: what is live, what is waiting, and which ones actually sent people.
    if (backlinks?.length) {
      const count = (progress) => backlinks.filter((b) => b.progress === progress).length;
      const sent = backlinks.filter((b) => b.visitors > 0).sort((x, y) => y.visitors - x.visitors);
      const liveSilent = backlinks.filter((b) => b.live && !b.visitors);
      sections.push([
        `**外链**（共 ${fmtNum(backlinks.length)} 个站）`,
        `已收录 ${fmtNum(count("已收录"))} · 已提交待审核 ${fmtNum(count("已提交待审核"))} · 等本人操作 ${fmtNum(count("等本人操作"))} · 待提交 ${fmtNum(count("待提交"))} · 被拒或失败 ${fmtNum(count("被拒或失败"))}`,
        sent.length
          ? `近 7 天带来访客的外链：${sent.slice(0, 8).map((b) => `${mdSafe(b.name)} ${fmtNum(b.visitors)} 人${b.signups ? `（注册 ${fmtNum(b.signups)}）` : ""}`).join("、")}`
          : "近 7 天还没有任何外链带来访客。",
        liveSilent.length ? `已经上线但没人点的：${liveSilent.slice(0, 6).map((b) => mdSafe(b.name)).join("、")}${liveSilent.length > 6 ? ` 等 ${fmtNum(liveSilent.length)} 个` : ""}` : "",
      ].filter(Boolean).join("\n"));
    }

    // 卡在哪一步: each step with how many of the step before made it.
    const steps = funnelSteps(visitors);
    let worst = null;
    for (let i = 1; i < steps.length; i += 1) {
      const before = steps[i - 1][1];
      const lost = before - steps[i][1];
      if (before >= 3 && lost > 0 && (!worst || lost / before > worst.lost / worst.before)) worst = { from: steps[i - 1][0], to: steps[i][0], before, lost, left: steps[i][1] };
    }
    sections.push([
      `**卡在哪一步**（近 7 天 ${fmtNum(visitors.length)} 个访客）`,
      ...steps.map(([label, total], i) => (i ? `${i}. ${label} **${fmtNum(total)}** 人，上一步的 ${pct(total, steps[i - 1][1])} 走到这里，流失 ${fmtNum(steps[i - 1][1] - total)} 人` : `0. ${label} **${fmtNum(total)}** 人`)),
      worst ? `掉得最多：「${worst.from}」到「${worst.to}」，${fmtNum(worst.before)} 人只剩 ${fmtNum(worst.left)} 人。` : "人数还太少，看不出卡在哪一步。",
    ].join("\n"));
  } else if (day.trafficAvailable && day.sources?.length) {
    sections.push(`**访客从哪来**\n${day.sources.map((s) => `${mdSafe(s.label)} ${fmtNum(s.total)}`).join("、")}`);
  }

  // The numbers behind it, kept short: the detail is in the data table.
  const numbers = [`**其余数字**`];
  if (day.trafficAvailable) numbers.push(`页面浏览 ${fmtNum(day.pageViews)} · 打开生成器 ${fmtNum(day.generatorOpens)} · 看定价 ${fmtNum(day.pricingViews)} · 发起支付 ${fmtNum(day.checkoutUsers)} 人`);
  else numbers.push("访问数据：线上还没有埋点表（analytics_events），先跳过");
  if (users) numbers.push(`累计用户 ${fmtNum(users.totalUsers)} · 近 7 天新增 ${fmtNum(users.week)}${users.prevWeek ? `（前 7 天 ${fmtNum(users.prevWeek)}）` : ""} · 生成过的 ${fmtNum(users.everGenerated)} 人 · 付过费的 ${fmtNum(users.everPaid)} 人`);
  else numbers.push(`新注册 ${fmtNum(day.signups)} · 累计用户 ${fmtNum(day.totalUsers)}`);
  numbers.push(`生成成功 ${fmtNum(day.completed)} · 失败 ${fmtNum(day.failed)} · 成功率 ${pct(day.completed, day.completed + day.failed)} · 消耗积分 ${fmtNum(day.creditsSpent)} · 购得积分 ${fmtNum(day.creditsBought)}`);
  if (growth?.available && (growth.aiCrawls || growth.searchCrawls)) numbers.push(`爬虫抓取：搜索引擎 ${fmtNum(growth.searchCrawls)} 次 · AI ${fmtNum(growth.aiCrawls)} 次`);
  if (day.stuck) numbers.push(`⚠️ 超过 30 分钟还没结束的任务 ${fmtNum(day.stuck)} 个`);
  if (day.blocked?.length) numbers.push(`被拦下没提交：${day.blocked.map((b) => `${mdSafe(b.label)} ${fmtNum(b.total)}`).join(" · ")}`);
  if (day.failureReasons?.length) numbers.push(`失败原因：${day.failureReasons.map((r) => `${mdSafe(r.label)} ${fmtNum(r.total)} 次`).join("；")}`);
  if (day.siteErrors) numbers.push(`页面/接口报错 ${fmtNum(day.siteErrors)} 次`);
  sections.push(numbers.join("\n"));

  const team = day.team;
  const teamLine = team && (team.pageViews || team.signups || team.jobs)
    ? `团队自己另有浏览 ${fmtNum(team.pageViews)} 次、注册 ${fmtNum(team.signups)} 个、生成 ${fmtNum(team.jobs)} 次，没有算进上面。`
    : "";
  sections.push(`<font color="grey">数据来自${siteLabel}数据库，只算团队以外的人（已剔除团队的 ${fmtNum(team?.browsers ?? 0)} 个浏览器和 ${fmtNum(team?.accounts ?? 0)} 个账号），按北京时间切天。${teamLine}每个访客的明细在数据表里。</font>${siteUrl ? `\n[打开后台看板](${siteUrl}/zh/admin/growth)` : ""}`);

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
