// node scripts/test-user-growth.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { collectUserGrowth, userGrowthLines } from "./user-growth.mjs";
import { userGrowthRow } from "./feishu-table-sync.mjs";
import { buildDailyCard } from "./site-ops-cards.mjs";
import { sampleDay, sampleGrowth } from "./site-ops-report.mjs";

const DAY = 86400;
const from = 1796313600 - 8 * 3600; // a Beijing midnight
const users = {
  newUsers: 3, totalUsers: 12, week: 9, prevWeek: 4,
  days: [1, 0, 2, 1, 0, 2, 3].map((total, i) => ({ date: `12-0${i + 1}`, total })),
  newGenerated: 2, newPaid: 1, everGenerated: 7, everPaid: 2, returned: 3,
};

test("collectUserGrowth buckets the last 7 Beijing days and leaves the team out of every query", async () => {
  const seen = [];
  const query = async (sql, params) => {
    seen.push({ sql, params });
    if (/SELECT createdAt t/.test(sql)) return [{ t: from + 10 }, { t: from - DAY + 5 }, { t: from - 6 * DAY }];
    return [{ total: 2 }];
  };
  const audience = { usersJson: JSON.stringify(["team-1"]), browsersJson: "[]", users: ["team-1"], browsers: [] };
  const result = await collectUserGrowth(query, from, from + DAY, audience);
  assert.equal(result.week, 3);
  assert.deepEqual(result.days.map((d) => d.total), [1, 0, 0, 0, 0, 1, 1]);
  assert.equal(result.newUsers, 2);
  for (const call of seen) assert.ok(call.params.includes(audience.usersJson), call.sql);
});

test("card lines lead with new and total users and show every ratio with its counts", () => {
  const lines = userGrowthLines(users, { growth: { ...sampleGrowth(), available: true, visitors: 60, signups: 3 }, prevUsers: { newUsers: 1 } });
  assert.match(lines[0], /新增用户 \*\*3\*\*.*前一天 1.*累计 \*\*12\*\*/);
  assert.match(lines[1], /近 7 天新增 \*\*9\*\*（前 7 天 4）/);
  assert.ok(lines.some((l) => l.includes("访客→注册 5%（3/60）")));
  assert.ok(lines.some((l) => l.includes("已生成 66.7%（2/3）")));
  assert.match(lines.at(-1), /生成过 58.3%（7\/12）.*隔天回来再生成 3 人.*付过费 16.7%（2\/12）/);
});

test("a day without sign-ups says so instead of showing empty ratios", () => {
  const lines = userGrowthLines({ ...users, newUsers: 0, newGenerated: 0, newPaid: 0 });
  assert.ok(lines.includes("这一天没有陌生人注册。"));
  assert.ok(!lines.some((l) => l.includes("新用户里")));
});

test("the daily card leads with the conclusion, then what matters and what to do", () => {
  const card = buildDailyCard({ date: "2026-12-03", day: sampleDay(), users, insights: [{ level: "info", text: "x", basis: "y", action: "z" }] });
  const texts = card.card.elements.filter((e) => e.tag === "div").map((e) => e.text.content);
  assert.match(texts[0], /注册 \*\*3\*\* 人/);
  assert.match(texts[1], /^\*\*最重要的 1 件事\*\*/);
  assert.match(texts[2], /^\*\*今天该做什么\*\*\n1\. z/);
  assert.match(texts.at(-2), /累计用户 12/);
});

test("sheet row carries counts and rates", () => {
  const row = userGrowthRow("2026-12-03", users, undefined, { partialAt: null, now: 1796400000 });
  assert.equal(row.新增用户, 3);
  assert.equal(row["累计生成率%"], 58.3);
  assert.equal(row.统计范围, "全天");
  assert.equal(row.访客, undefined);
});

test("the daily card details each channel, what visitors saw, the backlinks and every funnel step", () => {
  const v = (extra) => ({ channel: "直接访问", source: "", landing: "/", country: "美国", device: "桌面", days: [20426], pageViews: 1, stayed: false, openedGenerator: false, sawPricing: false, userId: null, generations: 0, paid: false, ...extra });
  const visitors = [
    v(), v({ stayed: true }), v({ stayed: true, openedGenerator: true, landing: "/pricing" }), v({ stayed: true, sawPricing: true }),
    v({ channel: "外链", source: "insidr", stayed: true, openedGenerator: true, userId: "u1", generations: 1 }),
    v({ channel: "外链", source: "insidr", days: [20425] }), v({ days: [20425] }),
  ];
  const backlinks = [
    { name: "Insidr.ai", progress: "已收录", live: true, visitors: 2, signups: 1 },
    { name: "Future Tools", progress: "等本人操作", live: false, visitors: 0, signups: 0 },
    { name: "SaaSHub", progress: "已收录", live: true, visitors: 0, signups: 0 },
  ];
  const card = buildDailyCard({ date: "2026-12-03", day: sampleDay(), visitors, backlinks, dayNumber: 20426 });
  const texts = card.card.elements.filter((e) => e.tag === "div").map((e) => e.text.content);
  const from = texts.find((t) => t.startsWith("**访客从哪来**"));
  assert.match(from, /这一天 5 人，比前一天多 3/);
  assert.match(from, /- 外链和导航站：\*\*1\*\* 人，和前一天一样；近 7 天 2 人；其中注册 1 人（insidr 1）/);
  assert.match(from, /- 直接访问：\*\*4\*\* 人，比前一天多 3；近 7 天 5 人/);
  assert.match(from, /一个人都没带来的渠道：搜索（SEO）、AI 搜索（GEO）、社媒、广告/);
  const saw = texts.find((t) => t.startsWith("**访客看了什么**"));
  assert.match(saw, /最先打开的页面：\/ 4 人、\/pricing 1 人/);
  assert.match(saw, /只看一页就走 1 人（20%） · 打开生成器 2 人 · 看了定价 1 人/);
  const links = texts.find((t) => t.startsWith("**外链**"));
  assert.match(links, /已收录 2 · 已提交待审核 0 · 等本人操作 1/);
  assert.match(links, /带来访客的外链：Insidr\.ai 2 人（注册 1）/);
  assert.match(links, /已经上线但没人点的：SaaSHub/);
  const stuck = texts.find((t) => t.startsWith("**卡在哪一步**"));
  assert.match(stuck, /3\. 注册 \*\*1\*\* 人，上一步的 33\.3% 走到这里，流失 2 人/);
  assert.match(stuck, /掉得最多：「看了生成器或定价」到「注册」，3 人只剩 1 人/);
});
