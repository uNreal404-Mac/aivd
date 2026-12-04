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

test("用户增长 is the first data section of the daily card", () => {
  const card = buildDailyCard({ date: "2026-12-03", day: sampleDay(), users, insights: [{ level: "info", text: "x", basis: "y", action: "z" }] });
  const texts = card.card.elements.filter((e) => e.tag === "div").map((e) => e.text.content);
  assert.match(texts[1], /^\*\*用户增长\*\*/);
  assert.match(texts[2], /^\*\*诊断与建议\*\*/);
});

test("sheet row carries counts and rates", () => {
  const row = userGrowthRow("2026-12-03", users, undefined, { partialAt: null, now: 1796400000 });
  assert.equal(row.新增用户, 3);
  assert.equal(row["累计生成率%"], 58.3);
  assert.equal(row.统计范围, "全天");
  assert.equal(row.访客, undefined);
});
