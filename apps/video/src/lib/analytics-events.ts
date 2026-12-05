import { getCloudflareContext } from "@opennextjs/cloudflare";

export const CLIENT_EVENTS = [
  "page_view",
  "generator_opened",
  "pricing_viewed",
  "pricing_plan_clicked",
  "paywall_hit",
  "auth_modal_opened",
  "checkout_error",
  "checkout_abandoned",
  "model_selected",
  "result_downloaded",
  "creation_shared",
  "canvas_saved",
  "stayed_15s",
  "preview_opened",
  "admin_opened",
  "auth_failed",
  "team_marked",
] as const;
export type ClientEvent = typeof CLIENT_EVENTS[number];
export type AnalyticsEvent = ClientEvent | "checkout_started" | "signup_followup_sent" | "sign_up" | "generation_started" | "generation_succeeded" | "generation_failed" | "purchase_completed" | "referral_rewarded";
const ALLOWED_PROPERTIES = ["path", "placement", "media_type", "model", "product_id", "provider", "credits", "value", "currency", "reason", "source", "utm_source", "utm_medium", "utm_campaign", "country", "device", "browser", "os", "lang"] as const;

declare global { var __D1_TEST_ANALYTICS_DB__: CloudflareEnv["DB"] | undefined; }

export function analyticsDb() {
  if (process.env.NODE_ENV === "test" && globalThis.__D1_TEST_ANALYTICS_DB__) return globalThis.__D1_TEST_ANALYTICS_DB__;
  return getCloudflareContext().env.DB;
}

export function sanitizeAnalyticsProperties(input: unknown): Record<string, string> {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  const source = input as Record<string, unknown>;
  const result: Record<string, string> = {};
  for (const key of ALLOWED_PROPERTIES) {
    const value = source[key];
    if (typeof value === "string" && value.length > 0) result[key] = value.slice(0, 100);
  }
  return result;
}

/** Browser, system and preferred language from request headers. Coarse names only, never the full user agent. */
export function describeClient(userAgent: string, acceptLanguage: string | null) {
  const ua = userAgent;
  const browser = /MicroMessenger/i.test(ua) ? "微信" : /Edg(?:e|A|iOS)?\//.test(ua) ? "Edge" : /OPR\/|Opera/.test(ua) ? "Opera"
    : /SamsungBrowser/.test(ua) ? "Samsung" : /Firefox\/|FxiOS/.test(ua) ? "Firefox" : /Chrome\/|CriOS/.test(ua) ? "Chrome"
    : /Safari\//.test(ua) ? "Safari" : "其他";
  const os = /iPhone|iPad|iPod/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows"
    : /Mac OS X|Macintosh/.test(ua) ? "macOS" : /CrOS/.test(ua) ? "ChromeOS" : /Linux/.test(ua) ? "Linux" : "其他";
  const lang = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})?/.exec((acceptLanguage ?? "").trim())?.[0] ?? "";
  return { browser, os, ...(lang ? { lang } : {}) };
}

/** The team link key, set as the TEAM_MARK_KEY secret; at least 16 characters or the link stays off. */
export function teamMarkKeyMatches(given: unknown, expected: string | undefined = process.env.TEAM_MARK_KEY): boolean {
  return typeof given === "string" && typeof expected === "string" && expected.length >= 16 && given === expected;
}

export async function recordAnalyticsEvent(input: {
  name: AnalyticsEvent; userId?: string | null; anonymousId?: string | null; eventKey?: string | null; properties?: unknown;
}): Promise<void> {
  await analyticsDb().prepare(`
    INSERT OR IGNORE INTO analytics_events (event_name, anonymous_id, user_id, event_key, properties)
    VALUES (?, ?, ?, ?, ?)
  `).bind(input.name, input.anonymousId ?? null, input.userId ?? null, input.eventKey ?? null,
    JSON.stringify(sanitizeAnalyticsProperties(input.properties))).run();
}
