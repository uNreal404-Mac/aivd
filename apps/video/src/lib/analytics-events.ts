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
  "canvas_saved",
  "stayed_15s",
  "preview_opened",
  "admin_opened",
  "auth_failed",
] as const;
export type ClientEvent = typeof CLIENT_EVENTS[number];
export type AnalyticsEvent = ClientEvent | "checkout_started" | "signup_followup_sent" | "sign_up" | "generation_started" | "generation_succeeded" | "generation_failed" | "purchase_completed";
const ALLOWED_PROPERTIES = ["path", "media_type", "model", "product_id", "provider", "reason", "source", "utm_source", "utm_medium", "utm_campaign", "country", "device"] as const;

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

export async function recordAnalyticsEvent(input: {
  name: AnalyticsEvent; userId?: string | null; anonymousId?: string | null; eventKey?: string | null; properties?: unknown;
}): Promise<void> {
  await analyticsDb().prepare(`
    INSERT OR IGNORE INTO analytics_events (event_name, anonymous_id, user_id, event_key, properties)
    VALUES (?, ?, ?, ?, ?)
  `).bind(input.name, input.anonymousId ?? null, input.userId ?? null, input.eventKey ?? null,
    JSON.stringify(sanitizeAnalyticsProperties(input.properties))).run();
}
