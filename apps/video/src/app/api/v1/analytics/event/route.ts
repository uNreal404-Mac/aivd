import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthUser } from "@/lib/api/auth";
import { CLIENT_EVENTS, recordAnalyticsEvent } from "@/lib/analytics-events";
import { createRateLimiter } from "@/lib/rate-limit";

const limiter = createRateLimiter({ limit: 60, windowMs: 60_000, maxKeys: 10_000 });
const schema = z.object({
  name: z.enum(CLIENT_EVENTS),
  anonymousId: z.string().regex(/^[a-f0-9-]{36}$/).optional(),
  eventKey: z.string().min(1).max(120).optional(),
  properties: z.record(z.string(), z.unknown()).optional(),
}).strict();

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return NextResponse.json({ error: "invalid_origin" }, { status: 403 });
  const client = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "unknown";
  if (!limiter.check(client).allowed) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_event" }, { status: 400 });
  const user = await getAuthUser(request).catch(() => null);
  await recordAnalyticsEvent({ name: parsed.data.name, userId: user?.id, anonymousId: parsed.data.anonymousId,
    eventKey: parsed.data.eventKey, properties: parsed.data.properties });
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
