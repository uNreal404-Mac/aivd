#!/usr/bin/env node
/**
 * Watches the preview site's Cloudflare Worker for new deployments and posts a
 * 「预览站更新」 card to Feishu for each one: Git builds, local wrangler uploads and
 * dashboard switches alike. Runs on a schedule from .github/workflows/preview-version-notify.yml.
 *
 * Env (credentials only from env):
 *   CLOUDFLARE_API_TOKEN    Workers Scripts: Read on the account (required, else exits 0)
 *   CLOUDFLARE_ACCOUNT_ID   the account that owns the Worker (required, else exits 0)
 *   FEISHU_WEBHOOK_URL      one or more webhook URLs, separated by newlines or commas
 *   FEISHU_UPLOADER_MAP     optional JSON {"<cloudflare email or author id>": "<GitHub username>"}
 *   GITHUB_TOKEN            optional, raises the GitHub API rate limit for reading commits
 *   PREVIEW_STATE_FILE      where the last notified deployment is remembered (default .preview-version-state/state.json)
 *   LLM_BASE_URL / LLM_MODEL / LLM_API_KEY   optional Chinese rewrite of the change list
 *
 * Version numbers: vX.Y tied to the Cloudflare version number (see VERSION_ANCHOR): #372 = v1.23,
 * #373 = v1.24 and so on, the same numbering as preview-versions/CHANGELOG.md. Numbering never drifts,
 * even if a run is cancelled or the saved state is lost.
 * Uploaders are shown as GitHub usernames or repository names, never as emails.
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { postFeishuWebhook, redactSecrets } from "./feishu-notify.mjs";
import {
  areasFromFiles,
  buildPreviewVersionCard,
  buildCatchUpCard,
  headlinesFromCommits,
  summarizeChangesWithLlm,
  llmConfigFromEnv,
} from "./feishu-version-cards.mjs";

export const PREVIEW = {
  workerName: "dreamutopia-video-preview",
  workersSubdomain: "seedance-lab",
  siteUrl: "https://aivd-preview.pages.dev",
  gitRepo: "CharlesHarry7/aivd",
  gitBranch: "main",
};

/** Last version already announced by hand; automatic numbering continues from here. */
export const SEED = {
  deploymentIdPrefix: "72cb9a9b",
  version: "1.5",
  cfNumber: 341,
  /** Highest Cloudflare version number uploaded so far (#354 = v1.4). */
  maxCfNumber: 354,
  commitSha: "",
};

/** Cloudflare #372 is v1.23; every later Cloudflare version number adds 1 (valid from #355 = v1.6). */
export const VERSION_ANCHOR = { cfNumber: 372, version: "1.23", validFrom: 355 };
/** State written before numbering was tied to Cloudflare numbers gets one correction card. */
export const NUMBERING_REV = 2;
/** First Cloudflare number the correction card lists (#357 = v1.8, the first version never announced). */
export const CORRECTION_FROM_CF = 357;

/** Cards the old numbering already sent (after #372) under the wrong vX.Y, for the correction note. */
export function wrongNumbering(state) {
  const count = Number(state.lastCfNumber) - VERSION_ANCHOR.cfNumber;
  if (!(count > 0) || !state.lastVersion) return null;
  const [major, minor] = String(state.lastVersion).split(".").map((x) => Number.parseInt(x, 10) || 0);
  const wrongFrom = `${major}.${minor - count + 1}`;
  const wrongTo = `${major}.${minor}`;
  const rightFrom = versionForCf(VERSION_ANCHOR.cfNumber + 1);
  const rightTo = versionForCf(state.lastCfNumber);
  if (wrongTo === rightTo) return null;
  return { wrongFrom, wrongTo, rightFrom, rightTo, count };
}

export function versionForCf(cfNumber, anchor = VERSION_ANCHOR) {
  const n = Number(cfNumber);
  if (!Number.isFinite(n) || n <= 0 || n < anchor.validFrom) return null;
  const [major, minor] = anchor.version.split(".").map((x) => Number.parseInt(x, 10) || 0);
  return `${major}.${minor + (n - anchor.cfNumber)}`;
}

const CF_API = "https://api.cloudflare.com/client/v4";
const GH_API = "https://api.github.com";
const SWITCH_GAP_MS = 15 * 60 * 1000;

