import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Opt-out for product emails (the 24h signup follow-up).
 *
 * Stored with no migration: one row in `analytics_events` whose unique
 * `event_key` is `email_optout:<userId>`. The follow-up query skips any user
 * that has that row.
 *
 * The unsubscribe link carries the user id and an HMAC of it, so nobody can
 * unsubscribe (or probe) another account by guessing ids, and the link works
 * without signing in.
 */

export const EMAIL_OPTOUT_EVENT = "email_unsubscribed";

export function emailOptOutKey(userId: string): string {
  return `email_optout:${userId}`;
}

/** Secret used to sign unsubscribe links. Without one, no email is sent. */
export function unsubscribeSecret(env: Record<string, string | undefined>): string | undefined {
  const value = (env.EMAIL_UNSUBSCRIBE_SECRET || env.BETTER_AUTH_SECRET || "").trim();
  return value.length > 0 ? value : undefined;
}

export function signUnsubscribe(userId: string, secret: string): string {
  return createHmac("sha256", secret).update(`email-optout:${userId}`).digest("hex");
}

export function verifyUnsubscribe(userId: string, token: string, secret: string): boolean {
  if (!userId || !token) return false;
  const expected = Buffer.from(signUnsubscribe(userId, secret));
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export function buildUnsubscribeUrl(origin: string, userId: string, secret: string): string {
  const base = origin.replace(/\/+$/, "");
  const params = new URLSearchParams({ u: userId, t: signUnsubscribe(userId, secret) });
  return `${base}/api/v1/growth/unsubscribe?${params.toString()}`;
}
