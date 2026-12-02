// Revenue, credits, generation cost and traffic channels for the admin
// analytics page. Everything is read from tables that already exist:
//
// - Amounts: `payment_completed` / `payment_refunded` analytics events
//   (src/lib/revenue-events.ts). Paid orders from before those events existed
//   are priced from the price list by the product name in their remark, and
//   are marked as estimated.
// - Credits: credit_transactions and credit_holds.
// - Cost: the KIE list price of each completed generation, recomputed from its
//   saved parameters with the same functions that priced it.
// - Channels: the session_start page_view of each visit; a signed-up account is
//   joined to its anonymous visits through events that carry both ids.

import { getMarketModel, imageResolution, type MarketRequest } from "@/ai/kie-market";
import { CREDITS_CONFIG, type CreditPackageConfig } from "@/config/credits";
import { CREDIT_LIST_USD, kieVideoCostUsd } from "@/config/kie-pricing";
import { CHANNEL_LABELS, CHANNELS, type Channel } from "@/lib/analytics-attribution";
import { analyticsDb } from "@/lib/analytics-events";

const PAID_TYPES = "('ORDER_PAY','SUBSCRIPTION')";
/** Rows read per query; far above today's volume, it keeps a runaway range from exhausting the worker. */
const ROW_LIMIT = 20000;

type Props = Record<string, string | undefined>;
const parse = (value: unknown): Props => {
  try { return typeof value === "string" ? JSON.parse(value) as Props : {}; } catch { return {}; }
};
const num = (value: unknown) => Number(value ?? 0) || 0;

function products(): CreditPackageConfig[] {
  return [...Object.values(CREDITS_CONFIG.subscriptions), ...Object.values(CREDITS_CONFIG.packages)];
}

/** Product for an order written before payment events existed ("Stripe payment: Pro Monthly"). */
function productFromRemark(remark: string | null, credits: number, type: string): CreditPackageConfig | null {
  const name = remark?.replace(/^(Stripe|Creem) payment:\s*/, "").trim();
  const all = products();
  const byName = name ? all.find((p) => p.name === name || p.id === name) : undefined;
  if (byName) return byName;
  const wanted = type === "SUBSCRIPTION" ? "subscription" : "one-time";
  const byCredits = all.filter((p) => p.credits === credits && p.type === wanted);
  return byCredits.length === 1 ? byCredits[0] : null;
}

export interface PaidOrder {
  orderNo: string; userId: string; productId: string; productName: string; amountCents: number | null;
  currency: string; estimated: boolean; firstPurchase: boolean; at: number; credits: number;
}

async function paidOrders(since: number): Promise<PaidOrder[]> {
  const db = analyticsDb();
  const [txs, events, firsts] = await Promise.all([
    db.prepare(`SELECT user_id, trans_type, credits, order_no, remark, created_at FROM credit_transactions
      WHERE trans_type IN ${PAID_TYPES} AND created_at>=? ORDER BY created_at LIMIT ${ROW_LIMIT}`).bind(since).all(),
    db.prepare(`SELECT properties FROM analytics_events WHERE event_name='payment_completed' AND occurred_at>=? - 86400
      LIMIT ${ROW_LIMIT}`).bind(since).all(),
    db.prepare(`SELECT user_id, min(created_at) first_at FROM credit_transactions WHERE trans_type IN ${PAID_TYPES}
      GROUP BY user_id`).all(),
  ]);
  const byOrder = new Map<string, Props>();
  for (const row of events.results as { properties: string }[]) {
    const props = parse(row.properties);
    if (props.order_no) byOrder.set(props.order_no, props);
  }
  const firstAt = new Map((firsts.results as { user_id: string; first_at: number }[]).map((r) => [r.user_id, num(r.first_at)]));
  return (txs.results as { user_id: string; trans_type: string; credits: number; order_no: string | null; remark: string | null; created_at: number }[])
    .map((tx) => {
      const event = tx.order_no ? byOrder.get(tx.order_no) : undefined;
      const product = event?.product_id ? products().find((p) => p.id === event.product_id) ?? null
        : productFromRemark(tx.remark, num(tx.credits), tx.trans_type);
      const amount = event?.amount_cents !== undefined ? num(event.amount_cents) : product?.price.amount ?? null;
      return {
        orderNo: tx.order_no ?? "", userId: tx.user_id,
        productId: event?.product_id ?? product?.id ?? "unknown",
        productName: product?.name ?? event?.product_id ?? "未知套餐",
        amountCents: amount, currency: (event?.currency ?? product?.price.currency ?? "USD").toUpperCase(),
        estimated: !event || event.estimated === "1",
        firstPurchase: firstAt.get(tx.user_id) === num(tx.created_at),
        at: num(tx.created_at), credits: num(tx.credits),
      };
    });
}