export function nextVersion(version) {
  const [major, minor] = String(version || "1.0").split(".").map((n) => Number.parseInt(n, 10) || 0);
  return `${major}.${minor + 1}`;
}

export function versionPreviewUrl(versionId, config = PREVIEW) {
  const short = String(versionId || "").slice(0, 8);
  return short ? `https://${short}-${config.workerName}.${config.workersSubdomain}.workers.dev` : "";
}

export function findShaInText(...texts) {
  for (const text of texts) {
    const match = String(text || "").match(/\b[0-9a-f]{7,40}\b/i);
    if (match) return match[0].toLowerCase();
  }
  return "";
}

export function parseUploaderMap(raw) {
  try {
    const parsed = JSON.parse(String(raw || "{}"));
    const out = {};
    for (const [key, value] of Object.entries(parsed || {})) {
      if (typeof value === "string" && value.trim()) out[String(key).trim().toLowerCase()] = value.trim();
    }
    return out;
  } catch {
    return {};
  }
}

export function uploaderLabel(metadata, map, kind) {
  const keys = [metadata?.author_email, metadata?.author_id].filter(Boolean).map((v) => String(v).toLowerCase());
  for (const key of keys) if (map[key]) return map[key];
  return kind === "dashboard" ? "Cloudflare 后台（账号未登记）" : "本机上传（账号未登记）";
}

/** Sorted oldest → newest; each with the version carrying most traffic. */
export function normalizeDeployments(list) {
  return (Array.isArray(list) ? list : [])
    .map((d) => {
      const versions = Array.isArray(d?.versions) ? [...d.versions] : [];
      versions.sort((a, b) => (b?.percentage || 0) - (a?.percentage || 0));
      return {
        id: String(d?.id || ""),
        createdOn: d?.created_on || "",
        source: d?.source || "",
        triggeredBy: d?.annotations?.["workers/triggered_by"] || "",
        message: d?.annotations?.["workers/message"] || "",
        versionId: versions[0]?.version_id || "",
      };
    })
    .filter((d) => d.id && d.versionId)
    .sort((a, b) => new Date(a.createdOn) - new Date(b.createdOn));
}

/** Deployments not yet announced, or null when the last announced one is no longer listed. */
export function pendingDeployments(deployments, lastDeploymentId) {
  const last = String(lastDeploymentId || "");
  const index = deployments.findIndex((d) => last && d.id.startsWith(last));
  if (index === -1) return null;
  return deployments.slice(index + 1);
}

/**
 * Decide what kind of deployment this is.
 * - dashboard: an already uploaded version was switched live (rollback or switch in the dashboard)
 * - git: built from a Git commit (Workers Builds tags versions with the commit)
 * - local: uploaded from someone's machine with wrangler
 */
export function classifyDeployment(deployment, version, state) {
  const versionCreated = new Date(version?.metadata?.created_on || deployment.createdOn).getTime();
  const deployed = new Date(deployment.createdOn).getTime();
  const number = Number(version?.number) || 0;
  const switched =
    /rollback/i.test(deployment.triggeredBy) ||
    (Number.isFinite(versionCreated) && Number.isFinite(deployed) && deployed - versionCreated > SWITCH_GAP_MS) ||
    (number && state?.maxCfNumber && number <= state.maxCfNumber);
  const sha = findShaInText(
    version?.annotations?.["workers/tag"],
    version?.annotations?.["workers/message"],
    deployment.message,
  );
  const source = String(version?.metadata?.source || deployment.source || "");
  const looksBuilt = /build|ci|github/i.test(source);
  return {
    kind: switched ? "dashboard" : sha || looksBuilt ? "git" : "local",
    rollback: Boolean(switched),
    sha,
  };
}

async function getJson(url, { fetchImpl, headers }) {
  const response = await fetchImpl(url, { headers });
  const text = await response.text();
  let body = null;
  try {
    body = JSON.parse(text);
  } catch {
    body = null;
  }
  if (!response.ok) {
    const detail = body?.errors?.[0]?.message || body?.message || text.slice(0, 200);
    const error = new Error(`HTTP ${response.status} ${detail}`);
    error.status = response.status;
    throw error;
  }
  return body;
}

