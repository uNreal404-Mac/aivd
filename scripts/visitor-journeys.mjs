/**
 * One record per visitor: how they arrived (channel, source, landing page), what they did
 * (pages, stayed, opened the generator, saw pricing) and how far they got (signed up,
 * generated, paid). The team's own browsers and accounts are left out.
 *
 * Feeds the 访客明细 and 渠道汇总 sheets (scripts/feishu-table-sync.mjs).
 */
import { NO_AUDIENCE, PUBLIC_EVENT, audienceParams } from "./internal-audience.mjs";
import { ACTED_SQL, CHANNELS, MEDIUM_LABELS, SUSPECTED_LABEL, channelOf, countryOf, isDirectoryHost, landingOf, languageOf, suspectedReason } from "./growth-stats.mjs";

const DAY = 24 * 3600;
const BEIJING = 8 * 3600;

/** What the team calls each channel. */
export const CHANNEL_LABELS = {
  搜索: "搜索（SEO）",
  "AI 引擎": "AI 搜索（GEO）",
  社媒: "社媒",
  广告: "广告",
  外链: "外链和导航站",
  直接访问: "直接访问",
};
export const channelLabel = (channel) => CHANNEL_LABELS[channel] ?? channel;

const sourceName = (value) => {
  const s = String(value ?? "").trim();
  return !s || s === "direct" || s === "(direct)" ? "直接访问" : s;
};
const chunk = (list, size = 80) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));

/** The furthest step a visitor reached, in the order the funnel reads. */
export function stageOf(v) {
  if (v.paid) return "6 已付费";
  if (v.generations > 0) return "5 已生成";
  if (v.userId) return "4 已注册";
  if (v.openedGenerator || v.sawPricing) return "3 看了生成器或定价";
  if (v.stayed || v.pageViews > 1) return "2 停留或多看了几页";
  return "1 只看了一页就走";
}

/**
 * Visitors with a page view in [from, to). `days` are the Beijing day numbers they were
 * active on, so a caller can cut the same list into 今天 / 近 7 天 / 近 30 天.
 */
