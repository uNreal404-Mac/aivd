import type { ClientEvent } from "@/lib/analytics-events";
import { isGa4FunnelEvent, sendGa4Event } from "@/lib/ga4";

const STORAGE_KEY = "aivd_analytics_id";

/** This browser's analytics id, created on first use; undefined when storage is blocked. */
export function analyticsId(): string | undefined {
  try {
    let anonymousId = window.localStorage.getItem(STORAGE_KEY) ?? undefined;
    if (!anonymousId) {
      anonymousId = crypto.randomUUID();
      window.localStorage.setItem(STORAGE_KEY, anonymousId);
    }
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
