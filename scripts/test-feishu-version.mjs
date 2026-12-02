#!/usr/bin/env node
/**
 * Tests for the 「仓库更新」/「预览站更新」 cards and the Cloudflare deployment watcher.
 * Mocks fetch. No network, no credentials.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  SAMPLE_PREVIEW_VERSION,
  notify,
  postFeishuWebhook,
  redactSecrets,
  repoContextFromGitLog,
  rewriteChanges,
  webhookUrlsFromEnv,
} from "./feishu-notify.mjs";
import {
  areaFromPath,
  buildPreviewVersionCard,
  buildRepoUpdateCard,
  commitHeadline,
  formatBeijingTime,
  llmConfigFromEnv,
  repoContextFromPushEvent,
  scrubForLlm,
  summarizeChangesWithLlm,
} from "./feishu-version-cards.mjs";
import {
  classifyDeployment,
  nextVersion,
  normalizeDeployments,
  pendingDeployments,
  annotate,
  runLoop,
  runWatch,
  uploaderLabel,
  versionForCf,
  wrongNumbering,
} from "./cf-deploy-watch.mjs";

const fail = [];
const ok = [];
function check(cond, label) {
  (cond ? ok : fail).push(label);
}

function jsonResponse(body, status = 200) {
  return { ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(body), json: async () => body };
}

const HOOK_A = "https://open.feishu.cn/open-apis/bot/v2/hook/aaaa-1111";
const HOOK_B = "https://open.feishu.cn/open-apis/bot/v2/hook/bbbb-2222";

// --- helpers
check(commitHeadline("Merge pull request #10 from x/y\n\nOpen the Video menu on hover") === "Open the Video menu on hover", "merge PR headline uses PR title");
check(commitHeadline("Merge remote-tracking branch 'origin/main' into x") === null, "branch merges are skipped");
check(commitHeadline("Fix menus (#12)\n\nCo-Authored-By: A <a@b.c>") === "Fix menus", "PR suffix and trailers dropped");
check(areaFromPath("apps/video/src/components/hf/top-nav.tsx") === "导航菜单", "top nav path → 导航菜单");
check(areaFromPath("apps/video/src/components/canvas/node.tsx") === "画布", "canvas path → 画布");
check(formatBeijingTime("2026-11-30T17:15:00Z") === "12月1日 01:15", "Beijing time formatting");
check(nextVersion("1.5") === "1.6" && nextVersion("1.9") === "1.10", "version increments Y");

// --- multiple webhooks
check(webhookUrlsFromEnv({ FEISHU_WEBHOOK_URL: `${HOOK_A}\n${HOOK_B}, ${HOOK_A}` }).length === 2, "webhooks split and deduped");
{
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(url);
    return jsonResponse({ code: 0 });
  };
  const res = await postFeishuWebhook({ msg_type: "text" }, { env: { FEISHU_WEBHOOK_URL: `${HOOK_A}\n${HOOK_B}` }, fetchImpl });
  check(calls.length === 2 && res.sentTo === 2, "posts to every group");
  const failing = async (url) => (url === HOOK_B ? jsonResponse({ code: 19001, msg: "bad" }) : jsonResponse({ code: 0 }));
  let message = "";
  try {
    await postFeishuWebhook({ msg_type: "text" }, { env: { FEISHU_WEBHOOK_URL: `${HOOK_A}\n${HOOK_B}` }, fetchImpl: failing });
  } catch (error) {
    message = error.message;
  }
  check(message.includes("第 2 个群") && !message.includes("bbbb-2222"), "one failing group is reported without its URL");
  check(!redactSecrets(`x ${HOOK_B} y`, { FEISHU_WEBHOOK_URL: `${HOOK_A}\n${HOOK_B}` }).includes("bbbb"), "each webhook is redacted");
}

// --- cards
{
  const card = buildPreviewVersionCard({
    version: "1.6",
    previousVersion: "1.5",
    previousCfNumber: 341,
    kind: "git",
    liveAt: "2026-12-01T02:30:00Z",
    cfNumber: 355,
    versionIdShort: "abcdef12",
    uploader: "CharlesHarry7",
    repo: "CharlesHarry7/aivd",
    commitSha: "1234567890abcdef",
    commitUrl: "https://github.com/CharlesHarry7/aivd/commit/1234567890abcdef",
    compareUrl: "https://github.com/CharlesHarry7/aivd/compare/a...b",
    changes: ["Open the Video menu on hover"],
    commitCount: 1,
    fileCount: 1,
    areas: ["导航菜单"],
    siteUrl: "https://aivd-preview.pages.dev",
    versionPreviewUrl: "https://abcdef12-dreamutopia-video-preview.seedance-lab.workers.dev",
  });
  const text = JSON.stringify(card);
  check(card.card.header.title.content === "预览站更新 · v1.6" && card.card.header.template === "green", "preview card header");
  check(text.includes("#355 · abcdef12") && text.includes("CharlesHarry7/aivd@1234567") && text.includes("v1.5（#341） → v1.6"), "preview card fields");
  check(text.includes("打开预览站") && text.includes("只看这一版") && text.includes("查看代码改动"), "preview card buttons");
  check(!text.includes("Grok") && !text.includes("三儿"), "no signature footer");
  const local = JSON.stringify(buildPreviewVersionCard({ version: "1.7", kind: "local", uploader: "本机上传（账号未登记）", cfNumber: 356, liveAt: "2026-12-01T03:00:00Z" }));
  check(local.includes("无 Git 提交") && local.includes("列不出具体改动"), "local upload card explains missing changes");
  const sample = buildPreviewVersionCard(SAMPLE_PREVIEW_VERSION);
  check(sample.card.header.title.content === "预览站切换版本 · v1.5（样例）" && sample.card.header.template === "orange", "sample card is the v1.5 switch");

  const event = {
    ref: "refs/heads/main",
    after: "abcdef1234567",
    compare: "https://github.com/o/r/compare/1...2",
    repository: { full_name: "uNreal404-Mac/aivd" },
    sender: { login: "uNreal404-Mac" },
    pusher: { name: "uNreal404-Mac", email: "secret@example.com" },
    head_commit: { id: "abcdef1234567", timestamp: "2026-12-01T02:00:00Z", url: "https://github.com/o/r/commit/abcdef1" },
    commits: [
      { message: "Fix canvas grid", author: { name: "Real Name", email: "real@example.com" }, modified: ["apps/video/src/components/canvas/grid.tsx"] },
      { message: "Merge pull request #3 from a/b\n\nAdd image picker", added: ["apps/video/src/components/image/picker.tsx"] },
    ],
  };
  const ctx = repoContextFromPushEvent(event);
  const repoText = JSON.stringify(buildRepoUpdateCard(ctx));
  check(ctx.commitCount === 2 && ctx.fileCount === 2 && ctx.areas.includes("画布"), "push event context");
  check(repoText.includes("仓库更新 · uNreal404-Mac/aivd") && repoText.includes("Add image picker"), "repo card content");
  check(!repoText.includes("Real Name") && !repoText.includes("example.com"), "repo card has no real names or emails");

  const calls = [];
  const sent = await notify("repo", {
    env: { FEISHU_WEBHOOK_URL: HOOK_A },
    event,
    fetchImpl: async (url, init) => {
      calls.push(JSON.parse(init.body));
      return jsonResponse({ code: 0 });
    },
  });
  check(sent.skipped === false && calls[0]?.card?.header?.title?.content === "仓库更新 · uNreal404-Mac/aivd", "notify repo posts the repo card");
  const empty = await notify("repo", { env: { FEISHU_WEBHOOK_URL: HOOK_A }, event: { ...event, commits: [] }, fetchImpl: async () => jsonResponse({ code: 0 }) });
  check(empty.skipped === true, "push without commits is skipped");
}

// --- watcher logic
{
  const list = normalizeDeployments([
    { id: "d3", created_on: "2026-12-01T03:00:00Z", versions: [{ version_id: "v3", percentage: 100 }] },
    { id: "72cb9a9b-seed", created_on: "2026-11-30T17:15:00Z", versions: [{ version_id: "v341", percentage: 100 }] },
    { id: "d2", created_on: "2026-12-01T02:30:00Z", versions: [{ version_id: "v2", percentage: 100 }] },
  ]);
  check(list.map((d) => d.id).join() === "72cb9a9b-seed,d2,d3", "deployments sorted oldest first");
  check(pendingDeployments(list, "72cb9a9b").map((d) => d.id).join() === "d2,d3", "pending after the seed");
  check(pendingDeployments(list, "gone") === null, "missing last deployment → resync");

  const dep = { createdOn: "2026-12-01T02:30:00Z", triggeredBy: "", message: "", source: "" };
  check(classifyDeployment(dep, { number: 355, metadata: { created_on: "2026-12-01T02:29:00Z", source: "wrangler" }, annotations: { "workers/tag": "1234567890abcdef" } }, { maxCfNumber: 354 }).kind === "git", "tagged version → git");
  check(classifyDeployment(dep, { number: 356, metadata: { created_on: "2026-12-01T02:29:00Z", source: "wrangler" }, annotations: {} }, { maxCfNumber: 354 }).kind === "local", "untagged wrangler upload → local");
  const sw = classifyDeployment(dep, { number: 341, metadata: { created_on: "2026-11-28T21:46:00Z" }, annotations: {} }, { maxCfNumber: 356 });
  check(sw.kind === "dashboard" && sw.rollback, "old version switched live → dashboard switch");
  check(uploaderLabel({ author_email: "Someone@Example.com" }, { "someone@example.com": "uNreal404-Mac" }, "local") === "uNreal404-Mac", "uploader map by email");
  check(!uploaderLabel({ author_email: "x@y.z" }, {}, "local").includes("@"), "unmapped uploader never shows the email");
}

// --- watcher end to end
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pvn-"));
  const stateFile = path.join(dir, "state.json");
  const posted = [];
  const fetchImpl = async (url, init = {}) => {
    const u = String(url);
    if (u.endsWith("/deployments")) {
      return jsonResponse({
        result: {
          deployments: [
            { id: "d-local", created_on: "2026-12-01T03:00:00Z", source: "wrangler", versions: [{ version_id: "ver-local-0001", percentage: 100 }] },
            { id: "d-git", created_on: "2026-12-01T02:30:00Z", source: "wrangler", versions: [{ version_id: "ver-git-00001", percentage: 100 }] },
            { id: "72cb9a9b-0000", created_on: "2026-11-30T17:15:00Z", source: "dash", versions: [{ version_id: "8351b822-xxxx", percentage: 100 }] },
          ],
        },
      });
    }
    if (u.includes("/versions/ver-git")) {
      return jsonResponse({ result: { id: "ver-git-00001", number: 355, metadata: { created_on: "2026-12-01T02:28:00Z", source: "wrangler", author_email: "ci@example.com" }, annotations: { "workers/tag": "aaaaaaa1111111", "workers/message": "Open the Video menu on hover" } } });
    }
    if (u.includes("/versions/ver-local")) {
      return jsonResponse({ result: { id: "ver-local-0001", number: 356, metadata: { created_on: "2026-12-01T02:59:00Z", source: "wrangler", author_email: "partner@example.com" }, annotations: {} } });
    }
    if (u.includes("api.github.com/repos/CharlesHarry7/aivd/commits/aaaaaaa1111111")) {
      return jsonResponse({ sha: "aaaaaaa1111111ffff", html_url: "https://github.com/CharlesHarry7/aivd/commit/aaaaaaa", author: { login: "CharlesHarry7" }, commit: { message: "Merge pull request #14 from x/y\n\nOpen the Video menu on hover" }, files: [{ filename: "apps/video/src/components/hf/top-nav.tsx" }] });
    }
    if (u.startsWith("https://open.feishu.cn/")) {
      posted.push(JSON.parse(init.body));
      return jsonResponse({ code: 0 });
    }
    return jsonResponse({ message: "not found" }, 404);
  };
  const env = {
    CLOUDFLARE_API_TOKEN: "t",
    CLOUDFLARE_ACCOUNT_ID: "acc",
    FEISHU_WEBHOOK_URL: HOOK_A,
    FEISHU_UPLOADER_MAP: JSON.stringify({ "partner@example.com": "uNreal404-Mac" }),
    PREVIEW_STATE_FILE: stateFile,
  };
  const logs = [];
  const res = await runWatch({ env, fetchImpl, log: (m) => logs.push(m) });
  const titles = posted.map((p) => p.card.header.title.content);
  check(res.sent === 2 && titles.join("|") === "预览站更新 · v1.6|预览站更新 · v1.7", "two new deployments → v1.6 and v1.7");
  const first = JSON.stringify(posted[0]);
  const second = JSON.stringify(posted[1]);
  check(first.includes("Git 构建") && first.includes("CharlesHarry7/aivd@aaaaaaa") && first.includes("Open the Video menu on hover"), "git build card has commit and change");
  check(second.includes("本机上传") && second.includes("uNreal404-Mac") && !second.includes("partner@example.com"), "local upload card uses mapped GitHub name, no email");
  const state = JSON.parse(fs.readFileSync(stateFile, "utf8"));
  check(state.lastVersion === "1.7" && state.lastDeploymentId === "d-local" && state.maxCfNumber === 356, "state remembers v1.7");
  posted.length = 0;
  const again = await runWatch({ env, fetchImpl, log: () => {} });
  check(again.sent === 0 && posted.length === 0, "second run sends nothing new");
  const none = await runWatch({ env: { FEISHU_WEBHOOK_URL: HOOK_A }, fetchImpl, log: () => {} });
  check(none.skipped === true, "no Cloudflare secrets → skipped");
}

// ---- catch-up after notices stopped ----
for (const scenario of ["dropped", "resynced"]) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pvn-catch-"));
  const stateFile = path.join(dir, "state.json");
  fs.writeFileSync(stateFile, JSON.stringify({
    lastDeploymentId: scenario === "dropped" ? "gone-deploy" : "d-358",
    lastVersion: "1.7",
    lastCfNumber: 356,
    maxCfNumber: 356,
    lastCommitSha: "",
  }));
  const posted = [];
  const ver = (n, id, at) => ({ id, number: n, metadata: { created_on: at, source: "wrangler", author_email: "p@example.com" }, annotations: {} });
  const fetchImpl = async (url, init = {}) => {
    const u = String(url);
    if (u.endsWith("/deployments")) {
      return jsonResponse({ result: { deployments: [
        { id: "d-358", created_on: "2026-12-02T11:00:00Z", source: "wrangler", versions: [{ version_id: "ver-358-aaaa", percentage: 100 }] },
      ] } });
    }
    if (u.includes("/versions?")) {
      return jsonResponse({ result: { items: [ver(358, "ver-358-aaaa", "2026-12-02T10:59:00Z"), ver(357, "ver-357-bbbb", "2026-12-02T10:14:00Z"), ver(356, "ver-356-cccc", "2026-12-01T15:07:00Z")] } });
    }
    if (u.includes("/versions/ver-358")) return jsonResponse({ result: ver(358, "ver-358-aaaa", "2026-12-02T10:59:00Z") });
    if (u.startsWith("https://open.feishu.cn/")) {
      posted.push(JSON.parse(init.body));
      return jsonResponse({ code: 0 });
    }
    return jsonResponse({ message: "not found" }, 404);
  };
  const env = { CLOUDFLARE_API_TOKEN: "t", CLOUDFLARE_ACCOUNT_ID: "acc", FEISHU_WEBHOOK_URL: HOOK_A, PREVIEW_STATE_FILE: stateFile };
  const res = await runWatch({ env, fetchImpl, log: () => {} });
  const card = JSON.stringify(posted[0] || {});
  check(res.sent === 1 && posted.length === 1 && posted[0].card.header.title.content === "预览站补发 · v1.8–v1.9", `${scenario}: one catch-up card v1.8–v1.9`);
  check(card.includes("#357") && card.includes("#358") && !card.includes("#356") && !card.includes("p@example.com"), `${scenario}: lists only missed versions, no email`);
  const state = JSON.parse(fs.readFileSync(stateFile, "utf8"));
  check(state.lastVersion === "1.9" && state.lastCfNumber === 358 && state.lastDeploymentId === "d-358", `${scenario}: state moves to v1.9 / #358`);
  posted.length = 0;
  const again = await runWatch({ env, fetchImpl, log: () => {} });
  check(again.sent === 0 && posted.length === 0, `${scenario}: next run sends nothing again`);
}


// ---- numbering tied to Cloudflare numbers, one correction for old state ----
check(versionForCf(372) === "1.23" && versionForCf(357) === "1.8" && versionForCf(377) === "1.28" && versionForCf(355) === "1.6", "version follows Cloudflare number (#372 = v1.23)");
check(versionForCf(354) === null && versionForCf(undefined) === null, "no derived version before #355");
{
  const w = wrongNumbering({ lastVersion: "1.10", lastCfNumber: 375 });
  check(w && w.wrongFrom === "1.8" && w.wrongTo === "1.10" && w.rightFrom === "1.24" && w.rightTo === "1.26", "wrong cards v1.8–v1.10 = v1.24–v1.26");
  check(wrongNumbering({ lastVersion: "1.7", lastCfNumber: 356 }) === null, "no wrong cards before #373");
}
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pvn-fix-"));
  const stateFile = path.join(dir, "state.json");
  fs.writeFileSync(stateFile, JSON.stringify({ lastDeploymentId: "d-375", lastVersion: "1.10", lastCfNumber: 375, maxCfNumber: 375, lastCommitSha: "" }));
  const posted = [];
  const at = (n) => new Date(Date.UTC(2026, 11, 2, 0, n - 350)).toISOString();
  const ver = (n) => ({ id: `ver-${n}-xxxx`, number: n, metadata: { created_on: at(n), source: "wrangler", author_email: "p@example.com" }, annotations: {} });
  const dep = (n) => ({ id: `d-${n}`, created_on: at(n), source: "wrangler", versions: [{ version_id: `ver-${n}-xxxx`, percentage: 100 }] });
  const fetchImpl = async (url, init = {}) => {
    const u = String(url);
    if (u.endsWith("/deployments")) return jsonResponse({ result: { deployments: [dep(377), dep(376), dep(375)] } });
    if (u.includes("/versions?")) {
      const items = [];
      for (let n = 377; n >= 350; n -= 1) items.push(ver(n));
      return jsonResponse({ result: { items } });
    }
    const m = u.match(/\/versions\/ver-(\d+)-/);
    if (m) return jsonResponse({ result: ver(Number(m[1])) });
    if (u.startsWith("https://open.feishu.cn/")) {
      posted.push(JSON.parse(init.body));
      return jsonResponse({ code: 0 });
    }
    return jsonResponse({ message: "not found" }, 404);
  };
  const env = { CLOUDFLARE_API_TOKEN: "t", CLOUDFLARE_ACCOUNT_ID: "acc", FEISHU_WEBHOOK_URL: HOOK_A, PREVIEW_STATE_FILE: stateFile };
  const res = await runWatch({ env, fetchImpl, log: () => {} });
  const titles = posted.map((p) => p.card.header.title.content);
  const first = JSON.stringify(posted[0] || {});
  check(res.sent === 3 && titles[0] === "预览站补发与更正 · v1.8–v1.26", `correction card first: ${titles[0]}`);
  check(first.includes("v1.8–v1.10") && first.includes("v1.24–v1.26") && first.includes("#357") && first.includes("#375") && !first.includes("#356") && !first.includes("p@example.com"), "correction card names the wrong cards and lists #357–#375");
  check(titles[1].endsWith("v1.27") && titles[2].endsWith("v1.28"), `newer deployments follow with v1.27, v1.28: ${titles.slice(1).join(" / ")}`);
  const state = JSON.parse(fs.readFileSync(stateFile, "utf8"));
  check(state.lastVersion === "1.28" && state.lastCfNumber === 377 && state.numberingRev === 2, "state at v1.28 / #377, corrected");
  posted.length = 0;
  const again = await runWatch({ env, fetchImpl, log: () => {} });
  check(again.sent === 0 && posted.length === 0, "correction sent only once");
}

// ---- loop mode ----
{
  const logs = [];
  let t = 0;
  let calls = 0;
  const env = { CLOUDFLARE_API_TOKEN: "t", CLOUDFLARE_ACCOUNT_ID: "a", FEISHU_WEBHOOK_URL: HOOK_A, PREVIEW_STATE_FILE: path.join(os.tmpdir(), `loop-${process.pid}.json`) };
  const failingFetch = async () => { calls += 1; throw new Error("cf down"); };
  const res = await runLoop({ env, fetchImpl: failingFetch, log: (m) => logs.push(m), minutes: 12, intervalSeconds: 300, sleep: async (ms) => { t += ms; }, now: () => t });
  check(res.checks === 3 && res.failures === 3 && calls >= 3, "loop keeps checking every 5 min for the window, survives failures");
  check(logs.some((m) => /第 1 次检查失败/.test(m)), "loop logs a failed check");
  const off = await runLoop({ env: {}, log: () => {}, minutes: 60, sleep: async () => { throw new Error("should not sleep"); } });
  check(off.checks === 1, "loop stops at once without Cloudflare secrets");
  const out = [];
  const orig = console.log;
  console.log = (m) => out.push(m);
  annotate({ GITHUB_ACTIONS: "true" }, "已发送 v1.8\n下一行");
  annotate({}, "不在 Actions 里");
  console.log = orig;
  check(out.length === 1 && out[0] === "::notice title=预览站版本::已发送 v1.8 下一行", "annotation only inside Actions, one line");
}

// ---- DeepSeek rewrite ----
{
  const ds = llmConfigFromEnv({ DEEPSEEK_API_KEY: "ds-test" });
  check(ds?.provider === "DeepSeek" && ds.baseUrl === "https://api.deepseek.com" && ds.model === "deepseek-chat", "DEEPSEEK_API_KEY alone → DeepSeek defaults");
  check(llmConfigFromEnv({ DEEPSEEK_API_KEY: "ds-test", DEEPSEEK_MODEL: "deepseek-reasoner" }).model === "deepseek-reasoner", "DEEPSEEK_MODEL overrides model");
  check(llmConfigFromEnv({}) === null, "no key → no model");
  check(llmConfigFromEnv({ LLM_BASE_URL: "https://x.test/v1", LLM_MODEL: "m", LLM_API_KEY: "k" })?.provider === "大模型", "generic LLM_* still works");
  check(scrubForLlm("Fix login for dev@example.com see https://a.test/x 0123456789abcdef0123") === "Fix login for see", "scrub removes email, URL, hash");

  const calls = [];
  const okFetch = async (url, init) => {
    calls.push({ url, init });
    return { ok: true, json: async () => ({ choices: [{ message: { content: "1. 首页换了新图\n- 视频导航加了悬停面板\n" } }] }) };
  };
  const env = { DEEPSEEK_API_KEY: "ds-test" };
  const lines = await summarizeChangesWithLlm(["Swap homepage hero images by a@b.co", "Add hover panel"], ["首页"], { env, fetchImpl: okFetch });
  check(JSON.stringify(lines) === JSON.stringify(["首页换了新图", "视频导航加了悬停面板"]), "DeepSeek reply parsed into clean lines");
  check(calls[0]?.url === "https://api.deepseek.com/chat/completions", "calls DeepSeek chat completions");
  const body = JSON.parse(calls[0].init.body);
  check(body.model === "deepseek-chat" && !JSON.stringify(body).includes("a@b.co"), "request uses deepseek-chat and carries no email");
  check(calls[0].init.headers.authorization === "Bearer ds-test", "key only in Authorization header");

  const badFetch = async () => ({ ok: false, status: 401, json: async () => ({}) });
  const throwFetch = async () => { throw new Error("network down"); };
  check((await summarizeChangesWithLlm(["x"], [], { env, fetchImpl: badFetch })) === null, "HTTP error → null");
  check((await summarizeChangesWithLlm(["x"], [], { env, fetchImpl: throwFetch })) === null, "network error → null");
  const hang = (url, init) => new Promise((_, reject) => init.signal.addEventListener("abort", () => reject(new Error("aborted"))));
  check((await summarizeChangesWithLlm(["x"], [], { env, fetchImpl: hang, timeoutMs: 20 })) === null, "timeout → null");

  const ctx = { changes: ["Add hover panel"], areas: ["首页"] };
  const fb = await rewriteChanges(ctx, { env, fetchImpl: badFetch });
  check(fb.card.summaryFallback === true && !fb.card.changes && /没有返回/.test(fb.status), "rewrite failure keeps original headlines");
  const good = await rewriteChanges(ctx, { env, fetchImpl: okFetch });
  check(good.card.summaryBy === "DeepSeek" && good.card.changes.length === 2, "rewrite success marks DeepSeek");
  const none = await rewriteChanges(ctx, { env: {}, fetchImpl: okFetch });
  check(!none.card.changes && !none.card.summaryFallback, "no key → original headlines, no fallback note");

  const card = JSON.stringify(buildRepoUpdateCard({ repo: "o/r", sha: "abc1234", changes: good.card.changes, originalChanges: ctx.changes, summaryBy: "DeepSeek", showOriginal: true, sample: true }));
  check(card.includes("更新说明由 DeepSeek 整理") && card.includes("原始提交标题") && card.includes("（样例）"), "repo card shows DeepSeek note, originals, sample tag");
  const fbCard = JSON.stringify(buildRepoUpdateCard({ repo: "o/r", sha: "abc1234", changes: ctx.changes, summaryFallback: true }));
  check(fbCard.includes("大模型这次没有返回") && fbCard.includes("Add hover panel"), "fallback card shows English headline and note");
  const pv = JSON.stringify(buildPreviewVersionCard({ ...SAMPLE_PREVIEW_VERSION, summaryBy: "DeepSeek" }));
  check(pv.includes("更新说明由 DeepSeek 整理"), "preview card notes DeepSeek");

  const fakeLog = () => "\x1eaaa111\x1f2026-11-30T18:00:00Z\x1fSwap homepage images (#18)\nsrc/index.html\n\n\x1ebbb222\x1f2026-11-30T17:00:00Z\x1fAdd kie hourly report (#17)\nscripts/kie.mjs\n";
  const gctx = repoContextFromGitLog({ GITHUB_REPOSITORY: "o/r" }, { run: fakeLog });
  check(gctx?.changes?.length === 2 && gctx.changes[0].startsWith("Swap homepage images") && gctx.fileCount === 2, "git log → sample context");
  check(repoContextFromGitLog({}, { run: () => { throw new Error("no git"); } }) === null, "git log failure → null");

  const posted = [];
  const hookFetch = async (url, init) => {
    if (String(url).includes("deepseek")) return okFetch(url, init);
    posted.push(JSON.parse(init.body));
    return { ok: true, status: 200, text: async () => '{"code":0}', json: async () => ({ code: 0 }) };
  };
  const res = await notify("sample", { env: { FEISHU_WEBHOOK_URL: HOOK_A, DEEPSEEK_API_KEY: "ds-test" }, fetchImpl: hookFetch, gitContext: gctx });
  check(posted.length === 2 && JSON.stringify(posted[1]).includes("更新说明由 DeepSeek 整理") && /DeepSeek 已改写/.test(res.llm), "sample with DeepSeek sends version card + Chinese repo sample");
  posted.length = 0;
  const res2 = await notify("sample", { env: { FEISHU_WEBHOOK_URL: HOOK_A, DEEPSEEK_API_KEY: "ds-test" }, fetchImpl: async (url, init) => (String(url).includes("deepseek") ? badFetch() : hookFetch(url, init)), gitContext: gctx });
  check(posted.length === 2 && JSON.stringify(posted[1]).includes("Swap homepage images") && /没有返回/.test(res2.llm), "sample still sends when DeepSeek fails");
  check(redactSecrets("key ds-test leaked", { DEEPSEEK_API_KEY: "ds-test" }).includes("ds-test") === false, "DeepSeek key redacted from errors");
}

if (fail.length) {
  for (const item of fail) console.log("FAIL", item);
  process.exit(1);
}
for (const item of ok) console.log("ok ", item);
console.log(`\nfeishu-version checks passed (${ok.length})`);