export async function collectVisitors(query, from, to, audience = NO_AUDIENCE) {
  const rows = await query(`
    SELECT coalesce(anonymous_id, 'u:' || user_id) AS v,
      sum(event_name='page_view') AS pageViews,
      min(occurred_at) AS firstAt, max(occurred_at) AS lastAt,
      max(event_name='stayed_15s') AS stayed,
      max(event_name='generator_opened') AS openedGenerator,
      max(event_name='pricing_viewed') AS sawPricing,
      max(event_name='paywall_hit') AS hitPaywall,
      max(event_name='pricing_plan_clicked') AS clickedPlan,
      max(event_name='auth_modal_opened') AS hitAuthGate,
      max(event_name='checkout_abandoned') AS abandonedCheckout,
      sum(event_name='checkout_error') AS checkoutErrors,
      group_concat(DISTINCT CASE WHEN event_name='page_view' THEN json_extract(properties,'$.path') END) AS paths,
      count(DISTINCT CASE WHEN event_name='page_view' THEN json_extract(properties,'$.path') END) AS distinctPaths,
      max(CASE WHEN event_name='page_view' THEN json_extract(properties,'$.os') END) AS os,
      ${ACTED_SQL} AS acted,
      group_concat(DISTINCT cast((occurred_at + ${BEIJING}) / ${DAY} AS INTEGER)) AS days,
      max(user_id) AS userId
    FROM analytics_events
    WHERE occurred_at>=? AND occurred_at<? AND event_name NOT IN ('bot_crawl','admin_opened')
      AND coalesce(anonymous_id, user_id) IS NOT NULL AND ${PUBLIC_EVENT}
    GROUP BY v HAVING pageViews > 0
    ORDER BY lastAt DESC LIMIT 5000`, [from, to, ...audienceParams(audience)]);
  if (!rows.length) return [];

  // First page view ever of each visitor: the source that brought them, not a later return.
  const first = new Map();
  for (const ids of chunk(rows.map((r) => r.v))) {
    const found = await query(`WITH ranked AS (
        SELECT coalesce(anonymous_id, 'u:' || user_id) v, properties p, occurred_at t,
          row_number() OVER (PARTITION BY coalesce(anonymous_id, 'u:' || user_id) ORDER BY occurred_at, id) r
        FROM analytics_events
        WHERE event_name='page_view' AND coalesce(anonymous_id, 'u:' || user_id) IN (SELECT value FROM json_each(?)))
      SELECT v, t, json_extract(p,'$.source') source, json_extract(p,'$.utm_source') utmSource,
        json_extract(p,'$.utm_medium') utmMedium, json_extract(p,'$.utm_campaign') utmCampaign,
        json_extract(p,'$.path') path, json_extract(p,'$.country') country, json_extract(p,'$.device') device
      FROM ranked WHERE r=1`, [JSON.stringify(ids)]);
    for (const row of found) first.set(row.v, row);
  }

  // Accounts used in these browsers (a sign-in in any window counts), then what those accounts did.
  const account = new Map();
  for (const ids of chunk(rows.map((r) => r.v).filter((v) => !v.startsWith("u:")))) {
    const found = await query(`SELECT anonymous_id a, user_id u, min(occurred_at) t FROM analytics_events
      WHERE user_id IS NOT NULL AND anonymous_id IN (SELECT value FROM json_each(?)) GROUP BY a, u ORDER BY t`, [JSON.stringify(ids)]);
    for (const row of found) if (!account.has(row.a)) account.set(row.a, row.u);
  }
  const userOf = (r) => (r.v.startsWith("u:") ? r.v.slice(2) : account.get(r.v) ?? r.userId ?? null);
  const userIds = [...new Set(rows.map(userOf).filter(Boolean))];
  const users = new Map();
  for (const ids of chunk(userIds)) {
    const found = await query(`SELECT u.id, u.createdAt,
        (SELECT count(*) FROM videos v WHERE v.user_id=u.id) generations,
        (SELECT count(*) FROM credit_transactions c WHERE c.user_id=u.id AND c.trans_type IN ('ORDER_PAY','SUBSCRIPTION')) payments,
        (SELECT count(*) FROM analytics_events e WHERE e.user_id=u.id AND e.event_name='checkout_started') checkouts
      FROM user u WHERE u.id IN (SELECT value FROM json_each(?))`, [JSON.stringify(ids)]);
    for (const row of found) users.set(row.id, row);
  }

  return rows.map((r) => {
    const f = first.get(r.v) ?? {};
    const source = sourceName(f.utmSource || f.source);
    const userId = userOf(r);
    const user = users.get(userId);
    const paths = String(r.paths ?? "").split(",").filter(Boolean).map(landingOf);
    const visitor = {
      id: r.v,
      firstSeen: Number(f.t ?? r.firstAt),
      lastSeen: Number(r.lastAt),
      channel: channelOf({ source: f.source || f.utmSource, utmMedium: f.utmMedium }),
      source,
      medium: isDirectoryHost(f.source) ? "目录站" : f.utmMedium ? MEDIUM_LABELS[String(f.utmMedium).toLowerCase()] ?? String(f.utmMedium) : "",
      campaign: f.utmCampaign || "",
      landing: landingOf(f.path),
      language: languageOf(f.path),
      country: countryOf(f.country),
      device: f.device || "未知",
      pageViews: Number(r.pageViews),
      paths: [...new Set(paths)],
      days: String(r.days ?? "").split(",").filter(Boolean).map(Number),
      stayed: Boolean(r.stayed),
      openedGenerator: Boolean(r.openedGenerator),
      sawPricing: Boolean(r.sawPricing),
      hitPaywall: Boolean(r.hitPaywall),
      clickedPlan: Boolean(r.clickedPlan),
      hitAuthGate: Boolean(r.hitAuthGate),
      abandonedCheckout: Boolean(r.abandonedCheckout),
      checkoutErrors: Number(r.checkoutErrors ?? 0),
      userId: user ? userId : null,
      signedUpAt: user ? Number(user.createdAt) : null,
      generations: Number(user?.generations ?? 0),
      startedCheckout: Number(user?.checkouts ?? 0) > 0,
      paid: Number(user?.payments ?? 0) > 0,
    };
    // Probable bots and instant bounces, by the admin dashboard's rules (see suspectedReason).
    visitor.suspected = suspectedReason({
      channel: visitor.channel, os: r.os || "", device: visitor.device, pageViews: visitor.pageViews,
      distinctPaths: Number(r.distinctPaths ?? visitor.paths.length), stayed: visitor.stayed, acted: Boolean(r.acted),
      registered: Boolean(r.v.startsWith("u:") || account.has(r.v) || r.userId),
    });
    return { ...visitor, stage: stageOf(visitor) };
  });
}

const top = (list, key, n = 3) => {
  const counts = new Map();
  for (const item of list) counts.set(item[key], (counts.get(item[key]) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]))).slice(0, n).map(([label, total]) => `${label} ${total}`).join("；");
};

/**
 * One row per channel (every channel, also the empty ones), a row for visitors set aside as
 * probably not people, and a 合计 row: as on the admin dashboard, the channels and the total
 * count people only.
 */
export function channelSummary(visitors) {
  const row = (label, list) => ({
    channel: label,
    visitors: list.length,
    stayed: list.filter((v) => v.stayed || v.pageViews > 1).length,
    interested: list.filter((v) => v.openedGenerator || v.sawPricing).length,
    signups: list.filter((v) => v.userId).length,
    generated: list.filter((v) => v.generations > 0).length,
    paid: list.filter((v) => v.paid).length,
    sources: top(list, "source"),
    landings: top(list, "landing"),
    countries: top(list, "country"),
  });
  const real = visitors.filter((v) => !v.suspected);
  return [
    ...CHANNELS.map((c) => row(channelLabel(c), real.filter((v) => v.channel === c))),
    row(SUSPECTED_LABEL, visitors.filter((v) => v.suspected)),
    row("合计", real),
  ];
}

/** 今天 / 昨天 / 近 7 天 / 近 30 天, by the Beijing days a visitor was active on. */
export function periods(now) {
  const today = Math.floor((now + BEIJING) / DAY);
  return [
    { label: "今天", order: 1, from: today, to: today },
    { label: "昨天", order: 2, from: today - 1, to: today - 1 },
    { label: "近7天", order: 3, from: today - 6, to: today },
    { label: "近30天", order: 4, from: today - 29, to: today },
  ];
}
export const activeIn = (visitor, period) => visitor.days.some((d) => d >= period.from && d <= period.to);
