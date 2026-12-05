import { recordAnalyticsEvent } from "@/lib/analytics-events";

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
}) => Promise<{ ok: boolean; error?: string }>;

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function buildSignupFollowupEmail({
  name,
  origin,
}: {
  name?: string | null;
  origin: string;
}): { subject: string; html: string; text: string } {
  const base = origin.replace(/\/+$/, "");
  const utm = "utm_source=email&utm_medium=email&utm_campaign=signup_24h";
  const pricingUrl = `${base}/pricing?${utm}#packs`;
  const calcUrl = `${base}/video-cost-calculator?${utm}`;
  const studioUrl = `${base}/image?${utm}`;
  const greeting = name?.trim() ? `Hi ${name.trim()},` : "Hi there,";

  const subject = "3 quick prompts for aivd.ai (+ your free credits)";

  const text = [
    greeting,
    "",
    "Your free sign-up credits on aivd.ai are still waiting: try HD AI images with Nano Banana, GPT Image 2.6, or FLUX 3 (Google sign-ups have enough for a first video too).",
    "",
    "Here are 3 prompts creators are getting great results with right now:",
    "1. Product ad frame: 'Minimalist glass perfume bottle on wet black basalt stone, golden rim lighting, crisp studio macro, 85mm lens'",
    "2. Cinematic B-roll: 'Slow dolly forward through a misty Kyoto alley at dawn, glowing paper lanterns reflecting on rain-slicked cobblestones'",
    "3. UGC opener: 'Natural window-light desk setup, hands unboxing a sleek matte wireless earbud case, shallow depth of field'",
    "",
    `Try your free image credits: ${studioUrl}`,
    `Compare real per-clip video costs (Veo 3.1, Kling 4.0, Seedance 2.5): ${calcUrl}`,
    `Ready to render video? Start with the $4.9 Trial Pack (375 credits, valid 1 year, no subscription — 2 Veo 3.1 Fast clips or 1 Seedance 2.5 clip): ${pricingUrl}`,
    "",
    "Every failed generation is automatically refunded 100%, and unused first purchases include a 7-day full refund guarantee.",
    "",
    "— The aivd.ai team",
  ].join("\n");

  const html = `<!doctype html>
<html lang="en">
<body style="margin:0;padding:24px;background:#0b0d12;color:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;line-height:1.6;">
  <div style="max-width:560px;margin:0 auto;background:#131722;border:1px solid #242b3d;border-radius:16px;padding:28px;">
    <p style="margin:0 0 12px;font-size:15px;">${escapeHtml(greeting)}</p>
    <p style="margin:0 0 16px;color:#cbd5e1;font-size:15px;">
      Your <strong>free sign-up credits</strong> on <strong>aivd.ai</strong> are ready — try HD AI images (or, if you signed up with Google, a first video) before spending a cent.
    </p>
    <div style="background:#0f131d;border:1px solid #242b3d;border-radius:12px;padding:16px;margin:0 0 20px;">
      <p style="margin:0 0 8px;font-size:13px;font-weight:700;color:#93c5fd;text-transform:uppercase;letter-spacing:0.04em;">3 High-Hit Prompts to Try</p>
      <ol style="margin:0;padding-left:18px;color:#e2e8f0;font-size:14px;">
        <li style="margin-bottom:8px;"><strong>Product frame:</strong> Minimalist glass perfume bottle on wet black basalt stone, golden rim lighting, 85mm macro.</li>
        <li style="margin-bottom:8px;"><strong>Cinematic B-roll:</strong> Slow dolly through a misty Kyoto alley at dawn, warm paper lanterns reflecting on wet cobblestones.</li>
        <li><strong>UGC opener:</strong> Natural window-light desk setup, hands unboxing matte wireless earbuds, crisp shallow depth of field.</li>
      </ol>
    </div>
    <p style="margin:0 0 16px;color:#cbd5e1;font-size:14px;">
      Want to generate video with <strong>Veo 3.1</strong>, <strong>Kling 4.0</strong>, or <strong>Seedance 2.5</strong> without a monthly subscription? Our <strong>$4.9 Trial Pack (375 credits, valid 1 year)</strong> covers 2 Veo 3.1 Fast clips or 1 Seedance 2.5 clip.
    </p>
    <div style="margin:20px 0;">
      <a href="${escapeHtml(pricingUrl)}" style="display:inline-block;background:#38bdf8;color:#061018;font-weight:700;font-size:14px;text-decoration:none;padding:12px 20px;border-radius:10px;margin-right:10px;">Unlock Video ($4.9 Trial Pack)</a>
      <a href="${escapeHtml(calcUrl)}" style="display:inline-block;background:#1e2638;color:#f3f4f6;font-weight:600;font-size:14px;text-decoration:none;padding:12px 18px;border-radius:10px;border:1px solid #313b54;">Free Cost Calculator</a>
    </div>
    <p style="margin:16px 0 0;color:#94a3b8;font-size:12px;">
      Failed generations auto-refund 100%. First-time unused credit packs include a 7-day full refund guarantee.
      <a href="${escapeHtml(studioUrl)}" style="color:#93c5fd;">Open image studio</a>
    </p>
  </div>
</body>
</html>`;

  return { subject, html, text };
}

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
         )
       ORDER BY u.createdAt ASC
       LIMIT ?`,
    )
    .bind(minCreated, maxCreated, limit)
    .all<FollowupCandidate>();
  return res.results ?? [];
}

export function createResendSender(apiKey: string, fetchImpl: typeof fetch = fetch): SendEmailFn {
  return async ({ from, to, subject, html, text }) => {
    const response = await fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ from, to: [to], subject, html, text }),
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
  // Opt-in: the same Resend key also sends sign-in links, so having the key must not start these emails by itself.
  if (env.SIGNUP_FOLLOWUP_ENABLED?.trim().toLowerCase() !== "true") {
    return { skipped: true, reason: "followup_disabled", checked: 0, sent: 0, failed: 0 };
  }
  const apiKey = env.RESEND_API_KEY?.trim();
  const from = env.RESEND_FROM?.trim();
  if (!apiKey || !from) {
    return { skipped: true, reason: "resend_not_configured", checked: 0, sent: 0, failed: 0 };
  }

  const origin = (env.APP_URL || env.NEXT_PUBLIC_APP_URL || "https://aivd.ai").trim();
  const candidates = await findDueFollowupUsers(db, now);
  const sender = sendEmail ?? createResendSender(apiKey);

  let sent = 0;
  let failed = 0;
  for (const user of candidates) {
    const message = buildSignupFollowupEmail({ name: user.name, origin });
    const result = await sender({
      from,
      to: user.email,
      subject: message.subject,
      html: message.html,
      text: message.text,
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
