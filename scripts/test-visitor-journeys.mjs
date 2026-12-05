// node scripts/test-visitor-journeys.mjs   Real SQL against in-memory SQLite, no network.
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { channelOf, isDirectoryHost } from "./growth-stats.mjs";
import { loadInternalAudience } from "./internal-audience.mjs";
import { channelRows, visitorName, visitorRow } from "./feishu-table-sync.mjs";
import { channelSummary, collectVisitors, stageOf } from "./visitor-journeys.mjs";

const now = 1796356800; // 2026-12-04 12:00 Beijing
const db = new DatabaseSync(":memory:");
db.exec(`
  CREATE TABLE analytics_events (id INTEGER PRIMARY KEY, event_name TEXT, anonymous_id TEXT, user_id TEXT, properties TEXT, occurred_at INTEGER);
  CREATE TABLE user (id TEXT, createdAt INTEGER, email TEXT, isAdmin INTEGER, isSuperAccount INTEGER);
  CREATE TABLE videos (id INTEGER PRIMARY KEY, user_id TEXT, created_at INTEGER);
  CREATE TABLE credit_transactions (id INTEGER PRIMARY KEY, user_id TEXT, trans_type TEXT, created_at INTEGER);
`);
const ev = db.prepare("INSERT INTO analytics_events (event_name, anonymous_id, user_id, properties, occurred_at) VALUES (?,?,?,?,?)");
const pv = (anon, user, at, props) => ev.run("page_view", anon, user, JSON.stringify(props), at);
// A: from a directory with UTM, signs up, generates, pays.
pv("anon-a", null, now - 3000, { path: "/zh/pricing", source: "futuretools", utm_source: "futuretools", utm_medium: "directory", utm_campaign: "launch", country: "US", device: "桌面" });
pv("anon-a", "user-a", now - 2900, { path: "/ai/video", source: "accounts.google.com" });
ev.run("generator_opened", "anon-a", "user-a", "{}", now - 2800);
ev.run("checkout_started", null, "user-a", "{}", now - 2700);
// B: from ChatGPT, one page.
pv("anon-b", null, now - 2000, { path: "/", source: "chatgpt.com", country: "JP", device: "手机" });
// C: Google search yesterday, stays.
pv("anon-c", null, now - 90000, { path: "/models/veo-3-1", source: "www.google.com", country: "GB", device: "桌面" });
ev.run("stayed_15s", "anon-c", null, "{}", now - 89980);
// Team browser: opened the admin.
pv("anon-team", "user-team", now - 1000, { path: "/", source: "直接访问" });
ev.run("admin_opened", "anon-team", "user-team", "{}", now - 900);
db.prepare("INSERT INTO user VALUES (?,?,?,0,0)").run("user-a", now - 2950, "a@example.com");
db.prepare("INSERT INTO user VALUES (?,?,?,0,0)").run("user-team", now - 99999, "t@example.com");
db.prepare("INSERT INTO videos (user_id, created_at) VALUES (?,?)").run("user-a", now - 2750);
db.prepare("INSERT INTO credit_transactions (user_id, trans_type, created_at) VALUES (?,?,?)").run("user-a", "ORDER_PAY", now - 2600);
const query = async (sql, params = []) => db.prepare(sql).all(...params);

test("utm_medium decides the channel when the source is not a known host", () => {
  assert.equal(channelOf({ source: "futuretools", utmMedium: "directory" }), "外链");
  assert.equal(channelOf({ source: "wechat", utmMedium: "group" }), "社媒");
  assert.equal(channelOf({ source: "somegroup", utmMedium: "community" }), "社媒");
  assert.equal(channelOf({ source: "google", utmMedium: "cpc" }), "广告");
  assert.equal(channelOf({ source: "google" }), "搜索");
  assert.equal(channelOf({ source: "perplexity" }), "AI 引擎");
  assert.equal(channelOf({ source: "www.futurepedia.io" }), "外链");
  assert.ok(isDirectoryHost("www.futurepedia.io") && isDirectoryHost("alternativeto.net") && !isDirectoryHost("producthunt.com"));
});

