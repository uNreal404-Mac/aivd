// node scripts/test-growth-insights.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { growthInsights } from "./growth-insights.mjs";

const v = (over = {}) => ({ channel: "直接访问", source: "直接访问", landing: "/", country: "美国", pageViews: 1, stayed: false, openedGenerator: false, sawPricing: false, userId: null, generations: 0, paid: false, ...over });

test("all-direct traffic is called out even at small numbers, with the backlink backlog", () => {
  const visitors = [...Array(9)].map(() => v({ stayed: true })).concat([v({ sawPricing: true }), v({ sawPricing: true }), v({ openedGenerator: true }), v({ openedGenerator: true, userId: "u", generations: 1 })]);
  const backlinks = [{ name: "A", progress: "已提交待审核", live: false, visitors: 0 }, { name: "B", progress: "等本人操作", visitors: 0 }, { name: "C", progress: "等本人操作", visitors: 0 }, { name: "D", progress: "等本人操作", visitors: 0 }, { name: "E", progress: "待提交", visitors: 0 }];
  const out = growthInsights({ visitors, backlinks });
  assert.equal(out[0].level, "red");
  assert.match(out[0].text, /全部是直接打开网址/);
  assert.match(out[0].action, /5 个站里只提交了 1 个.*3 个/);
  assert.ok(out.some((i) => /流量太少/.test(i.text) && /13 人/.test(i.basis)));
  const drop = out.find((i) => /流失最多/.test(i.text));
  assert.match(drop.text, /「看了生成器或定价」到「注册」/);
  assert.match(drop.basis, /4 人里只剩 1 人/);
  assert.equal(drop.level, "info");
  assert.ok(out.some((i) => /3 个外链卡在等本人操作/.test(i.text) && /B、C、D/.test(i.action)));
});

test("a channel or a backlink that sends sign-ups is praised", () => {
  const visitors = [v(), v(), v({ channel: "外链", source: "futuretools", userId: "u" }), v({ channel: "搜索", source: "google" })];
  const out = growthInsights({ visitors, backlinks: [{ name: "Future Tools", progress: "已收录", live: true, visitors: 1, signups: 1 }] });
  assert.ok(!out.some((i) => i.level === "red"));
  assert.ok(out.some((i) => i.level === "green" && /外链和导航站/.test(i.text)));
  assert.ok(out.some((i) => i.level === "green" && /Future Tools/.test(i.text)));
});

test("no visitors, nothing to say", () => {
  assert.deepEqual(growthInsights({ visitors: [] }), []);
});

test("flags checkout errors, unclicked pricing pages, and auth-gate drops in Feishu diagnostics", () => {
  const visitors = [
    v({ sawPricing: true, clickedPlan: false, checkoutErrors: 1 }),
    v({ sawPricing: true, clickedPlan: false, hitAuthGate: true }),
    v({ sawPricing: true, clickedPlan: false, hitAuthGate: true, abandonedCheckout: true }),
    v({ sawPricing: true, clickedPlan: false, abandonedCheckout: true }),
  ];
  const out = growthInsights({ visitors, backlinks: [] });
  assert.ok(out.some((i) => i.level === "red" && /结账报错/.test(i.text)));
  assert.ok(out.some((i) => i.level === "yellow" && /没人点购买按钮/.test(i.text)));
  assert.ok(out.some((i) => i.level === "yellow" && /登录弹窗流失/.test(i.text)));
  assert.ok(out.some((i) => i.level === "yellow" && /取消返回/.test(i.text)));
});

test("probable bots and instant bounces are left out, and the report says how many", () => {
  const people = [...Array(10)].map(() => v({ channel: "搜索", source: "google", stayed: true }));
  const bots = [...Array(30)].map(() => v({ suspected: "直接访问只看一页、不到 15 秒" }));
  const out = growthInsights({ visitors: [...people, ...bots], backlinks: [] });
  // 30 direct bounces would otherwise make most visitors "direct".
  assert.ok(!out.some((i) => /直接打开网址/.test(i.text)));
  assert.ok(out.some((i) => /流量太少/.test(i.text) && /10 人/.test(i.basis)));
  const note = out.find((i) => /疑似自动或秒退/.test(i.text));
  assert.equal(note.level, "info");
  assert.match(note.text, /30 个/);
  assert.match(note.basis, /真人 10 个/);
});
