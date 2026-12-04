import { NextResponse } from "next/server";
import { env } from "@/lib/auth/env.mjs";

/** Public capability discovery used by the sign-in UI. Never expose secrets. */
export function GET() {
  return NextResponse.json({
    google: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
    magicLink: Boolean(env.RESEND_API_KEY && env.RESEND_FROM),
  }, { headers: { "Cache-Control": "no-store" } });
}
