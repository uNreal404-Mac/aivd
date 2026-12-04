#!/usr/bin/env node
/**
 * Tests for 「用户报错同步」 and 「后台数据日报」. Runs the real SQL against an
 * in-memory SQLite copy of the site's tables behind a fake D1 HTTP API.
 * No network, no credentials.   node scripts/test-site-ops.mjs
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { beijingDate, buildErrorCard, classifyError, groupIncidents, scrubError, toIncident } from "./site-ops-cards.mjs";
import { DAILY_CARD_VERSION, collectDailyStats, fetchIncidents, main, makeD1, plan, sampleDay, sampleIncidents } from "./site-ops-report.mjs";

const SCHEMA = `
CREATE TABLE user (id TEXT PRIMARY KEY, email TEXT, createdAt INTEGER);
CREATE TABLE videos (id INTEGER PRIMARY KEY, uuid TEXT, user_id TEXT, model TEXT, provider TEXT, media_type TEXT, status TEXT,
  error_message TEXT, created_at INTEGER, updated_at INTEGER);
CREATE TABLE credit_transactions (id INTEGER PRIMARY KEY, user_id TEXT, trans_type TEXT, credits INTEGER, created_at INTEGER);
CREATE TABLE creative_workflows (id TEXT PRIMARY KEY, created_at INTEGER);`;
const EVENTS = `CREATE TABLE analytics_events (id INTEGER PRIMARY KEY, event_name TEXT, anonymous_id TEXT, user_id TEXT,
  event_key TEXT, properties TEXT DEFAULT '{}', occurred_at INTEGER);`;

/** Fake fetch speaking the D1 HTTP query API, backed by node:sqlite. */
function fakeD1(db, sent = []) {
  return async (url, init) => {
    if (String(url).includes("open.feishu.cn")) {
      sent.push(JSON.parse(init.body));
      return new Response(JSON.stringify({ code: 0 }), { status: 200 });
    }
    const { sql, params } = JSON.parse(init.body);
    try {
      const results = db.prepare(sql).all(...params);
      return new Response(JSON.stringify({ success: true, result: [{ results }] }), { status: 200 });
    } catch (error) {
      return new Response(JSON.stringify({ success: false, errors: [{ code: 7500, message: String(error.message) }] }), { status: 400 });
    }
  };
}

const DAY_START = Date.UTC(2026, 11, 1, 0, 0, 0) / 1000 - 8 * 3600; // 2026-12-01 00:00 Beijing
const at = (h, m = 0) => DAY_START + h * 3600 + m * 60;

function seed({ events = true } = {}) {
  const db = new DatabaseSync(":memory:");
  db.exec(SCHEMA);
  if (events) db.exec(EVENTS);
  const user = db.prepare("INSERT INTO user VALUES (?,?,?)");
  user.run("u1aaaaaa", "first.person@gmail.com", at(-30 * 24));
  user.run("u2bbbbbb", "second@qq.com", at(10));
  user.run("u3cccccc", "third@x.com", at(23, 50)); // still 12-01 in Beijing
  user.run("u4dddddd", "next@x.com", at(24, 10)); // 12-02
  const video = db.prepare("INSERT INTO videos (uuid,user_id,model,media_type,status,error_message,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)");
  video.run("v1", "u1aaaaaa", "veo-3.1", "video", "COMPLETED", null, at(9), at(9, 3));
  video.run("v2", "u2bbbbbb", "veo-3.1", "video", "FAILED", "kie: The current credits are insufficient. Please top up.", at(11), at(11, 1));
  video.run("v3", "u1aaaaaa", "veo-3.1", "video", "FAILED", "kie: The current credits are insufficient. Please top up.", at(11, 5), at(11, 6));
  video.run("v4", "u2bbbbbb", "nano-banana-pro", "image", "FAILED", "Content flagged by safety system for user second@qq.com", at(12), at(12, 1));
  video.run("v5", "u2bbbbbb", "nano-banana-pro", "image", "COMPLETED", null, at(12, 10), at(12, 11));
  video.run("v6", "u1aaaaaa", "wan2.6", "video", "GENERATING", null, at(20), at(20));
  const tx = db.prepare("INSERT INTO credit_transactions (user_id,trans_type,credits,created_at) VALUES (?,?,?,?)");
  tx.run("u2bbbbbb", "NEW_USER", 50, at(10));
  tx.run("u2bbbbbb", "ORDER_PAY", 1000, at(10, 30));
  tx.run("u1aaaaaa", "VIDEO_CONSUME", -75, at(9, 3));
  tx.run("u2bbbbbb", "VIDEO_CONSUME", -20, at(12, 11));
  if (events) {
    const ev = db.prepare("INSERT INTO analytics_events (event_name,anonymous_id,user_id,properties,occurred_at) VALUES (?,?,?,?,?)");
    ev.run("page_view", "a1", null, JSON.stringify({ utm_source: "twitter" }), at(8));
    ev.run("page_view", "a1", null, "{}", at(8, 1));
    ev.run("page_view", "a2", null, "{}", at(9));
    ev.run("page_view", "a3", null, "{}", at(-1)); // previous day
    ev.run("generator_opened", "a1", null, "{}", at(8, 2));
    ev.run("generation_blocked", "a2", null, JSON.stringify({ reason: "积分不足" }), at(9, 30));
    ev.run("api_error", null, "u2bbbbbb", JSON.stringify({ endpoint: "/api/v1/video/generate", status: 500, message: "boom token=sk-abcdefghijklmnopqrstuvwxyz" }), at(11, 30));
  }
  return db;
}

