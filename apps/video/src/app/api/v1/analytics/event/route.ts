import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthUser } from "@/lib/api/auth";
import { CLIENT_EVENTS, describeClient, recordAnalyticsEvent, teamMarkKeyMatches } from "@/lib/analytics-events";
import { createRateLimiter } from "@/lib/rate-limit";
import { getAdminPrincipal } from "@/lib/admin/session";
import { requestCountry } from "@/lib/visitor-country";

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
  if (parsed.data.name === "admin_opened" && !await getAdminPrincipal(request.headers)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  // Marks this browser as the team's own; only with the key from TEAM_MARK_KEY, which is never stored.
  if (parsed.data.name === "team_marked" && !teamMarkKeyMatches(parsed.data.properties?.key)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const user = await getAuthUser(request).catch(() => null);
  const country = requestCountry(request);
  const agent = request.headers.get("user-agent") || "";
  const device = /iPad|Tablet/i.test(agent) ? "平板" : /Mobi|Android|iPhone/i.test(agent) ? "手机" : "桌面";
  const clientProperties = Object.fromEntries(Object.entries(parsed.data.properties ?? {}).filter(([key]) => !["country", "device", "browser", "os", "lang"].includes(key)));
  await recordAnalyticsEvent({ name: parsed.data.name, userId: user?.id, anonymousId: parsed.data.anonymousId,
    eventKey: parsed.data.eventKey, properties: { ...clientProperties, ...(country ? { country } : {}), device, ...describeClient(agent, request.headers.get("accept-language")) } });
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