export async function getRevenueStats(days: number) {
  const since = days ? Math.floor(Date.now() / 1000) - days * 86400 : 0;
  const db = analyticsDb();
  const [orders, refundEvents, refundTxs, lifetime] = await Promise.all([
    paidOrders(since),
    db.prepare(`SELECT json_extract(properties,'$.order_no') order_no, max(CAST(json_extract(properties,'$.amount_cents') AS INTEGER)) cents,
      upper(json_extract(properties,'$.currency')) currency FROM analytics_events WHERE event_name='payment_refunded' AND occurred_at>=?
      GROUP BY order_no`).bind(since).all(),
    db.prepare(`SELECT count(*) total FROM credit_transactions WHERE trans_type='REFUND' AND created_at>=?
      AND (order_no LIKE 'stripe_refund_%' OR order_no LIKE 'stripe_dispute_%') AND order_no NOT LIKE '%_bonus'`).bind(since).first(),
    paidOrders(0),
  ]);
  const currency = orders[0]?.currency ?? "USD";
  const inCurrency = orders.filter((o) => o.currency === currency && o.amountCents !== null);
  const revenueCents = inCurrency.reduce((sum, o) => sum + (o.amountCents ?? 0), 0);
  const refunds = refundEvents.results as { order_no: string; cents: number; currency: string }[];
  const refundedCents = refunds.filter((r) => (r.currency ?? currency) === currency).reduce((sum, r) => sum + num(r.cents), 0);
  const refundCount = Math.max(refunds.length, num((refundTxs as { total?: number } | null)?.total));
  const payers = new Set(orders.map((o) => o.userId));
  const repeatPayers = new Set(orders.filter((o) => !o.firstPurchase).map((o) => o.userId));
  const productMap = new Map<string, { label: string; orders: number; cents: number }>();
  for (const o of orders) {
    const entry = productMap.get(o.productId) ?? { label: o.productName, orders: 0, cents: 0 };
    entry.orders += 1;
    entry.cents += o.currency === currency ? o.amountCents ?? 0 : 0;
    productMap.set(o.productId, entry);
  }
  // What one paid credit brought in, over all time: the basis for per-model margin.
  const lifetimeKnown = lifetime.filter((o) => o.currency === "USD" && o.amountCents !== null);
  const lifetimeCredits = lifetimeKnown.reduce((sum, o) => sum + o.credits, 0);
  const usdPerCredit = lifetimeCredits > 0
    ? lifetimeKnown.reduce((sum, o) => sum + (o.amountCents ?? 0), 0) / 100 / lifetimeCredits
    : CREDIT_LIST_USD;
  return {
    currency, revenueCents, refundedCents, netCents: revenueCents - refundedCents, refundCount,
    orders: orders.length, payers: payers.size, repeatPayers: repeatPayers.size,
    firstOrders: orders.filter((o) => o.firstPurchase).length,
    repeatOrders: orders.filter((o) => !o.firstPurchase).length,
    averageOrderCents: inCurrency.length ? Math.round(revenueCents / inCurrency.length) : 0,
    estimatedOrders: orders.filter((o) => o.estimated).length,
    unpricedOrders: orders.filter((o) => o.amountCents === null).length,
    otherCurrencyOrders: orders.filter((o) => o.currency !== currency).length,
    byProduct: [...productMap.values()].sort((a, b) => b.cents - a.cents || b.orders - a.orders),
    usdPerCredit, usdPerCreditFromSales: lifetimeCredits > 0,
    orderList: orders,
  };
}

type VideoRow = { model: string; media_type: string; credits_used: number; parameters: string | null; duration: number | null; resolution: string | null; super: number | null };

/** KIE list cost in USD of one completed generation, or null when the model has no known price. */
export function generationCostUsd(row: Pick<VideoRow, "model" | "parameters" | "duration" | "resolution">): number | null {
  const params = parse(row.parameters) as unknown as Partial<MarketRequest> & { quality?: string };
  const market = getMarketModel(row.model);
  try {
    if (market) {
      const request: MarketRequest = { ...params, prompt: "", duration: params.duration ?? row.duration ?? undefined,
        resolution: params.resolution ?? row.resolution ?? undefined };
      const cost = market.costUsd(market.kind === "image" ? { ...request, resolution: imageResolution(market, request.resolution) } : request);
      return cost > 0 ? cost : null;
    }
    const duration = Number(params.duration ?? row.duration);
    if (!duration) return null;
    return kieVideoCostUsd(row.model, { duration, quality: params.quality ?? row.resolution ?? undefined });
  } catch {
    return null;
  }
}

