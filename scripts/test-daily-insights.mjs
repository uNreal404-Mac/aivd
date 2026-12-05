#!/usr/bin/env node
/**
 * Tests for the numbers the reports can be trusted on (team left out, sign-in returns
 * not counted as search, fake crawlers dropped) and for 「诊断与建议」.
 * Real SQL against in-memory SQLite. No network.   node scripts/test-daily-insights.mjs
 */
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { collectTrend, dailyInsights, insightLines } from "./daily-insights.mjs";
import { channelOf, collectGrowthStats, growthHighlights, suspectedReason } from "./growth-stats.mjs";
import { NO_AUDIENCE, collectCrawls, isProbePath, loadInternalAudience, resolveInternalAudience } from "./internal-audience.mjs";
import { buildDailyCard } from "./site-ops-cards.mjs";
import { collectDailyStats } from "./site-ops-report.mjs";

const DAY = 86400;
const START = Date.UTC(2026, 11, 3, 0, 0, 0) / 1000 - 8 * 3600; // 2026-12-03 00:00 Beijing
const at = (h, m = 0) => START + h * 3600 + m * 60;

function seed() {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE user (id TEXT PRIMARY KEY, email TEXT, createdAt INTEGER, isAdmin INTEGER DEFAULT 0, isSuperAccount INTEGER DEFAULT 0, registrationCountry TEXT);
    CREATE TABLE videos (id INTEGER PRIMARY KEY, user_id TEXT, model TEXT, provider TEXT, media_type TEXT, status TEXT, error_message TEXT, created_at INTEGER, updated_at INTEGER);
    CREATE TABLE credit_transactions (id INTEGER PRIMARY KEY, user_id TEXT, trans_type TEXT, credits INTEGER, created_at INTEGER);
    CREATE TABLE analytics_events (id INTEGER PRIMARY KEY, event_name TEXT, anonymous_id TEXT, user_id TEXT, event_key TEXT, properties TEXT DEFAULT '{}', occurred_at INTEGER);`);
  const user = db.prepare("INSERT INTO user (id,email,createdAt) VALUES (?,?,?)");
  user.run("owner", "owner@example.test", at(19, 52));
  user.run("partner", "partner@example.test", at(20, 1));
  user.run("stranger", "stranger@example.test", at(21));
  const ev = db.prepare("INSERT INTO analytics_events (event_name,anonymous_id,user_id,properties,occurred_at) VALUES (?,?,?,?,?)");
  const pv = (anon, userId, props, time) => ev.run("page_view", anon, userId, JSON.stringify(props), time);
  // The owner: direct, signs in with Google (the cookie then says google), opens the admin a day later.
  pv("owner-laptop", null, { path: "/", source: "直接访问" }, at(19, 38));
  for (let i = 0; i < 20; i += 1) pv("owner-laptop", "owner", { path: "/pricing", source: "google", utm_source: "google", utm_medium: "organic" }, at(19, 53, i));
  pv("owner-phone", "owner", { path: "/zh/video", source: "直接访问" }, at(20, 30));
  ev.run("admin_opened", "owner-laptop", null, "{}", at(34));
  // The partner is only known by email.
  pv("partner-laptop", "partner", { path: "/", source: "accounts.google.com" }, at(20, 2));
  // Strangers: one from real Google search who signs up, one direct who signed in with Google.
  pv("s1", null, { path: "/models/kling-4-0", source: "google", utm_source: "google", utm_medium: "organic", country: "US", device: "桌面" }, at(21));
  pv("s1", "stranger", { path: "/video", source: "google", utm_source: "google" }, at(21, 5));
  ev.run("stayed_15s", "s1", null, "{}", at(21, 1));
  pv("s2", null, { path: "/zh", source: "直接访问", country: "JP", device: "手机" }, at(22));
  pv("s2", null, { path: "/zh/pricing", source: "accounts.google.com" }, at(22, 3));
  ev.run("checkout_started", null, "owner", "{}", at(20, 44));
  const bot = (name, path, time, trust) => ev.run("bot_crawl", name, null, JSON.stringify({ bot: name, path, ...(trust ? { trust } : {}) }), time);
  bot("Googlebot", "/robots.txt", at(20));
  bot("Googlebot", "/pricing", at(20, 1));
  bot("Googlebot", "/.env.production", at(20, 2));
  bot("Googlebot", "/wp-login.php", at(20, 3));
  bot("Bingbot", "/", at(20, 4), "fake");
  bot("GPTBot", "/llms.txt", at(20, 5), "unverified");
  const video = db.prepare("INSERT INTO videos (user_id,model,media_type,status,error_message,created_at,updated_at) VALUES (?,?,?,?,?,?,?)");
  video.run("owner", "seedream-5-5", "image", "COMPLETED", null, at(20, 10), at(20, 11));
  video.run("stranger", "veo-3.1", "video", "COMPLETED", null, at(21, 10), at(21, 12));
  return db;
}

const queryOf = (db) => async (sql, params = []) => db.prepare(sql).all(...params);

test("the team is found from the admin browser, its accounts, their other browsers and the email list", async () => {
  const query = queryOf(seed());
  const bare = await loadInternalAudience(query, {});
  assert.deepEqual(bare.browsers, ["owner-laptop", "owner-phone"]);
  assert.deepEqual(bare.users, ["owner"]);
  const full = await loadInternalAudience(query, { ANALYTICS_INTERNAL_EMAILS: "Partner@example.test" });
  assert.deepEqual(full.browsers, ["owner-laptop", "owner-phone", "partner-laptop"]);
  assert.deepEqual(full.users, ["owner", "partner"]);
  assert.deepEqual(resolveInternalAudience({}).users, []);
});

test("daily numbers count strangers only and say what the team did", async () => {
  const query = queryOf(seed());
  const audience = await loadInternalAudience(query, { ANALYTICS_INTERNAL_EMAILS: "partner@example.test" });
  const raw = await collectDailyStats(query, START, START + DAY, NO_AUDIENCE);
  assert.equal(raw.pageViews, 27);
  const day = await collectDailyStats(query, START, START + DAY, audience);
  assert.equal(day.pageViews, 4);
  assert.equal(day.visitors, 2);
  assert.equal(day.signups, 1);
  assert.equal(day.totalUsers, 1);
  assert.equal(day.jobs, 1);
  assert.equal(day.checkoutUsers, 0); // the owner's own checkout test
  assert.deepEqual(day.team, { browsers: 3, accounts: 2, pageViews: 23, signups: 2, jobs: 1, failed: 0 });
});

test("a Google sign-in return is not search; real search still is", async () => {
  assert.equal(channelOf({ source: "accounts.google.com" }), "直接访问");
  assert.equal(channelOf({ source: "checkout.stripe.com" }), "直接访问");
  assert.equal(channelOf({ source: "mail.google.com" }), "外链");
  assert.equal(channelOf({ source: "www.google.com" }), "搜索");
  assert.equal(channelOf({ source: "google" }), "搜索");
  assert.equal(channelOf({ source: "gemini.google.com" }), "AI 引擎");

  const query = queryOf(seed());
  const audience = await loadInternalAudience(query, { ANALYTICS_INTERNAL_EMAILS: "partner@example.test" });
  const growth = await collectGrowthStats(query, START, START + DAY, audience);
  assert.equal(growth.visitors, 2);
  assert.equal(growth.signups, 1);
  const channels = Object.fromEntries(growth.channels.map((c) => [c.label, c.visitors]));
  assert.deepEqual(channels, { 搜索: 1, 直接访问: 1 });
  assert.equal(growth.sources.find((s) => s.label === "accounts.google.com"), undefined);
  // Without the audience the owner still reads as direct: the source is the first page view ever.
  const everyone = await collectGrowthStats(query, START, START + DAY, NO_AUDIENCE);
  assert.equal(everyone.channels.find((c) => c.label === "搜索").visitors, 1);
});

test("next day, a visitor whose cookie was written after signing in is still direct", async () => {
  const db = seed();
  db.prepare("INSERT INTO analytics_events (event_name,anonymous_id,user_id,properties,occurred_at) VALUES (?,?,?,?,?)")
    .run("page_view", "s2", null, JSON.stringify({ path: "/zh", source: "google", utm_source: "google", utm_medium: "organic" }), at(30));
  // Stays, so the one-page direct visit is a person (see suspectedReason).
  db.prepare("INSERT INTO analytics_events (event_name,anonymous_id,user_id,properties,occurred_at) VALUES (?,?,?,?,?)").run("stayed_15s", "s2", null, "{}", at(30, 1));
  const growth = await collectGrowthStats(queryOf(db), START + DAY, START + 2 * DAY, NO_AUDIENCE);
  assert.deepEqual(growth.channels.filter((c) => c.visitors).map((c) => c.label), ["直接访问"]);
});

test("suspectedReason follows the admin dashboard's rules", () => {
  // Same cases as "sets probable bots…" / "does not take a page that sends its own events…"
  // in apps/video/tests/admin-user-growth.test.ts.
  const base = { channel: "直接访问", os: "", device: "桌面", pageViews: 1, distinctPaths: 1, stayed: false, registered: false, acted: false };
  const flagged = (over) => suspectedReason({ ...base, ...over }) !== "";
  assert.equal(flagged({ channel: "搜索", os: "Linux", stayed: true }), true, "Linux desktop, one page, even after 15 s");
  assert.equal(flagged({}), true, "direct, one page, under 15 s");
  assert.equal(flagged({ pageViews: 2, distinctPaths: 1 }), true, "a reload of the same page is still one page");
  assert.equal(flagged({ channel: "搜索", os: "Linux", registered: true }), false, "signed up");
  assert.equal(flagged({ acted: true }), false, "did something on the page");
  assert.equal(flagged({ stayed: true }), false, "direct but stayed");
  assert.equal(flagged({ pageViews: 2, distinctPaths: 2 }), false, "direct, went on to another page");
  assert.equal(flagged({ channel: "搜索" }), false, "one quick page from search is not flagged");
  assert.equal(flagged({ channel: "搜索", os: "Linux", device: "手机" }), false, "Linux, but not a desktop");
  assert.equal(flagged({ channel: "搜索", os: "Linux", pageViews: 3, distinctPaths: 3 }), false, "Linux desktop reading three pages");
});

test("the daily numbers leave probable bots and instant bounces out, as the dashboard does", async () => {
  const db = seed();
  const before = await collectGrowthStats(queryOf(db), START, START + DAY, NO_AUDIENCE);
  const ev = db.prepare("INSERT INTO analytics_events (event_name,anonymous_id,user_id,properties,occurred_at) VALUES (?,?,?,?,?)");
  const pv = (anon, props, time) => ev.run("page_view", anon, null, JSON.stringify({ device: "桌面", ...props }), time);
  // Set aside: a Linux desktop "Google" visitor on one page; a direct one-pager on the generator
  // (the page sends generator_opened by itself on load).
  pv("bot-linux", { path: "/models/veo-3-1", source: "www.google.com", os: "Linux" }, at(9));
  ev.run("stayed_15s", "bot-linux", null, "{}", at(9, 1));
  pv("bot-burst", { path: "/ai/video", source: "直接访问" }, at(10));
  ev.run("generator_opened", "bot-burst", null, "{}", at(10));
  // People: a direct one-pager who picked a model; a Linux desktop visitor who signed in.
  pv("p-picked", { path: "/ai/video", source: "直接访问" }, at(11));
  ev.run("model_selected", "p-picked", null, "{}", at(11, 1));
  pv("p-linux", { path: "/pricing", source: "www.google.com", os: "Linux" }, at(12));
  ev.run("checkout_started", "p-linux", "stranger", "{}", at(12, 1));
  const after = await collectGrowthStats(queryOf(db), START, START + DAY, NO_AUDIENCE);
  assert.equal(after.visitors - before.visitors, 2);
  assert.equal(after.suspectedVisitors - before.suspectedVisitors, 2);
  assert.equal(after.newVisitors - before.newVisitors, 2);
  assert.equal(after.engaged, before.engaged, "the Linux bot's stayed_15s is not counted");
  assert.equal(after.pageViews - before.pageViews, 2);
  const channel = (stats, label) => stats.channels.find((c) => c.label === label)?.visitors ?? 0;
  assert.equal(channel(after, "直接访问") - channel(before, "直接访问"), 1);
  assert.equal(channel(after, "搜索") - channel(before, "搜索"), 1);
  assert.equal(after.landings.find((l) => l.label === "/models/veo-3-1"), undefined);
  assert.match(growthHighlights(after).join("\n"), new RegExp(`另有疑似自动或秒退 ${after.suspectedVisitors}（不计入）`));
});

test("probes and rows marked fake are not crawler visits", async () => {
  for (const path of ["/.env.production", "/.git/config", "/wp-login.php", "/index.php"]) assert.equal(isProbePath(path), true, path);
  for (const path of ["/", "/robots.txt", "/sitemap.xml", "/llms.txt", "/models/kling-4-0", "/.well-known/security.txt"]) assert.equal(isProbePath(path), false, path);
  const crawls = await collectCrawls(queryOf(seed()), START, START + DAY);
  assert.deepEqual(crawls.bots, [{ bot: "Googlebot", hits: 2, uniquePaths: 2 }, { bot: "GPTBot", hits: 1, uniquePaths: 1 }]);
  assert.equal(crawls.dropped, 2);
});

const baseDay = (over = {}) => ({
  trafficAvailable: true, pageViews: 0, visitors: 0, engaged: 0, generatorOpens: 0, pricingViews: 0, pricingVisitors: 0, checkoutUsers: 0, siteErrors: 0,
  sources: [], blocked: [], signups: 0, totalUsers: 0, signupsGenerated: 0, generationUsers: 0, jobs: 0, completed: 0, failed: 0, stuck: 0,
  byMedia: [], byModel: [], failureReasons: [], paidUsers: 0, payments: 0, creditsBought: 0, creditsSpent: 0, creditsGranted: 0,
  team: { browsers: 0, accounts: 0, pageViews: 0, signups: 0, jobs: 0, failed: 0 }, ...over,
});
const texts = (list) => list.map((i) => `${i.level}:${i.text}`);

test("a small sample gets no verdict, only the numbers", () => {
  const insights = dailyInsights({ day: baseDay({ visitors: 2 }), week: baseDay({ visitors: 5, signups: 1, signupsGenerated: 0, engaged: 0 }), siteLabel: "正式站" });
  assert.deepEqual(texts(insights), ["info:样本还太小，没有可以下结论的变化"]);
  assert.match(insightLines(insights)[0], /访客 5 人 · 注册 1 人/);
});

test("faults fire on counts", () => {
  const day = baseDay({
    stuck: 1, completed: 3, failed: 2, jobs: 5,
    byModel: [{ label: "veo-3.1", total: 4, failed: 2 }, { label: "seedream", total: 1, failed: 0 }],
    failureReasons: [{ label: "上游余额不足", total: 2 }],
  });
  const got = texts(dailyInsights({ day, week: baseDay({ checkoutUsers: 3, paidUsers: 0 }) }));
  assert.deepEqual(got, [
    "red:有 1 个生成任务超过 30 分钟还没结束",
    "red:模型 veo-3.1 失败偏多",
    "red:有生成因为上游余额或鉴权失败",
    "red:有人点了购买但没有一笔付成功",
  ]);
});

test("conversion rules wait for a minimum sample and print the fraction", () => {
  const week = baseDay({ visitors: 40, engaged: 4, signups: 6, signupsGenerated: 1, pricingVisitors: 12 });
  const insights = dailyInsights({ day: baseDay(), week });
  assert.deepEqual(texts(insights), [
    "yellow:大多数访客没停留就走了",
    "yellow:看了定价的人没有一个去下单",
    "yellow:注册后多数人没有生成过任何东西",
  ]);
  assert.match(insights[0].basis, /4\/40（10%）/);
  assert.match(insights[2].basis, /1\/6（17%）/);
  // Below the minimum: silent.
  const quiet = dailyInsights({ day: baseDay(), week: baseDay({ visitors: 19, engaged: 0, signups: 4, signupsGenerated: 0, pricingVisitors: 9 }) });
  assert.equal(quiet.some((i) => i.level === "yellow"), false);
});

test("trend rules: a real drop, no outside visitors, no crawlers", () => {
  const days = (visitors, crawls = visitors.map(() => 5)) => visitors.map((v, i) => ({ visitors: v, signups: 0, crawls: crawls[i], searchCrawls: crawls[i] }));
  const drop = dailyInsights({ day: baseDay(), week: baseDay({ visitors: 240, engaged: 100 }), trend: days([40, 45, 50, 42, 48, 15]), siteLabel: "正式站" });
  assert.ok(texts(drop).includes("yellow:访客比前几天少了一半以上"));
  // 3 → 1 is not a drop worth a line.
  const noise = dailyInsights({ day: baseDay(), week: baseDay({ visitors: 9 }), trend: days([3, 2, 3, 1]), siteLabel: "正式站" });
  assert.equal(noise.some((i) => i.text.includes("少了一半")), false);
  const empty = dailyInsights({ day: baseDay(), week: baseDay(), trend: days([4, 0, 0, 0], [3, 2, 0, 0]), siteLabel: "正式站" });
  assert.deepEqual(texts(empty), ["yellow:已经连续 3 天没有团队以外的访客", "yellow:已经连续 2 天没有任何搜索或 AI 爬虫来抓"]);
  // The preview site is not open to the public: no such lines there.
  assert.equal(dailyInsights({ day: baseDay(), week: baseDay(), trend: days([0, 0, 0], [0, 0, 0]) }).some((i) => i.level === "yellow"), false);
});

test("good news names the source to push", () => {
  const growth = { available: true, sources: [{ label: "直接访问", visitors: 9, signups: 1 }, { label: "reddit", visitors: 6, signups: 2 }], landings: [{ label: "/", visitors: 8, signups: 1 }, { label: "/alternatives/higgsfield", visitors: 5, signups: 1 }] };
  const got = texts(dailyInsights({ day: baseDay({ payments: 1, paidUsers: 1, creditsBought: 500 }), week: baseDay({ visitors: 15 }), growth }));
  assert.deepEqual(got.filter((t) => t.startsWith("green")), ["green:来源「reddit」带来了注册", "green:落地页 /alternatives/higgsfield 有人在进", "green:当天有 1 笔付费"]);
});

test("trend and card run end to end on the seeded day", async () => {
  const query = queryOf(seed());
  const audience = await loadInternalAudience(query, { ANALYTICS_INTERNAL_EMAILS: "partner@example.test" });
  const trend = await collectTrend(query, START - 6 * DAY, START + DAY, audience);
  assert.equal(trend.length, 7);
  assert.deepEqual(trend.at(-1), { from: START, to: START + DAY, visitors: 2, signups: 1, crawls: 3, searchCrawls: 2 });
  const day = await collectDailyStats(query, START, START + DAY, audience);
  const week = await collectDailyStats(query, START - 6 * DAY, START + DAY, audience);
  const insights = dailyInsights({ day, week, trend, siteLabel: "正式站" });
  const text = JSON.stringify(buildDailyCard({ date: "2026-12-03", day, insights, siteLabel: "正式站", siteUrl: "https://aivd.ai" }));
  assert.match(text, /诊断与建议/);
  assert.match(text, /样本还太小/);
  assert.match(text, /已剔除团队自己的 3 个浏览器和 2 个账号/);
  assert.match(text, /另有团队自己：浏览 23 次 · 注册 2 个 · 生成 1 次/);
  assert.doesNotMatch(text, /example\.test/);
});
