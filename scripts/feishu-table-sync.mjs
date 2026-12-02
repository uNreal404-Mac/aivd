#!/usr/bin/env node
/**
 * Keeps the Feishu 多维表格 「aivd 实时数据」 in step with the preview site.
 * Runs from .github/workflows/feishu-table-sync.yml (woken every 10 minutes by the
 * Feishu heartbeat); only reads D1, never writes to the site.
 *
 * Sheets (created on the first run, missing columns added later):
 *   动态流水   every card the Feishu bots post (written by postFeishuWebhook, not here)
 *   每日数据   one row per Beijing day: visits, sign-ups, generations, payments, credits;
 *              today's row is refreshed every run, the first run backfills 7 days
 *   用户       one row per user (#short id only): balance, generations, payments
 *   生成记录   one row per generation: user, model, status, credits, failure reason
 *
 *   node scripts/feishu-table-sync.mjs            sync everything
 *   node scripts/feishu-table-sync.mjs --dry-run  print the rows instead of writing them
 *
 * Env: FEISHU_APP_ID, FEISHU_APP_SECRET, FEISHU_BITABLE_URL (see scripts/feishu-bitable.mjs),
 * CLOUDFLARE_API_TOKEN (D1 Read), CLOUDFLARE_ACCOUNT_ID, optional SITE_D1_DATABASE_ID.
 * Any of them missing: prints what is missing and exits 0.
 */
import path from "node:path";
import { pathToFileURL } from "node:url";
import { redactSecrets } from "./feishu-notify.mjs";
import { bitableConfig, FIELD, makeBitable } from "./feishu-bitable.mjs";
import { beijingDate, classifyError, FEATURE_LABELS, scrubError, shortUser } from "./site-ops-cards.mjs";
import { collectDailyStats, makeD1 } from "./site-ops-report.mjs";

const HOUR = 3600;
const DAY = 24 * HOUR;
const BEIJING = 8 * HOUR;
const BACKFILL_DAYS = 7;
const GENERATION_BATCH = 500;
const GENERATION_BATCHES_PER_RUN = 6;

const { text, number, datetime, checkbox } = FIELD;

export const DAILY_TABLE = {
  name: "每日数据",
  fields: [
    ["日期", text], ["统计范围", text],
    ["访问人数", number], ["页面浏览", number], ["打开生成页", number], ["定价页浏览", number], ["发起支付人数", number],
    ["新注册", number], ["注册当天就生成", number], ["累计用户", number],
    ["生成人数", number], ["生成任务", number], ["成功", number], ["失败", number], ["失败率%", number], ["卡住未完成", number],
    ["付费人数", number], ["付款笔数", number], ["购买积分", number], ["消耗积分", number], ["赠送积分", number],
    ["页面和接口报错", number], ["主要失败原因", text], ["来源渠道", text], ["收入和成本", text], ["更新时间", datetime],
  ],
};

export const USER_TABLE = {
  name: "用户",
  fields: [
    ["用户编号", text], ["注册时间", datetime], ["内部账号", checkbox], ["积分余额", number],
    ["生成次数", number], ["成功", number], ["失败", number], ["消耗积分", number],
    ["付款次数", number], ["购买积分", number], ["最近生成", datetime], ["最近付款", datetime],
  ],
};

export const GENERATION_TABLE = {
  name: "生成记录",
  fields: [
    ["任务编号", text], ["更新时间", datetime], ["创建时间", datetime], ["用户编号", text], ["类型", text], ["模型", text], ["上游", text],
    ["状态", text], ["消耗积分", number], ["耗时（秒）", number], ["失败原因", text], ["报错信息", text],
  ],
};

const REVENUE_NOTE = "收入金额和积分成本要等后台数据分析（收入、成本、来源渠道）上线后才有";
const STATUS_LABELS = { PENDING: "排队中", GENERATING: "生成中", UPLOADING: "上传中", COMPLETED: "成功", FAILED: "失败" };

const ms = (seconds) => (seconds ? Number(seconds) * 1000 : undefined);
const clean = (row) => Object.fromEntries(Object.entries(row).filter(([, v]) => v !== undefined && v !== null && v !== ""));

