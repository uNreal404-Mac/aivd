/**
 * Server-side helpers for the first-touch attribution cookie (`du_attr_v2`).
 * The browser capture lives in `lib/attribution.ts` / AttributionCapture;
 * this module only reads the cookie on the request that creates an account.
 */
import { ATTRIBUTION_COOKIE, ATTRIBUTION_PARAMS } from "@/lib/attribution";

const ANALYTICS_ID_COOKIE = "aivd_analytics_id";

function cookieValue(header: string | null, name: string): string | null {
  if (!header) return null;
  const prefix = `${name}=`;
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) return trimmed.slice(prefix.length);
  }
  return null;
}

/** Parse the first-touch attribution payload from a Cookie header. */
export function parseAttributionCookieHeader(
  cookieHeader: string | null | undefined
): Record<string, string> | null {
  const raw = cookieValue(cookieHeader ?? null, ATTRIBUTION_COOKIE);
  if (!raw) return null;

  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(decoded);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return null;
  }

  const result: Record<string, string> = {};
  for (const key of [...ATTRIBUTION_PARAMS, "landing_path", "first_seen"]) {
    const value = (parsed as Record<string, unknown>)[key];
    if (typeof value === "string" && value.trim()) {
      result[key] = value.trim().slice(0, 100);
    }
  }
  return Object.keys(result).length ? result : null;
}

/** Referral code from the attribution cookie's `ref`, when present. */
export function referralCodeFromCookieHeader(
  cookieHeader: string | null | undefined
): string | null {
  const attr = parseAttributionCookieHeader(cookieHeader);
  const ref = attr?.ref?.trim();
  return ref && ref.length > 0 ? ref.slice(0, 100) : null;
}

/**
 * Browser analytics id mirrored into a readable cookie so sign-up hooks can
 * store a device fingerprint. Undefined when the cookie is missing or invalid.
 */
export function analyticsIdFromCookieHeader(
  cookieHeader: string | null | undefined
): string | null {
  const raw = cookieValue(cookieHeader ?? null, ANALYTICS_ID_COOKIE);
  if (!raw) return null;
  let value = raw;
  try {
    value = decodeURIComponent(raw);
  } catch {
    /* keep raw */
  }
  return /^[a-f0-9-]{36}$/i.test(value) ? value.toLowerCase() : null;
}

export { ANALYTICS_ID_COOKIE };
