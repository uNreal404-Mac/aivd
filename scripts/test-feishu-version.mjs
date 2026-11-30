#!/usr/bin/env node
/**
 * Tests for the 「仓库更新」/「预览站更新」 cards and the Cloudflare deployment watcher.
 * Mocks fetch. No network, no credentials.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { SAMPLE_PREVIEW_VERSION, notify, postFeishuWebhook, redactSecrets, webhookUrlsFromEnv } from "./feishu-notify.mjs";
import {
  areaFromPath,
  buildPreviewVersionCard,
  buildRepoUpdateCard,
  commitHeadline,
  formatBeijingTime,
  repoContextFromPushEvent,
} from "./feishu-version-cards.mjs";
import {
  classifyDeployment,
  nextVersion,
  normalizeDeployments,
  pendingDeployments,
  runWatch,
  uploaderLabel,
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

if (fail.length) {
  for (const item of fail) console.log("FAIL", item);
  process.exit(1);
}
for (const item of ok) console.log("ok ", item);
console.log(`\nfeishu-version checks passed (${ok.length})`);
