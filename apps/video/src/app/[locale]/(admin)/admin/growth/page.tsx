import Link from "next/link";
import { getGrowthData } from "@/lib/admin/growth";
import { getSearchConsoleData, type SearchRow } from "@/lib/admin/search-console";
import { localizedHref } from "@/lib/locale-path";
import { countryName } from "@/lib/visitor-country";

export const dynamic = "force-dynamic";

const ranges = [7, 14, 30, 90] as const;
const sections = [
  ["insights", "现在的问题"], ["users", "用户增长"], ["channels", "渠道来源"], ["dropoff", "流失在哪一步"], ["backlinks", "外链带来的人"], ["visitors", "最近访客"], ["search", "Google 搜索表现"], ["geo", "曝光：爬虫和 AI 引流"], ["daily", "每日漏斗"], ["quality", "访客质量"], ["funnel", "访问阶段"],
  ["sources", "流量来源"], ["landing", "落地页"], ["pages", "页面浏览"],
  ["attribution", "注册与付费归因"], ["geography", "设备与国家"], ["journeys", "搜索与 AI 访客路径"],
] as const;

function Table({ columns, rows, empty = "暂无记录" }: { columns: string[]; rows: Array<Array<string | number>>; empty?: string }) {
  return <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="text-muted-foreground"><tr>{columns.map(column => <th key={column} className="whitespace-nowrap border-b border-border px-3 py-3 font-medium">{column}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={index} className="border-b border-border/70">{row.map((cell, cellIndex) => <td key={cellIndex} className="max-w-[30rem] px-3 py-3 align-top break-words">{cell}</td>)}</tr>)}</tbody></table>{rows.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">{empty}</p>}</div>;
}

const pct = (value: number) => `${(value * 100).toFixed(1)}%`;
const searchCells = (row: SearchRow): Array<string | number> => [row.key, row.impressions, row.clicks, pct(row.ctr), row.position];

function Panel({ id, title, note, children }: { id: string; title: string; note?: string; children: React.ReactNode }) {
  return <section id={id} className="scroll-mt-24 rounded-2xl border border-border bg-card p-5"><h2 className="text-lg font-semibold">{title}</h2>{note && <p className="mt-1 text-xs text-muted-foreground">{note}</p>}<div className="mt-4">{children}</div></section>;
}

export default async function AdminGrowthPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ range?: string }> }) {
  const { locale } = await params;
  const query = await searchParams;
  const days = ranges.find(value => String(value) === query.range) ?? 14;
  const [data, search] = await Promise.all([getGrowthData(days), getSearchConsoleData(Math.max(days, 7))]);
  const cards = [
    ["访客日去重合计", data.totals.visitors], ["注册用户", data.totals.signups],
    ["主动预览", data.totals.previews], ["发起支付", data.totals.checkouts],
    ["确认付费订单", data.totals.payments], ["付费视频", data.totals.paidVideos],
  ] as const;
  const ug = data.userGrowth;
  const share = (part: number, whole: number) => whole ? `${Math.round((part / whole) * 1000) / 10}%（${part}/${whole}）` : "—";
  const userCards = [
    ["今天新增用户", ug.today.toLocaleString(), `昨天 ${ug.yesterday}`],
    ["近 7 天新增", ug.last7.toLocaleString(), `前 7 天 ${ug.previous7}`],
    ["累计用户", ug.total.toLocaleString(), "不含团队自己的账号"],
    ["生成过的用户", share(ug.everGenerated, ug.total), `隔天回来再生成 ${ug.returned} 人`],
    ["付过费的用户", share(ug.everPaid, ug.total), "按确认到账的订单"],
  ] as const;
  const sourceRows = data.trafficSources.map(row => [row.label, row.visitors, row.pageviews]);
  const landingRows = data.landingPages.map(row => [row.label, row.visitors]);
  return <div className="space-y-7">
    <div className="flex flex-wrap items-start justify-between gap-4"><div><h1 className="text-3xl font-bold">增长看板</h1><p className="mt-2 text-sm text-muted-foreground">独立展示访客来源、页面路径和转化行为；所有数字来自本站数据库的实际记录，已剔除团队自己的浏览器和账号。</p></div><nav className="flex flex-wrap gap-2" aria-label="时间范围">{ranges.map(value => <Link key={value} href={localizedHref(locale, `/admin/growth?range=${value}`)} className={`rounded-lg px-3 py-2 text-sm ${days === value ? "bg-primary text-primary-foreground" : "border border-border bg-card"}`}>近 {value} 天</Link>)}</nav></div>
    <nav className="sticky top-0 z-10 rounded-2xl border border-border bg-background/95 p-4 backdrop-blur" aria-label="区块预览"><p className="mb-3 text-sm font-medium">区块预览 · 点击名称跳转</p><div className="flex flex-wrap gap-2">{sections.map(([id,label]) => <a key={id} href={`#${id}`} className="rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground hover:border-primary hover:text-primary">{label}</a>)}</div></nav>
    <Panel id="insights" title="现在的问题和建议" note="按下面的数据自动得出，最要紧的排在前面；和飞书每天早上的日报里「诊断与建议」是同一套规则。括号里是依据的数字。">{data.insights.length === 0 ? <p className="text-sm text-muted-foreground">没有发现需要处理的问题。</p> : <ul className="space-y-3">{data.insights.map(item => <li key={item.text} className="rounded-xl border border-border bg-background p-4"><p className="font-medium">{{ red: "🔴", yellow: "🟡", green: "🟢", info: "ℹ️" }[item.level]} {item.text}<span className="ml-2 text-sm font-normal text-muted-foreground">（{item.basis}）</span></p><p className="mt-1 text-sm text-muted-foreground">建议：{item.action}</p></li>)}</ul>}</Panel>
    <Panel id="users" title="用户增长" note="陌生人注册了多少、注册后有没有生成和付费。日期按北京时间；团队自己的账号不计入。「已生成」「已付费」指当天注册的用户到现在为止是否做过，不限当天。"><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{userCards.map(([label,value,hint]) => <div key={label} className="rounded-2xl border border-border bg-background p-4"><span className="text-sm text-muted-foreground">{label}</span><strong className="mt-2 block text-2xl">{value}</strong><span className="mt-1 block text-xs text-muted-foreground">{hint}</span></div>)}</div><div className="mt-5"><Table columns={["日期（北京时间）","新增用户","累计用户","访客","访客→注册","新用户已生成","新用户已付费"]} rows={ug.daily.map(row => [row.day,row.newUsers,row.totalUsers,row.visitors,share(row.newUsers,row.visitors),share(row.generated,row.newUsers),share(row.paid,row.newUsers)])} /></div></Panel>
    <Panel id="channels" title="流量从哪个渠道来，各自走到哪一步" note={`近 ${days} 天的访客按第一次来时的来源分渠道（带了 utm 参数按参数，没带按来路域名），和飞书「渠道汇总」表同一套口径。后面几列是这些访客里到目前为止走到该步骤的人数。没有访客的渠道也列出来。`}><Table columns={["渠道","访客","停留或多看了几页","看了生成器或定价","注册","生成过","付费","访客→注册","主要来源"]} rows={data.channelFunnel.map(row => [row.label,row.visitors,row.engaged,row.interested,row.registered,row.generated,row.paid,share(row.registered,row.visitors),row.topSources || "—"])} /></Panel>
    <Panel id="dropoff" title="流量流失在哪一步" note="从来到网站到付费，每一步还剩多少人、比上一步少了多少人。少得最多的那一步就是最该先改的地方。"><Table columns={["步骤","人数","占全部访客","比上一步流失"]} rows={data.dropOff.map((row, index) => [`${index + 1}. ${row.label}`,row.count,share(row.count,row.total),index ? `${row.lost} 人（${row.previous ? Math.round((row.lost / row.previous) * 100) : 0}%）` : "—"])} /></Panel>
    <Panel id="backlinks" title="外链和站外来源带来的人" note={`近 ${days} 天每个站外来源（目录站、社媒、文章、搜索、AI 搜索）实际带来的访客，以及他们有没有注册和生成。外链发出去以后，这里出现它的名字才算真的带来了人。每个站的提交状态和日期在飞书多维表格的「外链进度」表里。`}><Table columns={["来源","渠道","推广活动","访客","注册","生成过","付费","最近一次（北京时间）"]} rows={data.referrals.map(row => [row.source,row.channel,row.campaign || "—",row.visitors,row.registered,row.generated,row.paid,new Date(row.lastSeen * 1000).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour12: false })])} empty="还没有任何站外来源带来访客：目前的访客全部是直接打开网址。" /></Panel>
    <Panel id="visitors" title="最近访客" note="每个访客一行，最近活动的排在前面，最多 100 个。能看到每个人是怎么来的、看了哪些页面、走到了哪一步。已剔除团队自己。"><Table columns={["最近活动（北京时间）","渠道","来源","落地页","国家或地区","设备","走到哪一步","浏览页数","看过的页面"]} rows={data.recentVisitors.map(row => [new Date(row.lastSeen * 1000).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour12: false }),row.channelLabel,row.campaign ? `${row.source}（${row.campaign}）` : row.source,row.landing,countryName(row.country),row.device,row.stageLabel,row.pageViews,row.distinctPaths.slice(0, 10).join(" → ")])} /></Panel>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{cards.map(([label,value]) => <div key={label} className="rounded-2xl border border-border bg-card p-5"><span className="text-sm text-muted-foreground">{label}</span><strong className="mt-3 block text-3xl">{value.toLocaleString()}</strong></div>)}</div>
    <p className="text-xs text-muted-foreground">访客按每天的匿名浏览器标识去重，跨天回访会在每天各计一次。团队浏览器在打开过管理后台后即被识别，它登录过的账号、这些账号用过的其他浏览器也一并剔除，历史记录同样生效；本次共剔除 {data.internalExcluded.browsers} 个浏览器、{data.internalExcluded.users} 个账号。新设备请先登录一次后台。浏览器阻止埋点时，访问数据可能偏低。</p>
    <Panel id="daily" title="每日增长漏斗" note="以下都是实际发生次数；访客为当天去重浏览器，付费订单按业务订单号去重。日期按北京时间划分，与「数据分析」页和飞书日报一致。"><Table columns={["日期（北京时间）","访客","浏览量","注册","主动预览","发起支付","确认付费订单","付费视频"]} rows={data.daily.map(row => [row.day,row.visitors,row.pageviews,row.signups,row.previews,row.checkouts,row.payments,row.paidVideos])} /></Panel>
    <Panel id="search" title="Google 搜索表现（Search Console）" note="网站在 Google 搜索结果里被展示了多少次、被点了多少次、平均排在第几位。数据来自 Google Search Console，通常比实际晚 2 天左右；新站前几周数字很小是正常的。">{search.status === "not_configured" ? <p className="text-sm text-muted-foreground">还没有接入。需要一个只读的 Google 服务账号：把它加到 Search Console 的「用户和权限」里，再把它的密钥存成正式站的 GSC_SERVICE_ACCOUNT_JSON，这里就会自动显示。</p> : search.status === "error" ? <p className="text-sm text-destructive">读取失败：{search.message}</p> : <div className="space-y-5"><div className="grid gap-3 sm:grid-cols-4">{[["展示次数", search.totals.impressions], ["点击次数", search.totals.clicks], ["点击率", pct(search.totals.ctr)], ["平均排名", search.totals.position || "暂无"]].map(([label, value]) => <div key={label} className="rounded-xl border border-border bg-background p-4"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-semibold">{value}</p></div>)}</div><p className="text-xs text-muted-foreground">统计范围 {search.from} 到 {search.to}</p><div className="grid gap-5 xl:grid-cols-2"><div><p className="mb-2 text-sm font-medium">用户搜什么词看到我们</p><Table columns={["搜索词","展示","点击","点击率","平均排名"]} rows={search.queries.map(searchCells)} empty="Google 还没有给出搜索词（新站通常要等几天到几周）" /></div><div><p className="mb-2 text-sm font-medium">哪些页面被展示</p><Table columns={["页面","展示","点击","点击率","平均排名"]} rows={search.pages.map(row => searchCells({ ...row, key: row.key.replace(/^https?:\/\/[^/]+/, "") || "/" }))} empty="还没有页面被展示" /></div></div><div><p className="mb-2 text-sm font-medium">每天</p><Table columns={["日期","展示","点击","点击率","平均排名"]} rows={search.days.map(searchCells)} empty="这段时间还没有展示记录" /></div></div>}</Panel>
    <div id="geo" className="scroll-mt-24 grid gap-5 xl:grid-cols-2"><Panel id="geo-bots" title="曝光：搜索和 AI 爬虫抓取" note="Google 搜索的展示和点击次数看上面的「Google 搜索表现」；下面是爬虫来抓了多少次，抓得多才有机会被展示。由 Cloudflare Worker 零延迟记录 Googlebot / Bingbot / GPTBot / OAI-SearchBot / ChatGPT-User / PerplexityBot / ClaudeBot 对页面与 llms.txt / sitemap.xml 的抓取。冒充爬虫的扫描请求（如 /.env、.php）和来源网络不符的 Googlebot / Bingbot 已剔除。"><Table columns={["爬虫","抓取次数","覆盖路径数","最近抓取（北京时间）"]} rows={data.botCrawls.map(row => [row.bot, row.hits, row.uniquePaths, new Date(row.lastSeen * 1000).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour12: false })])} empty="切正式域开放收录后将自动显示爬虫抓取记录" /></Panel><Panel id="geo-ai-referrals" title="AI 搜索引流（GEO）" note="自动归因来自 ChatGPT / Perplexity / Claude / Gemini / Copilot / Grok / DeepSeek / Kimi 的外部点击。"><Table columns={["AI 平台","独立访客","浏览量"]} rows={data.aiSources.map(row => [row.label, row.visitors, row.pageviews])} empty="暂无 AI 搜索引流记录" /></Panel></div>
    <Panel id="quality" title="按首次来源查看访客质量" note="疑似突发访问指首次观测分钟内有至少 6 个新访客，并不等同于已确认机器人；15 秒停留和主动预览从本次埋点上线后起记录。"><Table columns={["首次来源","访客","疑似突发访问","浏览至少两页","停留至少15秒","进入生成器","看过登录页","到达创作区"]} rows={data.quality.map(row => [row.label,row.visitors,row.bursts,row.twoPages,row.stayed15s,row.enteredGenerator,row.sawLogin,row.reachedStudio])} /></Panel>
    <Panel id="funnel" title="访问阶段" note="各行分别统计到达该页面类型的独立访客，不要求按顺序经过前一阶段。"><Table columns={["页面类型","独立访客"]} rows={data.funnel.map(row => [row.label,row.count])} /></Panel>
    <div className="grid gap-5 xl:grid-cols-2"><Panel id="sources" title="流量来源" note="来源取首次访问时记录的 UTM 来源或站外引荐域名。"><Table columns={["来源","访客","浏览量"]} rows={sourceRows} /></Panel><Panel id="landing" title="落地页" note="取该浏览器首次记录的页面路径。"><Table columns={["路径","访客"]} rows={landingRows} /></Panel></div>
    <Panel id="pages" title="所有页面浏览" note="排除管理页；路径为实际访问记录。"><Table columns={["页面路径","独立访客","浏览量"]} rows={data.allPages.map(row => [row.label,row.visitors,row.pageviews])} /></Panel>
    <div id="attribution" className="scroll-mt-24 grid gap-5 xl:grid-cols-2"><Panel id="source-attribution" title="按首次来源统计注册与付费" note="付费用户指所选时段注册且有确认付费记录的用户；无法关联匿名浏览器的用户归入来源未知。"><Table columns={["首次来源","注册用户","付费用户"]} rows={data.sourceAttribution.map(row => [row.label,row.signups,row.paying])} /></Panel><Panel id="landing-attribution" title="按落地页统计注册与付费"><Table columns={["首次落地页","注册用户","付费用户"]} rows={data.landingAttribution.map(row => [row.label,row.signups,row.paying])} /></Panel></div>
    <div id="geography" className="scroll-mt-24 grid gap-5 xl:grid-cols-2"><Panel id="devices" title="设备类型" note="设备由访问请求的浏览器标识推断；历史记录缺失时显示未知。"><Table columns={["设备","访客"]} rows={data.devices.map(row => [row.label,row.visitors])} /></Panel><Panel id="countries" title="访问国家或地区" note="使用首次访问的 Cloudflare 地区；若首次记录缺失，则使用该浏览器之后最早记录的实际地区。采集前完全没有地区记录的访客仍显示未知。"><Table columns={["国家或地区","访客"]} rows={data.countries.map(row => [countryName(row.label),row.visitors])} /></Panel></div>
    <Panel id="journeys" title="搜索来源访客路径" note="展示最近 50 位搜索来源访客，包含并标记已识别的管理员浏览器；时间为北京时间，秒数是各页面相对本次可观测访问起点的间隔，末次浏览不等于实际离站时间。"><Table columns={["首次可见时间（北京时间）","来源","国家或地区","设备","页面数","可观测跨度","管理员浏览器","访问路径"]} rows={data.journeys.map(row => [new Date(row.landed * 1000).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour12: false }),row.source,row.country,row.device,row.pages,`${row.observedSeconds} 秒`,row.adminBrowser ? "是" : "否",row.journey])} /></Panel>
    <p className="text-xs text-muted-foreground">数据范围：近 {days} 天。来源、国家、设备、15 秒停留、主动预览等字段在采集启用前无法补录；缺失字段显示“未知”或无记录。</p>
  </div>;
}
