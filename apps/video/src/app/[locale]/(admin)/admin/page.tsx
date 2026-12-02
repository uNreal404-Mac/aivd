import { db } from "@/db";
import { creativeWorkflows, mediaAssets, users, videos } from "@/db/schema";
import { count, desc, eq } from "drizzle-orm";
import Link from "next/link";
import { localizedHref } from "@/lib/locale-path";

const mediaLabels: Record<string, string> = { video: "视频", image: "图片", audio: "音频" };
const statusLabels: Record<string, string> = { PENDING: "等待中", GENERATING: "生成中", UPLOADING: "上传中", COMPLETED: "已完成", FAILED: "失败" };

export default async function AdminDashboardPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const [userCount, creationCounts, canvasCount, assetCount, recent] = await Promise.all([
    db.select({ total: count() }).from(users),
    db.select({ type: videos.mediaType, total: count() }).from(videos).where(eq(videos.isDeleted, false)).groupBy(videos.mediaType),
    db.select({ total: count() }).from(creativeWorkflows),
    db.select({ total: count() }).from(mediaAssets),
    db.select({ uuid: videos.uuid, type: videos.mediaType, status: videos.status, model: videos.model, createdAt: videos.createdAt })
      .from(videos).where(eq(videos.isDeleted, false)).orderBy(desc(videos.createdAt)).limit(8),
  ]);
  const countFor = (type: string) => creationCounts.find(row => row.type === type)?.total ?? 0;
  const cards = [
    { label: "用户", value: userCount[0]?.total ?? 0, href: "/admin/users" },
    { label: "视频生成", value: countFor("video"), href: "/admin/creations?type=video" },
    { label: "图片生成", value: countFor("image"), href: "/admin/creations?type=image" },
    { label: "音频生成", value: countFor("audio"), href: "/admin/creations?type=audio" },
    { label: "画布", value: canvasCount[0]?.total ?? 0, href: "/admin/canvases" },
    { label: "上传素材", value: assetCount[0]?.total ?? 0, href: "/admin/analytics" },
  ];
  return <div className="space-y-8">
    <div><h1 className="text-3xl font-bold">站点概览</h1><p className="mt-2 text-sm text-muted-foreground">实时读取当前 AIVD 网站数据</p></div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{cards.map(card => <Link key={card.label} href={localizedHref(locale, card.href)} className="rounded-2xl border border-border bg-card p-5 transition-colors hover:bg-muted"><span className="text-sm text-muted-foreground">{card.label}</span><strong className="mt-3 block text-3xl">{card.value.toLocaleString()}</strong></Link>)}</div>
    <section className="rounded-2xl border border-border bg-card"><div className="flex items-center justify-between border-b border-border px-5 py-4"><h2 className="font-semibold">最近生成</h2><Link href={localizedHref(locale, "/admin/creations")} className="text-sm text-primary hover:underline">查看全部</Link></div><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="text-muted-foreground"><tr><th className="px-5 py-3">类型</th><th className="px-5 py-3">模型</th><th className="px-5 py-3">状态</th><th className="px-5 py-3">创建时间</th></tr></thead><tbody>{recent.map(row => <tr key={row.uuid} className="border-t border-border"><td className="px-5 py-3">{mediaLabels[row.type] ?? row.type}</td><td className="px-5 py-3">{row.model}</td><td className="px-5 py-3">{statusLabels[row.status] ?? row.status}</td><td className="px-5 py-3 text-muted-foreground">{row.createdAt.toLocaleString("zh-CN")}</td></tr>)}</tbody></table>{recent.length === 0 && <p className="px-5 py-8 text-center text-sm text-muted-foreground">暂无生成记录</p>}</div></section>
  </div>;
}
