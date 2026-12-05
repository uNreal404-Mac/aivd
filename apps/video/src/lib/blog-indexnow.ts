/**
 * Ping IndexNow when a blog post is published. Reuses INDEXNOW_KEY (same key
 * served at /indexnow-key.txt). Failures are logged and never fail the publish.
 *
 * The same key and payload are accepted (HTTP 200) from outside Cloudflare, so
 * refusals seen from the Worker point at its shared egress addresses. Bulk
 * publishing therefore sends `indexNow: false` and submits from the publishing
 * machine (scripts/blog-automation/indexnow.mjs). Every attempt is logged with
 * its status and body so the Worker logs show why an endpoint said no.
 */

const ENDPOINTS = [
  "https://api.indexnow.org/indexnow",
  "https://www.bing.com/indexnow",
  "https://yandex.com/indexnow",
];

const KEY_PATTERN = /^[A-Za-z0-9-]{8,128}$/;

export async function pingBlogIndexNow(url: string): Promise<{ ok: boolean; detail: string }> {
  const key = process.env.INDEXNOW_KEY?.trim() ?? "";
  if (!KEY_PATTERN.test(key)) {
    return { ok: false, detail: "INDEXNOW_KEY missing or invalid" };
  }

  let host: string;
  try {
    const parsed = new URL(url);
    if (parsed.hostname.endsWith(".pages.dev") || parsed.hostname.includes("preview")) {
      return { ok: false, detail: "refusing preview host" };
    }
    host = parsed.host;
  } catch {
    return { ok: false, detail: "invalid url" };
  }

  const keyLocation = `https://${host}/indexnow-key.txt`;
  const body = JSON.stringify({ host, key, keyLocation, urlList: [url] });
  const attempts: string[] = [];

  for (const endpoint of ENDPOINTS) {
    let attempt: string;
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "content-type": "application/json; charset=utf-8",
          "user-agent": "aivd-blog-indexnow/1.0",
        },
        body,
      });
      const text = (await res.text().catch(() => ""))
        .split(key)
        .join("<key>")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 200);
      attempt = `${endpoint} HTTP ${res.status} ${text}`.trim();
      console.log(`[indexnow] ${attempt}`);
      if (res.status === 200 || res.status === 202) {
        return { ok: true, detail: attempt };
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      attempt = `${endpoint} fetch failed: ${message.split(key).join("<key>")}`;
      console.log(`[indexnow] ${attempt}`);
    }
    attempts.push(attempt);
  }
  return { ok: false, detail: attempts.join(" | ") };
}
