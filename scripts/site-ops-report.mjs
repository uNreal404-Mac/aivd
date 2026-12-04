#!/usr/bin/env node
/**
 * Posts what users run into on the preview site, and the admin numbers, to Feishu.
 * Runs from .github/workflows/site-ops-report.yml; only reads D1, never writes to the site.
 *
 *   node scripts/site-ops-report.mjs            error sync since the last run, plus the daily report when due
 *   node scripts/site-ops-report.mjs --sample   post a sample of both cards with made-up rows
 *   add --dry-run to print the cards instead of posting them
 *   add --daily to send yesterday's daily report again even if it was sent
 *
 * 「用户报错同步」 every run: failed generations (videos.status = FAILED, by updated_at)
 *   and, once the site records them, client_error / api_error events in analytics_events.
 *   Same feature + model + reason are merged into one line; nothing new posts nothing.
 * 「后台数据日报」 once a day after 09:00 Beijing time, for the previous Beijing day.
 * 「新收款」 every run: each payment, and each Stripe refund or dispute, since the last run,
 *   with the paying user's first-visit source. Nothing new posts nothing.
 *
 * Env (credentials only from env):
 *   CLOUDFLARE_API_TOKEN       token with D1 Read on the account (required, else exits 0)
 *   CLOUDFLARE_ACCOUNT_ID      the account that owns the database (required, else exits 0)
 *   SITE_D1_DATABASE_ID        D1 database id (default: dreamutopia-video-preview's)
 *   FEISHU_OPS_WEBHOOK_URL     groups to post to; falls back to FEISHU_WEBHOOK_URL (several allowed)
 *   FEISHU_WEBHOOK_SECRET      optional custom-bot signing secret
 *   SITE_LABEL                 预览站 (default) or 正式站; non-preview cards are titled 「正式站 · …」
 *   SITE_URL                   the site's address for links (default: the preview site)
 *   SITE_OPS_STATE_FILE        where the last run is remembered (default .site-ops-state/state.json)
 *   SITE_OPS_DAILY_HOUR        Beijing hour after which the daily report goes out (default 9)
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { postFeishuWebhook, redactSecrets } from "./feishu-notify.mjs";
import { listDeployments, listVersions, versionForCf } from "./cf-deploy-watch.mjs";
import { collectGrowthStats } from "./growth-stats.mjs";
import { NO_AUDIENCE, PUBLIC_EVENT, audienceParams, loadInternalAudience, publicUser } from "./internal-audience.mjs";
import { collectTrend, dailyInsights } from "./daily-insights.mjs";
import { collectUserGrowth } from "./user-growth.mjs";
import { collectVisitors } from "./visitor-journeys.mjs";
import { backlinkProgress, loadBacklinks } from "./backlinks.mjs";
import { growthInsights } from "./growth-insights.mjs";
import { beijingDate, buildDailyCard, buildErrorCard, buildPaymentCard, failureReasons, groupKey, toIncident } from "./site-ops-cards.mjs";
import { channelLabel } from "./visitor-journeys.mjs";
import { MEDIUM_LABELS, channelOf, countryOf, isDirectoryHost, landingOf } from "./growth-stats.mjs";

export const SITE_URL = "https://aivd-preview.pages.dev";
const PREVIEW_D1_ID = "2d38ed50-8b20-4d9e-bd2a-5b805762b8fa";
const HOUR = 3600;
const DAY = 24 * HOUR;
const BEIJING = 8 * HOUR;
/** A first run, or one after a long gap, looks back at most this far for errors. */
const MAX_ERROR_LOOKBACK = 6 * HOUR;
/** Errors this recent may still be getting written; the next run picks them up. */
const SETTLE = 30;
const ONGOING_WINDOW = HOUR;
/** A first run, or one after a long gap, looks back at most this far for payments. */
const MAX_PAYMENT_LOOKBACK = 24 * HOUR;

