import { LEGAL_CONFIG } from "@/config/legal";
import { NEW_USER_GIFT, REFUND_POLICY } from "@/config/pricing-user";

/**
 * HTML and plain-text body of the 24h signup follow-up email.
 * Lives under src/lib/emails because mail clients cannot read theme
 * variables, so the colours here are written out by hand.
 */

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
  unsubscribeUrl,
}: {
  name?: string | null;
  origin: string;
  /** Signed link that stops these emails. Required: we never send without one. */
  unsubscribeUrl: string;
}): { subject: string; html: string; text: string } {
  const base = origin.replace(/\/+$/, "");
  const utm = "utm_source=email&utm_medium=email&utm_campaign=signup_24h";
  const pricingUrl = `${base}/pricing?${utm}#packs`;
  const calcUrl = `${base}/video-cost-calculator?${utm}`;
  const studioUrl = `${base}/image?${utm}`;
  const greeting = name?.trim() ? `Hi ${name.trim()},` : "Hi there,";
  const address = LEGAL_CONFIG.companyAddress.trim();
  const refundLine = `If a generation fails, its credits go back to your account automatically. If you have not used any credits from your first purchase, you can ask for a full refund within ${REFUND_POLICY.days} days.`;
  const whyLine = "You are getting this one-time email because you created an aivd.ai account.";

  const subject = `3 quick prompts for aivd.ai (+ your ${NEW_USER_GIFT.credits} free credits)`;

  const text = [
    greeting,
    "",
    `Your ${NEW_USER_GIFT.credits} free credits on aivd.ai are still waiting. They are enough to try a few AI images for free.`,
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
    refundLine,
    "",
    "— The aivd.ai team",
    "",
    whyLine,
    `Unsubscribe: ${unsubscribeUrl}`,
    ...(address ? [address] : []),
  ].join("\n");

  const html = `<!doctype html>
<html lang="en">
<body style="margin:0;padding:24px;background:#0b0d12;color:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;line-height:1.6;">
  <div style="max-width:560px;margin:0 auto;background:#131722;border:1px solid #242b3d;border-radius:16px;padding:28px;">
    <p style="margin:0 0 12px;font-size:15px;">${escapeHtml(greeting)}</p>
    <p style="margin:0 0 16px;color:#cbd5e1;font-size:15px;">
      Your <strong>${NEW_USER_GIFT.credits} free credits</strong> on <strong>aivd.ai</strong> are ready — enough to try a few AI images for free before spending a cent.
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
      ${escapeHtml(refundLine)}
      <a href="${escapeHtml(studioUrl)}" style="color:#93c5fd;">Open image studio</a>
    </p>
    <p style="margin:16px 0 0;padding-top:14px;border-top:1px solid #242b3d;color:#64748b;font-size:12px;">
      ${escapeHtml(whyLine)}
      <a href="${escapeHtml(unsubscribeUrl)}" style="color:#93c5fd;">Unsubscribe</a>${address ? `<br>${escapeHtml(address)}` : ""}
    </p>
  </div>
</body>
</html>`;

  return { subject, html, text };
}
