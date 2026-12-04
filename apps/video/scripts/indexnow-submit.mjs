#!/usr/bin/env node
/**
 * Submit live sitemap URLs to Bing / IndexNow (powers ChatGPT Search indexing).
 *
 * Usage:
 *   INDEXNOW_KEY=<key> pnpm seo:indexnow https://aivd.ai
 *   INDEXNOW_KEY=<key> pnpm seo:indexnow https://aivd.ai --only=/,/pricing,/models/veo-3-1
 *   pnpm seo:indexnow https://aivd.ai --dry-run
 *   node scripts/indexnow-submit.mjs https://aivd.ai --changed --state=.site-ops-state/indexnow.json
 *
 * --changed  pushes only the sitemap URLs that are new, have a new <lastmod>, or were
 *            removed since the last successful push (the first run pushes them all once).
 *            The key is read from the site's /indexnow-key.txt when INDEXNOW_KEY is not set.
 *            Never fails the job: problems are logged and retried on a later run.
 *            Runs every 10 minutes from .github/workflows/site-ops-report.yml for 正式站.
 *
 * The key must also be configured on the production Worker as `INDEXNOW_KEY`
 * so `https://aivd.ai/indexnow-key.txt` serves the matching plain-text key.
 *
 * Protocol (https://www.indexnow.org/documentation, checked 2026-12-04): POST JSON
 * { host, key, keyLocation, urlList }, up to 10,000 URLs per post; 200 submitted,
 * 202 received while the key is being checked, 400 bad request, 403 key not valid,
 * 422 URLs not on this host, 429 too many requests (may be seen as spam). URLs sent
 * to one participating engine are shared with all the others, so a second endpoint
 * is only tried when the first one is down (network error or 5xx), never after a 429.
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const ENDPOINTS = ["https://api.indexnow.org/indexnow", "https://www.bing.com/indexnow", "https://yandex.com/indexnow"];
const MAX_PER_POST = 10_000;
const KEY_PATTERN = /^[A-Za-z0-9-]{8,128}$/;
/** After a refused push (bad key, 429, …) wait this long before trying again. */
const RETRY_AFTER = 3600;
const UA = { "user-agent": "aivd-indexnow/1.0" };

export function assertPublicHost(origin) {
  const parsed = new URL(origin);
  if (parsed.hostname.endsWith(".pages.dev") || parsed.hostname.includes("preview")) {
    throw new Error(`Refusing to submit preview host to IndexNow: ${origin}`);
  }
  return parsed;
}

const decode = (s) => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").trim();

/** { loc: lastmod } for every <url> in a sitemap ("" when it has no <lastmod>). */
export function parseSitemap(xml) {
  const entries = {};
  for (const block of String(xml).match(/<url>[\s\S]*?<\/url>/g) ?? []) {
    const loc = block.match(/<loc>([^<]+)<\/loc>/)?.[1];
    if (!loc) continue;
    entries[decode(loc)] = decode(block.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1] ?? "");
  }
  return entries;
}

export async function fetchSitemap(base, fetchImpl = fetch) {
  const res = await fetchImpl(`${base}/sitemap.xml`, { headers: UA });
  if (!res.ok) throw new Error(`Failed to fetch ${base}/sitemap.xml: HTTP ${res.status}`);
  return parseSitemap(await res.text());
}

/** What changed between two parseSitemap results. */
export function diffSitemaps(before = {}, after = {}) {
  const added = Object.keys(after).filter((u) => !(u in before));
  const updated = Object.keys(after).filter((u) => u in before && before[u] !== after[u]);
  const removed = Object.keys(before).filter((u) => !(u in after));
  return { added, updated, removed };
}

/** The key the site serves at keyLocation, or "" when it serves none. */
export async function servedKey(keyLocation, fetchImpl = fetch) {
  const res = await fetchImpl(keyLocation, { headers: UA }).catch(() => null);
  const text = res?.ok ? (await res.text()).trim() : "";
  return KEY_PATTERN.test(text) ? text : "";
}

/**
 * POSTs urlList in batches. Returns { ok: true, endpoint, status } or
 * { ok: false, status, detail } on the first batch that every endpoint refused.
 */
export async function submit({ host, key, keyLocation, urlList, fetchImpl = fetch, endpoints = ENDPOINTS }) {
  let last = { ok: true, endpoint: endpoints[0], status: 200 };
  for (let i = 0; i < urlList.length; i += MAX_PER_POST) {
    const body = JSON.stringify({ host, key, keyLocation, urlList: urlList.slice(i, i + MAX_PER_POST) });
    let result = null;
    for (const endpoint of endpoints) {
      const res = await fetchImpl(endpoint, { method: "POST", headers: { "content-type": "application/json; charset=utf-8" }, body }).catch((error) => error);
      if (res instanceof Error) {
        result = { ok: false, status: 0, detail: `${endpoint}: ${res.message}` };
        continue;
      }
      if (res.status === 200 || res.status === 202) {
        result = { ok: true, endpoint, status: res.status };
        break;
      }
      const detail = `${endpoint}: HTTP ${res.status} ${(await res.text().catch(() => "")).slice(0, 200)}`.trim();
      result = { ok: false, status: res.status, detail };
      // Down or erroring: the next engine shares with the same network. Anything else is our request.
      if (res.status < 500) break;
    }
    if (!result.ok) return result;
    last = result;
  }
  return last;
}

function readState(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return {};
  }
}

