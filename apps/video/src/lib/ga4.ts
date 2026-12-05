/**
 * Client-side GA4 forwarding for the funnel events that are also logged to D1.
 * Every call is a no-op until the gtag tag (components/google-analytics.tsx)
 * has loaded, so pages without GA configured behave exactly as before.
 */
export const GA4_FUNNEL_EVENTS = ["sign_up", "generation_started", "generation_succeeded", "purchase_completed", "auth_failed", "referral_rewarded"] as const;
export type Ga4FunnelEvent = (typeof GA4_FUNNEL_EVENTS)[number];
type Ga4Params = Record<string, string | number | undefined>;

const SENT_KEY = "aivd_ga4_sent";
const MAX_SENT = 200;

type Gtag = (command: "event", name: string, params?: Record<string, string | number>) => void;

function gtag(): Gtag | null {
  if (typeof window === "undefined") return null;
  const fn = (window as unknown as { gtag?: unknown }).gtag;
  return typeof fn === "function" ? (fn as Gtag) : null;
}

function clean(params: Ga4Params): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== "") out[key] = value;
  return out;
}

export function isGa4FunnelEvent(name: string): name is Ga4FunnelEvent {
  return (GA4_FUNNEL_EVENTS as readonly string[]).includes(name);
}

/** Sends the event when gtag is loaded. Returns whether it was sent. */
export function sendGa4Event(name: Ga4FunnelEvent, params: Ga4Params = {}): boolean {
  const send = gtag();
  if (!send) return false;
  try {
    send("event", name, clean(params));
    return true;
  } catch {
    return false;
  }
}

function readSent(): string[] {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(SENT_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

/**
 * Sends the event at most once per `key` in this browser (reloads, repeated
 * polls and replayed requests are ignored). The key is only remembered once
 * the event really went to gtag.
 */
export function sendGa4EventOnce(name: Ga4FunnelEvent, key: string, params: Ga4Params = {}): boolean {
  if (typeof window === "undefined") return false;
  const sent = readSent();
  if (sent.includes(key)) return false;
  if (!sendGa4Event(name, params)) return false;
  try {
    window.localStorage.setItem(SENT_KEY, JSON.stringify([...sent, key].slice(-MAX_SENT)));
  } catch { /* storage blocked: the event was still sent once here */ }
  return true;
}

const GENERATE_PATH = /\/api\/v1\/(video|media)\/generate$/;
const STATUS_PATH = /\/api\/v1\/video\/([^/?#]+)\/status$/;

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

function bodyModel(body: BodyInit | null | undefined): string | undefined {
  if (typeof body !== "string") return undefined;
  try {
    const model = (JSON.parse(body) as { model?: unknown }).model;
    return typeof model === "string" ? model : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Inspects a finished API call and forwards generation_started (a generate
 * request the server accepted) and generation_succeeded (a status poll that
 * reports COMPLETED), once per creation.
 */
export async function observeGenerationResponse(input: RequestInfo | URL, init: RequestInit | undefined, response: Response): Promise<void> {
  if (!response.ok || !gtag()) return;
  const path = new URL(requestUrl(input), window.location.href).pathname;
  const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
  const generate = method === "POST" ? GENERATE_PATH.exec(path) : null;
  const status = method === "GET" ? STATUS_PATH.exec(path) : null;
  if (!generate && !status) return;
  const json = (await response.clone().json().catch(() => null)) as { data?: Record<string, unknown> } | null;
  const data = json?.data;
  if (!data) return;
  if (generate) {
    const uuid = typeof data.videoUuid === "string" ? data.videoUuid : typeof data.uuid === "string" ? data.uuid : null;
    if (!uuid) return;
    sendGa4EventOnce("generation_started", `generation_started:${uuid}`, { model: bodyModel(init?.body), media_type: generate[1] });
    return;
  }
  if (status && data.status === "COMPLETED") {
    const uuid = decodeURIComponent(status[1]);
    sendGa4EventOnce("generation_succeeded", `generation_succeeded:${uuid}`, { model: typeof data.model === "string" ? data.model : undefined });
  }
}

/** Cookie the auth hook sets after granting sign-up credits: `<provider>.<credits>`. */
export const SIGNUP_COOKIE = "aivd_signup";

export function parseSignupCookie(cookie: string): { method: string; credits: number } | null {
  const raw = cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${SIGNUP_COOKIE}=`));
  if (!raw) return null;
  const [method, credits] = decodeURIComponent(raw.slice(SIGNUP_COOKIE.length + 1)).split(".");
  if (!method || !/^[a-z]+$/.test(method)) return null;
  return { method, credits: Number(credits) || 0 };
}

/** sendGa4EventOnce, retried for a few seconds while the gtag tag is still loading. */
export function sendGa4EventOnceWhenReady(name: Ga4FunnelEvent, key: string, params: Ga4Params = {}, tries = 20): void {
  if (typeof window === "undefined") return;
  if (gtag()) {
    sendGa4EventOnce(name, key, params);
    return;
  }
  if (tries > 0) window.setTimeout(() => sendGa4EventOnceWhenReady(name, key, params, tries - 1), 500);
}
