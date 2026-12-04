#!/usr/bin/env node
/**
 * Keeps the Feishu 多维表格 「aivd 实时数据」 in step with the preview site.
 * Runs from .github/workflows/feishu-table-sync.yml (woken every 10 minutes by the
 * Feishu heartbeat); only reads D1, never writes to the site.
 *
 * Every sheet but 动态流水 is per site: 「预览站·每日数据」, 「正式站·每日数据」… (SITE_LABEL,
 * default 预览站; SITE_D1_DATABASE_ID picks the database). The old unprefixed preview
 * sheets are renamed on the first run.
 *
 * Sheets (created on the first run, missing columns added later):
 *   动态流水   every card the Feishu bots post (written by postFeishuWebhook, not here)
 *   每日数据   one row per Beijing day: visits, sign-ups, generations, payments, credits;
 *              today's row is refreshed every run, the first run backfills 7 days
 *   获客数据   one row per day: visitors, channels (search / AI / social / ads / referral / direct),
 *              landing pages, countries, languages, sign-ups and conversion, first generations
 *   获客明细   one row per day × channel / source / landing page / country / language / device
 *   访客明细   one row per visitor of the last 30 days (team left out): when they first came, channel,
 *              source, landing page, country, device, pages, how far they got (signed up / generated / paid)
 *   渠道汇总   one row per period (今天 / 昨天 / 近7天 / 近30天) × channel: visitors and how many of them
 *              stayed, opened the generator or pricing, signed up, generated, paid
 *   外链进度   one row per site the team submits aivd.ai to (scripts/backlinks.mjs): type, status,
 *              submit date, whether the link is live, visitors and sign-ups it sent (正式站 only)
 *   用户增长   one row per day: new and total users (team left out), last 7 days, visitor→sign-up,
 *              how many new users generated / paid, everyone who ever generated / came back / paid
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
import { CHANNELS, collectGrowthStats, pctOf } from "./growth-stats.mjs";
import { NO_AUDIENCE, loadInternalAudience } from "./internal-audience.mjs";
import { collectUserGrowth } from "./user-growth.mjs";
import { backlinkProgress, loadBacklinks } from "./backlinks.mjs";
import { fetchGscSummary } from "./gsc.mjs";
import { activeIn, channelLabel, channelSummary, collectVisitors, periods } from "./visitor-journeys.mjs";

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

/** Which days to (re)write: today and yesterday every run; on an empty sheet, the last BACKFILL_DAYS days too. */
export function daysToSync(existing, now) {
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
  return days;
}

/** Sheet names carry the site, so 预览站 and 正式站 never share a sheet. */
export function forSite(spec, site) {
  return { ...spec, name: `${site}·${spec.name}`, legacy: site === "预览站" ? spec.name : undefined };
}

export async function syncDaily({ query, table, now, dryRun, site = "预览站", audience = NO_AUDIENCE }) {
  const spec = forSite(DAILY_TABLE, site);
  const id = await table.ensureTable(spec);
  const existing = new Map((await table.allRecords(id, ["日期", "统计范围"])).map((r) => [r.fields.日期, r]));
  const creates = [];
  const updates = [];
  for (const d of daysToSync(existing, now)) {
    const stats = await collectDailyStats(query, d.from, d.to, audience);
    const fields = dailyRow(d.date, stats, { partialAt: d.partial ? now : null, now });
    const known = existing.get(d.date);
    if (known) updates.push({ recordId: known.recordId, fields });
    else creates.push(fields);
  }
  if (dryRun) return console.log(JSON.stringify({ [spec.name]: { creates, updates } }, null, 2));
  await table.create(id, creates);
  await table.update(id, updates);
  console.log(`${spec.name}：新增 ${creates.length} 行，更新 ${updates.length} 行`);
}

export const GROWTH_TABLE = {
  name: "获客数据",
  fields: [
    ["日期", text], ["统计范围", text],
    ["访客", number], ["新访客", number], ["浏览", number], ["停留超15秒", number],
    ...CHANNELS.map((c) => [c, number]),
    ["注册", number], ["访客→注册%", number], ["首次生成", number], ["首次付费", number],
    ["来源Top", text], ["落地页Top", text], ["国家Top", text], ["语言", text], ["设备", text], ["注册来自", text],
    ["AI爬虫抓取", number], ["搜索爬虫抓取", number], ["更新时间", datetime],
  ],
};

