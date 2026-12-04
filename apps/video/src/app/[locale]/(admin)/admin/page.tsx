import { db } from "@/db";
import { creativeWorkflows, mediaAssets, users, videos } from "@/db/schema";
import { and, count, desc, eq, gte, sum } from "drizzle-orm";
import Link from "next/link";
import { localizedHref } from "@/lib/locale-path";
import { getProviderApiKey } from "@/ai/provider-config";
import { getSandbaseBalance, getSandbaseSpend, getSandbaseTaskCost, type SandbaseSpendRange } from "@/ai/providers/sandbase";
import { CREDIT_PACKAGES } from "@/config/pricing-user";

export const dynamic = "force-dynamic";

const mediaLabels: Record<string, string> = { video: "视频", image: "图片", audio: "音频" };
/** The lowest price a credit sells for (the biggest pack), so the revenue estimate never flatters. */
const CREDIT_USD = Math.min(...CREDIT_PACKAGES.filter(pack => pack.enabled).map(pack => pack.priceUsd / pack.credits));
const money = (value: number | null | undefined, digits = 2) => value === null || value === undefined ? "—" : `$${value.toFixed(digits)}`;
const SPEND_WINDOWS: Array<[SandbaseSpendRange, string, number]> = [["24h", "近 24 小时", 1], ["7d", "近 7 天", 7], ["30d", "近 30 天", 30]];
const statusLabels: Record<string, string> = { PENDING: "等待中", GENERATING: "生成中", UPLOADING: "上传中", COMPLETED: "已完成", FAILED: "失败" };

function rowCost(cost: { cost: number; settled: boolean } | null, provider: string | null) {
  if (cost) return `${money(cost.cost, 3)}${cost.settled ? "" : "（预估）"}`;
  return provider === "sandbase" ? "—" : `${provider ?? "未知"}（不读）`;
}

export default async function AdminDashboardPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const [userCount, creationCounts, canvasCount, assetCount, recent] = await Promise.all([
    db.select({ total: count() }).from(users),
    db.select({ type: videos.mediaType, total: count() }).from(videos).where(eq(videos.isDeleted, false)).groupBy(videos.mediaType),
    db.select({ total: count() }).from(creativeWorkflows),
    db.select({ total: count() }).from(mediaAssets),
    db.select({ uuid: videos.uuid, type: videos.mediaType, status: videos.status, model: videos.model, createdAt: videos.createdAt, credits: videos.creditsUsed, provider: videos.provider, taskId: videos.externalTaskId })
      .from(videos).where(eq(videos.isDeleted, false)).orderBy(desc(videos.createdAt)).limit(8),
  ]);
  // Upstream money, read live from SandBase with the site's own key; only admins reach this page.
  const apiKey = getProviderApiKey("sandbase");
  const now = Date.now();
  const [balance, spends, charged, rowCosts] = await Promise.all([
    apiKey ? getSandbaseBalance(apiKey) : null,
    Promise.all(SPEND_WINDOWS.map(([range]) => apiKey ? getSandbaseSpend(apiKey, range) : null)),
    Promise.all(SPEND_WINDOWS.map(([, , days]) => db.select({ credits: sum(videos.creditsUsed) }).from(videos)
      .where(and(eq(videos.status, "COMPLETED"), gte(videos.createdAt, new Date(now - days * 86_400_000)))))),
    Promise.all(recent.map(row => apiKey && row.provider === "sandbase" && row.taskId ? getSandbaseTaskCost(row.taskId, apiKey) : null)),
  ]);
  const spendRows = SPEND_WINDOWS.map(([, label], index) => {
    const spend = spends[index];
    const credits = Number(charged[index][0]?.credits ?? 0);
    const revenue = credits * CREDIT_USD;
    return { label, spend, credits, revenue, margin: spend?.complete && revenue > 0 ? (revenue - spend.total) / revenue : null };
  });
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
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="font-semibold">上游费用和余额（SandBase）</h2><span className="text-xs text-muted-foreground">实时读取 SandBase 账户；积分按最大积分包单价 {money(CREDIT_USD, 4)}/积分折算成收入，是保守估算</span></div>
      {!apiKey ? <p className="mt-4 text-sm text-muted-foreground">没有配置 SANDBASE_API_KEY，读不到上游数据。</p> : <>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-border bg-background p-4"><span className="text-sm text-muted-foreground">上游余额</span><strong className={`mt-2 block text-3xl ${balance && balance.alertThreshold !== null && balance.balance <= balance.alertThreshold ? "text-destructive" : ""}`}>{balance ? money(balance.balance) : "读取失败"}</strong>{balance && balance.alertThreshold !== null && <span className="mt-1 block text-xs text-muted-foreground">低于 {money(balance.alertThreshold)} 会提醒</span>}</div>
          {spendRows.map(row => <div key={row.label} className="rounded-xl border border-border bg-background p-4"><span className="text-sm text-muted-foreground">{row.label}上游花费</span><strong className="mt-2 block text-3xl">{row.spend ? money(row.spend.total) : "读取失败"}</strong><span className="mt-1 block text-xs text-muted-foreground">{row.spend ? `${row.spend.runs} 次调用${row.spend.complete ? "" : "（只统计了最近 200 次，实际更多）"} · ` : ""}用户扣 {row.credits.toLocaleString()} 积分 ≈ {money(row.revenue)}{row.margin !== null ? ` · 毛利 ${(row.margin * 100).toFixed(0)}%` : ""}</span></div>)}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">上游花费包括 SandBase 账户下所有调用（含团队测试和超级账号）；超级账号生成不扣积分，所以毛利会偏低。实际收款以 Stripe 页为准。</p>
      </>}
    </section>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{cards.map(card => <Link key={card.label} href={localizedHref(locale, card.href)} className="rounded-2xl border border-border bg-card p-5 transition-colors hover:bg-muted"><span className="text-sm text-muted-foreground">{card.label}</span><strong className="mt-3 block text-3xl">{card.value.toLocaleString()}</strong></Link>)}</div>
    <section className="rounded-2xl border border-border bg-card"><div className="flex items-center justify-between border-b border-border px-5 py-4"><h2 className="font-semibold">最近生成</h2><Link href={localizedHref(locale, "/admin/creations")} className="text-sm text-primary hover:underline">查看全部</Link></div><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="text-muted-foreground"><tr><th className="px-5 py-3">类型</th><th className="px-5 py-3">模型</th><th className="px-5 py-3">状态</th><th className="px-5 py-3">用户扣积分</th><th className="px-5 py-3">上游成本</th><th className="px-5 py-3">创建时间</th></tr></thead><tbody>{recent.map((row, index) => <tr key={row.uuid} className="border-t border-border"><td className="px-5 py-3">{mediaLabels[row.type] ?? row.type}</td><td className="px-5 py-3">{row.model}</td><td className="px-5 py-3">{statusLabels[row.status] ?? row.status}</td><td className="px-5 py-3">{row.credits}</td><td className="px-5 py-3">{rowCost(rowCosts[index], row.provider)}</td><td className="px-5 py-3 text-muted-foreground">{row.createdAt.toLocaleString("zh-CN")}</td></tr>)}</tbody></table>{recent.length === 0 && <p className="px-5 py-8 text-center text-sm text-muted-foreground">暂无生成记录</p>}</div></section>
  </div>;
}
