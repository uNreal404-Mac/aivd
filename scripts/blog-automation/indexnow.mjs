#!/usr/bin/env node
/**
 * Send blog URLs to IndexNow from this machine, up to 10,000 per request.
 *
 *   node indexnow.mjs           the URLs published since the last successful send
 *   node indexnow.mjs --all     every URL in /blog-sitemap.xml
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { servedKey, submit } from "../../apps/video/scripts/indexnow-submit.mjs";
import { blogSitemapUrls } from "./lib/publish.mjs";
import { statePath } from "./lib/state.mjs";

export const pendingFile = () => statePath("indexnow-pending.txt");

export function queueUrl(url, file = pendingFile()) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.appendFileSync(file, `${url}\n`);
}

/** Sends what is queued (or `urls`); the queue is only cleared after success. */
export async function flushIndexNow({ origin = "https://aivd.ai", urls = null, file = pendingFile(), fetchImpl = fetch, log = console.log } = {}) {
  const urlList = [...new Set(urls ?? (fs.existsSync(file) ? fs.readFileSync(file, "utf8").split("\n").filter(Boolean) : []))];
  if (!urlList.length) return { ok: true, sent: 0 };
  const keyLocation = `${origin}/indexnow-key.txt`;
  const key = await servedKey(keyLocation, fetchImpl);
  if (!key) return { ok: false, sent: 0, detail: `${keyLocation} served no key` };
  const result = await submit({ host: new URL(origin).host, key, keyLocation, urlList, fetchImpl });
  if (!result.ok) {
    log(`IndexNow refused, URLs kept for the next run: ${result.detail}`);
    return { ok: false, sent: 0, detail: result.detail };
  }
  if (!urls) fs.rmSync(file, { force: true });
  log(`IndexNow accepted ${urlList.length} URL(s): ${result.endpoint} HTTP ${result.status}`);
  return { ok: true, sent: urlList.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const origin = process.env.BLOG_API_BASE || "https://aivd.ai";
  const urls = process.argv.includes("--all") ? await blogSitemapUrls(origin) : null;
  const result = await flushIndexNow({ origin, urls });
  if (!result.ok) process.exit(1);
}