export const GROWTH_DETAIL_TABLE = {
  name: "获客明细",
  fields: [
    ["键", text], ["日期", text], ["维度", text], ["值", text], ["访客", number], ["注册", number], ["注册率%", number], ["更新时间", datetime],
  ],
};

const topList = (list, n = 5, skip) => list.filter((x) => x.visitors > 0 && x.label !== skip).slice(0, n).map((x) => `${x.label} ${x.visitors}`).join("；");

export function growthRow(date, g, { partialAt, now }) {
  const byChannel = new Map(g.channels.map((c) => [c.label, c.visitors]));
  return clean({
    日期: date,
    统计范围: partialAt ? `今天截至 ${beijingClock(partialAt)}（北京时间）` : "全天",
    ...(g.available
      ? {
          访客: g.visitors, 新访客: g.newVisitors, 浏览: g.pageViews, 停留超15秒: g.engaged,
          ...Object.fromEntries(CHANNELS.map((c) => [c, byChannel.get(c) ?? 0])),
          来源Top: topList(g.sources, 5, "直接访问"), 落地页Top: topList(g.landings), 国家Top: topList(g.countries),
          语言: topList(g.languages), 设备: topList(g.devices),
          "访客→注册%": pctOf(g.signups, g.visitors),
        }
      : {}),
    注册: g.signups, 首次生成: g.firstGenerations, 首次付费: g.firstPayments,
    注册来自: g.channels.filter((c) => c.signups).map((c) => `${c.label} ${c.signups}`).join("；"),
    AI爬虫抓取: g.aiCrawls, 搜索爬虫抓取: g.searchCrawls,
    更新时间: now * 1000,
  });
}

export const DIMENSIONS = [["渠道", "channels"], ["来源", "sources"], ["落地页", "landings"], ["国家", "countries"], ["语言", "languages"], ["设备", "devices"]];

export function growthDetailRows(date, g, now) {
  const rows = [];
  for (const [dimension, key] of DIMENSIONS) {
    for (const item of g[key].slice(0, 30)) {
      rows.push(clean({
        键: `${date}|${dimension}|${item.label}`, 日期: date, 维度: dimension, 值: String(item.label),
        访客: item.visitors, 注册: item.signups, "注册率%": pctOf(item.signups, item.visitors), 更新时间: now * 1000,
      }));
    }
  }
  return rows;
}

/** 获客数据 (one row a day) and 获客明细 (one row per day × channel / source / landing page / country / language / device). */
export async function syncGrowth({ query, table, now, dryRun, site = "预览站", audience = NO_AUDIENCE }) {
  const spec = forSite(GROWTH_TABLE, site);
  const detailSpec = forSite(GROWTH_DETAIL_TABLE, site);
  const id = await table.ensureTable({ ...spec, legacy: undefined });
  const detailId = await table.ensureTable({ ...detailSpec, legacy: undefined });
  const existing = new Map((await table.allRecords(id, ["日期", "统计范围"])).map((r) => [r.fields.日期, r]));
  const creates = [];
  const updates = [];
  const details = [];
  for (const d of daysToSync(existing, now)) {
    const g = await collectGrowthStats(query, d.from, d.to, audience);
    const fields = growthRow(d.date, g, { partialAt: d.partial ? now : null, now });
    const known = existing.get(d.date);
    if (known) updates.push({ recordId: known.recordId, fields });
    else creates.push(fields);
    details.push(...growthDetailRows(d.date, g, now));
  }
  if (dryRun) return console.log(JSON.stringify({ [spec.name]: { creates, updates }, [detailSpec.name]: details }, null, 2));
  await table.create(id, creates);
  await table.update(id, updates);
  const known = await table.findBy(detailId, "键", details.map((r) => r.键));
  await table.create(detailId, details.filter((r) => !known.has(r.键)));
  await table.update(detailId, details.filter((r) => known.has(r.键)).map((r) => ({ recordId: known.get(r.键), fields: r })));
  console.log(`${spec.name}：新增 ${creates.length} 行，更新 ${updates.length} 行；${detailSpec.name}：${details.length} 行`);
}

