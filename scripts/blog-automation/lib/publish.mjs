/** Publishing to aivd.ai and reading what is already there. */
import { spawnSync } from "node:child_process";
import { parseSitemap } from "../../../apps/video/scripts/indexnow-submit.mjs";

/** The publish API allows 30 requests a minute. */
const GAP_MS = 2_100;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Prefer env BLOG_PUBLISH_TOKEN; else macOS Keychain service aivd-blog-publish. Never log the value. */
export function readPublishToken() {
  const fromEnv = process.env.BLOG_PUBLISH_TOKEN?.trim();
  if (fromEnv) return fromEnv;
  const r = spawnSync("security", ["find-generic-password", "-s", "aivd-blog-publish", "-a", "aivd", "-w"], { encoding: "utf8" });
  return r.status === 0 ? (r.stdout || "").trim() : "";
}

export function openPublisher({ base = "https://aivd.ai", token = readPublishToken(), fetchImpl = fetch, gap = GAP_MS, wait = sleep } = {}) {
  if (!token) throw new Error("BLOG_PUBLISH_TOKEN missing (env or Keychain aivd-blog-publish)");
  let queue = Promise.resolve();
  const send = async (payload) => {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const res = await fetchImpl(`${base.replace(/\/$/, "")}/api/v1/blog/posts`, {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        // IndexNow is sent in batches from this machine, not per post by the Worker.
        body: JSON.stringify({ ...payload, indexNow: false }),
      });
      if (res.status === 429) {
        await wait((Number(res.headers.get("retry-after")) || 30) * 1000);
        continue;
      }
      if (!res.ok) throw new Error(`publish_${res.status}:${(await res.text()).slice(0, 200)}`);
      return res.json();
    }
    throw new Error("publish_rate_limited");
  };
  /** One at a time, spaced out. */
  return (payload) => {
    const result = queue.then(() => send(payload));
    queue = result.catch(() => {}).then(() => wait(gap));
    return result;
  };
}

const UA = { "user-agent": "aivd-blog-automation/1.0" };

/** Every post URL in /blog-sitemap.xml, whether it is one file or an index. */
export async function blogSitemapUrls(base = "https://aivd.ai", fetchImpl = fetch) {
  const text = async (url) => {
    const res = await fetchImpl(url, { headers: UA });
    if (!res.ok) throw new Error(`sitemap_${res.status}:${url}`);
    return res.text();
  };
  const root = await text(`${base}/blog-sitemap.xml`);
  if (!root.includes("<sitemapindex")) return Object.keys(parseSitemap(root));
  const urls = [];
  for (const [, loc] of root.matchAll(/<loc>([^<]+)<\/loc>/g)) urls.push(...Object.keys(parseSitemap(await text(loc))));
  return urls;
}

const entities = (s) => s.replace(/&(#x27|#39|apos);/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

/** A live post as a corpus document: prose only, tables and quoted prompts left out. */
export function parseLivePost(html, url) {
  const article = html.match(/<article[\s\S]*?<\/article>/)?.[0] ?? "";
  const blocks = [...article.replace(/<(table|blockquote|aside|nav)[\s\S]*?<\/\1>/g, "").matchAll(/<(p|li)\b[^>]*>([\s\S]*?)<\/\1>/g)];
  return {
    slug: url.split("/").pop(),
    title: entities(article.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1]?.replace(/<[^>]+>/g, "") ?? ""),
    description: entities(html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? ""),
    markdown: blocks.map((m) => entities(m[2].replace(/<[^>]+>/g, ""))).join("\n\n"),
  };
}

/** Add live posts this machine has not seen, so uniqueness covers all of them. */
export async function syncCorpus(corpus, base, fetchImpl = fetch) {
  const missing = (await blogSitemapUrls(base, fetchImpl)).filter((url) => !corpus.has(url.split("/").pop()));
  for (const url of missing) {
    const res = await fetchImpl(url, { headers: UA });
    if (!res.ok) throw new Error(`cannot_read_existing_post_${res.status}:${url}`);
    corpus.save(corpus.add(parseLivePost(await res.text(), url)));
  }
  return missing.length;
}
