/**
 * Ping IndexNow when a blog post is published. Reuses INDEXNOW_KEY (same key
 * served at /indexnow-key.txt). Failures are logged and never fail the publish.
 */

const ENDPOINTS = [
  "https://api.indexnow.org/indexnow",
  "https://www.bing.com/indexnow",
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

  for (const endpoint of ENDPOINTS) {
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "content-type": "application/json; charset=utf-8",
          "user-agent": "aivd-blog-indexnow/1.0",
        },
        body,
      });
      if (res.status === 200 || res.status === 202) {
        return { ok: true, detail: `${endpoint} ${res.status}` };
      }
    } catch (error) {
      // try next endpoint
      void error;
    }
  }
  return { ok: false, detail: "all IndexNow endpoints refused" };
}