test("classifies and scrubs errors", () => {
  assert.equal(classifyError("kie: The current credits are insufficient").key, "provider_balance");
  assert.equal(classifyError("Insufficient credits. Required: 75").key, "user_credits");
  assert.equal(classifyError("Content flagged by safety").key, "content");
  assert.equal(classifyError("Task 1234 timed out").key, "timeout");
  assert.equal(classifyError("weird thing 123").key, classifyError("weird thing 456").key);
  const s = scrubError("failed for a.b@c.com at https://x.y/z?token=1 with sk-ABCDEFGHIJKLMNOPQRS");
  assert.ok(!s.includes("a.b@c.com") && !s.includes("https://") && !s.includes("ABCDEFGHIJ"), s);
});

test("merges the same problem into one line and never shows emails", () => {
  const card = buildErrorCard({ from: at(11), to: at(12), incidents: sampleIncidents(at(12)) });
  const text = JSON.stringify(card);
  assert.equal(card.card.header.template, "red");
  assert.match(text, /veo-3\.1/);
  assert.match(text, /3 次/);
  assert.match(text, /2 位用户/);
  assert.match(text, /\/zh\/canvas/);
  assert.ok(!/@/.test(text.replace(/\\u003c|<\/?font[^>]*>/g, "")), "no @ (emails) in card");
  const groups = groupIncidents(sampleIncidents(at(12)));
  assert.equal(groups[0].count, 3);
});

test("marks repeats from the last hour as ongoing", () => {
  const incidents = sampleIncidents(at(12));
  const key = groupIncidents(incidents)[0].key;
  const text = JSON.stringify(buildErrorCard({ from: 0, to: 1, incidents, seenRecently: new Set([key]) }));
  assert.match(text, /持续中/);
});

test("plan: errors since last run, daily once after 09:00 Beijing", () => {
  const nine = DAY_START + 24 * 3600 + 9 * 3600; // 12-02 09:00 Beijing
  assert.equal(plan(nine - 60, {}).daily, null);
  const due = plan(nine + 60, {});
  assert.equal(due.daily.date, "2026-12-01");
  assert.equal(due.daily.from, DAY_START);
  assert.equal(plan(nine + 60, { lastDailyDate: "2026-12-01", dailyCardVersion: DAILY_CARD_VERSION }).daily, null);
  assert.equal(plan(nine + 60, { lastDailyDate: "2026-12-01" }).daily.resend, true, "a new card layout is sent once more");
  assert.equal(due.daily.resend, false);
  const e = plan(nine + 60, { lastErrorTo: nine - 600 }).errors;
  assert.equal(e.from, nine - 600);
  assert.ok(plan(nine, { lastErrorTo: 0 }).errors.from >= nine - 6 * 3600 - 60, "long gaps are capped");
});

test("fetches failed generations and site errors from D1", async () => {
  const query = makeD1({ CLOUDFLARE_ACCOUNT_ID: "acc", CLOUDFLARE_API_TOKEN: "t" }, fakeD1(seed()));
  const incidents = await fetchIncidents(query, at(11), at(13));
  assert.equal(incidents.length, 4);
  assert.equal(incidents.filter((i) => i.kind === "api_error").length, 1);
  const text = JSON.stringify(buildErrorCard({ from: at(11), to: at(13), incidents }));
  assert.ok(!text.includes("second@qq.com"));
  assert.ok(!text.includes("abcdefghijklmnop"));
});

test("works before analytics_events exists", async () => {
  const query = makeD1({ CLOUDFLARE_ACCOUNT_ID: "acc", CLOUDFLARE_API_TOKEN: "t" }, fakeD1(seed({ events: false })));
  assert.equal((await fetchIncidents(query, at(11), at(13))).length, 3);
  const day = await collectDailyStats(query, DAY_START, DAY_START + 86400);
  assert.equal(day.trafficAvailable, false);
  assert.equal(day.jobs, 6);
});

