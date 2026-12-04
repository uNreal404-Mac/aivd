import { timingSafeEqual } from "node:crypto";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { type NextRequest, NextResponse } from "next/server";

import { runSignupFollowups } from "@/lib/growth/signup-followup";

export const dynamic = "force-dynamic";

function authorized(request: NextRequest, secret: string | undefined): boolean {
  const trimmed = secret?.trim();
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
  if (!trimmed || !token) return false;
  const expected = Buffer.from(trimmed);
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

function runtimeEnv(): Record<string, string | undefined> {
  try {
    const cfEnv = getCloudflareContext().env as unknown as Record<string, string | undefined>;
    return { ...process.env, ...cfEnv };
  } catch {
    return { ...process.env };
  }
}

/**
 * POST /api/v1/growth/signup-followup
 * Invoked by the Worker cron (custom-worker.ts) to send one helpful 24h email
 * to newly signed-up unpaid users. Skips cleanly when RESEND_API_KEY is unset.
 */
export async function POST(request: NextRequest) {
  const env = runtimeEnv();
  if (!env.RECONCILE_SECRET?.trim()) {
    return NextResponse.json({ error: "not_configured" }, { status: 503 });
  }
  if (!authorized(request, env.RECONCILE_SECRET)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    const db = getCloudflareContext().env.DB;
    const summary = await runSignupFollowups({ db, env });
    return NextResponse.json({ success: true, ...summary });
  } catch (error) {
    console.error("[signup-followup] run failed:", error);
    return NextResponse.json({ error: "signup_followup_failed" }, { status: 500 });
  }
}