export const VISITOR_TABLE = {
  name: "访客明细",
  fields: [
    ["访客", text], ["首次到访", datetime], ["最近活动", datetime],
    ["渠道", text], ["来源", text], ["来源类型", text], ["推广活动", text], ["落地页", text], ["国家", text], ["设备", text], ["语言", text],
    ["走到哪一步", text], ["浏览页数", number], ["看过的页面", text],
    ["停留超15秒", text], ["打开生成器", text], ["看了定价", text],
    ["已注册", text], ["用户编号", text], ["生成次数", number], ["发起支付", text], ["已付费", text],
    ["更新时间", datetime],
  ],
};

export const CHANNEL_TABLE = {
  name: "渠道汇总",
  fields: [
    ["键", text], ["时间范围", text], ["渠道", text],
    ["访客", number], ["停留或多看了几页", number], ["看了生成器或定价", number], ["注册", number], ["生成过", number], ["付费", number],
    ["访客→注册%", number], ["注册→生成%", number], ["生成→付费%", number],
    ["主要来源", text], ["主要落地页", text], ["主要国家", text], ["更新时间", datetime],
  ],
};

const yes = (flag) => (flag ? "是" : "否");
/** "访客 3fa9c2": enough to tell visitors apart without showing the raw browser id. */
export const visitorName = (id) => `访客 ${String(id).replace(/^u:/, "").replace(/[^a-z0-9]/gi, "").slice(0, 8).toLowerCase()}`;

export function visitorRow(v, now) {
  return clean({
    访客: visitorName(v.id), 首次到访: ms(v.firstSeen), 最近活动: ms(v.lastSeen),
    渠道: channelLabel(v.channel), 来源: v.source, 来源类型: v.medium, 推广活动: v.campaign, 落地页: v.landing, 国家: v.country, 设备: v.device, 语言: v.language,
    走到哪一步: v.stage, 浏览页数: v.pageViews, 看过的页面: v.paths.slice(0, 12).join(" → "),
    停留超15秒: yes(v.stayed), 打开生成器: yes(v.openedGenerator), 看了定价: yes(v.sawPricing),
    已注册: yes(v.userId), 用户编号: v.userId ? shortUser(v.userId) : undefined, 生成次数: v.generations, 发起支付: yes(v.startedCheckout), 已付费: yes(v.paid),
    更新时间: now * 1000,
  });
}

export function channelRows(visitors, now) {
  const rows = [];
  for (const period of periods(now)) {
    channelSummary(visitors.filter((v) => activeIn(v, period))).forEach((c, index) => {
      rows.push(clean({
        键: `${period.label}|${c.channel}`, 时间范围: `${period.order} ${period.label}`, 渠道: `${index + 1} ${c.channel}`,
        访客: c.visitors, 停留或多看了几页: c.stayed, 看了生成器或定价: c.interested, 注册: c.signups, 生成过: c.generated, 付费: c.paid,
        "访客→注册%": pctOf(c.signups, c.visitors), "注册→生成%": pctOf(c.generated, c.signups), "生成→付费%": pctOf(c.paid, c.generated),
        主要来源: c.sources, 主要落地页: c.landings, 主要国家: c.countries, 更新时间: now * 1000,
      }));
    });
  }
  return rows;
}