function writeState(file, state) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(state, null, 2)}\n`);
}

/**
 * --changed: push what changed in the sitemap since the last successful push.
 * Returns a short outcome for tests and logs; never throws for site or IndexNow problems.
 */
export async function pushChanged({ origin, stateFile, envKey = "", fetchImpl = fetch, now = Math.floor(Date.now() / 1000), dryRun = false, log = console.log }) {
  const parsed = assertPublicHost(origin);
  const state = readState(stateFile);
  if (state.failedAt && now - state.failedAt < RETRY_AFTER) {
    log(`IndexNow：上次推送被拒（${state.lastError}），${Math.ceil((RETRY_AFTER - (now - state.failedAt)) / 60)} 分钟后再试`);
    return { outcome: "waiting" };
  }

  let current;
  try {
    current = await fetchSitemap(origin, fetchImpl);
  } catch (error) {
    log(`::warning title=IndexNow::读不到 sitemap，这次跳过：${error.message}`);
    return { outcome: "no-sitemap" };
  }
  if (!Object.keys(current).length) {
    log(`IndexNow：${origin}/sitemap.xml 是空的（站点可能设了 noindex），跳过`);
    return { outcome: "empty" };
  }

  const { added, updated, removed } = diffSitemaps(state.urls, current);
  const urlList = [...added, ...updated, ...removed];
  if (!urlList.length) {
    log(`IndexNow：sitemap 的 ${Object.keys(current).length} 个网址都没变，不用推`);
    return { outcome: "unchanged" };
  }
  const summary = state.urls ? `新增 ${added.length}、更新 ${updated.length}、删除 ${removed.length}` : `第一次运行，全部 ${urlList.length} 个`;

  const keyLocation = `${origin}/indexnow-key.txt`;
  const key = await servedKey(keyLocation, fetchImpl);
  if (!key) {
    log(`IndexNow：${keyLocation} 没有返回密钥（Worker 上没配 INDEXNOW_KEY？），跳过`);
    return { outcome: "no-key" };
  }
  if (envKey && envKey !== key) {
    log(`::warning title=IndexNow::INDEXNOW_KEY 和 ${keyLocation} 上的不一致，跳过`);
    return { outcome: "key-mismatch" };
  }

  if (dryRun) {
    log(`[dry-run] IndexNow：会推 ${summary}：\n${urlList.slice(0, 20).map((u) => `  - ${u}`).join("\n")}`);
    return { outcome: "dry-run", urlList };
  }

  const result = await submit({ host: parsed.host, key, keyLocation, urlList, fetchImpl });
  if (!result.ok) {
    writeState(stateFile, { ...state, failedAt: now, lastError: result.detail });
    log(`::warning title=IndexNow::推送失败，${RETRY_AFTER / 60} 分钟后重试：${result.detail}`);
    return { outcome: "failed", result };
  }
  writeState(stateFile, { urls: current, pushedAt: now, lastPush: { added: added.length, updated: updated.length, removed: removed.length, endpoint: result.endpoint, status: result.status } });
  log(`IndexNow：已推 ${summary}（${result.endpoint} 返回 ${result.status}）${urlList.slice(0, 10).map((u) => `\n  - ${u}`).join("")}${urlList.length > 10 ? `\n  …另 ${urlList.length - 10} 个` : ""}`);
  return { outcome: "pushed", urlList, result };
}

async function main(args = process.argv.slice(2), env = process.env) {
  const origin = (args.find((arg) => /^https?:\/\//.test(arg)) ?? "https://aivd.ai").replace(/\/+$/, "");
  const dryRun = args.includes("--dry-run");
  const key = env.INDEXNOW_KEY?.trim() || "";

  if (args.includes("--changed")) {
    const stateFile = args.find((arg) => arg.startsWith("--state="))?.slice("--state=".length) || ".site-ops-state/indexnow.json";
    await pushChanged({ origin, stateFile, envKey: key, dryRun });
    return;
  }

  const parsed = assertPublicHost(origin);
  const onlyArg = args.find((arg) => arg.startsWith("--only="))?.slice("--only=".length);
  const urlList = onlyArg
    ? onlyArg
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean)
        .map((p) => (p.startsWith("http") ? p : `${origin}${p.startsWith("/") ? p : `/${p}`}`))
    : Object.keys(await fetchSitemap(origin));

  if (urlList.length === 0) {
    throw new Error(`No URLs found to submit for ${origin} (is sitemap.xml empty or noindex enabled?)`);
  }
  const keyLocation = `${origin}/indexnow-key.txt`;

  if (dryRun) {
    console.log(`[dry-run] Would submit ${urlList.length} URL(s) to IndexNow for ${parsed.host}:`);
    for (const u of urlList.slice(0, 20)) console.log(`  - ${u}`);
    if (urlList.length > 20) console.log(`  ... (+${urlList.length - 20} more)`);
    return;
  }

  if (!key || !KEY_PATTERN.test(key)) {
    throw new Error("INDEXNOW_KEY env var is required (8-128 alphanumeric/hyphen characters).");
  }
  if ((await servedKey(keyLocation)) !== key) {
    throw new Error(`Key verification failed at ${keyLocation}. Deploy INDEXNOW_KEY to the Worker first.`);
  }

  const result = await submit({ host: parsed.host, key, keyLocation, urlList });
  if (!result.ok) throw new Error(`IndexNow rejected submission: ${result.detail}`);
  console.log(`IndexNow accepted ${urlList.length} URL(s) for ${parsed.host} (${result.endpoint}, HTTP ${result.status}).`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