export async function getCreditCostStats(days: number, usdPerCredit: number) {
  const since = days ? Math.floor(Date.now() / 1000) - days * 86400 : 0;
  const db = analyticsDb();
  const [granted, used, released, jobs] = await Promise.all([
    db.prepare(`SELECT trans_type label, sum(credits) total FROM credit_transactions WHERE credits>0 AND created_at>=? GROUP BY trans_type`).bind(since).all(),
    db.prepare(`SELECT trans_type label, -sum(credits) total FROM credit_transactions WHERE credits<0 AND created_at>=? GROUP BY trans_type`).bind(since).all(),
    db.prepare(`SELECT count(*) jobs, coalesce(sum(credits),0) total FROM credit_holds WHERE status='RELEASED' AND coalesce(settled_at,created_at)>=?`).bind(since).first(),
    db.prepare(`SELECT v.model, v.media_type, v.credits_used, v.parameters, v.duration, v.resolution, u.isSuperAccount super
      FROM videos v LEFT JOIN user u ON u.id=v.user_id WHERE v.status='COMPLETED' AND v.created_at>=? LIMIT ${ROW_LIMIT}`).bind(since).all(),
  ]);
  const sumBy = (rows: unknown[]) => Object.fromEntries((rows as { label: string; total: number }[]).map((r) => [r.label, num(r.total)]));
  const grantedBy = sumBy(granted.results);
  const usedBy = sumBy(used.results);
  const models = new Map<string, { label: string; media: string; jobs: number; freeJobs: number; credits: number; costUsd: number; unpriced: number }>();
  let costUsd = 0;
  let freeJobs = 0;
  let freeCostUsd = 0;
  let unpriced = 0;
  for (const row of jobs.results as VideoRow[]) {
    const cost = generationCostUsd(row);
    const free = num(row.credits_used) === 0;
    const entry = models.get(row.model) ?? { label: row.model, media: row.media_type, jobs: 0, freeJobs: 0, credits: 0, costUsd: 0, unpriced: 0 };
    entry.jobs += 1;
    entry.credits += num(row.credits_used);
    if (free) entry.freeJobs += 1;
    if (cost === null) { entry.unpriced += 1; unpriced += 1; } else { entry.costUsd += cost; costUsd += cost; }
    if (free) { freeJobs += 1; freeCostUsd += cost ?? 0; }
    models.set(row.model, entry);
  }
  const byModel = [...models.values()].map((m) => {
    const valueUsd = m.credits * usdPerCredit;
    return { ...m, valueUsd, marginUsd: valueUsd - m.costUsd };
  }).sort((a, b) => b.costUsd - a.costUsd);
  return {
    granted: { purchased: (grantedBy.ORDER_PAY ?? 0) + (grantedBy.SUBSCRIPTION ?? 0), signupGift: grantedBy.NEW_USER ?? 0, adjust: grantedBy.SYSTEM_ADJUST ?? 0 },
    consumed: usedBy.VIDEO_CONSUME ?? 0, revokedByRefund: usedBy.REFUND ?? 0, expired: usedBy.EXPIRED ?? 0,
    releasedJobs: num((released as { jobs?: number } | null)?.jobs), releasedCredits: num((released as { total?: number } | null)?.total),
    completedJobs: jobs.results.length, costUsd, freeJobs, freeCostUsd, unpricedJobs: unpriced, byModel,
    truncated: jobs.results.length >= ROW_LIMIT,
  };
}

const channelLabel = (value: string | null | undefined) =>
  value && (CHANNELS as readonly string[]).includes(value) ? CHANNEL_LABELS[value as Channel] : value ? value : "未识别";