/** 访客明细 (one row per visitor) and 渠道汇总 (period × channel), both over the last 30 days. */
export async function syncVisitors({ query, table, now, dryRun, site = "预览站", audience = NO_AUDIENCE }) {
  const spec = forSite(VISITOR_TABLE, site);
  const channelSpec = forSite(CHANNEL_TABLE, site);
  const todayStart = Math.floor((now + BEIJING) / DAY) * DAY - BEIJING;
  const visitors = await collectVisitors(query, todayStart - 29 * DAY, now, audience);
  const rows = visitors.map((v) => visitorRow(v, now));
  const summary = channelRows(visitors, now);
  if (dryRun) return console.log(JSON.stringify({ [spec.name]: rows, [channelSpec.name]: summary }, null, 2));

  const id = await table.ensureTable({ ...spec, legacy: undefined });
  const existing = new Map((await table.allRecords(id, ["访客"])).map((r) => [r.fields.访客, r.recordId]));
  await table.create(id, rows.filter((r) => !existing.has(r.访客)));
  await table.update(id, rows.filter((r) => existing.has(r.访客)).map((r) => ({ recordId: existing.get(r.访客), fields: r })));

  const channelId = await table.ensureTable({ ...channelSpec, legacy: undefined });
  const known = new Map((await table.allRecords(channelId, ["键"])).map((r) => [r.fields.键, r.recordId]));
  await table.create(channelId, summary.filter((r) => !known.has(r.键)));
  await table.update(channelId, summary.filter((r) => known.has(r.键)).map((r) => ({ recordId: known.get(r.键), fields: r })));
  console.log(`${spec.name}：${rows.length} 行；${channelSpec.name}：${summary.length} 行`);
}

export const BACKLINK_TABLE = {
  name: "外链进度",
  fields: [
    ["站点", text], ["进度", text], ["状态说明", text], ["类型", text], ["谁找到的", text], ["域名", text],
    ["提交日期", text], ["已出链接", text], ["带来访客", number], ["带来注册", number], ["带来生成", number],
    ["免费", text], ["要挂徽章", text], ["来源标记", text], ["备注", text], ["更新时间", datetime],
  ],
};

const PROGRESS_ORDER = ["已收录", "已提交待审核", "等本人操作", "待提交", "被拒或失败", "不做"];

export function backlinkRow(b, now) {
  return clean({
    站点: b.name, 进度: `${PROGRESS_ORDER.indexOf(b.progress) + 1} ${b.progress}`, 状态说明: b.status, 类型: b.type, 谁找到的: b.group, 域名: b.domain,
    提交日期: b.submitted || "未提交", 已出链接: b.live ? "是" : "否", 带来访客: b.visitors, 带来注册: b.signups, 带来生成: b.generated,
    免费: b.free, 要挂徽章: b.badge, 来源标记: b.utmSource, 备注: b.note, 更新时间: now * 1000,
  });
}

/** 外链进度: the backlink list with what each site sent in the last 30 days. Only the live site has backlinks. */
export async function syncBacklinks({ query, table, now, dryRun, site = "预览站", audience = NO_AUDIENCE, env = process.env, fetchImpl = fetch }) {
  if (site === "预览站") return;
  const entries = await loadBacklinks(env, fetchImpl);
  if (!entries.length) return console.log("外链进度：没有配置外链清单（仓库密钥 BACKLINKS_CSV），跳过");
  const todayStart = Math.floor((now + BEIJING) / DAY) * DAY - BEIJING;
  const visitors = await collectVisitors(query, todayStart - 29 * DAY, now, audience);
  const rows = backlinkProgress(entries, visitors).map((b) => backlinkRow(b, now));
  const spec = forSite(BACKLINK_TABLE, site);
  if (dryRun) return console.log(JSON.stringify({ [spec.name]: rows }, null, 2));
  const id = await table.ensureTable({ ...spec, legacy: undefined });
  const known = new Map((await table.allRecords(id, ["站点"])).map((r) => [r.fields.站点, r.recordId]));
  await table.create(id, rows.filter((r) => !known.has(r.站点)));
  await table.update(id, rows.filter((r) => known.has(r.站点)).map((r) => ({ recordId: known.get(r.站点), fields: r })));
  console.log(`${spec.name}：${rows.length} 行`);
}

export const USER_GROWTH_TABLE = {
  name: "用户增长",
  fields: [
    ["日期", text], ["统计范围", text],
    ["新增用户", number], ["累计用户", number], ["近7天新增", number], ["前7天新增", number],
    ["访客", number], ["访客→注册%", number],
    ["新用户已生成", number], ["新用户生成率%", number], ["新用户已付费", number],
    ["累计生成过", number], ["累计生成率%", number], ["隔天回来再生成", number], ["累计付费用户", number], ["累计付费率%", number],
    ["新用户来自", text], ["新用户国家", text], ["更新时间", datetime],
  ],
};

