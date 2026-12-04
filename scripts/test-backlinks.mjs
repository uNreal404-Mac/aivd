// node scripts/test-backlinks.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { backlinkProgress, cameFrom, loadBacklinks, parseBacklinkCsv, parseLibrary, progressOf } from "./backlinks.mjs";
import { backlinkRow } from "./feishu-table-sync.mjs";

const library = `# 外链库

## 第一批：不要徽章，优先做

| 站点 | 网址或提交入口 | 类型 | 免费 | 要挂徽章 | 提交要求 | 状态 | 提交日期 | 已出链接 | 来源 | 备注 |
|---|---|---|---|---|---|---|---|---|---|---|
| Future Tools | futuretools.io/submit-a-tool | AI 目录 | 是 | 否 | 免登录 | 待提交 | — | 否 | Claude | 人工筛选 |
| SaaSHub | saashub.com/services/submit | 替代品站 | 是 | 否 | 需要账号 | 待本人注册 | — | 否 | Claude | |
| Insidr.ai | insidr.ai/submit | AI 目录 | 是 | 否 | 表单 | 待提交 | — | 否 | Neon | |

## 三方意见对照

| 问题 | Claude | Neon |
|---|---|---|
| 品牌写法 | aivd.ai | aivd.ai |

## 提交记录（以这里为准，覆盖上面表格里的状态）

| 日期 | 站点 | 结果 | 链接里用的来源标记 | 下一步 |
|---|---|---|---|---|
| 2026-12-04 | Insidr.ai | 已提交成功，等编辑审核 | utm_source=insidr | 每周看一次 |
| 2026-12-04 | Supertools（The Rundown AI） | 要发邮件到 someone@example.com | — | 本人发邮件 |
`;

test("reads the site tables, lets 提交记录 override status, and keeps emails out", () => {
  const sites = parseLibrary(library);
  assert.deepEqual(sites.map((s) => s.name), ["Future Tools", "SaaSHub", "Insidr.ai", "Supertools（The Rundown AI）"]);
  const insidr = sites.find((s) => s.name === "Insidr.ai");
  assert.equal(insidr.domain, "insidr.ai");
  assert.equal(insidr.progress, "已提交待审核");
  assert.equal(insidr.submitted, "2026-12-04");
  assert.equal(insidr.utmSource, "insidr");
  assert.equal(sites[0].utmSource, "futuretools");
  assert.equal(sites[1].progress, "等本人操作");
  assert.ok(!JSON.stringify(sites).includes("@example.com"));
});

test("progress groups", () => {
  assert.equal(progressOf("已收录"), "已收录");
  assert.equal(progressOf("提交失败，对方表单报错"), "被拒或失败");
  assert.equal(progressOf("跳过"), "不做");
  assert.equal(progressOf("待确认"), "待提交");
});

test("visitors are matched by utm_source or by the site's domain", () => {
  const [future, saashub] = parseLibrary(library);
  assert.ok(cameFrom(future, { source: "futuretools" }));
  assert.ok(cameFrom(future, { source: "www.futuretools.io" }));
  assert.ok(!cameFrom(future, { source: "直接访问" }));
  const rows = backlinkProgress([future, saashub], [{ source: "futuretools", userId: "u1", generations: 2 }, { source: "futuretools.io", userId: null, generations: 0 }, { source: "google" }]);
  assert.deepEqual(rows.map((r) => [r.visitors, r.signups, r.generated]), [[2, 1, 1], [0, 0, 0]]);
  const row = backlinkRow(rows[0], 1796400000);
  assert.equal(row.带来访客, 2);
  assert.equal(row.进度, "4 待提交");
  assert.equal(row.提交日期, "未提交");
});

test("a missing list is an empty list, not an error", async () => {
  const env = { BACKLINKS_URL: "https://example.com/list" };
  assert.deepEqual(await loadBacklinks({}, async () => { throw new Error("must not fetch without a URL"); }), []);
  assert.deepEqual(await loadBacklinks(env, async () => ({ ok: false })), []);
  assert.deepEqual(await loadBacklinks(env, async () => { throw new Error("offline"); }), []);
  assert.equal((await loadBacklinks(env, async () => ({ ok: true, text: async () => JSON.stringify({ sites: [{ name: "A" }, {}] }) }))).length, 1);
});

test("reads the team's CSV, quoted cells and BOM included", async () => {
  const csv = '\uFEFF站名,域名,类型,是否免费,是否要徽章,提交状态,提交日期,是否已出链接,落地链接,来源,备注\r\n' +
    'Insidr.ai,insidr.ai,AI 目录,是,否,已提交待审核,2026-12-04,否,https://aivd.ai/?utm_source=insidr&utm_medium=directory&utm_campaign=launch,Neon,"等编辑审核, 不保证收录"\r\n' +
    'SaaSHub,www.saashub.com,替代品站,是,否,待本人注册,,否,,Claude,写信给 a@b.co\r\n';
  const sites = parseBacklinkCsv(csv);
  assert.equal(sites.length, 2);
  assert.deepEqual({ ...sites[0] }, { name: "Insidr.ai", domain: "insidr.ai", url: "https://aivd.ai/?utm_source=insidr&utm_medium=directory&utm_campaign=launch", type: "AI 目录", group: "Neon", free: "是", badge: "否", status: "已提交待审核", submitted: "2026-12-04", live: false, utmSource: "insidr", note: "等编辑审核, 不保证收录", progress: "已提交待审核" });
  assert.equal(sites[1].domain, "saashub.com");
  assert.equal(sites[1].utmSource, "saashub");
  assert.equal(sites[1].progress, "等本人操作");
  assert.ok(!sites[1].note.includes("@"));
  assert.equal((await loadBacklinks({ BACKLINKS_CSV: csv })).length, 2);
});
