import Link from "next/link";
import { getAdminAnalytics } from "@/lib/admin/analytics";
import { AnalyticsVisuals } from "@/components/admin/analytics/analytics-visuals";
import { ChannelSection, RevenueSection } from "@/components/admin/analytics/business-sections";
import { getBusinessAnalytics } from "@/lib/admin/business-analytics";
import { localizedHref } from "@/lib/locale-path";

const ranges = [7, 30, 90, 0] as const;
const pct = (a: number, b: number) => b > 0 ? `${(a / b * 100).toFixed(1)}%` : "—";

export default async function AdminAnalyticsPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ range?: string }> }) {
  const { locale } = await params;
  const query = await searchParams;
  const days = ranges.find(value => String(value) === query.range) ?? 30;
  const [data, business] = await Promise.all([getAdminAnalytics(days), getBusinessAnalytics(days)]);
  const stages = [
    { name: "访问用户", value: data.visitors }, { name: "注册用户", value: data.signups },
    { name: "注册后提交生成", value: data.registrantsGenerated }, { name: "注册后成功生成", value: data.registrantsSuccessful },
    { name: "生成后付费", value: data.registrantsPaidAfterSuccess },
  ];
  const cards = [
    { label: "页面浏览", value: data.pageViews.toLocaleString() },
    { label: "访客", value: data.visitors.toLocaleString() },
    { label: "访问 → 注册", value: pct(data.signups, data.visitors) },
    { label: "注册 → 提交生成", value: pct(data.registrantsGenerated, data.signups) },
    { label: "生成任务成功率", value: pct(data.successfulJobs, data.generationJobs) },
    { label: "发起支付 → 付费", value: pct(data.checkoutConverted, data.checkoutUsers) },
  ];
  return <div className="space-y-7">
    <div><h1 className="text-3xl font-bold">埋点与转化分析</h1><p className="mt-2 text-sm text-muted-foreground">访问与点击来自事件埋点；注册、生成和支付来自业务数据库的确认记录。</p></div>
    <nav className="flex gap-2">{ranges.map(value => <Link key={value} href={localizedHref(locale, `/admin/analytics?range=${value}`)} className={`rounded-lg px-4 py-2 text-sm ${days === value ? "bg-primary text-primary-foreground" : "border border-border bg-card"}`}>{value ? `近 ${value} 天` : "全部"}</Link>)}</nav>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{cards.map(card => <div key={card.label} className="rounded-2xl border border-border bg-card p-5"><span className="text-sm text-muted-foreground">{card.label}</span><strong className="mt-3 block text-3xl">{card.value}</strong></div>)}</div>
    <section className="rounded-2xl border border-border bg-card p-5"><h2 className="font-semibold">访问到付费流程</h2><p className="mt-1 text-xs text-muted-foreground">注册后的阶段使用同一批新用户统计；访客到注册仅为同期比率；按渠道的注册和付费见下方「来源渠道」。</p><div className="mt-5 space-y-4">{stages.map((stage, index) => <div key={stage.name} className="grid grid-cols-[9rem_1fr_6rem] items-center gap-3 text-sm"><span>{stage.name}</span><div className="h-6 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-cyan-400" style={{ width: `${stages[0].value ? Math.min(100, stage.value / stages[0].value * 100) : 0}%`, minWidth: stage.value ? 4 : 0 }} /></div><span className="text-right">{stage.value.toLocaleString()}{index ? <small className="ml-1 text-muted-foreground">{pct(stage.value, stages[index - 1].value)}</small> : null}</span></div>)}</div></section>
    <AnalyticsVisuals daily={data.daily} models={data.byModel} />
    <div className="grid gap-5 xl:grid-cols-3"><section className="rounded-2xl border border-border bg-card p-5"><h2 className="mb-4 font-semibold">生成类型与成功率</h2>{data.byMedia.map(row => <div key={row.label} className="flex justify-between border-b border-border py-2 text-sm"><span>{({ video: "视频", image: "图片", audio: "音频" } as Record<string, string>)[row.label] ?? row.label}</span><strong>{row.total} · {pct(Number(row.completed), row.total)}</strong></div>)}</section><section className="rounded-2xl border border-border bg-card p-5"><h2 className="mb-4 font-semibold">关键动作</h2>{[["打开生成器", data.generatorOpens], ["查看定价", data.pricingViews], ["下载点击", data.downloads], ["新建画布", data.canvases], ["发起支付的用户", data.checkoutUsers]].map(([name, value]) => <div key={name} className="flex justify-between border-b border-border py-2 text-sm"><span>{name}</span><strong>{value}</strong></div>)}</section><section className="rounded-2xl border border-border bg-card p-5"><h2 className="mb-4 font-semibold">UTM 来源</h2>{data.sources.map(row => <div key={row.label} className="flex justify-between border-b border-border py-2 text-sm"><span className="truncate">{row.label}</span><strong>{row.total}</strong></div>)}</section></div>
    <RevenueSection data={business} />
    <ChannelSection data={business} />
    <p className="text-xs text-muted-foreground">埋点从启用之日开始累积；历史访问与下载无法补录。浏览器屏蔽脚本时访问量可能偏低，生成和支付仍以服务端数据为准。</p>
  </div>;
}