function cfHeaders(env) {
  return { authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}`, "content-type": "application/json" };
}

function ghHeaders(env) {
  const headers = { accept: "application/vnd.github+json", "user-agent": "aivd-preview-version-notify" };
  if (env.GITHUB_TOKEN) headers.authorization = `Bearer ${env.GITHUB_TOKEN}`;
  return headers;
}

export async function listDeployments({ env, fetchImpl, config = PREVIEW }) {
  const url = `${CF_API}/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/workers/scripts/${config.workerName}/deployments`;
  const body = await getJson(url, { fetchImpl, headers: cfHeaders(env) });
  return normalizeDeployments(body?.result?.deployments || body?.result || []);
}

export async function listVersions({ env, fetchImpl, config = PREVIEW }) {
  const url = `${CF_API}/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/workers/scripts/${config.workerName}/versions?per_page=100`;
  const body = await getJson(url, { fetchImpl, headers: cfHeaders(env) });
  const items = body?.result?.items || body?.result || [];
  return (Array.isArray(items) ? items : []).filter((v) => v?.id && Number(v?.number));
}

export async function getVersion(versionId, { env, fetchImpl, config = PREVIEW }) {
  const url = `${CF_API}/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/workers/scripts/${config.workerName}/versions/${versionId}`;
  const body = await getJson(url, { fetchImpl, headers: cfHeaders(env) });
  return body?.result || {};
}

/** Commit info for a Git build: the commit itself, and the change list since the previous one. */
export async function gitChanges({ sha, previousSha, env, fetchImpl, config = PREVIEW }) {
  const headers = ghHeaders(env);
  const repoUrl = `${GH_API}/repos/${config.gitRepo}`;
  let commit;
  try {
    commit = await getJson(`${repoUrl}/commits/${sha}`, { fetchImpl, headers });
  } catch {
    return null;
  }
  const fullSha = commit?.sha || sha;
  const result = {
    sha: fullSha,
    commitUrl: commit?.html_url || `https://github.com/${config.gitRepo}/commit/${fullSha}`,
    login: commit?.author?.login || commit?.committer?.login || "",
    changes: headlinesFromCommits([commit?.commit?.message]),
    commitCount: 1,
    files: (commit?.files || []).map((f) => f.filename),
    compareUrl: "",
  };
  if (previousSha && !fullSha.startsWith(previousSha) && !String(previousSha).startsWith(fullSha)) {
    try {
      const cmp = await getJson(`${repoUrl}/compare/${previousSha}...${fullSha}`, { fetchImpl, headers });
      const commits = (cmp?.commits || []).map((c) => c?.commit?.message);
      if (commits.length) {
        result.changes = headlinesFromCommits(commits);
        result.commitCount = commits.length;
      }
      result.files = (cmp?.files || []).map((f) => f.filename);
      result.compareUrl = cmp?.html_url || `https://github.com/${config.gitRepo}/compare/${previousSha}...${fullSha}`;
    } catch {
      // keep the single-commit view
    }
  }
  return result;
}

export function readState(file) {
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
    if (parsed && parsed.lastDeploymentId && parsed.lastVersion) return parsed;
  } catch {
    // no state yet
  }
  return null;
}

