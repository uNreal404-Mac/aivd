#!/usr/bin/env node
/**
 * Submit live sitemap URLs to Bing / IndexNow (powers ChatGPT Search indexing).
 *
 * Usage:
 *   INDEXNOW_KEY=<key> pnpm seo:indexnow https://aivd.ai
 *   INDEXNOW_KEY=<key> pnpm seo:indexnow https://aivd.ai --only=/,/pricing,/models/veo-3-1
 *   pnpm seo:indexnow https://aivd.ai --dry-run
 *
 * The key must also be configured on the production Worker as `INDEXNOW_KEY`
 * so `https://aivd.ai/indexnow-key.txt` serves the matching plain-text key.
 */

const args = process.argv.slice(2);
const origin = (args.find((arg) => /^https?:\/\//.test(arg)) ?? "https://aivd.ai").replace(/\/+$/, "");
const dryRun = args.includes("--dry-run");
const onlyArg = args.find((arg) => arg.startsWith("--only="))?.slice("--only=".length);
const key = process.env.INDEXNOW_KEY?.trim() || "";

async function fetchSitemapUrls(base) {
  const res = await fetch(`${base}/sitemap.xml`, { headers: { "user-agent": "aivd-indexnow/1.0" } });
  if (!res.ok) throw new Error(`Failed to fetch ${base}/sitemap.xml: HTTP ${res.status}`);
  const xml = await res.text();
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim()).filter(Boolean);
  return [...new Set(urls)];
}

async function main() {
  const parsed = new URL(origin);
  if (parsed.hostname.endsWith(".pages.dev") || parsed.hostname.includes("preview")) {
    throw new Error(`Refusing to submit preview host to IndexNow: ${origin}`);
  }

  let urlList;
  if (onlyArg) {
    urlList = onlyArg
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => (p.startsWith("http") ? p : `${origin}${p.startsWith("/") ? p : `/${p}`}`));
  } else {
    urlList = await fetchSitemapUrls(origin);
  }

  if (urlList.length === 0) {
    throw new Error(`No URLs found to submit for ${origin} (is sitemap.xml empty or noindex enabled?)`);
  }

  const payload = {
    host: parsed.host,
    key: dryRun && !key ? "<INDEXNOW_KEY>" : key,
    keyLocation: `${origin}/indexnow-key.txt`,
    urlList,
  };

  if (dryRun) {
    console.log(`[dry-run] Would submit ${urlList.length} URL(s) to IndexNow for ${parsed.host}:`);
    for (const u of urlList.slice(0, 20)) console.log(`  - ${u}`);
    if (urlList.length > 20) console.log(`  ... (+${urlList.length - 20} more)`);
    return;
  }

  if (!key || !/^[A-Za-z0-9-]{8,128}$/.test(key)) {
    throw new Error("INDEXNOW_KEY env var is required (8-128 alphanumeric/hyphen characters).");
  }

  const keyCheck = await fetch(payload.keyLocation);
  const servedKey = keyCheck.ok ? (await keyCheck.text()).trim() : "";
  if (servedKey !== key) {
    throw new Error(`Key verification failed at ${payload.keyLocation} (HTTP ${keyCheck.status}). Deploy INDEXNOW_KEY to the Worker first.`);
  }

  const response = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`IndexNow rejected submission: HTTP ${response.status} ${body.slice(0, 300)}`);
  }

  console.log(`IndexNow accepted ${urlList.length} URL(s) for ${parsed.host} (HTTP ${response.status}).`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
