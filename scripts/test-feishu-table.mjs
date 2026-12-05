#!/usr/bin/env node
/**
 * Tests for the Feishu 多维表格 sync: card button, 动态流水 rows, and the
 * 每日数据 / 用户 / 生成记录 sheets. Runs the real SQL against in-memory SQLite
 * behind a fake D1 API, and a fake Feishu Bitable API. No network, no credentials.
 *   node scripts/test-feishu-table.mjs
 */
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import {
  cardCategory, cardToText, dashboardUrl, eventRow, flattenFields, logCardToTable, parseBitableUrl, withDashboardButton,
} from "./feishu-bitable.mjs";
import { postFeishuWebhook } from "./feishu-notify.mjs";
import { main, userKeys } from "./feishu-table-sync.mjs";
import { channelOf, growthHighlights, landingOf, languageOf } from "./growth-stats.mjs";
import { buildDailyCard } from "./site-ops-cards.mjs";
import { sampleDay, sampleGrowth } from "./site-ops-report.mjs";

const ENV = {
  FEISHU_APP_ID: "cli_test",
  FEISHU_APP_SECRET: "app-secret-value",
  FEISHU_BITABLE_URL: "https://example.feishu.cn/base/BascnTestToken123?table=tbl1&view=vew1",
  CLOUDFLARE_API_TOKEN: "cf-token",
  CLOUDFLARE_ACCOUNT_ID: "acct",
};

/** In-memory Feishu Bitable speaking the endpoints feishu-bitable.mjs uses. Text comes back as segments, like the real search API. */
function fakeBitable() {
  const state = { tables: new Map(), seq: 0, calls: [] };
  const json = (data, code = 0) => new Response(JSON.stringify({ code, msg: code ? "error" : "success", data }), { status: 200 });
  const asSearch = (table, fields, names) => {
    const out = {};
    for (const [k, v] of Object.entries(fields)) {
      if (names && !names.includes(k)) continue;
      out[k] = table.fields.get(k) === 1 ? [{ type: "text", text: v }] : v;
    }
    return out;
  };
  async function handle(url, init = {}) {
    const u = new URL(url);
    const body = init.body ? JSON.parse(init.body) : undefined;
    state.calls.push(`${init.method} ${u.pathname}`);
    if (u.pathname.endsWith("/auth/v3/tenant_access_token/internal")) {
      return body.app_secret === ENV.FEISHU_APP_SECRET
        ? new Response(JSON.stringify({ code: 0, tenant_access_token: "t-1", expire: 7200 }))
        : json(undefined, 10014);
    }
    assert.equal(init.headers.authorization, "Bearer t-1");
    const m = u.pathname.match(/\/bitable\/v1\/apps\/([^/]+)\/tables(?:\/([^/]+))?(?:\/(fields|records)(?:\/(search|batch_create|batch_update))?)?$/);
    assert.ok(m, `unexpected path ${u.pathname}`);
    assert.equal(m[1], "BascnTestToken123");
    const [, , tableId, kind, op] = m;
    if (!tableId && init.method === "GET") return json({ items: [...state.tables.values()].map((t) => ({ name: t.name, table_id: t.id })), has_more: false });
    if (tableId && !kind && init.method === "PATCH") {
      state.tables.get(tableId).name = body.name;
      return json({});
    }
    if (!tableId && init.method === "POST") {
      const id = `tbl${++state.seq}`;
      state.tables.set(id, { id, name: body.table.name, fields: new Map(body.table.fields.map((f) => [f.field_name, f.type])), rows: new Map() });
      return json({ table_id: id });
    }
    const table = state.tables.get(tableId);
    if (kind === "fields" && init.method === "GET") return json({ items: [...table.fields].map(([field_name, type]) => ({ field_name, type })), has_more: false });
    if (kind === "fields") {
      table.fields.set(body.field_name, body.type);
      return json({});
    }
    if (op === "batch_create") {
      for (const r of body.records) {
        for (const k of Object.keys(r.fields)) assert.ok(table.fields.has(k), `unknown field ${k}`);
        table.rows.set(`rec${++state.seq}`, { ...r.fields });
      }
      return json({});
    }
    if (op === "batch_update") {
      for (const r of body.records) Object.assign(table.rows.get(r.record_id), r.fields);
      return json({});
    }
    if (op === "search") {
      let rows = [...table.rows.entries()];
      if (body.filter) {
        rows = rows.filter(([, f]) => body.filter.conditions.some((c) => String(f[c.field_name]) === c.value[0]));
      }
      if (body.sort) {
        const { field_name, desc } = body.sort[0];
        rows.sort(([, a], [, b]) => ((a[field_name] ?? 0) - (b[field_name] ?? 0)) * (desc ? -1 : 1));
      }
      const size = Number(u.searchParams.get("page_size"));
      const start = Number(u.searchParams.get("page_token") || 0);
      const page = rows.slice(start, start + size);
      return json({
        items: page.map(([record_id, f]) => ({ record_id, fields: asSearch(table, f, body.field_names) })),
        has_more: start + size < rows.length,
        page_token: String(start + size),
      });
    }
    throw new Error(`unhandled ${init.method} ${u.pathname}`);
  }
  const rows = (name) => [...[...state.tables.values()].find((t) => t.name === name)?.rows.values() ?? []];
  return { state, handle, rows };
}