function beijingClock(unixSeconds) {
  const d = new Date((unixSeconds + BEIJING) * 1000);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

export function dailyRow(date, day, { partialAt, now }) {
  const rate = day.jobs ? Math.round((day.failed / day.jobs) * 1000) / 10 : 0;
  return clean({
    日期: date,
    统计范围: partialAt ? `今天截至 ${beijingClock(partialAt)}（北京时间）` : "全天",
    ...(day.trafficAvailable
      ? { 访问人数: day.visitors, 页面浏览: day.pageViews, 打开生成页: day.generatorOpens, 定价页浏览: day.pricingViews, 发起支付人数: day.checkoutUsers, 页面和接口报错: day.siteErrors }
      : {}),
    新注册: day.signups, 注册当天就生成: day.signupsGenerated, 累计用户: day.totalUsers,
    生成人数: day.generationUsers, 生成任务: day.jobs, 成功: day.completed, 失败: day.failed, "失败率%": rate, 卡住未完成: day.stuck,
    付费人数: day.paidUsers, 付款笔数: day.payments, 购买积分: day.creditsBought, 消耗积分: day.creditsSpent, 赠送积分: day.creditsGranted,
    主要失败原因: day.failureReasons.map((r) => `${r.label} ${r.total}`).join("；"),
    来源渠道: day.sources.map((s) => `${s.label} ${s.total}`).join("；"),
    收入和成本: REVENUE_NOTE,
    更新时间: now * 1000,
  });
}

/** Today and yesterday every run; on an empty sheet, the last BACKFILL_DAYS days too. */
export async function syncDaily({ query, table, now, dryRun }) {
  const id = await table.ensureTable(DAILY_TABLE);
  const existing = new Map((await table.allRecords(id, ["日期", "统计范围"])).map((r) => [r.fields.日期, r]));
  const todayStart = Math.floor((now + BEIJING) / DAY) * DAY - BEIJING;
  const days = [];
  for (let i = BACKFILL_DAYS; i >= 0; i -= 1) {
    const from = todayStart - i * DAY;
    const date = beijingDate(from);
    const known = existing.get(date);
    if (i >= 2 && known?.fields.统计范围 === "全天") continue;
    if (i >= 2 && existing.size && !known) continue; // backfill only into an empty sheet
    days.push({ from, to: i === 0 ? now : from + DAY, date, partial: i === 0 });
  }
  const creates = [];
  const updates = [];
  for (const d of days) {
    const stats = await collectDailyStats(query, d.from, d.to);
    const fields = dailyRow(d.date, stats, { partialAt: d.partial ? now : null, now });
    const known = existing.get(d.date);
    if (known) updates.push({ recordId: known.recordId, fields });
    else creates.push(fields);
  }
  if (dryRun) return console.log(JSON.stringify({ 每日数据: { creates, updates } }, null, 2));
  await table.create(id, creates);
  await table.update(id, updates);
  console.log(`每日数据：新增 ${creates.length} 行，更新 ${updates.length} 行`);
}

/** "#3fa9c2", lengthened only where two users would share the same six characters. */
export function userKeys(ids) {
  const counts = new Map();
  for (const id of ids) counts.set(shortUser(id), (counts.get(shortUser(id)) ?? 0) + 1);
  return new Map(ids.map((id) => [id, counts.get(shortUser(id)) > 1 ? `#${String(id).slice(0, 12)}` : shortUser(id)]));
}

export async function fetchUsers(query) {
  return query(`
    SELECT u.id, u.createdAt AS createdAt, (coalesce(u.isAdmin,0) OR coalesce(u.isSuperAccount,0)) AS internal,
      (SELECT c.balance_after FROM credit_transactions c WHERE c.user_id = u.id ORDER BY c.created_at DESC, c.id DESC LIMIT 1) AS balance,
      v.jobs, v.ok, v.failed, v.lastGen,
      t.spent, t.pays, t.bought, t.lastPay
    FROM user u
    LEFT JOIN (SELECT user_id, count(*) jobs, sum(status='COMPLETED') ok, sum(status='FAILED') failed, max(created_at) lastGen
               FROM videos GROUP BY user_id) v ON v.user_id = u.id
    LEFT JOIN (SELECT user_id,
                 -sum(CASE WHEN trans_type='VIDEO_CONSUME' THEN credits ELSE 0 END) spent,
                 sum(trans_type IN ('ORDER_PAY','SUBSCRIPTION')) pays,
                 sum(CASE WHEN trans_type IN ('ORDER_PAY','SUBSCRIPTION') THEN credits ELSE 0 END) bought,
                 max(CASE WHEN trans_type IN ('ORDER_PAY','SUBSCRIPTION') THEN created_at END) lastPay
               FROM credit_transactions GROUP BY user_id) t ON t.user_id = u.id
    ORDER BY u.createdAt`);
}

export function userRows(users) {
  const keys = userKeys(users.map((u) => u.id));
  return users.map((u) => clean({
    用户编号: keys.get(u.id),
    注册时间: ms(u.createdAt),
    内部账号: Boolean(Number(u.internal)),
    积分余额: Number(u.balance ?? 0),
    生成次数: Number(u.jobs ?? 0), 成功: Number(u.ok ?? 0), 失败: Number(u.failed ?? 0),
    消耗积分: Number(u.spent ?? 0), 付款次数: Number(u.pays ?? 0), 购买积分: Number(u.bought ?? 0),
    最近生成: ms(u.lastGen), 最近付款: ms(u.lastPay),
  }));
}

const same = (a, b) => Object.entries(a).every(([k, v]) => (k === "内部账号" ? Boolean(v) === Boolean(b[k]) : v === b[k]));

/** Upserts every user; rows that did not change are left alone. */
export async function syncUsers({ query, table, dryRun }) {
  const id = await table.ensureTable(USER_TABLE);
  const rows = userRows(await fetchUsers(query));
  const existing = new Map((await table.allRecords(id, USER_TABLE.fields.map(([n]) => n))).map((r) => [r.fields.用户编号, r]));
  const creates = [];
  const updates = [];
  for (const fields of rows) {
    const known = existing.get(fields.用户编号);
    if (!known) creates.push(fields);
    else if (!same(fields, known.fields)) updates.push({ recordId: known.recordId, fields });
  }
  if (dryRun) return console.log(JSON.stringify({ 用户: { creates, updates } }, null, 2));
  await table.create(id, creates);
  await table.update(id, updates);
  console.log(`用户：新增 ${creates.length} 行，更新 ${updates.length} 行`);
}

export function generationRow(v) {
  const failed = v.status === "FAILED";
  return clean({
    任务编号: String(v.id),
    更新时间: ms(v.updatedAt),
    创建时间: ms(v.createdAt),
    用户编号: shortUser(v.userId),
    类型: FEATURE_LABELS[v.mediaType] || v.mediaType || "视频生成",
    模型: v.model,
    上游: v.provider || undefined,
    状态: STATUS_LABELS[v.status] || v.status,
    消耗积分: Number(v.credits ?? 0),
    "耗时（秒）": v.seconds == null ? undefined : Number(v.seconds),
    失败原因: failed ? classifyError(v.error).label : undefined,
    报错信息: failed && v.error ? scrubError(v.error, 300) : undefined,
  });
}

/** Generations changed since the newest 更新时间 in the sheet (first run: the last 7 days), upserted by 任务编号. */
export async function syncGenerations({ query, table, now, dryRun }) {
  const id = await table.ensureTable(GENERATION_TABLE);
  const newest = await table.latest(id, "更新时间");
  let cursor = { at: newest ? Math.floor(newest / 1000) - 120 : now - BACKFILL_DAYS * DAY, id: 0 };
  let created = 0;
  let updated = 0;
  for (let batch = 0; batch < GENERATION_BATCHES_PER_RUN; batch += 1) {
    const rows = await query(
      `SELECT id, user_id AS userId, media_type AS mediaType, model, provider, status, credits_used AS credits, generation_time AS seconds,
              error_message AS error, created_at AS createdAt, updated_at AS updatedAt
       FROM videos WHERE (updated_at > ? OR (updated_at = ? AND id > ?)) AND updated_at <= ?
       ORDER BY updated_at, id LIMIT ${GENERATION_BATCH}`,
      [cursor.at, cursor.at, cursor.id, now],
    );
    if (!rows.length) break;
    const fields = rows.map(generationRow);
    if (dryRun) {
      console.log(JSON.stringify({ 生成记录: fields }, null, 2));
    } else {
      const known = await table.findBy(id, "任务编号", fields.map((f) => f.任务编号));
      const creates = fields.filter((f) => !known.has(f.任务编号));
      const updates = fields.filter((f) => known.has(f.任务编号)).map((f) => ({ recordId: known.get(f.任务编号), fields: f }));
      await table.create(id, creates);
      await table.update(id, updates);
      created += creates.length;
      updated += updates.length;
    }
    const last = rows[rows.length - 1];
    cursor = { at: Number(last.updatedAt), id: Number(last.id) };
    if (rows.length < GENERATION_BATCH) break;
  }
  if (!dryRun) console.log(`生成记录：新增 ${created} 行，更新 ${updated} 行`);
}

export async function main(argv = process.argv.slice(2), env = process.env, fetchImpl = fetch) {
  const dryRun = argv.includes("--dry-run");
  const config = bitableConfig(env);
  if (!config) return console.log("未配置 FEISHU_APP_ID / FEISHU_APP_SECRET / FEISHU_BITABLE_URL，跳过飞书数据表同步");
  if (config.error) throw new Error(config.error);
  if (!env.CLOUDFLARE_API_TOKEN || !env.CLOUDFLARE_ACCOUNT_ID) return console.log("未配置 CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID，跳过飞书数据表同步");

  const query = makeD1(env, fetchImpl);
  const table = makeBitable(config, fetchImpl);
  const now = Math.floor(Date.now() / 1000);
  const failures = [];
  for (const [name, sync] of [["每日数据", syncDaily], ["用户", syncUsers], ["生成记录", syncGenerations]]) {
    try {
      await sync({ query, table, now, dryRun });
    } catch (error) {
      const message = redactSecrets(String(error?.message || error), env);
      console.log(`::warning title=飞书数据表::${name} 同步失败：${message}`);
      failures.push(name);
    }
  }
  if (failures.length) throw new Error(`这些表没同步上：${failures.join("、")}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(redactSecrets(String(error?.stack || error), process.env));
    process.exitCode = 1;
  });
}
