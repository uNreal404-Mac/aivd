import { NextResponse } from "next/server";

import { getAuthUser } from "@/lib/api/auth";
import { createRateLimiter } from "@/lib/rate-limit";
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_MAX_AGE_SECONDS,
  adminAccountForSiteUser,
  adminSsoEmails,
  assertAdminOrigin,
  createAdminSession,
} from "@/lib/admin/session";

const limiter = createRateLimiter({ limit: 10, windowMs: 15 * 60 * 1000, maxKeys: 2_000 });

function noStore<T extends NextResponse>(response: T): T {
  response.headers.set("Cache-Control", "no-store");
  return response;
}

/**
 * Opens an admin session for the signed-in site account (Google or email-link sign-in)
 * when its verified address is listed in ADMIN_GOOGLE_EMAILS. No password involved.
 */
export async function POST(request: Request) {
  if (!assertAdminOrigin(request)) return noStore(NextResponse.json({ error: "请求来源无效" }, { status: 403 }));
  if (adminSsoEmails().length === 0) return noStore(NextResponse.json({ error: "未开启网站账号登录后台" }, { status: 404 }));
  const client = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const limit = limiter.check(client);
  if (!limit.allowed) return noStore(NextResponse.json({ error: "尝试次数过多，请稍后重试" }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }));
  const user = await getAuthUser(request).catch(() => null);
  if (!user) return noStore(NextResponse.json({ error: "请先用 Google 账号登录网站", code: "sign_in_first" }, { status: 401 }));
  const username = await adminAccountForSiteUser(user);
  // The same answer for "not listed" and "disabled", so the list cannot be probed.
  if (!username) return noStore(NextResponse.json({ error: "这个账号没有后台权限" }, { status: 403 }));
  const response = noStore(NextResponse.json({ ok: true }));
  response.cookies.set({ name: ADMIN_SESSION_COOKIE, value: await createAdminSession(username), httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: ADMIN_SESSION_MAX_AGE_SECONDS });
  return response;
}