const NOW = Math.floor(Date.now() / 1000);
const ago = (minutes) => NOW - minutes * 60;

function seed() {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE user (id TEXT PRIMARY KEY, email TEXT, createdAt INTEGER, isAdmin INTEGER DEFAULT 0, isSuperAccount INTEGER DEFAULT 0);
    CREATE TABLE videos (id INTEGER PRIMARY KEY, uuid TEXT, user_id TEXT, model TEXT, provider TEXT, media_type TEXT, status TEXT, error_message TEXT,
      credits_used INTEGER DEFAULT 0, generation_time INTEGER, created_at INTEGER, updated_at INTEGER);
    CREATE TABLE credit_transactions (id INTEGER PRIMARY KEY, user_id TEXT, trans_type TEXT, credits INTEGER, balance_after INTEGER, created_at INTEGER);
    CREATE TABLE analytics_events (id INTEGER PRIMARY KEY, event_name TEXT, anonymous_id TEXT, user_id TEXT, properties TEXT DEFAULT '{}', occurred_at INTEGER);`);
  const user = db.prepare("INSERT INTO user (id,email,createdAt,isAdmin) VALUES (?,?,?,?)");
  user.run("u1aaaaaa", "first.person@gmail.com", ago(60 * 24 * 3), 1);
  user.run("u2bbbbbb", "second@qq.com", ago(30), 0);
  const video = db.prepare("INSERT INTO videos (user_id,model,media_type,status,error_message,credits_used,generation_time,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)");
  video.run("u1aaaaaa", "veo-3.1", "video", "COMPLETED", null, 75, 140, ago(60 * 30), ago(60 * 30 - 3));
  video.run("u2bbbbbb", "veo-3.1", "video", "FAILED", "kie: credits insufficient for second@qq.com https://x.y/z", 0, null, ago(20), ago(19));
  video.run("u2bbbbbb", "nano-banana-pro", "image", "GENERATING", null, 0, null, ago(5), ago(5));
  const tx = db.prepare("INSERT INTO credit_transactions (user_id,trans_type,credits,balance_after,created_at) VALUES (?,?,?,?,?)");
  tx.run("u2bbbbbb", "NEW_USER", 50, 50, ago(30));
  tx.run("u2bbbbbb", "ORDER_PAY", 1000, 1050, ago(25));
  tx.run("u1aaaaaa", "VIDEO_CONSUME", -75, 925, ago(60 * 30 - 3));
  const ev = db.prepare("INSERT INTO analytics_events (event_name,anonymous_id,user_id,properties,occurred_at) VALUES (?,?,?,?,?)");
  ev.run("page_view", "a1", null, JSON.stringify({ path: "/", source: "直接访问", country: "CN", device: "桌面" }), ago(10));
  // Stays: a one-page direct visit that leaves within 15 s is set aside as probably not a person.
  ev.run("stayed_15s", "a1", null, "{}", ago(9));
  ev.run("page_view", "a2", null, JSON.stringify({ path: "/zh/video", source: "www.google.com", country: "US", device: "手机" }), ago(40));
  ev.run("page_view", "a2", "u2bbbbbb", JSON.stringify({ path: "/zh/pricing", source: "www.google.com", country: "US", device: "手机" }), ago(28));
  ev.run("stayed_15s", "a2", null, JSON.stringify({ path: "/zh/video" }), ago(39));
  ev.run("page_view", "a3", null, JSON.stringify({ path: "/models/veo", source: "chatgpt.com", country: "JP", device: "桌面" }), ago(12));
  ev.run("page_view", "team1", null, JSON.stringify({ path: "/", source: "直接访问" }), ago(9));
  ev.run("admin_opened", "team1", null, "{}", ago(9));
  db.prepare("INSERT INTO analytics_events (event_name,anonymous_id,properties,occurred_at) VALUES (?,?,?,?)").run("bot_crawl", "GPTBot", JSON.stringify({ bot: "GPTBot", path: "/" }), ago(15));
  return db;
}

function fakeFetch(db, bitable, webhookCalls = []) {
  return async (url, init) => {
    const s = String(url);
    if (s.includes("/bitable/") || s.includes("/auth/v3/")) return bitable.handle(s, init);
    if (s.includes("open.feishu.cn/open-apis/bot")) {
      webhookCalls.push(JSON.parse(init.body));
      return new Response(JSON.stringify({ code: 0 }), { status: 200 });
    }
    const { sql, params } = JSON.parse(init.body);
    return new Response(JSON.stringify({ success: true, result: [{ results: db.prepare(sql).all(...params) }] }), { status: 200 });
  };
}

const CARD = {
  msg_type: "interactive",
  card: {
    header: { title: { tag: "plain_text", content: "预览站更新 v1.6" } },
    elements: [
      { tag: "div", text: { tag: "lark_md", content: "**这次更新了什么**\n- 首页换新图" } },
      { tag: "action", actions: [{ tag: "button", text: { tag: "plain_text", content: "打开预览站" }, url: "https://aivd-preview.pages.dev" }] },
      { tag: "note", elements: [{ tag: "plain_text", content: "北京时间" }] },
    ],
  },
};

test("parses the table link and only shows the button when fully configured", () => {
  assert.equal(parseBitableUrl("https://a.feishu.cn/base/BascnX1?table=t").appToken, "BascnX1");
  assert.equal(parseBitableUrl("https://a.feishu.cn/wiki/Wik1"), null);
  assert.equal(dashboardUrl({ FEISHU_BITABLE_URL: ENV.FEISHU_BITABLE_URL }), "");
  assert.equal(dashboardUrl(ENV), ENV.FEISHU_BITABLE_URL);
});

test("adds one 打开数据表 button at the bottom of a card", () => {
  const out = withDashboardButton(CARD, "https://t.link");
  const last = out.card.elements.at(-1);
  assert.equal(last.actions[0].text.content, "打开数据表");
  assert.equal(last.actions[0].url, "https://t.link");
  assert.equal(CARD.card.elements.length, 3, "original card untouched");
  assert.equal(withDashboardButton(out, "https://t.link").card.elements.length, 4, "never added twice");
  assert.deepEqual(withDashboardButton({ msg_type: "text", content: { text: "hi" } }, "https://t.link"), { msg_type: "text", content: { text: "hi" } });
});

test("turns a card into a 动态流水 row", () => {
  const { title, text, links } = cardToText(withDashboardButton(CARD, "https://t.link"));
  assert.equal(title, "预览站更新 v1.6");
  assert.match(text, /这次更新了什么\n- 首页换新图/);
  assert.deepEqual(links, [{ text: "打开预览站", url: "https://aivd-preview.pages.dev" }]);
  const row = eventRow(CARD, 1000);
  assert.equal(row.分类, "预览站上线");
  assert.deepEqual(row.链接, { text: "打开预览站", link: "https://aivd-preview.pages.dev" });
  assert.equal(cardCategory("用户报错同步"), "用户报错");
  assert.equal(cardCategory("后台数据日报 12-01"), "后台日报");
  assert.equal(cardCategory("kie 消耗播报"), "上游用量");
  assert.equal(cardCategory("kie 消耗日报"), "上游用量");
  assert.equal(cardCategory("SEO & GEO 流量与爬虫日报"), "SEO / GEO");
  assert.equal(cardCategory("仓库更新 · uNreal404-Mac/aivd"), "仓库更新");
  assert.equal(cardCategory("新的改动待审核"), "新的改动");
  assert.equal(cardCategory("新的问题 / 报告"), "问题 / 需求");
  assert.deepEqual(flattenFields({ a: [{ text: "x" }, { text: "y" }], b: 3, c: { link: "https://l", text: "t" } }), { a: "xy", b: 3, c: "https://l" });
});

test("postFeishuWebhook adds the button and logs the card to 动态流水", async () => {
  const bitable = fakeBitable();
  const sent = [];
  const env = { ...ENV, FEISHU_WEBHOOK_URL: "https://open.feishu.cn/open-apis/bot/v2/hook/abc" };
  await postFeishuWebhook(CARD, { env, fetchImpl: fakeFetch(seed(), bitable, sent) });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].card.elements.at(-1).actions[0].text.content, "打开数据表");
  const rows = bitable.rows("动态流水");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].标题, "预览站更新 v1.6");

  // without the table config: no button, no table calls
  const plain = [];
  const b2 = fakeBitable();
  await postFeishuWebhook(CARD, { env: { FEISHU_WEBHOOK_URL: env.FEISHU_WEBHOOK_URL }, fetchImpl: fakeFetch(seed(), b2, plain) });
  assert.equal(plain[0].card.elements.length, 3);
  assert.equal(b2.state.calls.length, 0);
});

test("a table failure never stops the card", async () => {
  const sent = [];
  const env = { ...ENV, FEISHU_APP_SECRET: "wrong", FEISHU_WEBHOOK_URL: "https://open.feishu.cn/open-apis/bot/v2/hook/abc" };
  const result = await postFeishuWebhook(CARD, { env, fetchImpl: fakeFetch(seed(), fakeBitable(), sent) });
  assert.equal(result.sentTo, 1);
  const logged = await logCardToTable(CARD, { env, fetchImpl: fakeFetch(seed(), fakeBitable()) });
  assert.equal(logged.skipped, true);
  assert.doesNotMatch(logged.reason, /wrong/);
});

test("sync fills 每日数据, 用户 and 生成记录, and a second run updates instead of duplicating", async () => {
  const db = seed();
  const bitable = fakeBitable();
  const fetchImpl = fakeFetch(db, bitable);
  await main([], ENV, fetchImpl);

  const days = bitable.rows("预览站·每日数据");
  assert.equal(days.length, 8, "7 days backfilled plus today");
  const today = days.find((d) => d.统计范围.startsWith("今天"));
  assert.ok(today);
  assert.match(today.收入和成本, /上线后/);

  const users = bitable.rows("预览站·用户");
  assert.equal(users.length, 2);
  const u2 = users.find((u) => u.用户编号 === "#u2bbbb");
  assert.equal(u2.积分余额, 1050);
  assert.equal(u2.付款次数, 1);
  assert.equal(u2.购买积分, 1000);
  assert.equal(u2.生成次数, 2);
  assert.equal(u2.失败, 1);
  assert.equal(users.find((u) => u.用户编号 === "#u1aaaa").内部账号, true);
  const allText = JSON.stringify(bitable.state.tables, (k, v) => (v instanceof Map ? [...v.values()] : v));
  assert.doesNotMatch(allText, /@|gmail|qq\.com|u2bbbbbb/, "no emails or full user ids in the table");

  const gens = bitable.rows("预览站·生成记录");
  assert.equal(gens.length, 3);
  const failed = gens.find((g) => g.状态 === "失败");
  assert.match(failed.失败原因, /^上游账户余额不足/);
  assert.doesNotMatch(failed.报错信息, /qq\.com|https/);
  assert.equal(gens.find((g) => g.模型 === "veo-3.1" && g.状态 === "成功")["耗时（秒）"], 140);

  const sum = (rows, key) => rows.reduce((n, r) => n + (r[key] ?? 0), 0);
  const growth = bitable.rows("预览站·获客数据");
  assert.equal(growth.length, 8);
  assert.equal(sum(growth, "访客"), 3, "team browser left out");
  assert.equal(sum(growth, "搜索"), 1);
  assert.equal(sum(growth, "AI 引擎"), 1);
  assert.equal(sum(growth, "直接访问"), 1);
  assert.equal(sum(growth, "注册"), 1, "admin account not counted");
  assert.equal(sum(growth, "首次生成"), 1);
  assert.equal(sum(growth, "首次付费"), 1);
  assert.equal(sum(growth, "AI爬虫抓取"), 1);
  assert.ok(growth.some((g) => /搜索 1/.test(g.注册来自 ?? "")), "sign-up attributed to Google");
  const detail = bitable.rows("预览站·获客明细");
  assert.ok(detail.some((d) => d.维度 === "落地页" && d.值 === "/video" && d.访客 === 1));
  assert.ok(detail.some((d) => d.维度 === "国家" && d.值 === "美国"));
  assert.ok(detail.some((d) => d.维度 === "语言" && d.值 === "中文"));
  const detailCount = detail.length;

  // the generating job finishes; a new user signs up; second run
  db.prepare("UPDATE videos SET status='COMPLETED', credits_used=10, updated_at=? WHERE status='GENERATING'").run(NOW);
  db.prepare("INSERT INTO user (id,email,createdAt) VALUES (?,?,?)").run("u3cccccc", "third@x.com", NOW - 5);
  const before = bitable.state.calls.length;
  await main([], ENV, fetchImpl);
  assert.equal(bitable.rows("预览站·每日数据").length, 8, "no duplicate days");
  assert.equal(bitable.rows("预览站·用户").length, 3);
  const gens2 = bitable.rows("预览站·生成记录");
  assert.equal(gens2.length, 3, "updated in place");
  assert.equal(gens2.filter((g) => g.状态 === "成功").length, 2);
  assert.ok(!bitable.state.calls.slice(before).includes("POST /open-apis/bitable/v1/apps/BascnTestToken123/tables"), "no tables recreated");
  const keys = bitable.rows("预览站·获客明细").map((d) => d.键);
  assert.equal(new Set(keys).size, keys.length, "detail rows updated in place, never duplicated");
  assert.ok(keys.length >= detailCount);
});

test("the old unprefixed preview sheets are renamed, and 正式站 gets its own sheets", async () => {
  const db = seed();
  const bitable = fakeBitable();
  const fetchImpl = fakeFetch(db, bitable);
  bitable.state.tables.set("tblOld", { id: "tblOld", name: "每日数据", fields: new Map([["日期", 1], ["统计范围", 1]]), rows: new Map() });
  await main([], ENV, fetchImpl);
  const names = [...bitable.state.tables.values()].map((t) => t.name);
  assert.ok(!names.includes("每日数据"));
  assert.equal(bitable.state.tables.get("tblOld").name, "预览站·每日数据");
  await main([], { ...ENV, SITE_LABEL: "正式站", SITE_D1_DATABASE_ID: "prod-db" }, fetchImpl);
  const after = [...bitable.state.tables.values()].map((t) => t.name);
  for (const n of ["每日数据", "获客数据", "获客明细", "用户", "生成记录"]) {
    assert.ok(after.includes(`预览站·${n}`) && after.includes(`正式站·${n}`), n);
  }
});

test("正式站 with an empty database (not deployed yet) skips without writing", async () => {
  const empty = new DatabaseSync(":memory:");
  const bitable = fakeBitable();
  await main([], { ...ENV, SITE_LABEL: "正式站", SITE_D1_DATABASE_ID: "prod-db" }, fakeFetch(empty, bitable));
  assert.equal(bitable.state.tables.size, 0);
});

test("classifies channels, landing pages and languages", () => {
  assert.equal(channelOf({ source: "www.google.com" }), "搜索");
  assert.equal(channelOf({ source: "gemini.google.com" }), "AI 引擎");
  assert.equal(channelOf({ source: "chatgpt" }), "AI 引擎");
  assert.equal(channelOf({ source: "t.co" }), "社媒");
  assert.equal(channelOf({ source: "xiaohongshu" }), "社媒");
  assert.equal(channelOf({ source: "google", utmMedium: "cpc" }), "广告");
  assert.equal(channelOf({ source: "直接访问" }), "直接访问");
  assert.equal(channelOf({ source: "" }), "直接访问");
  assert.equal(channelOf({ source: "futurepedia.io" }), "外链");
  assert.equal(landingOf("/zh/video/"), "/video");
  assert.equal(landingOf("/zh"), "/");
  assert.equal(languageOf("/zh/pricing"), "中文");
  assert.equal(languageOf("/pricing"), "英文");
  const lines = growthHighlights(
    { available: true, visitors: 20, newVisitors: 15, pageViews: 60, engaged: 9, signups: 2, firstGenerations: 1, firstPayments: 0,
      channels: [{ label: "搜索", visitors: 12, signups: 2 }, { label: "直接访问", visitors: 8, signups: 0 }],
      sources: [{ label: "www.google.com", visitors: 12, signups: 2 }], landings: [{ label: "/video", visitors: 10, signups: 1 }],
      countries: [{ label: "美国", visitors: 11, signups: 1 }], languages: [{ label: "英文", visitors: 15, signups: 2 }], devices: [],
      aiCrawls: 4, searchCrawls: 30 },
    { visitors: 10, signups: 1, channels: [{ label: "搜索", visitors: 4 }] },
  ).join("\n");
  assert.match(lines, /访客 \*\*20\*\* （↑100%）/);
  assert.match(lines, /涨得最多：搜索 \+8/);
  assert.match(lines, /访客→注册 10%/);
  assert.match(lines, /注册来自：搜索 2/);
});

test("missing config skips quietly", async () => {
  let called = false;
  await main([], {}, async () => {
    called = true;
  });
  await main([], { ...ENV, CLOUDFLARE_API_TOKEN: "" }, async () => {
    called = true;
  });
  // 正式站 without its own database id must not fall back to the preview database.
  await main([], { ...ENV, SITE_LABEL: "正式站" }, async () => {
    called = true;
  });
  assert.equal(called, false);
  await assert.rejects(main([], { ...ENV, FEISHU_BITABLE_URL: "https://a.feishu.cn/wiki/x" }, async () => {}), /多维表格链接/);
});

test("short user ids stay unique", () => {
  const keys = userKeys(["abcdef111", "abcdef222", "zzzzzz"]);
  assert.equal(keys.get("zzzzzz"), "#zzzzzz");
  assert.notEqual(keys.get("abcdef111"), keys.get("abcdef222"));
});

test("the daily card shows 获客 and names 正式站", () => {
  const card = buildDailyCard({ date: "2026-12-10", day: sampleDay(), prev: sampleDay(0.9), growth: sampleGrowth(), prevGrowth: sampleGrowth(0.8), siteLabel: "正式站", siteUrl: "https://aivd.ai" });
  assert.equal(card.card.header.title.content, "正式站 · 后台数据日报");
  const text = JSON.stringify(card);
  assert.match(text, /\*\*获客\*\*/);
  assert.match(text, /渠道：搜索 121/);
  assert.match(text, /数据来自正式站数据库/);
  const preview = buildDailyCard({ date: "2026-12-10", day: sampleDay() });
  assert.equal(preview.card.header.title.content, "后台数据日报");
  assert.doesNotMatch(JSON.stringify(preview), /获客/);
});
