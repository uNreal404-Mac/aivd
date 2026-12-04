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
  [/Claude-SearchBot/i, "Claude-SearchBot"],
  [/Claude-User/i, "Claude-User"],
  [/PerplexityBot/i, "PerplexityBot"],
  [/Perplexity-User/i, "Perplexity-User"],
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

/**
 * Paths no search or AI crawler asks for: secret files, other stacks' admin
 * pages and scripts. Scanners send these under a crawler's User-Agent.
 */
const PROBE_PATH = /(?:^|\/)\.(?!well-known(?:\/|$))|\.(?:php\d?|aspx?|jsp|cgi|sql|bak|ya?ml|ini|env|git|log|zip|tar|gz)(?:$|[/?.])|\/(?:wp-(?:admin|login|content|includes|json)|wordpress|phpmyadmin|cgi-bin|vendor|actuator|_profiler|xmlrpc)(?:\/|$|\.)/i;

export function isProbePath(pathname: string): boolean {
  return PROBE_PATH.test(pathname);
}

/** Networks the big crawlers really come from (Cloudflare reports the caller's ASN on every request). */
const CRAWLER_ASNS: Record<string, readonly number[]> = {
  Googlebot: [15169],
  Bingbot: [8075],
  Applebot: [714, 6185],
};

export type CrawlerTrust = "verified" | "unverified" | "fake";

/**
 * How far to believe the crawler name in a User-Agent.
 *   fake        a probe path, or a Googlebot / Bingbot / Applebot name from the wrong network
 *   verified    Cloudflare lists it as a verified bot, or the network matches
 *   unverified  nothing to check against (the AI crawlers have no single network)
 */
export function crawlerTrust(bot: string, pathname: string, cf?: { asn?: unknown; verifiedBotCategory?: unknown } | null): CrawlerTrust {
  if (isProbePath(pathname)) return "fake";
  if (typeof cf?.verifiedBotCategory === "string" && cf.verifiedBotCategory) return "verified";
  const expected = CRAWLER_ASNS[bot];
  const asn = Number(cf?.asn);
  if (!expected || !Number.isFinite(asn) || asn <= 0) return "unverified";
  return expected.includes(asn) ? "verified" : "fake";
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
  trust: CrawlerTrust = "unverified",
): Promise<void> {
  if (!db) return;
  // Impostors are not crawler visits; keeping them out also keeps the table small.
  if (trust === "fake") return;
  try {
    await db
      .prepare(
        "INSERT INTO analytics_events (event_name, anonymous_id, user_id, event_key, properties) VALUES (?, ?, NULL, NULL, ?)",
      )
      .bind("bot_crawl", bot, JSON.stringify({ bot, path: pathname.slice(0, 100), trust }))
      .run();
  } catch {
    // Telemetry must never break or log noisy errors on a crawler request.
  }
}