export function writeState(file, state) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(state, null, 2)}\n`);
}

export function seedState(seed = SEED) {
  return {
    lastDeploymentId: seed.deploymentIdPrefix,
    lastVersion: seed.version,
    lastCfNumber: seed.cfNumber,
    maxCfNumber: seed.maxCfNumber || seed.cfNumber,
    lastCommitSha: seed.commitSha || "",
    numberingRev: NUMBERING_REV,
  };
}

export async function runWatch({ env = process.env, fetchImpl = globalThis.fetch, log = console.log, config = PREVIEW } = {}) {
  if (!env.CLOUDFLARE_API_TOKEN || !env.CLOUDFLARE_ACCOUNT_ID) {
    log("未配置 CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID，跳过预览站版本检查");
    return { skipped: true, sent: 0 };
  }
  const stateFile = env.PREVIEW_STATE_FILE || ".preview-version-state/state.json";
  let state = readState(stateFile) || seedState();
  const deployments = await listDeployments({ env, fetchImpl, config });
  if (!deployments.length) {
    log("Cloudflare 没有返回部署记录");
    return { skipped: true, sent: 0 };
  }
  const uploaderMap = parseUploaderMap(env.FEISHU_UPLOADER_MAP);
  let pending = pendingDeployments(deployments, state.lastDeploymentId);
  let sent = 0;

  // Catch up when notices stopped for a while: Cloudflare lists only the last 10 deployments,
  // so the last announced one can drop off (pending === null), or an older run may already
  // have skipped ahead without announcing (the listed deployment is newer than lastCfNumber).
  const anchor = pending === null
    ? deployments[deployments.length - 1]
    : deployments.find((d) => d.id.startsWith(String(state.lastDeploymentId)));
  const anchorVersion = anchor
    ? await getVersion(anchor.versionId, { env, fetchImpl, config }).catch(() => null)
    : null;
  const anchorNumber = Number(anchorVersion?.number) || 0;
  const needsCorrection = state.numberingRev !== NUMBERING_REV && Number(state.lastCfNumber) >= CORRECTION_FROM_CF;
  if (needsCorrection || pending === null || (state.lastCfNumber && anchorNumber > state.lastCfNumber)) {
    const from = needsCorrection ? CORRECTION_FROM_CF - 1 : Number(state.lastCfNumber) || 0;
    const missed = from
      ? (await listVersions({ env, fetchImpl, config }))
          .filter((v) => Number(v.number) > from && Number(v.number) <= anchorNumber)
          .sort((a, b) => Number(a.number) - Number(b.number))
      : [];
    if (missed.length) {
      let ver = state.lastVersion;
      const items = missed.map((v) => {
        ver = versionForCf(v.number) || nextVersion(ver);
        return {
          version: ver,
          cfNumber: Number(v.number),
          createdOn: v.metadata?.created_on || v.created_on,
          uploader: uploaderLabel(v.metadata, uploaderMap, "local"),
          previewUrl: versionPreviewUrl(v.id, config),
        };
      });
      const card = buildCatchUpCard({
        fromVersion: items[0].version,
        toVersion: items[items.length - 1].version,
        items,
        siteUrl: config.siteUrl,
        correction: needsCorrection ? wrongNumbering(state) : null,
      });
      const result = await postFeishuWebhook(card, { env, fetchImpl });
      if (result.skipped) {
        log(result.reason);
        return { skipped: true, sent };
      }
      sent += 1;
      state = {
        ...state,
        lastDeploymentId: anchor.id,
        lastVersion: ver,
        lastCfNumber: anchorNumber,
        maxCfNumber: Math.max(state.maxCfNumber || 0, anchorNumber),
        lastCommitSha: "",
        numberingRev: NUMBERING_REV,
      };
      writeState(stateFile, state);
      const message = `${needsCorrection ? "已更正并补发" : "已补发"} v${items[0].version}–v${ver}（Cloudflare #${items[0].cfNumber}–#${anchorNumber}，共 ${items.length} 个）`;
      log(message);
      annotate(env, message);
    } else if (pending === null) {
      log(`上次登记的部署已不在列表里，从最新部署 ${anchor.id.slice(0, 8)} 重新开始计数（版本号保持 v${state.lastVersion}）`);
      state = {
        ...state,
        lastDeploymentId: anchor.id,
        lastCfNumber: anchorNumber || state.lastCfNumber,
        lastVersion: versionForCf(anchorNumber) || state.lastVersion,
        numberingRev: NUMBERING_REV,
      };
      writeState(stateFile, state);
    }
    if (pending === null) pending = [];
  }

  for (const deployment of pending) {
    const version = await getVersion(deployment.versionId, { env, fetchImpl, config });
    const cfNumber = Number(version?.number) || null;
    const { kind, rollback, sha } = classifyDeployment(deployment, version, state);
    const nextVer = versionForCf(cfNumber) || nextVersion(state.lastVersion);

    let git = null;
    if (sha) git = await gitChanges({ sha, previousSha: rollback ? "" : state.lastCommitSha, env, fetchImpl, config });
    const effectiveKind = kind === "git" && !git ? "local" : kind;

    let changes = git?.changes || [];
    const areas = areasFromFiles(git?.files || []);
    let summaryBy = "";
    let summaryFallback = false;
    if (changes.length && !rollback) {
      const rewritten = await summarizeChangesWithLlm(changes, areas, { env, fetchImpl });
      if (rewritten) {
        changes = rewritten;
        summaryBy = llmConfigFromEnv(env)?.provider || "";
      } else if (llmConfigFromEnv(env)) {
        summaryFallback = true;
      }
    }
    if (rollback) changes = [];

    const card = buildPreviewVersionCard({
      version: nextVer,
      previousVersion: state.lastVersion,
      previousCfNumber: state.lastCfNumber,
      kind: effectiveKind,
      rollback,
      liveAt: deployment.createdOn,
      versionCreatedAt: version?.metadata?.created_on,
      cfNumber,
      versionIdShort: deployment.versionId.slice(0, 8),
      uploader:
        effectiveKind === "git"
          ? git?.login || config.gitRepo
          : uploaderLabel(version?.metadata, uploaderMap, effectiveKind),
      repo: config.gitRepo,
      commitSha: git?.sha || "",
      commitUrl: git?.commitUrl || "",
      compareUrl: rollback ? "" : git?.compareUrl || "",
      changes,
      summaryBy,
      summaryFallback,
      commitCount: rollback ? 0 : git?.commitCount || 0,
      fileCount: rollback ? 0 : git?.files?.length || 0,
      areas: rollback ? [] : areas,
      uploadMessage: version?.annotations?.["workers/message"] || deployment.message || "",
      siteUrl: config.siteUrl,
      versionPreviewUrl: versionPreviewUrl(deployment.versionId, config),
    });
    const result = await postFeishuWebhook(card, { env, fetchImpl });
    if (result.skipped) {
      log(result.reason);
      return { skipped: true, sent };
    }
    sent += 1;
    state = {
      lastDeploymentId: deployment.id,
      lastVersion: nextVer,
      lastCfNumber: cfNumber,
      maxCfNumber: Math.max(state.maxCfNumber || 0, cfNumber || 0),
      lastCommitSha: git?.sha || (effectiveKind === "git" ? state.lastCommitSha : ""),
      numberingRev: NUMBERING_REV,
    };
    writeState(stateFile, state);
    log(`已发送 v${nextVer}（Cloudflare #${cfNumber ?? "?"}，${effectiveKind}）`);
    annotate(env, `已发送 v${nextVer}（Cloudflare #${cfNumber ?? "?"}，${effectiveKind}）`);
  }
  if (!sent) log(`没有新的部署，当前 v${state.lastVersion}`);
  return { skipped: false, sent, state };
}