export function makeD1(env, fetchImpl = fetch) {
  const db = env.SITE_D1_DATABASE_ID?.trim() || env.KIE_D1_DATABASE_ID?.trim() || PREVIEW_D1_ID;
  const url = `https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/d1/database/${db}/query`;
  return async function query(sql, params = []) {
    const response = await fetchImpl(url, {
      method: "POST",
      headers: { authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}`, "content-type": "application/json" },
      body: JSON.stringify({ sql, params }),
    });
    const body = await response.json().catch(() => null);
    if (!response.ok || !body?.success) {
      const detail = body?.errors?.map((e) => `${e.code} ${e.message}`).join("; ") || `HTTP ${response.status}`;
      throw new Error(`D1 查询失败：${detail}`);
    }
    return body.result?.[0]?.results ?? [];
  };
}

const isMissingTable = (error) => /no such table/i.test(String(error?.message || error));

/** Runs a query that needs analytics_events; [] (and available=false) when the table is not there yet. */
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

export async function fetchIncidents(query, from, to) {
  const failed = await query(
    `SELECT 'generation' AS kind, media_type AS mediaType, model, provider, error_message AS error, user_id AS userId, updated_at AS at
     FROM videos WHERE status = 'FAILED' AND updated_at >= ? AND updated_at < ? ORDER BY updated_at`,
    [from, to],
  );
  const events = await optional(
    query,
    `SELECT event_name AS kind, properties, user_id AS userId, occurred_at AS at
     FROM analytics_events WHERE event_name IN ('client_error', 'api_error') AND occurred_at >= ? AND occurred_at < ? ORDER BY occurred_at`,
    [from, to],
  );
  return [...failed, ...events].map(toIncident).sort((a, b) => a.at - b.at);
}

/**
 * Payments (ORDER_PAY / SUBSCRIPTION) and Stripe refunds / disputes in [from, to), oldest first.
 * Each payment carries how many payments the user made before it, the checkout amount when
 * the site recorded one (purchase_completed), and where the user first came from.
 */
export async function fetchPayments(query, from, to) {
  const rows = await query(
    `SELECT c.user_id AS userId, c.trans_type AS type, c.credits, c.order_no AS orderNo, c.remark, c.created_at AS at,
       (SELECT count(*) FROM credit_transactions p WHERE p.user_id=c.user_id AND p.trans_type IN ('ORDER_PAY','SUBSCRIPTION')
          AND (p.created_at<c.created_at OR (p.created_at=c.created_at AND p.id<c.id))) AS earlier,
       CASE WHEN c.trans_type='REFUND' THEN (SELECT o.remark FROM credit_transactions o WHERE o.order_no=substr(c.remark, instr(c.remark, ': ')+2)) END AS originalRemark
     FROM credit_transactions c
     WHERE c.created_at>=? AND c.created_at<? AND (c.trans_type IN ('ORDER_PAY','SUBSCRIPTION')
       OR (c.trans_type='REFUND' AND (c.order_no GLOB 'stripe_refund_*' OR c.order_no GLOB 'stripe_dispute_*') AND c.order_no NOT GLOB '*_bonus'))
     ORDER BY c.created_at, c.id`,
    [from, to],
  );
  if (!rows.length) return [];
  const payments = rows.map((r) => ({
    ...r,
    kind: r.type !== "REFUND" ? "payment" : String(r.orderNo).startsWith("stripe_dispute_") ? "dispute" : "refund",
    credits: Number(r.credits),
    earlier: Number(r.earlier || 0),
    at: Number(r.at),
  }));

  const orders = payments.filter((p) => p.kind === "payment" && p.orderNo).map((p) => `purchase:${p.orderNo}`);
  const amounts = new Map();
  if (orders.length) {
    const found = await optional(query,
      `SELECT event_key k, json_extract(properties,'$.value') value, json_extract(properties,'$.currency') currency
       FROM analytics_events WHERE event_key IN (SELECT value FROM json_each(?))`, [JSON.stringify(orders)]);
    for (const row of found) amounts.set(row.k, row);
  }

  // Each payer's first page view ever, over every browser the account was used in.
  const users = [...new Set(payments.filter((p) => p.kind === "payment").map((p) => p.userId).filter(Boolean))];
  const first = new Map();
  if (users.length) {
    const found = await optional(query,
      `WITH ids AS (SELECT value u FROM json_each(?)),
        browsers AS (SELECT DISTINCT user_id u, anonymous_id a FROM analytics_events WHERE user_id IN (SELECT u FROM ids) AND anonymous_id IS NOT NULL),
        views AS (SELECT coalesce(b.u, e.user_id) u, e.properties p, e.occurred_at t, e.id
          FROM analytics_events e LEFT JOIN browsers b ON e.anonymous_id=b.a
          WHERE e.event_name='page_view' AND (e.anonymous_id IN (SELECT a FROM browsers) OR e.user_id IN (SELECT u FROM ids))),
        ranked AS (SELECT u, p, t, row_number() OVER (PARTITION BY u ORDER BY t, id) r FROM views WHERE u IN (SELECT u FROM ids))
       SELECT u, t, json_extract(p,'$.source') source, json_extract(p,'$.utm_source') utmSource, json_extract(p,'$.utm_medium') utmMedium,
         json_extract(p,'$.utm_campaign') utmCampaign, json_extract(p,'$.path') path, json_extract(p,'$.country') country, json_extract(p,'$.device') device
       FROM ranked WHERE r=1`, [JSON.stringify(users)]);
    for (const row of found) first.set(row.u, row);
  }

  return payments.map((p) => {
    const amount = amounts.get(`purchase:${p.orderNo}`);
    const f = first.get(p.userId);
    return {
      ...p,
      amount: amount?.value ?? null,
      currency: amount?.currency ?? null,
      attribution: f ? attributionOf(f) : null,
    };
  });
}

/** The same reading of a first page view as the visitor sheets (scripts/visitor-journeys.mjs). */
export function attributionOf(f) {
  const raw = String(f.utmSource || f.source || "").trim();
  const channel = channelOf({ source: f.source || f.utmSource, utmMedium: f.utmMedium });
  return {
    firstSeen: Number(f.t),
    channel: channelLabel(channel),
    source: !raw || raw === "direct" || raw === "(direct)" ? "直接访问" : raw,
    medium: isDirectoryHost(f.source) ? "目录站" : f.utmMedium ? MEDIUM_LABELS[String(f.utmMedium).toLowerCase()] ?? String(f.utmMedium) : "",
    campaign: f.utmCampaign || "",
    landing: f.path ? landingOf(f.path) : "",
    country: f.country ? countryOf(f.country) : "",
    device: f.device || "",
  };
}

const num = async (query, sql, params) => Number((await query(sql, params))[0]?.total ?? 0);

/**
 * One Beijing day of admin numbers, with the same definitions as the admin analytics page.
 * The team's own browsers and accounts (audience) are left out; what they did is summed
 * up separately in `team`. Tasks still running count everyone: a stuck task is a fault
 * whoever started it.
 */
export async function collectDailyStats(query, from, to, audience = NO_AUDIENCE) {
  const p = [from, to];
  const ev = [from, to, ...audienceParams(audience)];
  const us = [from, to, audience.usersJson];
  const EV = `AND ${PUBLIC_EVENT}`;
  const U = (column = "user_id") => `AND ${publicUser(column)}`;
  const traffic = { available: true };
  const one = (sql, params = us) => num(query, sql, params);
  const event = async (sql, params = ev) => Number((await optional(query, sql, params, traffic))[0]?.total ?? 0);

  const pageViews = await event(`SELECT count(*) total FROM analytics_events WHERE event_name='page_view' AND occurred_at>=? AND occurred_at<? ${EV}`);
  const visitors = await event(`SELECT count(DISTINCT coalesce(anonymous_id,user_id)) total FROM analytics_events WHERE event_name='page_view' AND occurred_at>=? AND occurred_at<? ${EV}`);
  const engaged = await event(`SELECT count(DISTINCT coalesce(anonymous_id,user_id)) total FROM analytics_events WHERE event_name='stayed_15s' AND occurred_at>=? AND occurred_at<? ${EV}`);
  const generatorOpens = await event(`SELECT count(*) total FROM analytics_events WHERE event_name='generator_opened' AND occurred_at>=? AND occurred_at<? ${EV}`);
  const pricingViews = await event(`SELECT count(*) total FROM analytics_events WHERE event_name='pricing_viewed' AND occurred_at>=? AND occurred_at<? ${EV}`);
  const pricingVisitors = await event(`SELECT count(DISTINCT coalesce(anonymous_id,user_id)) total FROM analytics_events WHERE event_name='pricing_viewed' AND occurred_at>=? AND occurred_at<? ${EV}`);
  const checkoutUsers = await event(`SELECT count(DISTINCT user_id) total FROM analytics_events WHERE event_name='checkout_started' AND occurred_at>=? AND occurred_at<? ${EV}`);
  const siteErrors = await event(`SELECT count(*) total FROM analytics_events WHERE event_name IN ('client_error','api_error') AND occurred_at>=? AND occurred_at<? ${EV}`);
  // Source of each visitor's first page view ever: a later page view can carry a first-touch
  // cookie that was written after a Google sign-in and would read as Google search.
  const sources = await optional(query,
    `WITH day AS (SELECT DISTINCT coalesce(anonymous_id,user_id) v FROM analytics_events WHERE event_name='page_view' AND occurred_at>=? AND occurred_at<? ${EV}),
      ranked AS (SELECT properties p, row_number() OVER (PARTITION BY coalesce(anonymous_id,user_id) ORDER BY occurred_at,id) r
        FROM analytics_events WHERE event_name='page_view' AND coalesce(anonymous_id,user_id) IN (SELECT v FROM day))
     SELECT coalesce(nullif(json_extract(p,'$.utm_source'),''),'直接访问/未知') label,count(*) total FROM ranked WHERE r=1 GROUP BY label ORDER BY total DESC LIMIT 4`, ev);
  const blocked = await optional(query,
    `SELECT coalesce(nullif(json_extract(properties,'$.reason'),''),'其他') label,count(*) total FROM analytics_events WHERE event_name='generation_blocked' AND occurred_at>=? AND occurred_at<? ${EV} GROUP BY label ORDER BY total DESC LIMIT 5`, ev);
  const allPageViews = await event("SELECT count(*) total FROM analytics_events WHERE event_name='page_view' AND occurred_at>=? AND occurred_at<?", p);

  const signups = await one(`SELECT count(*) total FROM user WHERE createdAt>=? AND createdAt<? ${U("id")}`);
  const allSignups = await one("SELECT count(*) total FROM user WHERE createdAt>=? AND createdAt<?", p);
  const totalUsers = await num(query, `SELECT count(*) total FROM user WHERE createdAt<? ${U("id")}`, [to, audience.usersJson]);
  const signupsGenerated = await one(`SELECT count(*) total FROM user u WHERE u.createdAt>=? AND u.createdAt<? ${U("u.id")} AND EXISTS (SELECT 1 FROM videos v WHERE v.user_id=u.id AND v.created_at>=u.createdAt AND v.created_at<u.createdAt+86400)`);
  const generationUsers = await one(`SELECT count(DISTINCT user_id) total FROM videos WHERE created_at>=? AND created_at<? ${U()}`);
  const jobs = await one(`SELECT count(*) total FROM videos WHERE created_at>=? AND created_at<? ${U()}`);
  const completed = await one(`SELECT count(*) total FROM videos WHERE status='COMPLETED' AND created_at>=? AND created_at<? ${U()}`);
  const failed = await one(`SELECT count(*) total FROM videos WHERE status='FAILED' AND created_at>=? AND created_at<? ${U()}`);
  const allJobs = await one("SELECT count(*) total FROM videos WHERE created_at>=? AND created_at<?", p);
  const allFailed = await one("SELECT count(*) total FROM videos WHERE status='FAILED' AND created_at>=? AND created_at<?", p);
  const stuck = await num(query, "SELECT count(*) total FROM videos WHERE status IN ('PENDING','GENERATING','UPLOADING') AND created_at<?", [to - 1800]);
  const byMedia = await query(`SELECT media_type label,count(*) total,sum(status='FAILED') failed FROM videos WHERE created_at>=? AND created_at<? ${U()} GROUP BY media_type ORDER BY total DESC`, us);
  const byModel = await query(`SELECT model label,count(*) total,sum(status='FAILED') failed FROM videos WHERE created_at>=? AND created_at<? ${U()} GROUP BY model ORDER BY total DESC LIMIT 5`, us);
  // Failure reasons keep the team's own failed runs: a broken model is broken for everyone.
  const failedRows = await query("SELECT model, provider, error_message AS error FROM videos WHERE status='FAILED' AND created_at>=? AND created_at<?", p);

  const paidUsers = await one(`SELECT count(DISTINCT user_id) total FROM credit_transactions WHERE trans_type IN ('ORDER_PAY','SUBSCRIPTION') AND created_at>=? AND created_at<? ${U()}`);
  const payments = await one(`SELECT count(*) total FROM credit_transactions WHERE trans_type IN ('ORDER_PAY','SUBSCRIPTION') AND created_at>=? AND created_at<? ${U()}`);
  const creditsBought = await one(`SELECT coalesce(sum(credits),0) total FROM credit_transactions WHERE trans_type IN ('ORDER_PAY','SUBSCRIPTION') AND created_at>=? AND created_at<? ${U()}`);
  const creditsSpent = await one(`SELECT coalesce(-sum(credits),0) total FROM credit_transactions WHERE trans_type='VIDEO_CONSUME' AND created_at>=? AND created_at<? ${U()}`);
  const creditsGranted = await one(`SELECT coalesce(sum(credits),0) total FROM credit_transactions WHERE trans_type IN ('NEW_USER','SYSTEM_ADJUST') AND created_at>=? AND created_at<? ${U()}`);

  return {
    trafficAvailable: traffic.available,
    pageViews, visitors, engaged, generatorOpens, pricingViews, pricingVisitors, checkoutUsers, siteErrors,
    sources: sources.map((r) => ({ label: r.label, total: Number(r.total) })),
    blocked: blocked.map((r) => ({ label: r.label, total: Number(r.total) })),
    signups, totalUsers, signupsGenerated, generationUsers,
    jobs, completed, failed, stuck,
    byMedia: byMedia.map((r) => ({ label: r.label, total: Number(r.total), failed: Number(r.failed || 0) })),
    byModel: byModel.map((r) => ({ label: r.label, total: Number(r.total), failed: Number(r.failed || 0) })),
    failureReasons: failureReasons(failedRows),
    paidUsers, payments, creditsBought, creditsSpent, creditsGranted,
    team: {
      browsers: audience.browsers.length, accounts: audience.users.length,
      pageViews: allPageViews - pageViews, signups: allSignups - signups, jobs: allJobs - jobs, failed: allFailed - failed,
    },
  };
}

/**
 * The preview Worker's recent deployments, oldest first: { at, cfNumber, version }.
 * Needs Workers Scripts: Read (CF_WORKERS_API_TOKEN, else CLOUDFLARE_API_TOKEN);
 * [] when that is missing or Cloudflare does not answer, and the card then leaves versions out.
 */
export async function recentDeployments(env, fetchImpl = fetch) {
  const token = env.CF_WORKERS_API_TOKEN?.trim() || env.CLOUDFLARE_API_TOKEN;
  if (!token || !env.CLOUDFLARE_ACCOUNT_ID) return [];
  const cfEnv = { ...env, CLOUDFLARE_API_TOKEN: token };
  try {
    const [deployments, versions] = await Promise.all([
      listDeployments({ env: cfEnv, fetchImpl }),
      listVersions({ env: cfEnv, fetchImpl }).catch(() => []),
    ]);
    const numbers = new Map(versions.map((v) => [v.id, Number(v.number)]));
    return deployments
      .map((d) => {
        const cfNumber = numbers.get(d.versionId) ?? null;
        return { at: Math.floor(new Date(d.createdOn).getTime() / 1000), cfNumber, version: cfNumber ? versionForCf(cfNumber) : null };
      })
      .filter((d) => Number.isFinite(d.at))
      .sort((a, b) => a.at - b.at);
  } catch (error) {
    console.log(`读不到 Cloudflare 部署记录，卡片不写版本：${redactSecrets(String(error?.message || error), env)}`);
    return [];
  }
}

/** What is due at `now`, given the previous run's state. */
export function plan(now, state, dailyHour = 9) {
  const to = now - SETTLE;
  const from = Math.max(state.lastErrorTo ?? to - 15 * 60, to - MAX_ERROR_LOOKBACK);
  const dayStart = Math.floor((now + BEIJING) / DAY) * DAY - BEIJING;
  const yesterday = beijingDate(dayStart - DAY);
  const afterHour = now - dayStart >= dailyHour * HOUR;
  const paidFrom = Math.max(state.lastPaymentTo ?? state.lastErrorTo ?? to - 15 * 60, to - MAX_PAYMENT_LOOKBACK);
  return {
    errors: from < to ? { from, to } : null,
    payments: paidFrom < to ? { from: paidFrom, to } : null,
    daily: afterHour && state.lastDailyDate !== yesterday ? { from: dayStart - DAY, to: dayStart, date: yesterday } : null,
  };
}

/** Group keys announced within the last hour, for marking repeats 持续中. */
export function recentKeys(state, now) {
  const seen = state.seenGroups ?? {};
  return new Set(Object.entries(seen).filter(([, at]) => now - at < ONGOING_WINDOW).map(([key]) => key));
}

export function rememberKeys(state, incidents, now) {
  const seen = Object.fromEntries(Object.entries(state.seenGroups ?? {}).filter(([, at]) => now - at < ONGOING_WINDOW));
  for (const item of incidents) seen[groupKey(item)] = now;
  return seen;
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

function feishuEnv(env) {
  return { ...env, FEISHU_WEBHOOK_URL: env.FEISHU_OPS_WEBHOOK_URL?.trim() || env.FEISHU_WEBHOOK_URL };
}

export function sampleIncidents(now) {
  const t = now - 600;
  return [
    { kind: "generation", mediaType: "video", model: "veo-3.1", provider: "sandbase", error: "ProviderRejectedError: Credits insufficient : Your current balance isn't enough to run this request.", userId: "3fa9c2e1", at: t - 420 },
    { kind: "generation", mediaType: "video", model: "veo-3.1", provider: "sandbase", error: "ProviderRejectedError: Credits insufficient : Your current balance isn't enough to run this request.", userId: "b71d04aa", at: t - 300 },
    { kind: "generation", mediaType: "video", model: "veo-3.1", provider: "sandbase", error: "ProviderRejectedError: Credits insufficient : Your current balance isn't enough to run this request.", userId: "b71d04aa", at: t - 60 },
    { kind: "generation", mediaType: "video", model: "bytedance/seedance-2-5", provider: "kie", error: "ProviderRejectedError: Credits insufficient : Your current balance isn't enough to run this request.", userId: "5o2swz11", at: t - 1500 },
    { kind: "generation", mediaType: "image", model: "nano-banana-pro", error: "Content flagged by safety system", userId: "c02f19d3", at: t - 200 },
    { kind: "api_error", properties: JSON.stringify({ endpoint: "/api/v1/video/generate", status: 500, message: "Internal Server Error", feature: "video", model: "wan2.6" }), userId: "3fa9c2e1", at: t - 120 },
    { kind: "client_error", properties: JSON.stringify({ path: "/zh/canvas", message: "TypeError: Cannot read properties of undefined (reading 'id')" }), userId: null, at: t },
  ].map(toIncident);
}

export function samplePayments(now) {
  const first = (source, extra = {}) => ({ firstSeen: now - 3 * 86400, channel: "AI 搜索（GEO）", source, medium: "", campaign: "", landing: "/models/veo-3-1", country: "美国", device: "桌面", ...extra });
  return [
    { kind: "payment", type: "ORDER_PAY", userId: "3fa9c2e1", credits: 1000, remark: "Stripe payment: Starter Pack", earlier: 0, amount: "9.90", currency: "USD", at: now - 900, attribution: first("chatgpt.com") },
    { kind: "payment", type: "SUBSCRIPTION", userId: "b71d04aa", credits: 3000, remark: "Stripe payment: Pro Monthly", earlier: 2, amount: "29.00", currency: "USD", at: now - 400,
      attribution: { ...first("www.google.com"), channel: "搜索（SEO）", landing: "/", firstSeen: now - 40 * 86400 } },
    { kind: "refund", type: "REFUND", userId: "c02f19d3", credits: -500, originalRemark: "Stripe payment: Starter Pack", at: now - 120 },
  ];
}

export function sampleDay(scale = 1) {
  const s = (n) => Math.round(n * scale);
  return {
    trafficAvailable: true, pageViews: s(1240), visitors: s(318), generatorOpens: s(206), pricingViews: s(41), checkoutUsers: s(6), siteErrors: s(3),
    sources: [{ label: "直接访问/未知", total: s(250) }, { label: "twitter", total: s(40) }, { label: "google", total: s(28) }],
    blocked: [{ label: "积分不足", total: s(17) }, { label: "未登录", total: s(9) }],
    signups: s(23), totalUsers: 1180, signupsGenerated: s(14), generationUsers: s(52),
    jobs: s(164), completed: s(141), failed: s(19), stuck: 2,
    byMedia: [{ label: "video", total: s(98), failed: s(14) }, { label: "image", total: s(66), failed: s(5) }],
    byModel: [{ label: "veo-3.1", total: s(51), failed: s(9) }, { label: "nano-banana-pro", total: s(40), failed: 0 }, { label: "wan2.6", total: s(30), failed: s(3) }],
    failureReasons: [{ label: "上游 SandBase 账户余额不足，需要给 SandBase 充值", total: s(9), models: "veo-3.1 9" }, { label: "内容审核未通过", total: s(6), models: "nano-banana-pro 3、wan2.6 3" }],
    paidUsers: s(4), payments: s(5), creditsBought: s(3200), creditsSpent: s(8650), creditsGranted: s(1150),
  };
}

export function sampleGrowth(scale = 1) {
  const s = (n) => Math.round(n * scale);
  const item = (label, visitors, signups = 0) => ({ label, visitors: s(visitors), signups: s(signups) });
  return {
    available: true, visitors: s(318), newVisitors: s(251), pageViews: s(1240), engaged: s(142),
    signups: s(23), firstGenerations: s(14), firstPayments: s(3),
    channels: [item("搜索", 121, 9), item("直接访问", 88, 5), item("AI 引擎", 46, 6), item("社媒", 40, 3), item("外链", 23, 0)],
    sources: [item("直接访问", 88, 5), item("www.google.com", 104, 8), item("chatgpt.com", 31, 5), item("x.com", 27, 2)],
    landings: [item("/", 140, 8), item("/video", 77, 9), item("/models/veo-3-1", 41, 4)],
    countries: [item("美国", 96, 8), item("中国", 61, 6), item("日本", 22, 2)],
    languages: [item("英文", 241, 15), item("中文", 77, 8)],
    devices: [item("桌面", 190, 17), item("手机", 128, 6)],
    aiCrawls: s(57), searchCrawls: s(312), crawlers: [],
  };
}

export async function main(argv = process.argv.slice(2), env = process.env, fetchImpl = fetch) {
  const dryRun = argv.includes("--dry-run");
  const sample = argv.includes("--sample");
  const now = Math.floor(Date.now() / 1000);
  // SITE_LABEL / SITE_URL point the same report at 正式站 (SITE_D1_DATABASE_ID picks its database).
  const siteLabel = env.SITE_LABEL?.trim() || "预览站";
  const siteUrl = (env.SITE_URL?.trim() || SITE_URL).replace(/\/+$/, "");
  const isPreview = siteLabel === "预览站";
  // Another site without its own database would silently read the preview one: skip instead of mixing them.
  if (!isPreview && !env.SITE_D1_DATABASE_ID?.trim()) return console.log(`未配置${siteLabel}的数据库 id（SITE_D1_DATABASE_ID），跳过`);
  if (!isPreview && env.CLOUDFLARE_API_TOKEN && !sample) {
    const tables = await makeD1(env, fetchImpl)("SELECT name FROM sqlite_master WHERE type='table' AND name='user'");
    if (!tables.length) return console.log(`${siteLabel}的数据库还没建表（网站还没部署上去），跳过`);
  }
  const deploymentsFor = async () => (isPreview ? recentDeployments(env, fetchImpl) : []);
  const send = async (card) => {
    const title = card?.card?.header?.title;
    if (!isPreview && title && !String(title.content).startsWith(siteLabel)) title.content = `${siteLabel} · ${title.content}`;
    if (dryRun) return console.log(JSON.stringify(card, null, 2));
    const result = await postFeishuWebhook(card, { env: feishuEnv(env), fetchImpl });
    console.log(result.skipped ? result.reason : `已发到 ${result.sentTo} 个飞书群`);
  };

  if (sample) {
    const live = await recentDeployments(env, fetchImpl);
    const deployments = live.length ? live : [{ at: now - 7200, cfNumber: 391, version: "1.42" }, { at: now - 1500, cfNumber: 392, version: "1.43" }];
    await send(buildErrorCard({ from: now - 1800, to: now, incidents: sampleIncidents(now), siteUrl, now, deployments }));
    const dayStart = Math.floor((now + BEIJING) / DAY) * DAY - BEIJING;
    await send(buildDailyCard({ date: `${beijingDate(dayStart - DAY)}（示例数据）`, day: sampleDay(), prev: sampleDay(0.9), growth: sampleGrowth(), prevGrowth: sampleGrowth(0.8), siteUrl, siteLabel }));
    await send(buildPaymentCard({ from: now - 1800, to: now, payments: samplePayments(now), siteUrl, siteLabel: `${siteLabel}（示例数据）`, now }));
    return;
  }

  if (!env.CLOUDFLARE_API_TOKEN || !env.CLOUDFLARE_ACCOUNT_ID) {
    console.log("未配置 CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID，跳过报错同步和后台日报");
    return;
  }

  const query = makeD1(env, fetchImpl);
  const stateFile = env.SITE_OPS_STATE_FILE || ".site-ops-state/state.json";
  const state = readState(stateFile);
  const dailyHour = Number.isFinite(Number(env.SITE_OPS_DAILY_HOUR)) && env.SITE_OPS_DAILY_HOUR !== "" ? Number(env.SITE_OPS_DAILY_HOUR) : 9;
  const due = plan(now, state, dailyHour);
  if (argv.includes("--daily") && !due.daily) {
    const dayStart = Math.floor((now + BEIJING) / DAY) * DAY - BEIJING;
    due.daily = { from: dayStart - DAY, to: dayStart, date: beijingDate(dayStart - DAY) };
  }

  if (due.errors) {
    const incidents = await fetchIncidents(query, due.errors.from, due.errors.to);
    if (incidents.length) {
      const deployments = await deploymentsFor();
      await send(buildErrorCard({ ...due.errors, incidents, seenRecently: recentKeys(state, now), siteUrl, now, deployments }));
      state.seenGroups = rememberKeys(state, incidents, now);
    } else {
      console.log("这段时间没有新的报错");
    }
    state.lastErrorTo = due.errors.to;
  }

  // 新收款: a failure here is retried next run and never holds the other cards back.
  if (due.payments) {
    try {
      const payments = await fetchPayments(query, due.payments.from, due.payments.to);
      if (payments.length) {
        const audience = await loadInternalAudience(query, env).catch(() => NO_AUDIENCE);
        await send(buildPaymentCard({ ...due.payments, payments, team: new Set(audience.users), siteUrl, siteLabel, now }));
      } else {
        console.log("这段时间没有新收款");
      }
      state.lastPaymentTo = due.payments.to;
    } catch (error) {
      console.log(`::warning title=新收款::这次没发出去，下次重试：${redactSecrets(String(error?.message || error), env)}`);
    }
  }

  if (due.daily) {
    const audience = await loadInternalAudience(query, env);
    const day = await collectDailyStats(query, due.daily.from, due.daily.to, audience);
    const prev = await collectDailyStats(query, due.daily.from - DAY, due.daily.from, audience).catch(() => undefined);
    const growth = await collectGrowthStats(query, due.daily.from, due.daily.to, audience).catch((error) => {
      console.log(`::warning title=后台日报::获客数据没取到：${redactSecrets(String(error?.message || error), env)}`);
      return undefined;
    });
    const prevGrowth = growth ? await collectGrowthStats(query, due.daily.from - DAY, due.daily.from, audience).catch(() => undefined) : undefined;
    // 诊断与建议: yesterday against the last 7 days. A failure here never holds the report back.
    const insights = await (async () => {
      const week = await collectDailyStats(query, due.daily.to - 7 * DAY, due.daily.to, audience);
      const trend = await collectTrend(query, due.daily.to - 7 * DAY, due.daily.to, audience);
      // 增长诊断 first: where visitors come from, where they drop off, how the backlinks are doing.
      const visitors = await collectVisitors(query, due.daily.to - 7 * DAY, due.daily.to, audience).catch(() => []);
      const backlinks = isPreview ? [] : backlinkProgress(await loadBacklinks(env, fetchImpl), visitors);
      const general = dailyInsights({ day, week, growth, trend, siteLabel });
      const funnel = growthInsights({ visitors, backlinks });
      // The "sample too small" note adds nothing once the growth rules have spoken.
      const merged = [...funnel, ...general.filter((i) => !(funnel.length && i.level === "info"))];
      const order = { red: 0, yellow: 1, green: 2, info: 3 };
      return merged.sort((a, b) => order[a.level] - order[b.level]);
    })().catch((error) => {
      console.log(`::warning title=后台日报::诊断与建议没生成：${redactSecrets(String(error?.message || error), env)}`);
      return undefined;
    });
    // 用户增长 leads the card. A failure here never holds the report back.
    const users = await collectUserGrowth(query, due.daily.from, due.daily.to, audience).catch((error) => {
      console.log(`::warning title=后台日报::用户增长没取到：${redactSecrets(String(error?.message || error), env)}`);
      return undefined;
    });
    const prevUsers = users ? await collectUserGrowth(query, due.daily.from - DAY, due.daily.from, audience).catch(() => undefined) : undefined;
    await send(buildDailyCard({ date: due.daily.date, day, prev, growth, prevGrowth, insights, users, prevUsers, siteUrl, siteLabel }));
    state.lastDailyDate = due.daily.date;
  }

  if (!dryRun) writeState(stateFile, state);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(redactSecrets(String(error?.stack || error), process.env));
    process.exitCode = 1;
  });
}
