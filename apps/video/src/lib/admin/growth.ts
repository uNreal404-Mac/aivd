import { analyticsDb } from "@/lib/analytics-events";
import { CHANNELS, CHANNEL_LABELS, channelOf } from "@/lib/admin/channels";
import { growthInsights } from "@/lib/admin/growth-insights";
import { normalizeCountry } from "@/lib/visitor-country";
import { getInternalAudience } from "@/lib/admin/internal-audience";
import { isProbePath } from "@/lib/crawler-telemetry";

type EventRow = { id: number; name: string; anonymousId: string | null; userId: string | null; properties: string; occurredAt: number };
type FirstRow = { anonymousId: string; properties: string; occurredAt: number };
type UserRow = { id: string; createdAt: number };
type PaymentRow = { userId: string; orderNo: string; createdAt: number };
type VideoRow = { userId: string; createdAt: number };
type UserLink = { userId: string; anonymousId: string };
type Properties = { path?: string; source?: string; utm_source?: string; utm_medium?: string; utm_campaign?: string; country?: string; device?: string; browser?: string; os?: string; lang?: string; product_id?: string; placement?: string; reason?: string };

// Beijing days, the same as /admin/analytics and the Feishu reports, so the pages agree with each other.
export const GROWTH_TIME_ZONE = "Asia/Shanghai";
const localDay = new Intl.DateTimeFormat("en-US", { timeZone: GROWTH_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" });
const dayKey = (time: number) => {
  const parts = Object.fromEntries(localDay.formatToParts(new Date(time * 1000)).map(part => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
};
const visitorKey = (row: EventRow) => row.anonymousId || (row.userId ? `user:${row.userId}` : null);
const isAdminPath = (path: string) => /\/(?:admin(?:\/|$|-login))/.test(path);
const isPricing = (path: string) => /\/(?:pricing|credits)\/?$/.test(path);
const isLogin = (path: string) => /\/(?:login|register)\/?$/.test(path);
const isStudio = (path: string) => /\/(?:ai\/(?:video|image|audio)|creative-space|video|image|audio|text-to-video|reference-to-video)(?:\/|$)/.test(path);
const isAiSource = (source: string) =>
  /^(?:chatgpt|perplexity|claude|gemini|copilot|grok|deepseek|kimi)$/i.test(source) ||
  /(?:^|\.)(?:chatgpt\.com|chat\.openai\.com|perplexity\.ai|claude\.ai|gemini\.google\.com|copilot\.microsoft\.com|grok\.com|deepseek\.com|kimi\.com|kimi\.moonshot\.cn)$/i.test(source);
const isSearchSource = (source: string) =>
  /^(?:google|bing|yahoo|duckduckgo|baidu|yandex)$/i.test(source) ||
  /^(?:www\.)?google\.[a-z.]+$/i.test(source) ||
  /(?:^|\.)(?:bing|yahoo|duckduckgo|baidu|yandex)\./i.test(source) ||
  isAiSource(source);

function props(value: string): Properties {
  try { return JSON.parse(value) as Properties; } catch { return {}; }
}

async function all<T>(query: string, ...bindings: Array<string | number>): Promise<T[]> {
  return (await analyticsDb().prepare(query).bind(...bindings).all()).results as T[];
}

const DAY_SECONDS = 86400;
const BEIJING_OFFSET = 8 * 3600;
const beijingDay = (unixSeconds: number) => Math.floor((unixSeconds + BEIJING_OFFSET) / DAY_SECONDS);
const beijingDayLabel = (dayNumber: number) => new Date(dayNumber * DAY_SECONDS * 1000).toISOString().slice(0, 10);

/**
 * 用户增长: new and total sign-ups per Beijing day, and how many of them generated,
 * came back on a later day, or paid. `users` / `generations` / `payers` already have the
 * team's own accounts removed.
 */
export function summarizeUserGrowth({ users, generations, payers, visitorsByDay, now, days }: {
  users: Array<{ id: string; createdAt: number }>;
  generations: Array<{ userId: string; firstAt: number; lastAt: number }>;
  payers: string[];
  visitorsByDay: Map<string, number>;
  now: number;
  days: number;
}) {
  const today = beijingDay(now);
  const signupDay = new Map(users.map(user => [user.id, beijingDay(Number(user.createdAt))]));
  const generated = new Map(generations.filter(row => signupDay.has(row.userId)).map(row => [row.userId, row]));
  const paid = new Set(payers.filter(id => signupDay.has(id)));
  const newOn = (from: number, to: number) => users.filter(user => { const d = signupDay.get(user.id)!; return d >= from && d <= to; });
  const daily = Array.from({ length: days }, (_, index) => {
    const day = today - index;
    const fresh = newOn(day, day);
    const label = beijingDayLabel(day);
    const visitors = visitorsByDay.get(label) ?? 0;
    return {
      day: label,
      newUsers: fresh.length,
      totalUsers: users.filter(user => signupDay.get(user.id)! <= day).length,
      visitors,
      generated: fresh.filter(user => generated.has(user.id)).length,
      paid: fresh.filter(user => paid.has(user.id)).length,
    };
  });
  return {
    today: newOn(today, today).length,
    yesterday: newOn(today - 1, today - 1).length,
    last7: newOn(today - 6, today).length,
    previous7: newOn(today - 13, today - 7).length,
    total: users.length,
    everGenerated: generated.size,
    returned: [...generated.values()].filter(row => beijingDay(Number(row.lastAt)) > signupDay.get(row.userId)!).length,
    everPaid: paid.size,
    daily,
  };
}

type VisitorInput = {
  id: string; source: string; medium: string; campaign: string; landing: string; country: string; device: string;
  firstSeen: number; lastSeen: number; paths: string[]; stayed: boolean; openedGenerator: boolean; sawPricing: boolean;
  registered: boolean; generated: boolean; paid: boolean;
  /** When each page in `paths` was opened, the events seen, and what the browser said about itself. Absent in older callers. */
  pageTimes?: number[]; events?: string[]; browser?: string; os?: string; language?: string;
};

/** What a visitor did besides opening pages, in the order shown. */
export const VISITOR_ACTIONS: Array<[event: string, label: string]> = [
  ["generator_opened", "打开生成器"], ["model_selected", "选了模型"], ["preview_opened", "点了示例视频"], ["paywall_hit", "积分不足被拦"],
  ["pricing_viewed", "看了定价"], ["pricing_plan_clicked", "点了套餐"], ["auth_modal_opened", "弹出登录框"],
  ["checkout_abandoned", "支付中途返回"], ["checkout_error", "支付报错"], ["result_downloaded", "下载了结果"], ["canvas_saved", "保存了画布"], ["creation_shared", "分享了作品"],
];
const SESSION_GAP = 30 * 60;
const SITE_LANGUAGES: Record<string, string> = { zh: "中文", en: "英文", ja: "日文", ko: "韩文", es: "西班牙文", fr: "法文", de: "德文", pt: "葡萄牙文", ru: "俄文" };
/** Which language version of the site a path belongs to; paths without a language prefix are the default (English) pages. */
export function siteLanguage(path: string) {
  const prefix = /^\/([a-z]{2})(?:\/|$)/.exec(path)?.[1];
  return prefix && SITE_LANGUAGES[prefix] ? SITE_LANGUAGES[prefix] : "英文";
}

/** The steps of the funnel, in order. A visitor's stage is the furthest one reached. */
export const VISITOR_STAGES = ["只看了一页就走", "停留或多看了几页", "看了生成器或定价", "已注册", "已生成", "已付费"] as const;

/** The channel-table row for visitors set aside as probably not people. */
export const SUSPECTED_LABEL = "疑似自动或秒退";

/**
 * Events a page sends by itself as it loads (or after sitting open), so a script that only opens
 * the page sends them too. Anything else (picking a model, opening a sample, clicking a plan …)
 * needs a person.
 */
const PASSIVE_EVENTS = new Set(["page_view", "stayed_15s", "generator_opened", "pricing_viewed"]);

/**
 * Why a visitor is probably not a prospect, or "" when they look real. Never flags anyone who
 * signed up or did something on a page. Two patterns seen on aivd.ai:
 * desktop Linux Chrome opening one or two pages (agents, SEO checkers, headless renderers: real
 * Linux desktops are a few percent of people, here they were every "Google" visitor), and direct
 * visits that open one page and leave within 15 seconds (an evening burst of ~100 such visits,
 * one sitemap page every couple of minutes, each with a fresh browser id).
 * Opening the generator or the pricing page is not enough to count as real: the burst landed on
 * /ai/video, /pricing, /audio … too, and those pages send generator_opened / pricing_viewed on load.
 */
export function suspectedReason(visitor: Pick<VisitorInput, "source" | "medium" | "device" | "os" | "paths" | "stayed" | "registered" | "events">) {
  if (visitor.registered) return "";
  if ((visitor.events ?? []).some(event => !PASSIVE_EVENTS.has(event))) return "";
  if (visitor.os === "Linux" && visitor.device === "桌面" && visitor.paths.length <= 2) return "Linux 桌面浏览器只看一两页";
  if (channelOf(visitor.source, visitor.medium) === "直接访问" && new Set(visitor.paths).size === 1 && !visitor.stayed) return "直接访问只看一页、不到 15 秒";
  return "";
}

export function summarizeVisitor(visitor: VisitorInput) {
  const distinct = [...new Set(visitor.paths)];
  const stage = visitor.paid ? 5 : visitor.generated ? 4 : visitor.registered ? 3
    : visitor.openedGenerator || visitor.sawPricing ? 2 : visitor.stayed || visitor.paths.length > 1 ? 1 : 0;
  const channel = channelOf(visitor.source, visitor.medium);
  const times = visitor.pageTimes ?? [];
  // Time between pages opened in one sitting; the last page of a sitting has no end, so this is a lower bound.
  let activeSeconds = 0;
  for (let i = 1; i < times.length; i++) if (times[i] - times[i - 1] <= SESSION_GAP) activeSeconds += Math.max(0, times[i] - times[i - 1]);
  if (visitor.stayed) activeSeconds = Math.max(activeSeconds, 15);
  const visitDays = new Set(times.map(beijingDay)).size || 1;
  const seen = new Set(visitor.events ?? []);
  return {
    ...visitor, channel, channelLabel: CHANNEL_LABELS[channel], pageViews: visitor.paths.length, distinctPaths: distinct, stage, stageLabel: VISITOR_STAGES[stage],
    activeSeconds, visitDays,
    // A returning visitor first came on an earlier Beijing day than the one they were last seen on.
    returning: beijingDay(visitor.firstSeen) < beijingDay(visitor.lastSeen),
    exitPage: visitor.paths.at(-1) ?? visitor.landing,
    siteLanguage: siteLanguage(visitor.landing),
    actions: VISITOR_ACTIONS.filter(([event]) => seen.has(event)).map(([, label]) => label),
    browser: visitor.browser || "", os: visitor.os || "", language: visitor.language || "",
    suspected: suspectedReason(visitor),
  };
}
export type VisitorRecord = ReturnType<typeof summarizeVisitor>;
/** How many visitors the admin list carries; the filters work within these. */
export const RECENT_VISITOR_LIMIT = 300;

/** One row per channel (the empty ones too) and a 合计 row: visitors and how many reached each step. */
export function channelFunnel(visitors: VisitorRecord[]) {
  const row = (label: string, list: VisitorRecord[]) => {
    const sources = new Map<string, number>();
    for (const visitor of list) sources.set(visitor.source, (sources.get(visitor.source) || 0) + 1);
    return {
      label, visitors: list.length,
      engaged: list.filter(v => v.stage >= 1).length, interested: list.filter(v => v.openedGenerator || v.sawPricing || v.stage >= 3).length,
      registered: list.filter(v => v.registered).length, generated: list.filter(v => v.generated).length, paid: list.filter(v => v.paid).length,
      topSources: [...sources].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name, total]) => `${name} ${total}`).join("、"),
    };
  };
  // Probable bots and instant bounces get their own row, so the channels and the total count people.
  const real = visitors.filter(v => !v.suspected);
  const suspected = visitors.filter(v => v.suspected);
  return [
    ...CHANNELS.map(channel => row(CHANNEL_LABELS[channel], real.filter(v => v.channel === channel))),
    ...(suspected.length ? [row(SUSPECTED_LABEL, suspected)] : []),
    row("合计", real),
  ];
}

/** Every outside source (anything but a direct visit): what the backlinks, posts and search results actually sent. */
export function referralSources(visitors: VisitorRecord[]) {
  const map = new Map<string, { source: string; channel: string; campaign: string; visitors: number; registered: number; generated: number; paid: number; lastSeen: number }>();
  for (const visitor of visitors) {
    if (visitor.channel === "直接访问") continue;
    const item = map.get(visitor.source) || { source: visitor.source, channel: visitor.channelLabel, campaign: visitor.campaign, visitors: 0, registered: 0, generated: 0, paid: 0, lastSeen: 0 };
    item.visitors++; if (visitor.registered) item.registered++; if (visitor.generated) item.generated++; if (visitor.paid) item.paid++;
    item.lastSeen = Math.max(item.lastSeen, visitor.lastSeen);
    map.set(visitor.source, item);
  }
  return [...map.values()].sort((a, b) => b.visitors - a.visitors || a.source.localeCompare(b.source));
}

/** 访客 → 停留 → 看了生成器或定价 → 注册 → 生成 → 付费, each step with how many were lost since the one before. */
export function dropOffFunnel(visitors: VisitorRecord[]) {
  const steps = [
    ["来到网站", visitors.length],
    ["停留或多看了几页", visitors.filter(v => v.stage >= 1).length],
    ["看了生成器或定价", visitors.filter(v => v.openedGenerator || v.sawPricing || v.stage >= 3).length],
    ["注册", visitors.filter(v => v.registered).length],
    ["生成过", visitors.filter(v => v.generated).length],
    ["付费", visitors.filter(v => v.paid).length],
  ] as const;
  return steps.map(([label, count], index) => {
    const previous = index ? steps[index - 1][1] : count;
    return { label, count, lost: Math.max(0, previous - count), previous, total: visitors.length };
  });
}

/** Where a buy button sits, as the pricing_plan_clicked `placement` property names it. Clicks recorded before it existed have none. */
export const PLACEMENT_LABELS: Record<string, string> = {
  pricing_card: "定价卡片", closing_cta: "页尾「年付 Pro」按钮", credits_modal: "积分不足弹窗", dark_pricing: "旧版定价区 / 升级弹窗", "": "未标记位置（旧埋点）",
};

export type PricingEntryRow = { path: string; placement: string; placementLabel: string; viewers: number; visitors: number; clicks: number; checkout: number; paid: number; products: string };

/**
 * 定价页 / 购买按钮归因: for each page and button people clicked 购买 on, how many clicked, how many of
 * them went on to start a Stripe checkout and how many have a confirmed order (credit_transactions
 * ORDER_PAY / SUBSCRIPTION) in the period. A click is joined to an account by the event's own user id or
 * by the account the browser signed in to. Someone who clicked on two buttons counts under both.
 */
export function pricingEntryAttribution({ clicks, viewersByPath, userOf, checkoutUsers, paidUsers }: {
  clicks: Array<{ visitor: string; path: string; placement: string; productId: string }>;
  viewersByPath: Map<string, number>;
  userOf: (visitor: string) => string | null;
  checkoutUsers: Set<string>;
  paidUsers: Set<string>;
}): PricingEntryRow[] {
  const groups = new Map<string, { path: string; placement: string; visitors: Set<string>; clicks: number; products: Map<string, number> }>();
  for (const click of clicks) {
    const key = `${click.path}\u0000${click.placement}`;
    const group = groups.get(key) || { path: click.path, placement: click.placement, visitors: new Set<string>(), clicks: 0, products: new Map<string, number>() };
    group.visitors.add(click.visitor); group.clicks++;
    group.products.set(click.productId, (group.products.get(click.productId) || 0) + 1);
    groups.set(key, group);
  }
  return [...groups.values()].map(group => {
    const users = [...group.visitors].map(userOf);
    return {
      path: group.path, placement: group.placement, placementLabel: PLACEMENT_LABELS[group.placement] ?? group.placement,
      viewers: viewersByPath.get(group.path) ?? 0, visitors: group.visitors.size, clicks: group.clicks,
      checkout: users.filter(user => user && checkoutUsers.has(user)).length,
      paid: users.filter(user => user && paidUsers.has(user)).length,
      products: [...group.products].sort((a, b) => b[1] - a[1]).map(([id, n]) => `${id} ${n}`).join("、"),
    };
  }).sort((a, b) => b.paid - a.paid || b.checkout - a.checkout || b.visitors - a.visitors || a.path.localeCompare(b.path));
}

export async function getGrowthData(days: number) {
  // Whole Beijing days ending today, so the first row of the table is never a partial day.
  const now = Math.floor(Date.now() / 1000);
  const since = Math.floor((now + 8 * 3600) / 86400) * 86400 - 8 * 3600 - (days - 1) * 86400;
  const internal = await getInternalAudience();
  const internalUsers = new Set(internal.users);
  const [everyUser, firstGenerations, everyPayer] = await Promise.all([
    all<UserRow>("SELECT id,createdAt FROM user"),
    all<{ userId: string; firstAt: number; lastAt: number }>("SELECT user_id userId,min(created_at) firstAt,max(created_at) lastAt FROM videos GROUP BY user_id"),
    all<{ userId: string }>("SELECT DISTINCT user_id userId FROM credit_transactions WHERE trans_type IN ('ORDER_PAY','SUBSCRIPTION')"),
  ]);
  const [events, firstRows, links, allUsers, allPayments, allPaidVideos, botPathRows] = await Promise.all([
    all<EventRow>("SELECT id,event_name name,anonymous_id anonymousId,user_id userId,properties,occurred_at occurredAt FROM analytics_events WHERE occurred_at>=? AND event_name NOT IN ('bot_crawl','generation_diagnostic') ORDER BY occurred_at,id", since),
    all<FirstRow>(`WITH active AS (SELECT DISTINCT anonymous_id FROM analytics_events WHERE occurred_at>=? AND anonymous_id IS NOT NULL),
      ranked AS (SELECT e.anonymous_id anonymousId,e.properties,e.occurred_at occurredAt,
      row_number() OVER (PARTITION BY e.anonymous_id ORDER BY e.occurred_at,e.id) rank
      FROM analytics_events e JOIN active a ON a.anonymous_id=e.anonymous_id WHERE e.event_name='page_view')
      SELECT anonymousId,properties,occurredAt FROM ranked WHERE rank=1`, since),
    all<UserLink>("SELECT user_id userId,anonymous_id anonymousId FROM analytics_events WHERE user_id IS NOT NULL AND anonymous_id IS NOT NULL GROUP BY user_id,anonymous_id ORDER BY MIN(occurred_at)"),
    all<UserRow>("SELECT id,createdAt FROM user WHERE createdAt>=?", since),
    all<PaymentRow>("SELECT c.user_id userId,coalesce(c.order_no,c.trans_no) orderNo,c.created_at createdAt FROM credit_transactions c WHERE c.trans_type IN ('ORDER_PAY','SUBSCRIPTION') AND c.created_at>=?", since),
    all<VideoRow>("SELECT v.user_id userId,v.created_at createdAt FROM videos v WHERE v.media_type='video' AND v.status='COMPLETED' AND v.credits_used>0 AND v.created_at>=?", since),
    // Grouped by path as well, so probes (/.env, /wp-login.php …) sent under a crawler's name can be dropped.
    all<{ bot: string; path: string | null; hits: number; lastSeen: number }>(
      `SELECT coalesce(nullif(json_extract(properties,'$.bot'),''), anonymous_id, 'unknown') bot,
        json_extract(properties,'$.path') path,
        count(*) hits,
        max(occurred_at) lastSeen
      FROM analytics_events
      WHERE event_name='bot_crawl' AND occurred_at>=?
        AND coalesce(json_extract(properties,'$.trust'),'') <> 'fake'
      GROUP BY bot, path`,
      since,
    ),
  ]);
  const users = allUsers.filter(row => !internalUsers.has(row.id));
  const payments = allPayments.filter(row => !internalUsers.has(row.userId));
  const paidVideos = allPaidVideos.filter(row => !internalUsers.has(row.userId));

  const adminIds = new Set(internal.browsers);
  const first = new Map(firstRows.map(row => [row.anonymousId, { ...props(row.properties), occurredAt: row.occurredAt }]));
  const observedCountry = new Map<string, string>();
  for (const row of events) {
    const country = normalizeCountry(props(row.properties).country);
    if (row.anonymousId && country && !observedCountry.has(row.anonymousId)) observedCountry.set(row.anonymousId, country);
  }
  const userVisitor = new Map<string, string>();
  for (const row of links) if (!userVisitor.has(row.userId)) userVisitor.set(row.userId, row.anonymousId);

  type Visit = { id: string; source: string; medium: string; campaign: string; landing: string; country: string; device: string; firstAt: number; originalAt: number; pages: Array<{ path: string; at: number }>; events: Set<string>; browser: string; os: string; lang: string };
  const visits = new Map<string, Visit>();
  const publicEvents = events.filter(row => {
    const key = visitorKey(row);
    return !(key && adminIds.has(key)) && !(row.userId && internalUsers.has(row.userId));
  });
  for (const row of publicEvents) {
    const key = visitorKey(row);
    if (!key) continue;
    const p = props(row.properties);
    if (row.name === "page_view" && isAdminPath(p.path || "")) continue;
    const touch = row.anonymousId ? first.get(row.anonymousId) : undefined;
    let visit = visits.get(key);
    if (!visit) {
      visit = { id: key, source: touch?.utm_source || touch?.source || p.utm_source || p.source || "来源未知",
        medium: touch?.utm_medium || "", campaign: touch?.utm_campaign || "",
        landing: touch?.path || (row.name === "page_view" ? p.path : undefined) || "路径未知",
        country: normalizeCountry(touch?.country) || (row.anonymousId && observedCountry.get(row.anonymousId)) || normalizeCountry(p.country) || "未知", device: touch?.device || p.device || "未知",
        firstAt: row.occurredAt, originalAt: touch?.occurredAt || row.occurredAt, pages: [], events: new Set(), browser: "", os: "", lang: "" };
      visits.set(key, visit);
    }
    // Recorded on every event since this was added, so take the first one that has it.
    visit.browser ||= p.browser || ""; visit.os ||= p.os || ""; visit.lang ||= p.lang || "";
    visit.events.add(row.name);
    if (row.name === "page_view") visit.pages.push({ path: p.path || "路径未知", at: row.occurredAt });
  }

  const activity = [...visits.values()].filter(visit => visit.pages.length > 0);
  for (const visit of activity) visit.firstAt = visit.pages[0].at;
  const firstMinute = new Map<number, number>();
  for (const visit of activity) {
    if (visit.originalAt < since) continue;
    const minute = Math.floor(visit.originalAt / 60);
    firstMinute.set(minute, (firstMinute.get(minute) || 0) + 1);
  }
  const rollup = <T extends { label: string; visitors: Set<string>; pageviews: number }>(key: (v: Visit) => string) => {
    const map = new Map<string, T>();
    for (const visit of activity) {
      const label = key(visit);
      const item = map.get(label) || { label, visitors: new Set<string>(), pageviews: 0 } as T;
      item.visitors.add(visit.id); item.pageviews += visit.pages.length; map.set(label, item);
    }
    return [...map.values()].map(item => ({ label: item.label, visitors: item.visitors.size, pageviews: item.pageviews })).sort((a,b) => b.visitors-a.visitors || a.label.localeCompare(b.label));
  };
  const daily = new Map<string, { day: string; visitors: Set<string>; pageviews: number; signups: number; previews: number; checkouts: number; payments: number; paidVideos: number }>();
  const getDay = (day: string) => {
    let entry = daily.get(day);
    if (!entry) { entry = { day, visitors: new Set(), pageviews: 0, signups: 0, previews: 0, checkouts: 0, payments: 0, paidVideos: 0 }; daily.set(day, entry); }
    return entry;
  };
  for (const visit of activity) for (const page of visit.pages) {
    const entry = getDay(dayKey(page.at)); entry.visitors.add(visit.id); entry.pageviews++;
  }
  const countEvents = (name: string, field: "previews" | "checkouts") => {
    for (const row of publicEvents) if (row.name === name && visitorKey(row)) getDay(dayKey(row.occurredAt))[field]++;
  };
  countEvents("preview_opened", "previews"); countEvents("checkout_started", "checkouts");
  for (const user of users) getDay(dayKey(user.createdAt)).signups++;
  const orderKeys = new Set<string>();
  for (const payment of payments) {
    if (orderKeys.has(payment.orderNo)) continue;
    orderKeys.add(payment.orderNo); getDay(dayKey(payment.createdAt)).payments++;
  }
  for (const video of paidVideos) getDay(dayKey(video.createdAt)).paidVideos++;

  const payerIds = new Set(payments.map(row => row.userId));
  const attribution = new Map<string, { label: string; signups: number; paying: number }>();
  const landingAttribution = new Map<string, { label: string; signups: number; paying: number }>();
  const addAttribution = (map: typeof attribution, label: string, paid: boolean) => {
    const item = map.get(label) || { label, signups: 0, paying: 0 };
    item.signups++; if (paid) item.paying++; map.set(label, item);
  };
  for (const user of users) {
    const touch = first.get(userVisitor.get(user.id) || "");
    addAttribution(attribution, touch?.utm_source || touch?.source || "来源未知", payerIds.has(user.id));
    addAttribution(landingAttribution, touch?.path || "路径未知", payerIds.has(user.id));
  }
  const quality = new Map<string, { label: string; visitors: number; bursts: number; twoPages: number; stayed15s: number; enteredGenerator: number; sawLogin: number; reachedStudio: number }>();
  for (const visit of activity) {
    const item = quality.get(visit.source) || { label: visit.source, visitors: 0, bursts: 0, twoPages: 0, stayed15s: 0, enteredGenerator: 0, sawLogin: 0, reachedStudio: 0 };
    item.visitors++;
    if (visit.originalAt >= since && (firstMinute.get(Math.floor(visit.originalAt / 60)) || 0) >= 6) item.bursts++;
    if (new Set(visit.pages.map(page => page.path)).size >= 2) item.twoPages++;
    if (visit.events.has("stayed_15s")) item.stayed15s++;
    if (visit.events.has("generator_opened")) item.enteredGenerator++;
    if (visit.pages.some(page => isLogin(page.path))) item.sawLogin++;
    if (visit.pages.some(page => isStudio(page.path))) item.reachedStudio++;
    quality.set(visit.source, item);
  }
  const funnel = [
    { label: "浏览任意页面", count: activity.length },
    { label: "浏览价格页", count: activity.filter(v => v.pages.some(p => isPricing(p.path))).length },
    { label: "浏览登录或注册页", count: activity.filter(v => v.pages.some(p => isLogin(p.path))).length },
    { label: "进入生成器", count: activity.filter(v => v.pages.some(p => isStudio(p.path))).length },
  ];
  const searchVisits = new Map<string, { source: string; country: string; device: string; pages: Array<{ path: string; at: number }> }>();
  for (const row of events) {
    if (row.name !== "page_view" || !row.anonymousId) continue;
    const touch = first.get(row.anonymousId);
    const source = touch?.utm_source || touch?.source || "来源未知";
    if (!isSearchSource(source)) continue;
    const p = props(row.properties);
    const visit = searchVisits.get(row.anonymousId) || { source, country: normalizeCountry(touch?.country) || observedCountry.get(row.anonymousId) || normalizeCountry(p.country) || "未知", device: touch?.device || p.device || "未知", pages: [] };
    visit.pages.push({ path: p.path || "路径未知", at: row.occurredAt });
    searchVisits.set(row.anonymousId, visit);
  }
  const journeys = [...searchVisits].sort((a,b) => b[1].pages[0].at-a[1].pages[0].at).slice(0, 50).map(([id,v]) => {
    const landed = v.pages[0].at;
    return { source: v.source, country: v.country, device: v.device, landed, adminBrowser: adminIds.has(id),
      pages: v.pages.length, observedSeconds: v.pages.length > 1 ? v.pages.at(-1)!.at-landed : 0,
      journey: v.pages.map(p => `${p.path} +${Math.max(0,p.at-landed)}秒`).join(" → ") };
  });
  const aiSources = rollup(v => v.source).filter(row => isAiSource(row.label));
  const botMap = new Map<string, { bot: string; hits: number; paths: Set<string>; lastSeen: number }>();
  for (const row of botPathRows) {
    if (isProbePath(row.path || "")) continue;
    const item = botMap.get(row.bot) || { bot: row.bot, hits: 0, paths: new Set<string>(), lastSeen: 0 };
    item.hits += Number(row.hits); item.paths.add(row.path || ""); item.lastSeen = Math.max(item.lastSeen, Number(row.lastSeen));
    botMap.set(row.bot, item);
  }
  const botCrawls = [...botMap.values()].map(row => ({ bot: row.bot, hits: row.hits, uniquePaths: row.paths.size, lastSeen: row.lastSeen })).sort((a,b) => b.hits-a.hits);
  // Per visitor: channel and how far they got, for the channel funnel, the drop-off funnel and the visitor list.
  const publicUserIds = new Set(everyUser.filter(row => !internalUsers.has(row.id)).map(row => row.id));
  const generatedIds = new Set(firstGenerations.map(row => row.userId));
  const payerIdsEver = new Set(everyPayer.map(row => row.userId));
  const browserUser = new Map<string, string>();
  for (const row of links) if (!browserUser.has(row.anonymousId)) browserUser.set(row.anonymousId, row.userId);
  const visitorRecords = activity.map(visit => {
    const linked = visit.id.startsWith("user:") ? visit.id.slice(5) : browserUser.get(visit.id);
    const userId = linked && publicUserIds.has(linked) ? linked : null;
    return summarizeVisitor({
      id: visit.id, source: visit.source, medium: visit.medium, campaign: visit.campaign, landing: visit.landing,
      country: visit.country, device: visit.device, firstSeen: visit.originalAt, lastSeen: visit.pages.at(-1)!.at,
      paths: visit.pages.map(page => page.path), pageTimes: visit.pages.map(page => page.at), events: [...visit.events],
      browser: visit.browser, os: visit.os, language: visit.lang, stayed: visit.events.has("stayed_15s"),
      openedGenerator: visit.events.has("generator_opened") || visit.pages.some(page => isStudio(page.path)),
      sawPricing: visit.events.has("pricing_viewed") || visit.pages.some(page => isPricing(page.path)),
      registered: Boolean(userId), generated: Boolean(userId && generatedIds.has(userId)), paid: Boolean(userId && payerIdsEver.has(userId)),
    });
  });
  // 用户增长's 访客 and 访客→注册 count people, like the channel table: probable bots and instant bounces left out.
  const peopleByDay = new Map<string, number>();
  for (const visitor of visitorRecords) {
    if (visitor.suspected) continue;
    for (const day of new Set((visitor.pageTimes ?? []).map(dayKey))) peopleByDay.set(day, (peopleByDay.get(day) || 0) + 1);
  }
  const userGrowth = summarizeUserGrowth({
    users: everyUser.filter(row => !internalUsers.has(row.id)),
    generations: firstGenerations.filter(row => !internalUsers.has(row.userId)),
    payers: everyPayer.filter(row => !internalUsers.has(row.userId)).map(row => row.userId),
    visitorsByDay: peopleByDay,
    now, days,
  });
  const sortedDaily = [...daily.values()].sort((a,b) => b.day.localeCompare(a.day)).map(row => ({ ...row, visitors: row.visitors.size }));
  const uniqueEventVisitors = (eventName: string, matches?: (row: EventRow) => boolean) => {
    const set = new Set<string>();
    for (const row of publicEvents) {
      if (row.name !== eventName || (matches && !matches(row))) continue;
      const key = visitorKey(row);
      if (key) set.add(key);
    }
    return set.size;
  };
  const clicksByProductMap = new Map<string, { productId: string; clicks: number; visitors: Set<string> }>();
  let checkoutErrors = 0;
  for (const row of publicEvents) {
    if (row.name === "checkout_error") checkoutErrors++;
    if (row.name !== "pricing_plan_clicked") continue;
    const p = props(row.properties);
    const productId = p.product_id || "未知档位";
    const entry = clicksByProductMap.get(productId) || { productId, clicks: 0, visitors: new Set<string>() };
    entry.clicks++;
    const key = visitorKey(row);
    if (key) entry.visitors.add(key);
    clicksByProductMap.set(productId, entry);
  }
  const pricingFunnel = {
    paywallHits: uniqueEventVisitors("paywall_hit"),
    // People only, so the 「看了定价没人点」 insight is not set off by a script opening /pricing.
    pricingViewed: visitorRecords.filter(v => v.sawPricing && !v.suspected).length,
    planClicks: uniqueEventVisitors("pricing_plan_clicked"),
    authGates: uniqueEventVisitors("auth_modal_opened", row => {
      const event = props(row.properties);
      return event.reason === "pricing_cta" || Boolean(event.product_id);
    }),
    checkoutStarted: uniqueEventVisitors("checkout_started"),
    checkoutAbandoned: uniqueEventVisitors("checkout_abandoned"),
    checkoutErrors,
    paid: orderKeys.size,
  };
  const conversionFunnel = {
    authFailed: uniqueEventVisitors("auth_failed"),
    signUps: uniqueEventVisitors("sign_up"),
    generationStarted: uniqueEventVisitors("generation_started"),
    generationSucceeded: uniqueEventVisitors("generation_succeeded"),
    generationFailed: uniqueEventVisitors("generation_failed"),
    purchasesCompleted: uniqueEventVisitors("purchase_completed"),
  };
  const pricingClicksByProduct = [...clicksByProductMap.values()]
    .map(r => ({ productId: r.productId, clicks: r.clicks, visitors: r.visitors.size }))
    .sort((a, b) => b.clicks - a.clicks);
  // Which page and button the buy clicks came from, and whether those people reached checkout and paid.
  const pricingClicks: Array<{ visitor: string; path: string; placement: string; productId: string }> = [];
  const pageViewers = new Map<string, Set<string>>();
  const checkoutUsers = new Set<string>();
  const clickUser = new Map<string, string>();
  for (const row of publicEvents) {
    const key = visitorKey(row);
    if (!key) continue;
    const p = props(row.properties);
    if (row.name === "checkout_started" && row.userId) checkoutUsers.add(row.userId);
    if (row.name === "page_view" && p.path) { const set = pageViewers.get(p.path) || new Set<string>(); set.add(key); pageViewers.set(p.path, set); }
    if (row.name !== "pricing_plan_clicked") continue;
    if (row.userId) clickUser.set(key, row.userId);
    pricingClicks.push({ visitor: key, path: (p.path || "路径未知").split("?")[0], placement: p.placement || "", productId: p.product_id || "未知档位" });
  }
  const pricingEntries = pricingEntryAttribution({
    clicks: pricingClicks,
    viewersByPath: new Map([...pageViewers].map(([path, set]) => [path, set.size])),
    userOf: visitor => clickUser.get(visitor) ?? (visitor.startsWith("user:") ? visitor.slice(5) : browserUser.get(visitor) ?? null),
    checkoutUsers,
    paidUsers: new Set(payments.map(row => row.userId)),
  });
  const channelRows = channelFunnel(visitorRecords);
  const dropOff = dropOffFunnel(visitorRecords.filter(v => !v.suspected));
  return {
    days, since, userGrowth, insights: growthInsights({ channelFunnel: channelRows, dropOff, days, userGrowth, pricingFunnel }),
    pricingFunnel, conversionFunnel, pricingClicksByProduct, pricingEntries,
    channelFunnel: channelRows, dropOff, referrals: referralSources(visitorRecords.filter(v => !v.suspected)),
    recentVisitors: [...visitorRecords].sort((a, b) => b.lastSeen - a.lastSeen).slice(0, RECENT_VISITOR_LIMIT), daily: sortedDaily, internalExcluded: { browsers: internal.browsers.length, users: internal.users.length },
    totals: { visitors: sortedDaily.reduce((n,r) => n+r.visitors,0), signups: users.length,
      previews: sortedDaily.reduce((n,r) => n+r.previews,0), checkouts: sortedDaily.reduce((n,r) => n+r.checkouts,0),
      payments: orderKeys.size, paidVideos: paidVideos.length },
    trafficSources: rollup(v => v.source), aiSources, botCrawls, landingPages: rollup(v => v.landing),
    allPages: (() => { const map = new Map<string, { label: string; visitors: Set<string>; pageviews: number }>();
      for (const v of activity) for (const p of v.pages) { const row = map.get(p.path) || { label: p.path, visitors: new Set<string>(), pageviews: 0 }; row.visitors.add(v.id); row.pageviews++; map.set(p.path,row); }
      return [...map.values()].map(r => ({ label: r.label, visitors: r.visitors.size, pageviews: r.pageviews })).sort((a,b) => b.pageviews-a.pageviews); })(),
    devices: rollup(v => v.device), countries: rollup(v => v.country), funnel,
    sourceAttribution: [...attribution.values()].sort((a,b) => b.signups-a.signups),
    landingAttribution: [...landingAttribution.values()].sort((a,b) => b.signups-a.signups),
    quality: [...quality.values()].sort((a,b) => b.visitors-a.visitors), journeys,
    coverage: { stayed15s: publicEvents.some(e => e.name === "stayed_15s"), previews: publicEvents.some(e => e.name === "preview_opened"), country: activity.some(v => v.country !== "未知"), device: activity.some(v => v.device !== "未知") },
  };
}
