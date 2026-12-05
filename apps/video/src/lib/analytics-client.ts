import type { ClientEvent } from "@/lib/analytics-events";
import { ANALYTICS_ID_COOKIE } from "@/lib/growth/attribution";
import { isGa4FunnelEvent, sendGa4Event } from "@/lib/ga4";

const STORAGE_KEY = "aivd_analytics_id";

/** Mirror the analytics id into a readable cookie so sign-up can stamp a device fingerprint. */
function syncAnalyticsIdCookie(anonymousId: string): void {
  try {
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${ANALYTICS_ID_COOKIE}=${encodeURIComponent(anonymousId)}; path=/; max-age=31536000; SameSite=Lax${secure}`;
  } catch {
    /* Cookie write blocked — referral anti-abuse still has IP when available. */
  }
}

/** This browser's analytics id, created on first use; undefined when storage is blocked. */
export function analyticsId(): string | undefined {
  try {
    let anonymousId = window.localStorage.getItem(STORAGE_KEY) ?? undefined;
    if (!anonymousId) {
      anonymousId = crypto.randomUUID();
      window.localStorage.setItem(STORAGE_KEY, anonymousId);
    }
    syncAnalyticsIdCookie(anonymousId);
    return anonymousId;
  } catch { return undefined; /* Analytics must never break the page when storage is blocked. */ }
}

export function trackClientEvent(name: ClientEvent, properties: Record<string, string> = {}, eventKey?: string): void {
  if (typeof window === "undefined") return;
  const anonymousId = analyticsId();
  if (isGa4FunnelEvent(name)) sendGa4Event(name, properties);
  void fetch("/api/v1/analytics/event", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, anonymousId, eventKey, properties }), keepalive: true }).catch(() => undefined);
}
