import { db } from "@/db";
import { creativeWorkflows, creditPackages, users, videos } from "@/db/schema";
import { count, desc, eq, like, or, sql } from "drizzle-orm";
import Link from "next/link";
import { localizedHref } from "@/lib/locale-path";
import { SuperAccountButton } from "@/components/admin/super-account-button";
import { countryName } from "@/lib/visitor-country";
import { canGrantSuperAccount, getAdminPrincipal } from "@/lib/admin/session";
import { headers } from "next/headers";

export default async function AdminUsersPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ page?: string; search?: string }> }) {
  const { locale } = await params;
  const admin = await getAdminPrincipal(await headers());
  const canGrant = admin ? await canGrantSuperAccount(admin.username) : false;
  const query = await searchParams;
  const page = Math.max(1, Number.parseInt(query.page || "1", 10) || 1);
  const search = (query.search || "").trim().slice(0, 100);
  const where = search ? or(like(users.email, `%${search}%`), like(users.name, `%${search}%`)) : undefined;
  const [totalRows, pageRows] = await Promise.all([
    db.select({ total: count() }).from(users).where(where),
    db.select({ id: users.id, name: users.name, email: users.email, emailVerified: users.emailVerified, isSuperAccount: users.isSuperAccount, registrationCountry: users.registrationCountry, createdAt: users.createdAt })
      .from(users).where(where).orderBy(desc(users.createdAt)).limit(20).offset((page - 1) * 20),
  ]);
  const total = totalRows[0]?.total ?? 0;
  const rows = await Promise.all(pageRows.map(async user => {
    const [creations, canvases, credits] = await Promise.all([
      db.select({ total: count() }).from(videos).where(eq(videos.userId, user.id)),
      db.select({ total: count() }).from(creativeWorkflows).where(eq(creativeWorkflows.userId, user.id)),
      db.select({ total: sql<number>`coalesce(sum(${creditPackages.remainingCredits}), 0)` }).from(creditPackages).where(eq(creditPackages.userId, user.id)),
    ]);
    return { ...user, creations: creations[0]?.total ?? 0, canvases: canvases[0]?.total ?? 0, credits: Number(credits[0]?.total ?? 0) };
  }));
  const url = (target: number) => localizedHref(locale, `/admin/users?page=${target}${search ? `&search=${encodeURIComponent(search)}` : ""}`);
  return <div className="space-y-6"><div><h1 className="text-3xl font-bold">用户</h1><p className="mt-2 text-sm text-muted-foreground">共 {total} 位注册用户。超级账号的图片、视频及画布生成免积分。注册地区从 Cloudflare 记录启用后开始采集，无法核实的历史用户显示“未知”。</p></div>
    <form className="flex gap-2"><input name="search" defaultValue={search} placeholder="搜索用户名或邮箱" className="min-w-0 flex-1 rounded-xl border border-border bg-card px-4 py-2" /><button className="rounded-xl bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground" type="submit">搜索</button></form>
    <div className="overflow-x-auto rounded-2xl border border-border bg-card"><table className="w-full text-left text-sm"><thead className="text-muted-foreground"><tr>{["用户", "邮箱", "权限", "生成", "画布", "可用积分", "注册地区", "注册时间", "操作"].map(label => <th key={label} className="whitespace-nowrap px-5 py-3">{label}</th>)}</tr></thead><tbody>{rows.map(row => <tr key={row.id} className="border-t border-border"><td className="px-5 py-4 font-medium">{row.name || "未设置"}</td><td className="px-5 py-4">{row.email}</td><td className="px-5 py-4">{row.isSuperAccount ? "超级账号" : "普通用户"}</td><td className="px-5 py-4">{row.creations}</td><td className="px-5 py-4">{row.canvases}</td><td className="px-5 py-4">{row.credits}</td><td className="whitespace-nowrap px-5 py-4">{countryName(row.registrationCountry)}</td><td className="whitespace-nowrap px-5 py-4 text-muted-foreground">{row.createdAt.toLocaleDateString("zh-CN")}</td><td className="whitespace-nowrap px-5 py-4"><div className="flex items-center gap-3"><Link className="text-primary hover:underline" href={localizedHref(locale, `/admin/creations?user=${encodeURIComponent(row.id)}`)}>查看生成</Link>{canGrant && <SuperAccountButton userId={row.id} enabled={row.isSuperAccount} />}</div></td></tr>)}</tbody></table>{rows.length === 0 && <p className="px-5 py-8 text-center text-sm text-muted-foreground">暂无匹配用户</p>}</div>
    <div className="flex items-center justify-between text-sm"><span>第 {page} / {Math.max(1, Math.ceil(total / 20))} 页</span><div className="flex gap-3">{page > 1 && <Link href={url(page - 1)} className="rounded-lg border border-border px-3 py-2">上一页</Link>}{page * 20 < total && <Link href={url(page + 1)} className="rounded-lg border border-border px-3 py-2">下一页</Link>}</div></div>
  </div>;
}