test("one record per visitor with source, journey and how far they got; team left out", async () => {
  const audience = await loadInternalAudience(query, {});
  const visitors = await collectVisitors(query, now - 30 * 86400, now, audience);
  assert.deepEqual(visitors.map((v) => v.id).sort(), ["anon-a", "anon-b", "anon-c"]);
  const a = visitors.find((v) => v.id === "anon-a");
  assert.equal(a.channel, "外链");
  assert.equal(a.source, "futuretools");
  assert.equal(a.medium, "目录站");
  assert.equal(a.landing, "/pricing");
  assert.equal(a.userId, "user-a");
  assert.equal(a.stage, "6 已付费");
  assert.equal(a.startedCheckout, true);
  assert.deepEqual(a.paths, ["/pricing", "/ai/video"]);
  assert.equal(visitors.find((v) => v.id === "anon-b").channel, "AI 引擎");
  assert.equal(visitors.find((v) => v.id === "anon-b").stage, "1 只看了一页就走");
  assert.equal(visitors.find((v) => v.id === "anon-c").channel, "搜索");

  const row = visitorRow(a, now);
  assert.equal(row.访客, visitorName("anon-a"));
  assert.equal(row.渠道, "外链和导航站");
  assert.equal(row.已付费, "是");
  assert.equal(row.看过的页面, "/pricing → /ai/video");

  const summary = channelSummary(visitors);
  assert.equal(summary.length, 8, "six channels, 疑似自动或秒退, 合计");
  assert.deepEqual(summary.find((c) => c.channel === "外链和导航站"), { channel: "外链和导航站", visitors: 1, stayed: 1, interested: 1, signups: 1, generated: 1, paid: 1, sources: "futuretools 1", landings: "/pricing 1", countries: "美国 1" });
  assert.equal(summary.at(-1).visitors, 3);

  const rows = channelRows(visitors, now);
  assert.equal(rows.length, 32);
  assert.equal(rows.find((r) => r.键 === "今天|合计").访客, 2);
  assert.equal(rows.find((r) => r.键 === "昨天|搜索（SEO）").访客, 1);
  assert.equal(rows.find((r) => r.键 === "近7天|合计").访客, 3);
});

test("stages read in funnel order", () => {
  assert.equal(stageOf({ pageViews: 1 }), "1 只看了一页就走");
  assert.equal(stageOf({ pageViews: 3 }), "2 停留或多看了几页");
  assert.equal(stageOf({ pageViews: 1, sawPricing: true }), "3 看了生成器或定价");
  assert.equal(stageOf({ pageViews: 1, userId: "u" }), "4 已注册");
});

test("visitors the dashboard sets aside are marked, and the channel table counts people", async () => {
  const local = new DatabaseSync(":memory:");
  local.exec(`
    CREATE TABLE analytics_events (id INTEGER PRIMARY KEY, event_name TEXT, anonymous_id TEXT, user_id TEXT, properties TEXT, occurred_at INTEGER);
    CREATE TABLE user (id TEXT, createdAt INTEGER, email TEXT, isAdmin INTEGER, isSuperAccount INTEGER);
    CREATE TABLE videos (id INTEGER PRIMARY KEY, user_id TEXT, created_at INTEGER);
    CREATE TABLE credit_transactions (id INTEGER PRIMARY KEY, user_id TEXT, trans_type TEXT, created_at INTEGER);
  `);
  const add = local.prepare("INSERT INTO analytics_events (event_name, anonymous_id, user_id, properties, occurred_at) VALUES (?,?,?,?,?)");
  const view = (anon, at, props) => add.run("page_view", anon, null, JSON.stringify({ device: "桌面", ...props }), at);
  view("linux", now - 500, { path: "/models/x", source: "www.google.com", os: "Linux" });
  view("burst", now - 400, { path: "/pricing", source: "直接访问" });
  add.run("pricing_viewed", "burst", null, "{}", now - 400);
  view("person", now - 300, { path: "/pricing", source: "直接访问" });
  add.run("pricing_plan_clicked", "person", null, "{}", now - 290);
  view("reader", now - 200, { path: "/", source: "www.google.com", os: "Linux" });
  view("reader", now - 150, { path: "/guides/a", os: "Linux" });
  view("reader", now - 100, { path: "/guides/b", os: "Linux" });
  const q = async (sql, params = []) => local.prepare(sql).all(...params);
  const visitors = await collectVisitors(q, now - 86400, now, await loadInternalAudience(q, {}));
  const flagged = Object.fromEntries(visitors.map((v) => [v.id, v.suspected !== ""]));
  assert.deepEqual(flagged, { linux: true, burst: true, person: false, reader: false });
  const summary = channelSummary(visitors);
  assert.deepEqual(summary.slice(-2).map((c) => [c.channel, c.visitors]), [["疑似自动或秒退", 2], ["合计", 2]]);
  assert.equal(summary.find((c) => c.channel === "直接访问").visitors, 1);
  assert.equal(summary.find((c) => c.channel === "搜索（SEO）").visitors, 1);
});
