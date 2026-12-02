import { NextResponse } from "next/server";
import { z } from "zod";

import { createRateLimiter } from "@/lib/rate-limit";
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_MAX_AGE_SECONDS,
  adminLoginAllowed,
  assertAdminOrigin,
  clearFailedAdminLogin,
  createAdminSession,
  getAdminPrincipal,
  revokeAdminSession,
  recordFailedAdminLogin,
  verifyAdminCredentials,
} from "@/lib/admin/session";

const loginLimiter = createRateLimiter({ limit: 5, windowMs: 15 * 60 * 1000, maxKeys: 2_000 });
const loginSchema = z.object({ username: z.string().trim().min(1).max(80), password: z.string().min(1).max(256) });

function noStore<T extends NextResponse>(response: T): T {
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export async function GET(request: Request) {
  return noStore(NextResponse.json({ authenticated: Boolean(await getAdminPrincipal(request.headers)) }));
}

export async function POST(request: Request) {
  if (!assertAdminOrigin(request)) return noStore(NextResponse.json({ error: "请求来源无效" }, { status: 403 }));
  const client = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const limit = loginLimiter.check(client);
  if (!limit.allowed) return noStore(NextResponse.json({ error: "尝试次数过多，请稍后重试" }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }));
  if (!await adminLoginAllowed(client)) return noStore(NextResponse.json({ error: "尝试次数过多，请稍后重试" }, { status: 429 }));
  const parsed = loginSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return noStore(NextResponse.json({ error: "请输入管理员账号和密码" }, { status: 400 }));
  const valid = await verifyAdminCredentials(parsed.data.username, parsed.data.password);
  if (!valid) {
    await recordFailedAdminLogin(client);
    return noStore(NextResponse.json({ error: "账号或密码错误" }, { status: 401 }));
  }
  await clearFailedAdminLogin(client);
  const response = noStore(NextResponse.json({ ok: true }));
  response.cookies.set({ name: ADMIN_SESSION_COOKIE, value: await createAdminSession(parsed.data.username), httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: ADMIN_SESSION_MAX_AGE_SECONDS });
  return response;
}

export async function DELETE(request: Request) {
  if (!assertAdminOrigin(request)) return noStore(NextResponse.json({ error: "请求来源无效" }, { status: 403 }));
  await revokeAdminSession(request.headers);
  const response = noStore(NextResponse.json({ ok: true }));
  response.cookies.set({ name: ADMIN_SESSION_COOKIE, value: "", httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 0 });
  return response;
}
