import { db } from "@/db";
import { users } from "@/db/schema";
import { assertAdminOrigin, canGrantSuperAccount, getAdminPrincipal, recordAdminEvent } from "@/lib/admin/session";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";

const schema = z.object({ enabled: z.boolean() }).strict();

export async function PATCH(request: Request, { params }: { params: Promise<{ userId: string }> }) {
  const admin = await getAdminPrincipal(request.headers);
  if (!admin) return NextResponse.json({ error: "未登录管理员账号" }, { status: 401 });
  if (!(await canGrantSuperAccount(admin.username))) return NextResponse.json({ error: "没有权限" }, { status: 403 });
  if (!assertAdminOrigin(request)) return NextResponse.json({ error: "请求来源无效" }, { status: 403 });
  const body = schema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "请求参数无效" }, { status: 400 });
  const { userId } = await params;
  if (!userId || userId.length > 128) return NextResponse.json({ error: "用户不存在" }, { status: 404 });
  const [updated] = await db.update(users).set({ isSuperAccount: body.data.enabled, updatedAt: new Date() })
    .where(eq(users.id, userId)).returning({ id: users.id, isSuperAccount: users.isSuperAccount });
  if (!updated) return NextResponse.json({ error: "用户不存在" }, { status: 404 });
  await recordAdminEvent(admin.username, `${updated.isSuperAccount ? "grant" : "revoke"}_super_account:${updated.id}`);
  return NextResponse.json({ id: updated.id, isSuperAccount: updated.isSuperAccount }, { headers: { "Cache-Control": "no-store" } });
}