test("daily numbers follow the Beijing day", async () => {
  const query = makeD1({ CLOUDFLARE_ACCOUNT_ID: "acc", CLOUDFLARE_API_TOKEN: "t" }, fakeD1(seed()));
  const day = await collectDailyStats(query, DAY_START, DAY_START + 86400);
  assert.equal(day.trafficAvailable, true);
  assert.equal(day.visitors, 2);
  assert.equal(day.pageViews, 3);
  assert.equal(day.signups, 2); // u2 and u3 (23:50 Beijing), not u4
  assert.equal(day.totalUsers, 3);
  assert.equal(day.jobs, 6);
  assert.equal(day.completed, 2);
  assert.equal(day.failed, 3);
  assert.equal(day.stuck, 1);
  assert.equal(day.payments, 1);
  assert.equal(day.creditsBought, 1000);
  assert.equal(day.creditsSpent, 95);
  assert.equal(day.creditsGranted, 50);
  assert.equal(day.siteErrors, 1);
  assert.deepEqual(day.blocked, [{ label: "积分不足", total: 1 }]);
  assert.equal(day.failureReasons[0].total, 2);
});

test("main posts both cards once and remembers them", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "site-ops-"));
  const sent = [];
  const env = {
    CLOUDFLARE_ACCOUNT_ID: "acc",
    CLOUDFLARE_API_TOKEN: "t",
    FEISHU_WEBHOOK_URL: "https://open.feishu.cn/open-apis/bot/v2/hook/x",
    SITE_OPS_STATE_FILE: path.join(dir, "state.json"),
  };
  const db = seed();
  const nowSec = DAY_START + 86400 + 9 * 3600 + 120; // 12-02 09:02 Beijing
  db.prepare("INSERT INTO videos (uuid,user_id,model,media_type,status,error_message,created_at,updated_at) VALUES ('v9','u1aaaaaa','wan2.6','video','FAILED','Service overloaded, 503',?,?)").run(nowSec - 400, nowSec - 300);
  const fetchImpl = fakeD1(db, sent);
  const realNow = Date.now;
  Date.now = () => nowSec * 1000;
  try {
    fs.writeFileSync(env.SITE_OPS_STATE_FILE, JSON.stringify({ lastErrorTo: nowSec - 900 }));
    await main([], env, fetchImpl);
    assert.equal(sent.length, 2);
    assert.equal(sent[0].card.header.title.content.startsWith("用户报错同步"), true);
    assert.equal(sent[1].card.header.title.content, "后台数据日报");
    assert.match(JSON.stringify(sent[1]), /2026-12-01/);
    await main([], env, fetchImpl);
    assert.equal(sent.length, 2, "nothing new, nothing posted");
  } finally {
    Date.now = realNow;
  }
});

test("sample cards build", () => {
  assert.equal(beijingDate(DAY_START), "2026-12-01");
  assert.ok(sampleDay().jobs > 0);
  assert.ok(toIncident({ kind: "client_error", properties: "{}", at: 1 }).feature);
});

test("errors from before the latest release are marked old, never 持续中 or 需要处理", () => {
  const now = at(7, 17);
  const incidents = [
    { kind: "generation", mediaType: "video", model: "bytedance/seedance-2-5", provider: "kie", error: "ProviderRejectedError: Credits insufficient : Your current balance isn't enough", userId: "5o2swz11", at: at(7, 9) },
    { kind: "generation", mediaType: "video", model: "bytedance/seedance-2-5", provider: "kie", error: "ProviderRejectedError: Credits insufficient : Your current balance isn't enough", userId: "5o2swz11", at: at(7, 10) },
  ].map(toIncident);
  const deployments = [{ at: at(5), cfNumber: 391, version: "1.42" }, { at: at(7, 13), cfNumber: 392, version: "1.43" }];
  const key = groupIncidents(incidents)[0].key;
  const card = buildErrorCard({ from: at(7, 6), to: at(7, 16), incidents, seenRecently: new Set([key]), now, deployments });
  const text = JSON.stringify(card);
  assert.equal(card.card.header.title.content, "用户报错同步 · 上线前的旧报错");
  assert.equal(card.card.header.template, "grey");
  assert.ok(!text.includes("持续中") && !text.includes("需要处理"), text);
  assert.match(text, /当前线上：v1\.43（12-01 07:13 上线）/);
  assert.match(text, /发生在 v1\.42，早于 v1\.43 上线/);
  assert.match(text, /最后一次在 7 分钟前/);
  assert.match(text, /上游 kie 账户余额不足/);
});

test("errors on the live version name the upstream and stay urgent", () => {
  const now = at(8, 0);
  const incidents = [
    { kind: "generation", mediaType: "video", model: "veo-3.1", provider: "sandbase", error: "Credits insufficient", userId: "u1aaaaaa", at: at(7, 50) },
  ].map(toIncident);
  const deployments = [{ at: at(7, 13), cfNumber: 392, version: "1.43" }];
  const card = buildErrorCard({ from: at(7, 45), to: at(7, 59), incidents, now, deployments });
  const text = JSON.stringify(card);
  assert.equal(card.card.header.template, "red");
  assert.match(text, /上游 SandBase 账户余额不足，需要给 SandBase 充值/);
  assert.match(text, /发生在当前线上 v1\.43/);
  assert.ok(!text.includes("kie"));
});
