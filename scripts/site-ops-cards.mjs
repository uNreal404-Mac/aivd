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

const HOUR = 3600;
const BEIJING = 8 * HOUR;

export const FEATURE_LABELS = { video: "视频生成", image: "图片生成", audio: "音频生成" };

/** Ordered: the first match names the reason. */
export const REASONS = [
  { key: "user_credits", label: "用户积分不足", test: /insufficient credits\. required/i },
  { key: "provider_balance", label: "上游账户余额不足（需要充值 kie 等）", test: /balance|insufficient (?:account|fund|quota)|credits? (?:are |is )?(?:not enough|insufficient)|余额不足|quota exceeded/i },
  { key: "content", label: "内容审核未通过", test: /content|safety|nsfw|policy|moderation|sensitive|违规|审核/i },
  { key: "aspect", label: "画面比例不支持", test: /aspect[_ ]?ratio/i },
  { key: "timeout", label: "生成超时 / 卡住被回收", test: /time(?:d)?\s?out|timeout|stuck|reconcil|expired|超时/i },
  { key: "busy", label: "模型服务繁忙或限流", test: /overload|busy|rate.?limit|capacity|too many requests|\b429\b|\b503\b|\b502\b/i },
  { key: "input", label: "参考图 / 素材读取失败", test: /image.?url|download|fetch failed|invalid (?:url|image)|unsupported (?:image|file|format)|file size|too large/i },
  { key: "auth", label: "上游接口鉴权失败", test: /unauthori[sz]ed|forbidden|invalid api key|\b401\b|\b403\b/i },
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
  return [incident.kind, incident.feature, incident.where ?? "", incident.model ?? "", incident.reason.key].join("|");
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

/**
 * 「用户报错同步」. `seenRecently` holds group keys already announced in the last
 * hour; those are marked 持续中 so a broken model reads as one ongoing problem.
 */
export function buildErrorCard({ from, to, incidents, seenRecently = new Set(), maxGroups = 8, siteUrl }) {
  const groups = groupIncidents(incidents);
  const users = new Set(incidents.map((i) => i.userId || "guest"));
  const failedGens = incidents.filter((i) => i.kind === "generation").length;
  const pageErrors = incidents.length - failedGens;
  const serious = groups.some((g) => SERIOUS.has(g.reason.key));

  const head = [
    `${beijing(from)} – ${beijing(to, false)}（北京时间）`,
    `共 **${incidents.length}** 次，涉及 ${users.size} 位用户` +
      [failedGens ? `生成失败 ${failedGens}` : "", pageErrors ? `页面/接口报错 ${pageErrors}` : ""].filter(Boolean).map((s) => ` · ${s}`).join(""),
  ];
  if (serious) head.push("⚠️ 有上游账户余额或鉴权问题，所有用户都会受影响，请尽快处理");

  const lines = groups.slice(0, maxGroups).map((g) => {
    const title = [g.feature, g.where, g.model].filter(Boolean).map(mdSafe).join(" · ");
    const ongoing = seenRecently.has(g.key) ? "（持续中）" : "";
    const when = g.count > 1 ? `${beijing(g.first, false)}–${beijing(g.last, false)}` : beijing(g.last, false);
    const who = g.users.size > 1 ? `${g.users.size} 位用户` : shortUser([...g.users][0] === "guest" ? null : [...g.users][0]);
    return `**${title}**${ongoing}\n${g.reason.label} · **${g.count} 次** · ${who} · ${when}\n<font color="grey">${g.sample}</font>`;
  });
  if (groups.length > maxGroups) lines.push(`另有 ${groups.length - maxGroups} 类报错，次数较少`);

  return card(serious ? "用户报错同步 · 需要处理" : "用户报错同步", serious ? "red" : "orange", [
    head.join("\n"),
    lines.join("\n\n"),
    `<font color="grey">同类报错已合并；用户只显示编号，不含邮箱。${siteUrl ? `后台：${siteUrl}/zh/admin` : ""}</font>`,
  ]);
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
export function buildDailyCard({ date, day, prev, siteUrl }) {
  const p = prev ?? {};
  const sections = [];

  sections.push(`${date}（北京时间 00:00–24:00）`);

  const traffic = day.trafficAvailable
    ? [
        `访客 **${fmtNum(day.visitors)}** ${delta(day.visitors, prev && p.visitors)}`,
        `页面浏览 ${fmtNum(day.pageViews)} · 打开生成器 ${fmtNum(day.generatorOpens)} · 看定价 ${fmtNum(day.pricingViews)}`,
        day.sources?.length ? `来源：${day.sources.map((s) => `${mdSafe(s.label)} ${fmtNum(s.total)}`).join(" · ")}` : "",
      ]
    : ["访问数据：线上还没有埋点表（analytics_events），先跳过"];
  sections.push([`**访问**`, ...traffic].filter(Boolean).join("\n"));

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

  sections.push(`<font color="grey">数据来自预览站数据库，按北京时间切天；团队成员和超级账号的使用也算在内。${siteUrl ? `详见后台：${siteUrl}/zh/admin/analytics` : ""}</font>`);

  return card("后台数据日报", "blue", sections);
}

/** Failure reasons of a day's failed generations, merged by reason. */
export function failureReasons(rows, max = 5) {
  const byReason = new Map();
  for (const row of rows) {
    const reason = classifyError(row.error);
    const label = reason.key.startsWith("other:") ? `其他：${normalizeError(row.error) || "没有错误信息"}` : reason.label;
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
