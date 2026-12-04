import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { NextRequest } from "next/server";

import { recordAnalyticsEvent } from "@/lib/analytics-events";
import {
  EMAIL_OPTOUT_EVENT,
  emailOptOutKey,
  unsubscribeSecret,
  verifyUnsubscribe,
} from "@/lib/growth/email-preferences";

export const dynamic = "force-dynamic";

function runtimeEnv(): Record<string, string | undefined> {
  try {
    const cfEnv = getCloudflareContext().env as unknown as Record<string, string | undefined>;
    return { ...process.env, ...cfEnv };
  } catch {
    return { ...process.env };
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function page(title: string, body: string, status = 200): Response {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="color-scheme" content="light dark">
<title>${escapeHtml(title)} | aivd.ai</title>
</head>
<body style="margin:0;padding:48px 24px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;line-height:1.6;">
  <div style="max-width:480px;margin:0 auto;">
    <h1 style="margin:0 0 12px;font-size:20px;">${escapeHtml(title)}</h1>
    ${body}
  </div>
</body>
</html>`;
  return new Response(html, {
    status,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}

function readLink(request: NextRequest): { userId: string; token: string; valid: boolean } {
  const userId = request.nextUrl.searchParams.get("u")?.trim() ?? "";
  const token = request.nextUrl.searchParams.get("t")?.trim() ?? "";
  const secret = unsubscribeSecret(runtimeEnv());
  return { userId, token, valid: Boolean(secret) && verifyUnsubscribe(userId, token, secret as string) };
}

const INVALID_BODY =
  '<p style="margin:0;font-size:15px;">This unsubscribe link is not valid. Reply to the email you received and we will remove you by hand.</p>';

/**
 * GET /api/v1/growth/unsubscribe?u=<userId>&t=<signature>
 * Shows a confirm button. It does not unsubscribe by itself, so mail scanners
 * that open every link cannot opt people out by accident.
 */
export async function GET(request: NextRequest) {
  const link = readLink(request);
  if (!link.valid) return page("Link not valid", INVALID_BODY, 400);
  const action = `${request.nextUrl.pathname}?${new URLSearchParams({ u: link.userId, t: link.token }).toString()}`;
  return page(
    "Stop these emails?",
    `<p style="margin:0 0 20px;font-size:15px;">We will stop sending you tips and offers from aivd.ai. Emails about your account and payments (receipts, sign-in links) are not affected.</p>
    <form method="post" action="${escapeHtml(action)}">
      <button type="submit" style="font-size:15px;padding:10px 18px;cursor:pointer;">Unsubscribe</button>
    </form>`,
  );
}

/**
 * POST — records the opt-out. Also the target of the one-click
 * `List-Unsubscribe-Post` header that mail clients call directly.
 */
export async function POST(request: NextRequest) {
  const link = readLink(request);
  if (!link.valid) return page("Link not valid", INVALID_BODY, 400);
  try {
    await recordAnalyticsEvent({
      name: EMAIL_OPTOUT_EVENT,
      userId: link.userId,
      eventKey: emailOptOutKey(link.userId),
      properties: { source: "email" },
    });
  } catch (error) {
    console.error("[unsubscribe] failed to record opt-out:", error);
    return page(
      "Something went wrong",
      '<p style="margin:0;font-size:15px;">We could not save your choice. Please try the link again in a minute, or reply to the email and we will remove you by hand.</p>',
      500,
    );
  }
  return page(
    "You are unsubscribed",
    '<p style="margin:0;font-size:15px;">You will not get tips or offers from aivd.ai any more. Emails about your account and payments still arrive as usual.</p>',
  );
}
