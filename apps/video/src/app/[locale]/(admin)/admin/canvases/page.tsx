import { db } from "@/db";
import { creativeWorkflows, users } from "@/db/schema";
import { count, desc, eq, like } from "drizzle-orm";
import Link from "next/link";
import { localizedHref } from "@/lib/locale-path";

export default async function AdminCanvasesPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ page?: string; search?: string }> }) {
  const { locale } = await params;
  const query = await searchParams;
  const page = Math.max(1, Number.parseInt(query.page || "1", 10) || 1);
  const search = (query.search || "").trim().slice(0, 100);
  const where = search ? like(creativeWorkflows.name, `%${search}%`) : undefined;
  const [totals, rows] = await Promise.all([
    db.select({ total: count() }).from(creativeWorkflows).where(where),
    db.select({ id: creativeWorkflows.id, name: creativeWorkflows.name, graph: creativeWorkflows.graph, createdAt: creativeWorkflows.createdAt, updatedAt: creativeWorkflows.updatedAt, email: users.email })
      .from(creativeWorkflows).leftJoin(users, eq(users.id, creativeWorkflows.userId)).where(where).orderBy(desc(creativeWorkflows.updatedAt)).limit(20).offset((page - 1) * 20),
  ]);
  const total = totals[0]?.total ?? 0;
  const link = (target: number) => localizedHref(locale, `/admin/canvases?page=${target}${search ? `&search=${encodeURIComponent(search)}` : ""}`);
  return <div className="space-y-6"><div><h1 className="text-3xl font-bold">画布</h1><p className="mt-2 text-sm text-muted-foreground">用户保存的画布工作流，共 {total} 个</p></div>
    <form className="flex gap-2"><input name="search" defaultValue={search} placeholder="搜索画布名称" className="min-w-0 flex-1 rounded-xl border border-border bg-card px-4 py-2" /><button className="rounded-xl bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground" type="submit">搜索</button></form>
    <div className="overflow-x-auto rounded-2xl border border-border bg-card"><table className="w-full text-left text-sm"><thead className="text-muted-foreground"><tr>{["名称", "用户", "节点", "创建时间", "最后更新"].map(label => <th key={label} className="px-5 py-3">{label}</th>)}</tr></thead><tbody>{rows.map(row => <tr key={row.id} className="border-t border-border"><td className="max-w-sm truncate px-5 py-4 font-medium" title={row.name}>{row.name}</td><td className="px-5 py-4">{row.email || "未知用户"}</td><td className="px-5 py-4">{Array.isArray(row.graph.nodes) ? row.graph.nodes.length : 0}</td><td className="whitespace-nowrap px-5 py-4 text-muted-foreground">{row.createdAt.toLocaleString("zh-CN")}</td><td className="whitespace-nowrap px-5 py-4 text-muted-foreground">{row.updatedAt.toLocaleString("zh-CN")}</td></tr>)}</tbody></table>{rows.length === 0 && <p className="px-5 py-8 text-center text-sm text-muted-foreground">暂无画布</p>}</div>
    <div className="flex items-center justify-between text-sm"><span>第 {page} / {Math.max(1, Math.ceil(total / 20))} 页</span><div className="flex gap-3">{page > 1 && <Link href={link(page - 1)} className="rounded-lg border border-border px-3 py-2">上一页</Link>}{page * 20 < total && <Link href={link(page + 1)} className="rounded-lg border border-border px-3 py-2">下一页</Link>}</div></div>
  </div>;
}