const executedDirectly =
  Boolean(process.argv[1]) && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

/**
 * In GitHub Actions, also write a notice annotation: annotations are readable through the
 * check-runs API, so whether a card went out can be checked without opening the run log.
 */
export function annotate(env, message) {
  if (env?.GITHUB_ACTIONS !== "true") return;
  console.log(`::notice title=预览站版本::${String(message).replace(/\r?\n/g, " ")}`);
}

const sleepFor = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Check repeatedly inside one job (GitHub's cron is too unreliable to rely on alone).
 * One failed check is logged and the loop goes on; state lives on disk between checks.
 */
export async function runLoop({
  env = process.env,
  fetchImpl = globalThis.fetch,
  log = console.log,
  config = PREVIEW,
  minutes = Number(env.WATCH_LOOP_MINUTES) || 0,
  intervalSeconds = Number(env.WATCH_INTERVAL_SECONDS) || 300,
  sleep = sleepFor,
  now = () => Date.now(),
} = {}) {
  const end = now() + Math.max(0, minutes) * 60_000;
  let checks = 0;
  let sent = 0;
  let failures = 0;
  let last = null;
  for (;;) {
    checks += 1;
    try {
      last = await runWatch({ env, fetchImpl, log, config });
      sent += last?.sent || 0;
      if (checks === 1 && last?.state) annotate(env, `开始检查，当前登记到 v${last.state.lastVersion}`);
      // Not configured: nothing to watch, stop instead of spinning.
      if (!env.CLOUDFLARE_API_TOKEN || !env.CLOUDFLARE_ACCOUNT_ID) break;
    } catch (error) {
      failures += 1;
      log(`第 ${checks} 次检查失败：${redactSecrets(error?.message || error, env)}`);
    }
    if (now() + intervalSeconds * 1000 > end) break;
    await sleep(intervalSeconds * 1000);
  }
  const version = last?.state?.lastVersion;
  annotate(env, `本轮检查 ${checks} 次，发送 ${sent} 张卡片${failures ? `，失败 ${failures} 次` : ""}${version ? `，当前 v${version}` : ""}`);
  return { checks, sent, failures, last };
}

if (executedDirectly) {
  const loop = Number(process.env.WATCH_LOOP_MINUTES) > 0;
  (loop ? runLoop() : runWatch()).catch((error) => {
    console.error(redactSecrets(error?.message || error, process.env));
    process.exit(1);
  });
}
