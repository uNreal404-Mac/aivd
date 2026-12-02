/**
 * Lightweight, zero-latency crawler telemetry for search and AI search bots.
 * Records page/discovery hits into the existing `analytics_events` table as
 * `bot_crawl` events via ctx.waitUntil so responses are never slowed down.
 */

const TRACKED_CRAWLERS: readonly [RegExp, string][] = [
  [/OAI-SearchBot/i, "OAI-SearchBot"],
  [/ChatGPT-User/i, "ChatGPT-User"],
  [/GPTBot/i, "GPTBot"],
  [/ClaudeBot/i, "ClaudeBot"],
  [/PerplexityBot/i, "PerplexityBot"],
  [/Googlebot/i, "Googlebot"],
  [/Bingbot/i, "Bingbot"],
  [/Applebot/i, "Applebot"],
];

const DISCOVERY_FILES = new Set(["/robots.txt", "/sitemap.xml", "/llms.txt", "/indexnow-key.txt"]);

export function identifyCrawler(userAgent: string | null | undefined): string | null {
  if (!userAgent) return null;
  for (const [pattern, name] of TRACKED_CRAWLERS) {
    if (pattern.test(userAgent)) return name;
  }
  return null;
}

export function isTrackableCrawlRequest(method: string, pathname: string): boolean {
  if (method.toUpperCase() !== "GET") return false;
  if (DISCOVERY_FILES.has(pathname)) return true;
  if (pathname.startsWith("/api/") || pathname.startsWith("/_next/")) return false;
  if (/\.[a-z0-9]{2,6}$/i.test(pathname)) return false;
  return true;
}

export type MinimalD1 = {
  prepare(sql: string): {
    bind(...values: unknown[]): {
      run(): Promise<unknown>;
    };
  };
};

export async function recordCrawlerHit(
  db: MinimalD1 | undefined,
  bot: string,
  pathname: string,
): Promise<void> {
  if (!db) return;
  try {
    await db
      .prepare(
        "INSERT INTO analytics_events (event_name, anonymous_id, user_id, event_key, properties) VALUES (?, ?, NULL, NULL, ?)",
      )
      .bind("bot_crawl", bot, JSON.stringify({ bot, path: pathname.slice(0, 100) }))
      .run();
  } catch {
    // Telemetry must never break or log noisy errors on a crawler request.
  }
}
