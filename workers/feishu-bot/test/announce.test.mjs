import assert from "node:assert/strict";
import test from "node:test";
import { buildAnnouncementCard, postPendingAnnouncements, toLarkMarkdown } from "../src/announce.mjs";

function memoryKv() {
  const map = new Map();
  return { get: async (k) => map.get(k) ?? null, put: async (k, v) => void map.set(k, v), map };
}

function fakeFetch(issues, calls) {
  return async (url, init = {}) => {
    calls.push({ url: String(url), init });
    const json = (body, status = 200) => ({ ok: status < 300, status, json: async () => body });
    if (String(url).includes("/issues?")) return json(issues);
    if (String(url).includes("raw.githubusercontent.com")) return json({}, 404);
    if (String(url).includes("tenant_access_token")) return json({ code: 0, tenant_access_token: "t", expire: 7200 });
    if (String(url).includes("/im/v1/messages")) return json({ code: 0 });
    if (init.method === "PATCH") return json({});
    return json({}, 404);
  };
}

const issue = (number, login = "CharlesHarry7", extra = {}) => ({ number, title: `公告 ${number}`, body: "## 标题\n- 一\n\n---\n\n第二段", user: { login }, ...extra });

test("markdown headings and bullets become lark_md", () => {
  assert.equal(toLarkMarkdown("## 已解决\n- 一条\n<!-- hidden -->"), "**已解决**\n· 一条");
});

test("card splits sections on --- and signs", () => {
  const card = buildAnnouncementCard(issue(1));
  assert.equal(card.header.title.content, "公告 1");
  assert.deepEqual(card.elements.map((e) => e.tag), ["div", "hr", "div", "note"]);
});

test("posts each allowed issue once, skips other authors and pull requests", async () => {
  const kv = memoryKv();
  const calls = [];
  const issues = [issue(1), issue(2, "stranger"), issue(3, "unreal404-mac"), issue(4, "CharlesHarry7", { pull_request: {} })];
  const env = { ANNOUNCE_CHAT_IDS: "oc_a", FEISHU_APP_ID: "id", FEISHU_APP_SECRET: "s", GITHUB_TOKEN: "g" };
  const first = await postPendingAnnouncements({ kv, env, fetchImpl: fakeFetch(issues, calls) });
  assert.deepEqual(first.sent, [1, 3]);
  const cards = calls.filter((c) => c.url.includes("/im/v1/messages"));
  assert.equal(cards.length, 2);
  assert.equal(JSON.parse(cards[0].init.body).msg_type, "interactive");
  assert.match(JSON.parse(cards[0].init.body).uuid, /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.equal(calls.filter((c) => c.init.method === "PATCH").length, 2);
  const second = await postPendingAnnouncements({ kv, env, fetchImpl: fakeFetch(issues, calls) });
  assert.deepEqual(second.sent, []);
  assert.equal(calls.filter((c) => c.url.includes("/im/v1/messages")).length, 2);
});

test("does nothing without a chat id", async () => {
  const calls = [];
  const result = await postPendingAnnouncements({ kv: memoryKv(), env: {}, fetchImpl: fakeFetch([issue(1)], calls) });
  assert.equal(result.skipped, "no announce chat configured");
  assert.equal(calls.length, 0);
});

test("an expired GitHub token falls back to reading the public repo without it", async () => {
  const calls = [];
  const base = fakeFetch([issue(7)], calls);
  const fetchImpl = async (url, init = {}) => {
    if (String(url).includes("/issues?") && init.headers?.Authorization) {
      calls.push({ url: String(url), init });
      return { ok: false, status: 401, json: async () => ({}) };
    }
    if (init.method === "PATCH") return { ok: false, status: 401, json: async () => ({}) };
    return base(url, init);
  };
  const env = { ANNOUNCE_CHAT_IDS: "oc_a", FEISHU_APP_ID: "id", FEISHU_APP_SECRET: "s", GITHUB_TOKEN: "expired" };
  const result = await postPendingAnnouncements({ kv: memoryKv(), env, fetchImpl });
  assert.deepEqual(result.sent, [7]);
});

test("posts announcement files listed in index.json once, read from raw", async () => {
  const kv = memoryKv();
  const calls = [];
  const doc = { title: "上线记录", template: "green", sections: ["第一段", "第二段"] };
  const base = fakeFetch([], calls);
  const fetchImpl = async (url, init = {}) => {
    const u = String(url);
    const json = (body) => ({ ok: true, status: 200, json: async () => body });
    const root = "https://raw.githubusercontent.com/uNreal404-Mac/aivd/feishu-announce/.github/feishu-announce/";
    if (u === `${root}index.json`) return json({ files: ["2026-12-04-a.json", "../evil.json", "index.json"] });
    if (u === `${root}2026-12-04-a.json`) return json(doc);
    if (u.includes("/issues?")) return { ok: false, status: 403, json: async () => ({}) };
    return base(url, init);
  };
  const env = { ANNOUNCE_CHAT_IDS: "oc_a", FEISHU_APP_ID: "id", FEISHU_APP_SECRET: "s" };
  const first = await postPendingAnnouncements({ kv, env, fetchImpl });
  assert.deepEqual(first.sent, ["2026-12-04-a.json"]);
  assert.deepEqual(first.errors, ["issue list HTTP 403"]);
  const sentCard = JSON.parse(JSON.parse(calls.find((c) => c.url.includes("/im/v1/messages")).init.body).content);
  assert.equal(sentCard.header.title.content, "上线记录");
  assert.equal(sentCard.header.template, "green");
  assert.deepEqual(sentCard.elements.map((e) => e.tag), ["div", "hr", "div", "note"]);
  const second = await postPendingAnnouncements({ kv, env, fetchImpl });
  assert.deepEqual(second.sent, []);
});
