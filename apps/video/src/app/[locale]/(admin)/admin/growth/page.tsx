import Link from "next/link";
import { getGrowthData, SUSPECTED_LABEL } from "@/lib/admin/growth";
import { getSearchConsoleData, type SearchRow } from "@/lib/admin/search-console";
import { localizedHref } from "@/lib/locale-path";
import { countryName } from "@/lib/visitor-country";
import { VisitorTable } from "@/components/admin/analytics/visitor-table";
import { CellBar, Chevron, DataTable, Empty, Fold, FunnelBars, IssueList, KpiGrid, Panel, Severity, Tiles, pctText, worstStep, type Kpi } from "@/components/admin/growth/console";
import { SectionNav } from "@/components/admin/growth/section-nav";
import "@/components/admin/growth/growth.css";

export const dynamic = "force-dynamic";

const ranges = [7, 14, 30, 90] as const;
/** Main sections, in reading order: what is wrong, the numbers, where people drop, where they come from, pricing, who they are. */
const PRIMARY = [["insights", "诊断"], ["overview", "核心指标"], ["dropoff", "漏斗"], ["channels", "渠道"], ["pricing-funnel", "定价归因"], ["visitors", "最近访客"]] as const;
/** Folded sections, reached from 更多数据. Anchors are the ones the page has always had. */
const MORE = [
  ["users", "用户增长"], ["conversion-events", "关键事件"], ["backlinks", "外链带来的人"], ["daily", "每日漏斗"], ["search", "Google 搜索表现"],
  ["geo", "曝光：爬虫和 AI 引流"], ["quality", "访客质量"], ["funnel", "访问阶段"], ["sources", "流量来源与落地页"], ["pages", "页面浏览"],
  ["attribution", "注册与付费归因"], ["geography", "设备与国家"], ["journeys", "搜索与 AI 访客路径"],
] as const;

const pct = (value: number) => `${(value * 100).toFixed(1)}%`;
const searchCells = (row: SearchRow): Array<string | number> => [row.key, row.impressions, row.clicks, pct(row.ctr), row.position];
const beijing = (seconds: number) => new Date(seconds * 1000).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour12: false });
const share = (part: number, whole: number) => whole ? `${Math.round((part / whole) * 1000) / 10}%（${part}/${whole}）` : "—";
const num = (n: number) => n.toLocaleString();