export async function getChannelStats(days: number, orders: PaidOrder[]) {
  const since = days ? Math.floor(Date.now() / 1000) - days * 86400 : 0;
  const db = analyticsDb();
  const sessionWhere = "event_name='page_view' AND json_extract(properties,'$.session_start')='1' AND occurred_at>=?";
  const [sessions, referrers, landings, firstTouch, signups, methods] = await Promise.all([
    db.prepare(`SELECT json_extract(properties,'$.channel') channel, count(*) sessions, count(DISTINCT coalesce(anonymous_id,user_id)) visitors
      FROM analytics_events WHERE ${sessionWhere} GROUP BY channel ORDER BY sessions DESC`).bind(since).all(),
    db.prepare(`SELECT json_extract(properties,'$.referrer_host') label, count(*) total FROM analytics_events
      WHERE ${sessionWhere} AND json_extract(properties,'$.referrer_host') IS NOT NULL GROUP BY label ORDER BY total DESC LIMIT 10`).bind(since).all(),
    db.prepare(`SELECT json_extract(properties,'$.landing_path') label, count(*) total FROM analytics_events
      WHERE ${sessionWhere} GROUP BY label ORDER BY total DESC LIMIT 10`).bind(since).all(),
    // An account's first recorded visit, through any anonymous id it was ever seen with.
    db.prepare(`WITH links AS (SELECT DISTINCT anonymous_id, user_id FROM analytics_events WHERE user_id IS NOT NULL AND anonymous_id IS NOT NULL),
      touches AS (SELECT l.user_id, json_extract(e.properties,'$.channel') channel,
        row_number() OVER (PARTITION BY l.user_id ORDER BY e.occurred_at, e.id) rn
        FROM links l JOIN analytics_events e ON e.anonymous_id=l.anonymous_id
        WHERE e.event_name='page_view' AND json_extract(e.properties,'$.session_start')='1')
      SELECT user_id, channel FROM touches WHERE rn=1`).all(),
    db.prepare(`SELECT id FROM user WHERE createdAt>=? LIMIT ${ROW_LIMIT}`).bind(since).all(),
    db.prepare(`SELECT coalesce((SELECT CASE WHEN group_concat(DISTINCT a.providerId) LIKE '%google%' THEN 'google'
        ELSE group_concat(DISTINCT a.providerId) END FROM account a WHERE a.userId=u.id), 'magic-link') label, count(*) total
      FROM user u WHERE u.createdAt>=? GROUP BY label ORDER BY total DESC`).bind(since).all(),
  ]);
  const touch = new Map((firstTouch.results as { user_id: string; channel: string | null }[]).map((r) => [r.user_id, r.channel]));
  const rows = new Map<string, { label: string; sessions: number; visitors: number; signups: number; payers: Set<string>; cents: number }>();
  const row = (channel: string | null | undefined) => {
    const key = channel ?? "__none__";
    const label = channel === undefined ? "未关联到访问记录" : channelLabel(channel);
    const entry = rows.get(key) ?? { label, sessions: 0, visitors: 0, signups: 0, payers: new Set<string>(), cents: 0 };
    rows.set(key, entry);
    return entry;
  };
  for (const r of sessions.results as { channel: string | null; sessions: number; visitors: number }[]) {
    const entry = row(r.channel);
    entry.sessions += num(r.sessions);
    entry.visitors += num(r.visitors);
  }
  for (const u of signups.results as { id: string }[]) row(touch.has(u.id) ? touch.get(u.id) : undefined).signups += 1;
  for (const o of orders) {
    const entry = row(touch.has(o.userId) ? touch.get(o.userId) : undefined);
    entry.payers.add(o.userId);
    entry.cents += o.amountCents ?? 0;
  }
  const signupTotal = (signups.results as unknown[]).length;
  const linkedSignups = (signups.results as { id: string }[]).filter((u) => touch.has(u.id)).length;
  return {
    channels: [...rows.values()].map(({ payers, ...rest }) => ({ ...rest, payers: payers.size }))
      .sort((a, b) => b.sessions - a.sessions || b.signups - a.signups),
    referrers: (referrers.results as { label: string; total: number }[]).map((r) => ({ label: r.label, total: num(r.total) })),
    landings: (landings.results as { label: string | null; total: number }[]).map((r) => ({ label: r.label ?? "—", total: num(r.total) })),
    signupMethods: (methods.results as { label: string; total: number }[]).map((r) => ({
      label: ({ google: "Google 登录", credential: "邮箱密码", "magic-link": "邮件链接" } as Record<string, string>)[r.label] ?? r.label,
      total: num(r.total),
    })),
    signupTotal, linkedSignups,
  };
}

export async function getBusinessAnalytics(days: number) {
  const revenue = await getRevenueStats(days);
  const [credits, channels] = await Promise.all([
    getCreditCostStats(days, revenue.usdPerCredit),
    getChannelStats(days, revenue.orderList),
  ]);
  const { orderList: _orders, ...revenueSummary } = revenue;
  return { revenue: revenueSummary, credits, channels };
}