export function userGrowthRow(date, users, g, { partialAt, now }) {
  const signupsBy = (list) => (list ?? []).filter((x) => x.signups).map((x) => `${x.label} ${x.signups}`).join("；");
  return clean({
    日期: date,
    统计范围: partialAt ? `今天截至 ${beijingClock(partialAt)}（北京时间）` : "全天",
    新增用户: users.newUsers, 累计用户: users.totalUsers, 近7天新增: users.week, 前7天新增: users.prevWeek,
    ...(g?.available ? { 访客: g.visitors, "访客→注册%": pctOf(g.signups, g.visitors) } : {}),
    新用户已生成: users.newGenerated, "新用户生成率%": pctOf(users.newGenerated, users.newUsers), 新用户已付费: users.newPaid,
    累计生成过: users.everGenerated, "累计生成率%": pctOf(users.everGenerated, users.totalUsers), 隔天回来再生成: users.returned,
    累计付费用户: users.everPaid, "累计付费率%": pctOf(users.everPaid, users.totalUsers),
    新用户来自: signupsBy(g?.channels), 新用户国家: signupsBy(g?.countries),
    更新时间: now * 1000,
  });
}

/** 用户增长: one row per Beijing day, today's row refreshed every run. */
export async function syncUserGrowth({ query, table, now, dryRun, site = "预览站", audience = NO_AUDIENCE }) {
  const spec = forSite(USER_GROWTH_TABLE, site);
  const id = await table.ensureTable({ ...spec, legacy: undefined });
  const existing = new Map((await table.allRecords(id, ["日期", "统计范围"])).map((r) => [r.fields.日期, r]));
  const creates = [];
  const updates = [];
  for (const d of daysToSync(existing, now)) {
    const users = await collectUserGrowth(query, d.from, d.to, audience);
    const g = await collectGrowthStats(query, d.from, d.to, audience).catch(() => undefined);
    const fields = userGrowthRow(d.date, users, g, { partialAt: d.partial ? now : null, now });
    const known = existing.get(d.date);
    if (known) updates.push({ recordId: known.recordId, fields });
    else creates.push(fields);
  }
  if (dryRun) return console.log(JSON.stringify({ [spec.name]: { creates, updates } }, null, 2));
  await table.create(id, creates);
  await table.update(id, updates);
  console.log(`${spec.name}：新增 ${creates.length} 行，更新 ${updates.length} 行`);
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
export async function syncUsers({ query, table, dryRun, site = "预览站", audience = NO_AUDIENCE }) {
  const spec = forSite(USER_TABLE, site);
  const id = await table.ensureTable(spec);
  const team = new Set(audience.users);
  const rows = userRows((await fetchUsers(query)).map((u) => ({ ...u, internal: Number(u.internal) || team.has(u.id) ? 1 : 0 })));
  const existing = new Map((await table.allRecords(id, USER_TABLE.fields.map(([n]) => n))).map((r) => [r.fields.用户编号, r]));
  const creates = [];
  const updates = [];
  for (const fields of rows) {
    const known = existing.get(fields.用户编号);
    if (!known) creates.push(fields);
    else if (!same(fields, known.fields)) updates.push({ recordId: known.recordId, fields });
  }
  if (dryRun) return console.log(JSON.stringify({ [spec.name]: { creates, updates } }, null, 2));
  await table.create(id, creates);
  await table.update(id, updates);
  console.log(`${spec.name}：新增 ${creates.length} 行，更新 ${updates.length} 行`);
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
export async function syncGenerations({ query, table, now, dryRun, site = "预览站" }) {
  const spec = forSite(GENERATION_TABLE, site);
  const id = await table.ensureTable(spec);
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
  if (!dryRun) console.log(`${spec.name}：新增 ${created} 行，更新 ${updated} 行`);
}

export const GSC_TABLE = {
  name: "Google搜索",
  fields: [
    ["日期", text], ["展示次数", number], ["点击次数", number], ["点击率%", number], ["平均排名", number],
    ["近28天热门词", text], ["近28天热门页", text], ["更新时间", datetime],
  ],
};

function shortPagePath(url) {
  try {
    return new URL(url).pathname || "/";
  } catch {
    return String(url || "");
  }
}

export function gscRows(summary, now) {
  const topQueries = (summary.queries ?? [])
    .slice(0, 5)
    .map((q) => `${q.key} (${q.clicks}/${q.impressions})`)
    .join("；");
  const topPages = (summary.pages ?? [])
    .slice(0, 5)
    .map((p) => `${shortPagePath(p.key)} (${p.clicks}/${p.impressions})`)
    .join("；");
  return (summary.days ?? []).map((d, idx) => clean({
    日期: d.key,
    展示次数: d.impressions,
    点击次数: d.clicks,
    "点击率%": Math.round(d.ctr * 1000) / 10,
    平均排名: d.position,
    ...(idx === 0 ? { 近28天热门词: topQueries || "暂无搜索词数据", 近28天热门页: topPages || "暂无页面数据" } : {}),
    更新时间: now * 1000,
  }));
}

export async function syncSearchConsole({ table, now, dryRun, site = "预览站", env = process.env, fetchImpl = fetch }) {
  if (site !== "正式站") return;
  const summary = await fetchGscSummary({ env, days: 28, now, fetchImpl });
  if (summary.status === "not_configured") return console.log("Google搜索：未配置仓库密钥 GSC_SERVICE_ACCOUNT_JSON，跳过");
  if (summary.status === "error") throw new Error(summary.message);
  const spec = forSite(GSC_TABLE, site);
  const id = await table.ensureTable({ ...spec, legacy: undefined });
  const rows = gscRows(summary, now);
  if (dryRun) return console.log(JSON.stringify({ [spec.name]: rows }, null, 2));
  if (!rows.length) return console.log(`${spec.name}：Search Console 暂无每日数据（0 行）`);
  const existing = new Map((await table.allRecords(id, ["日期"])).map((r) => [r.fields.日期, r]));
  const creates = rows.filter((r) => !existing.has(r.日期));
  const updates = rows.filter((r) => existing.has(r.日期)).map((r) => ({ recordId: existing.get(r.日期).recordId, fields: r }));
  await table.create(id, creates);
  await table.update(id, updates);
  console.log(`${spec.name}：新增 ${creates.length} 行，更新 ${updates.length} 行`);
}

/** False for a database the site has not been deployed to yet (no user table). */
export async function hasTables(query) {
  const rows = await query("SELECT name FROM sqlite_master WHERE type='table' AND name='user'");
  return rows.length > 0;
}

export async function main(argv = process.argv.slice(2), env = process.env, fetchImpl = fetch) {
  const dryRun = argv.includes("--dry-run");
  const config = bitableConfig(env);
  if (!config) return console.log("未配置 FEISHU_APP_ID / FEISHU_APP_SECRET / FEISHU_BITABLE_URL，跳过飞书数据表同步");
  if (config.error) throw new Error(config.error);
  if (!env.CLOUDFLARE_API_TOKEN || !env.CLOUDFLARE_ACCOUNT_ID) return console.log("未配置 CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID，跳过飞书数据表同步");

  const site = env.SITE_LABEL?.trim() || "预览站";
  // Another site without its own database would silently read the preview one: skip instead of mixing them.
  if (site !== "预览站" && !env.SITE_D1_DATABASE_ID?.trim()) return console.log(`未配置${site}的数据库 id（SITE_D1_DATABASE_ID），跳过`);
  const query = makeD1(env, fetchImpl);
  if (site !== "预览站" && !(await hasTables(query))) return console.log(`${site}的数据库还没建表（网站还没部署上去），跳过`);
  const table = makeBitable(config, fetchImpl);
  const now = Math.floor(Date.now() / 1000);
  // The team's own browsers and accounts are left out of the daily and acquisition sheets.
  const audience = await loadInternalAudience(query, env);
  const failures = [];
  for (const [name, sync] of [["访客明细和渠道汇总", syncVisitors], ["外链进度", syncBacklinks], ["Google搜索", syncSearchConsole], ["用户增长", syncUserGrowth], ["每日数据", syncDaily], ["获客数据", syncGrowth], ["用户", syncUsers], ["生成记录", syncGenerations]]) {
    try {
      await sync({ query, table, now, dryRun, site, audience, env, fetchImpl });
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
