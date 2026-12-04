import { recordAnalyticsEvent } from "@/lib/analytics-events";
import { buildSignupFollowupEmail } from "@/lib/emails/signup-followup-email";
import { buildUnsubscribeUrl, unsubscribeSecret } from "@/lib/growth/email-preferences";

export { buildSignupFollowupEmail };

const HOUR = 3600;
export const FOLLOWUP_MIN_AGE_SECONDS = 24 * HOUR;
export const FOLLOWUP_MAX_AGE_SECONDS = 72 * HOUR;
export const FOLLOWUP_BATCH_LIMIT = 20;

export type FollowupCandidate = {
  id: string;
  email: string;
  name: string | null;
  createdAt: number;
};

export type SendEmailFn = (payload: {
  from: string;
  to: string;
  subject: string;
  html: string;
  text: string;
  /** Extra mail headers, e.g. List-Unsubscribe. */
  headers?: Record<string, string>;
}) => Promise<{ ok: boolean; error?: string }>;

export async function findDueFollowupUsers(
  db: CloudflareEnv["DB"],
  nowSeconds: number,
  limit = FOLLOWUP_BATCH_LIMIT,
): Promise<FollowupCandidate[]> {
  const minCreated = nowSeconds - FOLLOWUP_MAX_AGE_SECONDS;
  const maxCreated = nowSeconds - FOLLOWUP_MIN_AGE_SECONDS;
  const res = await db
    .prepare(
      `SELECT u.id, u.email, u.name, u.createdAt
       FROM user u
       WHERE u.createdAt >= ? AND u.createdAt <= ?
         AND coalesce(u.isAdmin, 0) = 0
         AND coalesce(u.isSuperAccount, 0) = 0
         AND u.email LIKE '%@%'
         AND NOT EXISTS (
           SELECT 1 FROM credit_transactions c
           WHERE c.user_id = u.id AND c.trans_type IN ('ORDER_PAY', 'SUBSCRIPTION')
         )
         AND NOT EXISTS (
           SELECT 1 FROM analytics_events e
           WHERE e.event_key = 'followup_24h:' || u.id
              OR e.event_key = 'email_optout:' || u.id
         )
       ORDER BY u.createdAt ASC
       LIMIT ?`,
    )
    .bind(minCreated, maxCreated, limit)
    .all<FollowupCandidate>();
  return res.results ?? [];
}

export function createResendSender(apiKey: string, fetchImpl: typeof fetch = fetch): SendEmailFn {
  return async ({ from, to, subject, html, text, headers }) => {
    const response = await fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ from, to: [to], subject, html, text, ...(headers ? { headers } : {}) }),
    });
    if (!response.ok) {
      const body = await response.text().catch(() => "");
      return { ok: false, error: `HTTP ${response.status} ${body.slice(0, 160)}` };
    }
    return { ok: true };
  };
}

export async function runSignupFollowups({
  db,
  env,
  now = Math.floor(Date.now() / 1000),
  sendEmail,
  recordEvent = recordAnalyticsEvent,
}: {
  db: CloudflareEnv["DB"];
  env: Record<string, string | undefined>;
  now?: number;
  sendEmail?: SendEmailFn;
  recordEvent?: typeof recordAnalyticsEvent;
}): Promise<{ skipped: boolean; reason?: string; checked: number; sent: number; failed: number }> {
  const apiKey = env.RESEND_API_KEY?.trim();
  const from = env.RESEND_FROM?.trim();
  if (!apiKey || !from) {
    return { skipped: true, reason: "resend_not_configured", checked: 0, sent: 0, failed: 0 };
  }
  // No signing secret means no working unsubscribe link, so send nothing.
  const secret = unsubscribeSecret(env);
  if (!secret) {
    return { skipped: true, reason: "unsubscribe_not_configured", checked: 0, sent: 0, failed: 0 };
  }

  const origin = (env.APP_URL || env.NEXT_PUBLIC_APP_URL || "https://aivd.ai").trim();
  const candidates = await findDueFollowupUsers(db, now);
  const sender = sendEmail ?? createResendSender(apiKey);

  let sent = 0;
  let failed = 0;
  for (const user of candidates) {
    const unsubscribeUrl = buildUnsubscribeUrl(origin, user.id, secret);
    const message = buildSignupFollowupEmail({ name: user.name, origin, unsubscribeUrl });
    const result = await sender({
      from,
      to: user.email,
      subject: message.subject,
      html: message.html,
      text: message.text,
      headers: {
        "List-Unsubscribe": `<${unsubscribeUrl}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    });
    if (result.ok) {
      sent += 1;
      await recordEvent({
        name: "signup_followup_sent",
        userId: user.id,
        eventKey: `followup_24h:${user.id}`,
        properties: { source: "email", utm_campaign: "signup_24h" },
      }).catch(() => undefined);
    } else {
      failed += 1;
      console.error(`[signup-followup] failed for user ${user.id}: ${result.error ?? "unknown"}`);
    }
  }

  return { skipped: false, checked: candidates.length, sent, failed };
}
