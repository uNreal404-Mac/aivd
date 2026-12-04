// "Notify me at launch" sign-ups from pre-launch model pages. Stored in D1
// (model_launch_signups); nothing is sent from here. Whatever sends the launch
// email later reads this table and sets notified_at.
import { analyticsDb, sanitizeAnalyticsProperties } from "@/lib/analytics-events";
import { getLandingModel } from "@/lib/model-landing";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;

/** Lower-cased, trimmed address, or null when it does not look like one. */
export function normalizeNotifyEmail(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const email = input.trim().toLowerCase();
  if (email.length < 6 || email.length > 254 || !EMAIL_PATTERN.test(email)) return null;
  return email;
}

/** Only models with a pre-launch page take sign-ups. */
export function acceptsLaunchSignups(slug: string): boolean {
  return getLandingModel(slug)?.state === "preindex";
}

export type LaunchSignupInput = {
  email: string;
  modelSlug: string;
  locale?: string | null;
  userId?: string | null;
  anonymousId?: string | null;
  /** Coarse request properties for the analytics event (country, device ...). */
  context?: Record<string, string>;
};

/**
 * Stores one sign-up per email and model. Returns whether it was new. The
 * `notify_signup` analytics event is written only for new sign-ups, and holds
 * no email address.
 */
export async function recordLaunchSignup(input: LaunchSignupInput): Promise<{ created: boolean }> {
  const db = analyticsDb();
  const result = await db
    .prepare(
      `INSERT OR IGNORE INTO model_launch_signups (email, model_slug, locale, user_id, anonymous_id)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .bind(input.email, input.modelSlug, input.locale ?? null, input.userId ?? null, input.anonymousId ?? null)
    .run();
  const created = (result.meta?.changes ?? 0) > 0;
  if (created) {
    await db
      .prepare(`INSERT INTO analytics_events (event_name, anonymous_id, user_id, event_key, properties) VALUES (?, ?, ?, NULL, ?)`)
      .bind(
        "notify_signup",
        input.anonymousId ?? null,
        input.userId ?? null,
        JSON.stringify(sanitizeAnalyticsProperties({ ...input.context, model: input.modelSlug, source: "model_preindex", lang: input.locale ?? undefined })),
      )
      .run()
      .catch(() => undefined);
  }
  return { created };
}
