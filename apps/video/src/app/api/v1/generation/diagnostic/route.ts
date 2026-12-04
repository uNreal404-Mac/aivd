import { z } from "zod";

import { getAuthUser } from "@/lib/api/auth";
import { recordGenerationDiagnostic } from "@/lib/generation-diagnostics";
import { createRateLimiter } from "@/lib/rate-limit";

const limiter = createRateLimiter({ limit: 30, windowMs: 60_000, maxKeys: 10_000 });
const schema = z.object({
  accountId: z.string().min(1).max(128),
  route: z.enum(["media", "video"]),
  stage: z.string().min(1).max(40),
  requestKey: z.string().uuid().optional(),
  model: z.string().max(80).optional(),
  status: z.number().int().min(100).max(599).optional(),
  code: z.string().max(80).optional(),
  reason: z.string().max(80).optional(),
  clientAt: z.number().int().positive().optional(),
  reportId: z.string().uuid(),
}).strict();

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return new Response(null, { status: 403 });
  const user = await getAuthUser(request).catch(() => null);
  if (!user) return new Response(null, { status: 401 });
  if (!limiter.check(user.id).allowed) return new Response(null, { status: 429 });
  const body = await request.text().catch(() => "");
  if (body.length > 2000) return new Response(null, { status: 413 });
  let input: unknown;
  try { input = JSON.parse(body); } catch { return new Response(null, { status: 400 }); }
  const parsed = schema.safeParse(input);
  if (!parsed.success) return new Response(null, { status: 400 });
  if (parsed.data.accountId !== user.id) return new Response(null, { status: 409 });
  const saved = await recordGenerationDiagnostic({
    source: "browser",
    route: parsed.data.route,
    stage: parsed.data.stage,
    userId: user.id,
    requestKey: parsed.data.requestKey,
    model: parsed.data.model,
    status: parsed.data.status,
    code: parsed.data.code,
    reason: parsed.data.reason,
    clientAt: parsed.data.clientAt,
    reportId: parsed.data.reportId,
    cfRay: request.headers.get("cf-ray"),
  });
  return new Response(null, { status: saved ? 204 : 503 });
}
