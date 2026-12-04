import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthUser } from "@/lib/api/auth";
import { describeClient } from "@/lib/analytics-events";
import { acceptsLaunchSignups, normalizeNotifyEmail, recordLaunchSignup } from "@/lib/model-notify";
import { createRateLimiter } from "@/lib/rate-limit";
import { requestCountry } from "@/lib/visitor-country";

const limiter = createRateLimiter({ limit: 10, windowMs: 60_000, maxKeys: 10_000 });
const schema = z
  .object({
    email: z.string().max(320),
    slug: z.string().min(1).max(100),
    locale: z.string().max(10).optional(),
    anonymousId: z.string().regex(/^[a-f0-9-]{36}$/).optional(),
    /** Honeypot: real visitors never see or fill it. */
    website: z.string().max(200).optional(),
  })
  .strict();

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return NextResponse.json({ error: "invalid_origin" }, { status: 403 });
  const client = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "unknown";
  if (!limiter.check(client).allowed) return NextResponse.json({ error: "rate_limited" }, { status: 429, headers: NO_STORE });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400, headers: NO_STORE });
  const { slug, locale, anonymousId, website } = parsed.data;

  // A filled honeypot gets the same answer as a real sign-up, and stores nothing.
  if (website) return NextResponse.json({ ok: true }, { headers: NO_STORE });

  const email = normalizeNotifyEmail(parsed.data.email);
  if (!email) return NextResponse.json({ error: "invalid_email" }, { status: 400, headers: NO_STORE });
  if (!acceptsLaunchSignups(slug)) return NextResponse.json({ error: "unknown_model" }, { status: 404, headers: NO_STORE });

  const user = await getAuthUser(request).catch(() => null);
  const agent = request.headers.get("user-agent") || "";
  const country = requestCountry(request);
  const device = /iPad|Tablet/i.test(agent) ? "平板" : /Mobi|Android|iPhone/i.test(agent) ? "手机" : "桌面";
  try {
    // The answer is the same whether or not the address was already on the list.
    await recordLaunchSignup({
      email,
      modelSlug: slug,
      locale,
      userId: user?.id,
      anonymousId,
      context: { ...(country ? { country } : {}), device, ...describeClient(agent, request.headers.get("accept-language")) },
    });
  } catch (error) {
    console.error("[model-notify] sign-up failed:", error);
    return NextResponse.json({ error: "server_error" }, { status: 500, headers: NO_STORE });
  }
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