export default async function AdminGrowthPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ range?: string }> }) {
  const { locale } = await params;
  const query = await searchParams;
  const days = ranges.find(value => String(value) === query.range) ?? 14;
  const [data, search] = await Promise.all([getGrowthData(days), getSearchConsoleData(Math.max(days, 7))]);
  const ug = data.userGrowth;
  const pf = data.pricingFunnel;
  const cf = data.conversionFunnel;
  const period = `近 ${days} 天`;

  // ── Numbers the first screen is built from; every one is a field getGrowthData already returns.
  const total = data.channelFunnel.find(row => row.label === "合计");
  const suspected = data.channelFunnel.find(row => row.label === SUSPECTED_LABEL)?.visitors ?? 0;
  const people = data.dropOff[0]?.count ?? 0;
  const oldestFirst = [...ug.daily].reverse();
  const dailyByDay = new Map(data.daily.map(row => [row.day, row]));
  const worst = worstStep(data.dropOff);
  const worstRow = worst > 0 ? data.dropOff[worst] : null;
  // Two reading levels: the red/yellow items need a decision; green/info ones are progress and clues.
  const urgentIssues = data.insights.filter(item => item.level === "red" || item.level === "yellow");
  const top = data.insights[0];
  const otherIssues = data.insights.filter(item => item !== top && (item.level === "green" || item.level === "info"));
  // The second hero card already shows the top item in full; the list only carries the rest.
  const nextUrgent = urgentIssues.filter(item => item !== top);
  const weekDelta = ug.last7 - ug.previous7;

  const kpis: Kpi[] = [
    { label: "访客（真人）", value: num(people), unit: "人", spark: oldestFirst.map(row => row.visitors),
      hint: <>另有疑似自动或秒退 {suspected} 人 · 按天去重合计 {num(data.totals.visitors)}</>, title: "不含疑似自动程序和秒退访客，与渠道表「合计」同一口径" },
    { label: "访客→注册", value: total?.visitors ? pctText(total.registered, total.visitors) : null,
      hint: total ? <>{total.registered} / {total.visitors} 人到现在已注册</> : undefined },
    { label: "新注册用户", value: num(data.totals.signups), unit: "人", spark: oldestFirst.map(row => row.newUsers),
      delta: ug.previous7 || ug.last7 ? { text: `周环比 ${weekDelta >= 0 ? "+" : ""}${weekDelta}`, dir: weekDelta > 0 ? "up" : weekDelta < 0 ? "down" : "flat" } : undefined,
      hint: <>今天 {ug.today} · 近 7 天 {ug.last7}（前 7 天 {ug.previous7}）</> },
    { label: "开始生成", value: num(cf.generationStarted), unit: "人", hint: <>生成成功 {cf.generationSucceeded} · 失败 {cf.generationFailed}</> },
    { label: "定价页→点击购买", value: pf.pricingViewed ? pctText(pf.planClicks, pf.pricingViewed) : null,
      tone: pf.pricingViewed >= 3 && pf.planClicks === 0 ? "yellow" : undefined, hint: <>看过定价 {pf.pricingViewed} 人 · 点了套餐 {pf.planClicks} 人</> },
    { label: "被登录拦截", value: num(pf.authGates), unit: "人",
      tone: pf.authGates >= 2 && pf.checkoutStarted < pf.authGates ? "yellow" : undefined, hint: <>点购买后因未登录弹出登录框；普通登录弹窗不计入。进入结账 {pf.checkoutStarted} 人</> },
    { label: "进入 Stripe 结账", value: num(pf.checkoutStarted), unit: "人", tone: pf.checkoutErrors > 0 ? "red" : undefined,
      hint: <>取消返回 {pf.checkoutAbandoned} 人 · 结账报错 {pf.checkoutErrors} 次</> },
    { label: "确认付费订单", value: num(data.totals.payments), unit: "单", spark: oldestFirst.map(row => dailyByDay.get(row.day)?.payments ?? 0),
      hint: <>付费视频 {data.totals.paidVideos} 条 · 累计付过费 {ug.everPaid} 人</> },
  ];

  const channelMax = Math.max(1, ...data.channelFunnel.filter(row => row.label !== "合计").map(row => row.visitors));
  const productRows = data.pricingClicksByProduct.map(row => [row.productId, row.visitors, row.clicks]);
  const flow = [
    { label: "看过定价页", value: pf.pricingViewed, rate: "起点（不含疑似自动）" },
    { label: "点击套餐购买", value: pf.planClicks, rate: `占看过定价 ${pctText(pf.planClicks, pf.pricingViewed)}`, tone: pf.pricingViewed >= 3 && pf.planClicks === 0 ? "yellow" : undefined },
    { label: "未登录点购买被拦", value: pf.authGates, rate: `只算点购买后的登录框 · 占点击购买 ${pctText(pf.authGates, pf.planClicks)}`, tone: pf.authGates >= 2 && pf.checkoutStarted < pf.authGates ? "yellow" : undefined },
    { label: "进入 Stripe 结账", value: pf.checkoutStarted, rate: `占点击购买 ${pctText(pf.checkoutStarted, pf.planClicks)}`, tone: pf.checkoutErrors > 0 ? "red" : undefined },
    { label: "确认成交订单（到账）", value: pf.paid, rate: `订单数 · 占进入结账 ${pctText(pf.paid, pf.checkoutStarted)}`, tone: pf.checkoutAbandoned >= 2 && pf.paid === 0 ? "yellow" : undefined },
  ];

  const methodology = <>
    <p>所有数字来自本站数据库的实际记录。访客按每天的匿名浏览器标识去重，跨天回访会在每天各计一次。</p>
    <p>团队浏览器在打开过管理后台后即被识别，它登录过的账号、这些账号用过的其他浏览器也一并剔除，历史记录同样生效；本次共剔除 {data.internalExcluded.browsers} 个浏览器、{data.internalExcluded.users} 个账号。新设备请先登录一次后台。浏览器阻止埋点时，访问数据可能偏低。</p>
    <p>「{SUSPECTED_LABEL}」：Linux 桌面浏览器只看一两页，或直接访问只看一页不到 15 秒；注册过或在页面上做过事（选模型、点示例、点套餐等）的不算。漏斗、渠道合计、定价页人数都不含他们。</p>
    <p>诊断与建议和飞书每天早上的日报是同一套规则。日期按北京时间划分，与「数据分析」页一致。来源、国家、设备、15 秒停留、主动预览等字段在采集启用前无法补录。</p>
  </>;

  return <div className="gc-page"><div className="gc-root" data-density="comfortable">
    {/* 1. Header: what this is, how it counts, which period. */}
    <header className="gc-head">
      <div className="min-w-0">
        <h1 className="gc-title">增长看板</h1>
        <div className="gc-sub"><span>{period} · 北京时间 · 已剔除团队 {data.internalExcluded.browsers} 个浏览器、{data.internalExcluded.users} 个账号</span><span aria-hidden>·</span>
          <details className="gc-pop"><summary>口径说明</summary><div className="gc-pop-body">{methodology}</div></details></div>
      </div>
      <div className="gc-head-tools">
        <nav className="gc-seg" aria-label="时间范围">{ranges.map(value => <Link key={value} href={localizedHref(locale, `/admin/growth?range=${value}`)} aria-current={days === value ? "page" : undefined} scroll={false}>近 {value} 天</Link>)}</nav>
      </div>
    </header>

    <SectionNav primary={PRIMARY.map(([id, label]) => ({ id, label, count: id === "insights" ? urgentIssues.length : undefined }))} more={MORE.map(([id, label]) => ({ id, label }))} />

    {/* 2. Diagnosis: the verdict, today's action, and only the red/yellow items; progress and clues fold away. */}
    <Panel id="insights" title="诊断与建议" note={`由${period}的数据按固定规则得出。要处理的排在最前、直接展开；进展和线索收在最后一栏里。点开任意一条看依据和建议。`}>
      {people === 0 && data.insights.length === 0 ? <Empty>这段时间没有团队以外的访客，暂时没有可诊断的数据。</Empty> : <>
        <div className="gc-diag">
          <div className="gc-hero">
            <p className="gc-hero-q">现在转化卡在哪一步？</p>
            {worstRow ? <>
              <p className="gc-hero-a">「{data.dropOff[worst - 1].label}」→「{worstRow.label}」</p>
              <p className="gc-hero-basis">{worstRow.previous} 人里只剩 {worstRow.count} 人，这一步流失 {Math.round((worstRow.lost / worstRow.previous) * 100)}%，是全漏斗流失比例最高的一步{people < 30 ? "；人数还少，只当线索看" : ""}。</p>
              <div className="gc-mini-funnel" aria-hidden>{data.dropOff.map((step, index) => <span key={step.label} data-hot={index === worst ? "" : undefined} style={{ height: `${Math.max(4, (step.count / Math.max(people, 1)) * 100)}%` }} />)}</div>
              <a href="#dropoff" className="gc-linkbtn">看完整漏斗 →</a>
            </> : <p className="gc-hero-basis">访客还不够，算不出卡点。</p>}
          </div>
          <div className="gc-hero" data-tone={top && (top.level === "red" || top.level === "yellow") ? top.level : undefined}>
            <p className="gc-hero-q">今天先改什么？</p>
            {top ? <>
              <div className="flex items-start gap-3"><Severity level={top.level} /><p className="gc-hero-a">{top.text}</p></div>
              <p className="gc-hero-basis">依据：{top.basis}</p>
              <p className="gc-hero-action"><b>建议：</b>{top.action}</p>
            </> : <p className="gc-hero-a">没有发现需要处理的问题</p>}
          </div>
        </div>
        {nextUrgent.length > 0 && <div className="mt-4">
          <p className="gc-sublabel mt-0">其他要处理的（{nextUrgent.length} 条）</p>
          <IssueList items={nextUrgent} />
        </div>}
        {otherIssues.length > 0 && <details className="gc-more-issues" open={nextUrgent.length === 0 ? true : undefined}>
          <summary><Chevron />其余 {otherIssues.length} 条进展与线索</summary>
          <IssueList items={otherIssues} />
        </details>}
      </>}
    </Panel>

    {/* 3. KPI overview. */}
    <section id="overview" className="gc-section" aria-label="核心指标">
      <div className="mb-2 flex items-baseline justify-between gap-3"><h2 className="gc-h2">核心指标</h2><span className="gc-note">{period} · 人数按访客去重，不含疑似自动</span></div>
      <KpiGrid items={kpis} />
    </section>

    {/* 4. Funnel and channels. */}
    <Panel id="dropoff" title="流失在哪一步" note="从来到网站到付费，每一步还剩多少人、比上一步少了多少。黄框是流失比例最高的一步，最该先改。悬停柱子看完整数字。">
      {people === 0 ? <Empty>这段时间没有团队以外的访客</Empty> : <FunnelBars steps={data.dropOff} />}
    </Panel>

    <Panel id="channels" title="渠道：从哪来，走到哪一步" note={`访客按第一次来时的来源分渠道（有 utm 参数按参数，否则按来路域名），与飞书「渠道汇总」同一口径；后几列是这些访客到现在为止走到该步骤的人数。「${SUSPECTED_LABEL}」单列一行，合计不含它。`}>
      <DataTable
        columns={["渠道", { label: "访客", num: true }, { label: "停留或多看几页", num: true }, { label: "看了生成器或定价", num: true }, { label: "注册", num: true }, { label: "生成过", num: true }, { label: "付费", num: true }, { label: "访客→注册", num: true }, "主要来源"]}
        rows={data.channelFunnel.map(row => [row.label, row.label === "合计" ? row.visitors : { text: <CellBar value={row.visitors} max={channelMax} /> }, row.engaged, row.interested, row.registered, row.generated, row.paid, pctText(row.registered, row.visitors), { text: row.topSources || "—", title: row.topSources }])}
        rowProps={index => { const row = data.channelFunnel[index]; return row.label === "合计" ? { "data-total": "" } : row.label === SUSPECTED_LABEL || row.visitors === 0 ? { "data-muted": "" } : undefined; }}
        widths={["112px", "88px", "104px", "116px", "56px", "56px", "56px", "84px", ""]}
      />
    </Panel>

    {/* 5. Pricing page → payment attribution. */}
    <Panel id="pricing-funnel" title="定价页与支付归因" note="定价页浏览 → 点击购买 → 进入 Stripe 结账 → 到账订单。前四步来自埋点、按访客去重；成交按 credit_transactions 到账订单（ORDER_PAY / SUBSCRIPTION）去重计单。「未登录点购买被拦」只统计点购买后因未登录弹出的登录框，普通登录弹窗不计入。">
      <div className="gc-flow">{flow.map(step => <div key={step.label} className="gc-flow-step" data-tone={step.tone}>
        <span className="gc-flow-label">{step.label}</span><span className="gc-flow-value">{num(step.value)}</span><span className="gc-flow-rate">{step.rate}</span>
      </div>)}</div>
      <p className="gc-sublabel mt-5">哪个页面、哪个按钮带来了购买和付费</p>
      <DataTable
        columns={["页面", "按钮位置", { label: "看过该页", num: true }, { label: "点击购买", num: true }, { label: "点击次数", num: true }, { label: "进入结账", num: true }, { label: "已付费", num: true }, "点的套餐"]}
        widths={["", "120px", "76px", "76px", "76px", "76px", "64px", ""]}
        rows={data.pricingEntries.map(row => [row.path, { text: row.placement ? row.placementLabel : <span className="gc-tag" title="这些点击发生在按钮位置开始记录之前">{row.placementLabel}</span> }, row.viewers, row.visitors, row.clicks, row.checkout, { text: row.paid ? <span className="gc-tag" data-tone="good">{row.paid}</span> : "0", className: "gc-num" }, { text: row.products, title: row.products }])}
        empty={<>这段时间还没有人点购买按钮。<br />按钮位置（placement）从这次更新起开始记录，之前的点击会显示为「未标记位置」。</>}
      />
      <p className="gc-foot mt-2">人数按访客去重。「进入结账」「已付费」把点击的浏览器关联到它登录的账号，再对照 Stripe 结账记录和到账订单（credit_transactions 的 ORDER_PAY / SUBSCRIPTION）；没登录过的访客无法关联，所以只少不多。同一人点过多个按钮会在每一行各计一次。</p>
      <div className="gc-grid-2 mt-5">
        <div><p className="gc-sublabel mt-0">漏斗外的信号</p><div className="gc-side-stats mt-0">
          <span className="gc-chip">触发积分不足墙 <b>{num(pf.paywallHits)}</b> 人</span>
          <span className="gc-chip" data-tone={pf.checkoutAbandoned >= 2 && pf.paid === 0 ? "red" : undefined}>Stripe 取消返回 <b>{num(pf.checkoutAbandoned)}</b> 人</span>
          <span className="gc-chip" data-tone={pf.checkoutErrors > 0 ? "red" : undefined}>结账接口报错 <b>{num(pf.checkoutErrors)}</b> 次</span>
        </div></div>
        <div><p className="gc-sublabel mt-0">点的是哪个套餐</p><DataTable columns={["商品 ID", { label: "点击人数", num: true }, { label: "点击次数", num: true }]} rows={productRows} empty="暂无套餐点击记录（新埋点上线后自动累计）" /></div>
      </div>
    </Panel>

    {/* 6. Recent visitors: the working list. */}
    <Panel id="visitors" title="最近访客" note="每个访客一行，最近活动的在前，最多 300 个，已剔除团队自己。筛选都能多选，不勾就是全部。停留是页面之间实际看到的时间，最后一页测不到，所以只少不多。">
      <VisitorTable visitors={data.recentVisitors.map(row => ({ id: row.id, lastSeen: row.lastSeen, firstSeen: row.firstSeen, channelLabel: row.channelLabel, source: row.source, medium: row.medium, campaign: row.campaign, landing: row.landing, exitPage: row.exitPage, country: row.country, device: row.device, browser: row.browser, os: row.os, language: row.language, siteLanguage: row.siteLanguage, returning: row.returning, visitDays: row.visitDays, activeSeconds: row.activeSeconds, stageLabel: row.stageLabel, actions: row.actions, suspected: row.suspected, pageViews: row.pageViews, distinctPaths: row.distinctPaths }))} countryNames={Object.fromEntries([...new Set(data.recentVisitors.map(row => row.country))].map(code => [code, countryName(code)]))} />
    </Panel>

    {/* 7. Everything else, folded. */}
    <div className="gc-fold-group" aria-label="更多数据">
      <div className="mb-1 flex items-baseline justify-between"><h2 className="gc-h2">更多数据</h2><span className="gc-note">默认收起，点标题展开；上方「更多数据」菜单可直接跳到某一块</span></div>

      <Fold id="users" title="用户增长" hint={`今天 +${ug.today} · 近 7 天 ${ug.last7}（前 7 天 ${ug.previous7}）· 累计 ${num(ug.total)}`} note="陌生人注册了多少、注册后有没有生成和付费。团队账号不计入。「已生成」「已付费」指当天注册的用户到现在为止是否做过。「访客」只算人，不含疑似自动或秒退。">
        <Tiles items={[
          { label: "今天新增用户", value: num(ug.today), hint: `昨天 ${ug.yesterday}` }, { label: "近 7 天新增", value: num(ug.last7), hint: `前 7 天 ${ug.previous7}` },
          { label: "累计用户", value: num(ug.total), hint: "不含团队自己的账号" }, { label: "生成过的用户", value: share(ug.everGenerated, ug.total), hint: `隔天回来再生成 ${ug.returned} 人` },
          { label: "付过费的用户", value: share(ug.everPaid, ug.total), hint: "按确认到账的订单" },
        ]} />
        <div className="mt-4"><DataTable scroll columns={["日期", { label: "新增用户", num: true }, { label: "累计用户", num: true }, { label: "访客", num: true }, { label: "访客→注册", num: true }, { label: "新用户已生成", num: true }, { label: "新用户已付费", num: true }]} rows={ug.daily.map(row => [row.day, row.newUsers, row.totalUsers, row.visitors, share(row.newUsers, row.visitors), share(row.generated, row.newUsers), share(row.paid, row.newUsers)])} /></div>
      </Fold>

      <Fold id="conversion-events" title="关键转化事件" hint={`注册 ${cf.signUps} · 开始生成 ${cf.generationStarted} · 支付完成 ${cf.purchasesCompleted} · 登录失败 ${cf.authFailed}`} note="按事件去重访客，显示认证、注册、生成和支付记录。">
        <Tiles items={[["登录失败", cf.authFailed], ["注册", cf.signUps], ["开始生成", cf.generationStarted], ["生成成功", cf.generationSucceeded], ["生成失败", cf.generationFailed], ["支付完成", cf.purchasesCompleted]].map(([label, value]) => ({ label: String(label), value: num(Number(value)) }))} />
      </Fold>

      <Fold id="backlinks" title="外链和站外来源带来的人" hint={data.referrals.length ? `${data.referrals.length} 个来源 · 带来 ${data.referrals.reduce((n, r) => n + r.visitors, 0)} 人 · 注册 ${data.referrals.reduce((n, r) => n + r.registered, 0)}` : "还没有站外来源带来访客"} note="每个站外来源（目录站、社媒、文章、搜索、AI 搜索）实际带来的访客。外链发出去以后，这里出现它的名字才算真的带来了人。各站提交状态在飞书多维表格「外链进度」表。">
        <DataTable scroll columns={["来源", "渠道", "推广活动", { label: "访客", num: true }, { label: "注册", num: true }, { label: "生成过", num: true }, { label: "付费", num: true }, "最近一次（北京时间）"]} rows={data.referrals.map(row => [row.source, row.channel, row.campaign || "—", row.visitors, row.registered, row.generated, row.paid, beijing(row.lastSeen)])} empty="还没有任何站外来源带来访客：目前的访客全部是直接打开网址。" />
      </Fold>

      <Fold id="daily" title="每日增长漏斗" hint={`访客日去重合计 ${num(data.totals.visitors)} · 注册 ${data.totals.signups} · 发起支付 ${data.totals.checkouts} · 付费订单 ${data.totals.payments}`} note="实际发生次数；访客为当天去重浏览器，付费订单按业务订单号去重。日期按北京时间。">
        <Tiles items={[["访客日去重合计", data.totals.visitors], ["注册用户", data.totals.signups], ["主动预览", data.totals.previews], ["发起支付", data.totals.checkouts], ["确认付费订单", data.totals.payments], ["付费视频", data.totals.paidVideos]].map(([label, value]) => ({ label: String(label), value: num(Number(value)) }))} />
        <div className="mt-4"><DataTable scroll columns={["日期", { label: "访客", num: true }, { label: "浏览量", num: true }, { label: "注册", num: true }, { label: "主动预览", num: true }, { label: "发起支付", num: true }, { label: "确认付费订单", num: true }, { label: "付费视频", num: true }]} rows={data.daily.map(row => [row.day, row.visitors, row.pageviews, row.signups, row.previews, row.checkouts, row.payments, row.paidVideos])} /></div>
      </Fold>

      <Fold id="search" title="Google 搜索表现（Search Console）" hint={search.status === "ok" ? `展示 ${num(search.totals.impressions)} · 点击 ${num(search.totals.clicks)} · 点击率 ${pct(search.totals.ctr)}` : search.status === "error" ? "读取失败" : "还没有接入"} note="网站在 Google 搜索结果里被展示、被点击了多少次、平均排第几。数据通常晚 2 天左右；新站前几周数字很小是正常的。">
        {search.status === "not_configured" ? <Empty>还没有接入。需要一个只读的 Google 服务账号：把它加到 Search Console 的「用户和权限」里，再把它的密钥存成正式站的 GSC_SERVICE_ACCOUNT_JSON，这里就会自动显示。</Empty>
          : search.status === "error" ? <p className="text-[color:var(--du-danger)]">读取失败：{search.message}</p>
          : <div className="space-y-4">
            <Tiles items={[{ label: "展示次数", value: num(search.totals.impressions) }, { label: "点击次数", value: num(search.totals.clicks) }, { label: "点击率", value: pct(search.totals.ctr) }, { label: "平均排名", value: search.totals.position || "暂无" }]} />
            <p className="gc-foot">统计范围 {search.from} 到 {search.to}</p>
            <div className="gc-grid-2">
              <div><p className="gc-sublabel mt-0">用户搜什么词看到我们</p><DataTable scroll columns={["搜索词", { label: "展示", num: true }, { label: "点击", num: true }, { label: "点击率", num: true }, { label: "平均排名", num: true }]} rows={search.queries.map(searchCells)} empty="Google 还没有给出搜索词（新站通常要等几天到几周）" /></div>
              <div><p className="gc-sublabel mt-0">哪些页面被展示</p><DataTable scroll columns={["页面", { label: "展示", num: true }, { label: "点击", num: true }, { label: "点击率", num: true }, { label: "平均排名", num: true }]} rows={search.pages.map(row => searchCells({ ...row, key: row.key.replace(/^https?:\/\/[^/]+/, "") || "/" }))} empty="还没有页面被展示" /></div>
            </div>
            <div><p className="gc-sublabel mt-0">每天</p><DataTable scroll columns={["日期", { label: "展示", num: true }, { label: "点击", num: true }, { label: "点击率", num: true }, { label: "平均排名", num: true }]} rows={search.days.map(searchCells)} empty="这段时间还没有展示记录" /></div>
          </div>}
      </Fold>

      <Fold id="geo" title="曝光：搜索和 AI 爬虫、AI 搜索引流" hint={`爬虫抓取 ${num(data.botCrawls.reduce((n, r) => n + r.hits, 0))} 次 · AI 搜索带来 ${data.aiSources.reduce((n, r) => n + r.visitors, 0)} 人`}>
        <div className="gc-grid-2">
          <div id="geo-bots" className="gc-section"><p className="gc-sublabel mt-0">搜索和 AI 爬虫抓取</p><p className="gc-note mb-3">Cloudflare Worker 记录 Googlebot / Bingbot / GPTBot / OAI-SearchBot / ChatGPT-User / PerplexityBot / ClaudeBot 对页面与 llms.txt / sitemap.xml 的抓取；冒充爬虫的扫描请求和来源网络不符的 Googlebot / Bingbot 已剔除。</p>
            <DataTable columns={["爬虫", { label: "抓取次数", num: true }, { label: "覆盖路径数", num: true }, "最近抓取（北京时间）"]} rows={data.botCrawls.map(row => [row.bot, row.hits, row.uniquePaths, beijing(row.lastSeen)])} empty="切正式域开放收录后将自动显示爬虫抓取记录" /></div>
          <div id="geo-ai-referrals" className="gc-section"><p className="gc-sublabel mt-0">AI 搜索引流（GEO）</p><p className="gc-note mb-3">自动归因来自 ChatGPT / Perplexity / Claude / Gemini / Copilot / Grok / DeepSeek / Kimi 的外部点击。</p>
            <DataTable columns={["AI 平台", { label: "独立访客", num: true }, { label: "浏览量", num: true }]} rows={data.aiSources.map(row => [row.label, row.visitors, row.pageviews])} empty="暂无 AI 搜索引流记录" /></div>
        </div>
      </Fold>

      <Fold id="quality" title="按首次来源看访客质量" hint={`${data.quality.length} 个来源`} note="疑似突发访问指首次观测分钟内有至少 6 个新访客，不等同于已确认机器人；15 秒停留和主动预览从该埋点上线后起记录。">
        <DataTable scroll columns={["首次来源", { label: "访客", num: true }, { label: "疑似突发访问", num: true }, { label: "浏览至少两页", num: true }, { label: "停留至少15秒", num: true }, { label: "进入生成器", num: true }, { label: "看过登录页", num: true }, { label: "到达创作区", num: true }]} rows={data.quality.map(row => [row.label, row.visitors, row.bursts, row.twoPages, row.stayed15s, row.enteredGenerator, row.sawLogin, row.reachedStudio])} />
      </Fold>

      <Fold id="funnel" title="访问阶段" hint={data.funnel.map(row => `${row.label} ${row.count}`).join(" · ")} note="各行分别统计到达该页面类型的独立访客，不要求按顺序经过前一阶段。">
        <DataTable columns={["页面类型", { label: "独立访客", num: true }]} rows={data.funnel.map(row => [row.label, row.count])} />
      </Fold>

      <Fold id="sources" title="流量来源与落地页" hint={data.trafficSources.slice(0, 3).map(row => `${row.label} ${row.visitors}`).join(" · ")}>
        <div className="gc-grid-2">
          <div><p className="gc-sublabel mt-0">流量来源</p><p className="gc-note mb-3">取首次访问时记录的 UTM 来源或站外引荐域名。</p><DataTable scroll columns={["来源", { label: "访客", num: true }, { label: "浏览量", num: true }]} rows={data.trafficSources.map(row => [row.label, row.visitors, row.pageviews])} /></div>
          <div id="landing" className="gc-section"><p className="gc-sublabel mt-0">落地页</p><p className="gc-note mb-3">取该浏览器首次记录的页面路径。</p><DataTable scroll columns={["路径", { label: "访客", num: true }]} rows={data.landingPages.map(row => [row.label, row.visitors])} /></div>
        </div>
      </Fold>

      <Fold id="pages" title="所有页面浏览" hint={`${data.allPages.length} 个页面 · 浏览 ${num(data.allPages.reduce((n, r) => n + r.pageviews, 0))} 次`} note="排除管理页；路径为实际访问记录。">
        <DataTable scroll columns={["页面路径", { label: "独立访客", num: true }, { label: "浏览量", num: true }]} rows={data.allPages.map(row => [row.label, row.visitors, row.pageviews])} />
      </Fold>

      <Fold id="attribution" title="注册与付费归因" hint={`${data.sourceAttribution.reduce((n, r) => n + r.signups, 0)} 个注册 · ${data.sourceAttribution.reduce((n, r) => n + r.paying, 0)} 个付费`} note="付费用户指所选时段注册且有确认付费记录的用户；无法关联匿名浏览器的用户归入来源未知。">
        <div className="gc-grid-2">
          <div id="source-attribution" className="gc-section"><p className="gc-sublabel mt-0">按首次来源</p><DataTable scroll columns={["首次来源", { label: "注册用户", num: true }, { label: "付费用户", num: true }]} rows={data.sourceAttribution.map(row => [row.label, row.signups, row.paying])} /></div>
          <div id="landing-attribution" className="gc-section"><p className="gc-sublabel mt-0">按首次落地页</p><DataTable scroll columns={["首次落地页", { label: "注册用户", num: true }, { label: "付费用户", num: true }]} rows={data.landingAttribution.map(row => [row.label, row.signups, row.paying])} /></div>
        </div>
      </Fold>

      <Fold id="geography" title="设备与国家或地区" hint={[...data.devices.slice(0, 2), ...data.countries.slice(0, 2).map(row => ({ ...row, label: countryName(row.label) }))].map(row => `${row.label} ${row.visitors}`).join(" · ")}>
        <div className="gc-grid-2">
          <div id="devices" className="gc-section"><p className="gc-sublabel mt-0">设备类型</p><p className="gc-note mb-3">由访问请求的浏览器标识推断；历史记录缺失时显示未知。</p><DataTable columns={["设备", { label: "访客", num: true }]} rows={data.devices.map(row => [row.label, row.visitors])} /></div>
          <div id="countries" className="gc-section"><p className="gc-sublabel mt-0">访问国家或地区</p><p className="gc-note mb-3">使用首次访问的 Cloudflare 地区；首次缺失则用之后最早记录的地区。</p><DataTable scroll columns={["国家或地区", { label: "访客", num: true }]} rows={data.countries.map(row => [countryName(row.label), row.visitors])} /></div>
        </div>
      </Fold>

      <Fold id="journeys" title="搜索来源访客路径" hint={`最近 ${data.journeys.length} 位搜索来源访客`} note="最近 50 位搜索来源访客，包含并标记已识别的管理员浏览器；秒数是各页面相对本次可观测访问起点的间隔，末次浏览不等于实际离站时间。">
        <DataTable scroll columns={["首次可见（北京时间）", "来源", "国家或地区", "设备", { label: "页面数", num: true }, { label: "可观测跨度", num: true }, "管理员浏览器", { label: "访问路径", wrap: true }]} rows={data.journeys.map(row => [beijing(row.landed), row.source, row.country, row.device, row.pages, `${row.observedSeconds} 秒`, row.adminBrowser ? "是" : "否", { text: row.journey, title: row.journey, className: "gc-wrap" }])} />
      </Fold>
    </div>

    <footer className="gc-foot">数据范围：{period}。缺失字段显示「未知」或无记录。口径细节见页头「口径说明」。</footer>
  </div></div>;
}
