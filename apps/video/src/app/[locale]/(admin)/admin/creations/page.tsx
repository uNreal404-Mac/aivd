import { db } from "@/db";
import { users, videos } from "@/db/schema";
import { and, count, desc, eq, isNotNull } from "drizzle-orm";
import Link from "next/link";
import { localizedHref } from "@/lib/locale-path";
import { creationPath } from "@/lib/public-creation";
import { setCreationFeatured } from "./actions";

const types = ["video", "image", "audio"] as const;
const statuses = ["PENDING", "GENERATING", "UPLOADING", "COMPLETED", "FAILED"] as const;
const labels: Record<string, string> = { video: "视频", image: "图片", audio: "音频", PENDING: "等待中", GENERATING: "生成中", UPLOADING: "上传中", COMPLETED: "已完成", FAILED: "失败" };

export default async function AdminCreationsPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ page?: string; type?: string; status?: string; user?: string; scope?: string }> }) {
  const { locale } = await params;
  const query = await searchParams;
  const page = Math.max(1, Number.parseInt(query.page || "1", 10) || 1);
  const type = types.find(item => item === query.type);
  const status = statuses.find(item => item === query.status);
  const userId = (query.user || "").slice(0, 100);
  // "public": works their authors published; "featured": the ones whose /v page is indexed.
  const scope = query.scope === "public" || query.scope === "featured" ? query.scope : undefined;
  const where = and(eq(videos.isDeleted, false), type ? eq(videos.mediaType, type) : undefined, status ? eq(videos.status, status) : undefined, userId ? eq(videos.userId, userId) : undefined, scope ? eq(videos.visibility, "public") : undefined, scope === "featured" ? isNotNull(videos.featuredAt) : undefined);
  const [totals, rows] = await Promise.all([
    db.select({ total: count() }).from(videos).where(where),
    db.select({ uuid: videos.uuid, type: videos.mediaType, model: videos.model, status: videos.status, prompt: videos.prompt, credits: videos.creditsUsed, createdAt: videos.createdAt, email: users.email, visibility: videos.visibility, featuredAt: videos.featuredAt })
      .from(videos).leftJoin(users, eq(users.id, videos.userId)).where(where).orderBy(desc(videos.createdAt)).limit(20).offset((page - 1) * 20),
  ]);
  const total = totals[0]?.total ?? 0;
  const link = (next: { page?: number; type?: string; status?: string; scope?: string }) => {
    const params = new URLSearchParams();
    if (next.page && next.page > 1) params.set("page", String(next.page));
    if (next.type) params.set("type", next.type);
    if (next.status) params.set("status", next.status);
    const nextScope = "scope" in next ? next.scope : scope;
    if (nextScope) params.set("scope", nextScope);
    if (userId) params.set("user", userId);
    return localizedHref(locale, `/admin/creations${params.size ? `?${params}` : ""}`);
  };
  return <div className="space-y-6"><div><h1 className="text-3xl font-bold">生成记录</h1><p className="mt-2 text-sm text-muted-foreground">当前网站的图片、视频与音频生成，共 {total} 条</p></div>
    <div className="flex flex-wrap gap-2">{["", ...types].map(value => <Link key={value} href={link({ type: value, status })} className={`rounded-lg px-4 py-2 text-sm ${type === value || (!type && !value) ? "bg-primary text-primary-foreground" : "border border-border bg-card"}`}>{value ? labels[value] : "全部类型"}</Link>)}</div>
    <div className="flex flex-wrap gap-2">{["", ...statuses].map(value => <Link key={value} href={link({ type, status: value })} className={`rounded-lg px-3 py-2 text-xs ${status === value || (!status && !value) ? "bg-muted font-semibold" : "text-muted-foreground"}`}>{value ? labels[value] : "全部状态"}</Link>)}</div>
    <div className="flex flex-wrap items-center gap-2">{([["", "全部作品"], ["public", "已公开到广场"], ["featured", "已精选（可被搜索收录）"]] as const).map(([value, label]) => <Link key={value} href={link({ type, status, scope: value })} className={`rounded-lg px-3 py-2 text-xs ${(scope ?? "") === value ? "bg-muted font-semibold" : "text-muted-foreground"}`}>{label}</Link>)}<span className="text-xs text-muted-foreground">只有作者公开到广场的作品才能精选；精选后 /v 作品页放开索引并进入 sitemap-creations.xml。</span></div>
    <div className="overflow-x-auto rounded-2xl border border-border bg-card"><table className="w-full text-left text-sm"><thead className="text-muted-foreground"><tr>{["类型", "提示词", "模型", "状态", "用户", "积分", "时间", "作品页"].map(label => <th key={label} className="px-4 py-3">{label}</th>)}</tr></thead><tbody>{rows.map(row => <tr key={row.uuid} className="border-t border-border"><td className="whitespace-nowrap px-4 py-4">{labels[row.type] ?? row.type}</td><td className="min-w-64 max-w-lg px-4 py-4"><span className="line-clamp-2" title={row.prompt}>{row.prompt}</span></td><td className="whitespace-nowrap px-4 py-4">{row.model}</td><td className="whitespace-nowrap px-4 py-4">{labels[row.status] ?? row.status}</td><td className="px-4 py-4 text-muted-foreground">{row.email || "未知用户"}</td><td className="px-4 py-4">{row.credits}</td><td className="whitespace-nowrap px-4 py-4 text-muted-foreground">{row.createdAt.toLocaleString("zh-CN")}</td><td className="whitespace-nowrap px-4 py-4">{row.visibility === "public" && row.status === "COMPLETED" ? <div className="flex items-center gap-2"><a href={localizedHref(locale, creationPath(row.uuid))} target="_blank" rel="noreferrer" className="text-xs underline">打开</a><form action={setCreationFeatured}><input type="hidden" name="uuid" value={row.uuid} /><input type="hidden" name="featured" value={row.featuredAt ? "0" : "1"} /><button type="submit" className={`rounded-md px-2 py-1 text-xs ${row.featuredAt ? "bg-primary text-primary-foreground" : "border border-border"}`}>{row.featuredAt ? "已精选 · 取消" : "设为精选"}</button></form></div> : <span className="text-xs text-muted-foreground">未公开</span>}</td></tr>)}</tbody></table>{rows.length === 0 && <p className="px-5 py-8 text-center text-sm text-muted-foreground">暂无生成记录</p>}</div>
    <div className="flex items-center justify-between text-sm"><span>第 {page} / {Math.max(1, Math.ceil(total / 20))} 页</span><div className="flex gap-3">{page > 1 && <Link href={link({ type, status, page: page - 1 })} className="rounded-lg border border-border px-3 py-2">上一页</Link>}{page * 20 < total && <Link href={link({ type, status, page: page + 1 })} className="rounded-lg border border-border px-3 py-2">下一页</Link>}</div></div>
  </div>;
}
