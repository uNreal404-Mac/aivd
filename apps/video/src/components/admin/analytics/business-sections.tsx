import type { getBusinessAnalytics } from "@/lib/admin/business-analytics";

type Data = Awaited<ReturnType<typeof getBusinessAnalytics>>;

const money = (cents: number, currency = "USD") =>
  `${currency === "USD" ? "$" : `${currency} `}${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const usd = (value: number) => money(Math.round(value * 100));
const pct = (a: number, b: number) => b > 0 ? `${(a / b * 100).toFixed(1)}%` : "—";
const n = (value: number) => value.toLocaleString();

function Card({ label, value, note }: { label: string; value: string; note?: string }) {
  return <div className="rounded-2xl border border-border bg-card p-5"><span className="text-sm text-muted-foreground">{label}</span><strong className="mt-3 block text-3xl">{value}</strong>{note ? <small className="mt-1 block text-xs text-muted-foreground">{note}</small> : null}</div>;
}

function List({ title, rows, empty = "暂无数据" }: { title: string; rows: [string, string][]; empty?: string }) {
  return <section className="rounded-2xl border border-border bg-card p-5"><h2 className="mb-4 font-semibold">{title}</h2>{rows.length ? rows.map(([name, value]) => <div key={name} className="flex justify-between gap-3 border-b border-border py-2 text-sm"><span className="truncate">{name}</span><strong className="shrink-0">{value}</strong></div>) : <p className="text-sm text-muted-foreground">{empty}</p>}</section>;
}

export function RevenueSection({ data }: { data: Data }) {
  const { revenue: r, credits: c } = data;
  const grossCents = r.netCents - Math.round(c.costUsd * 100);
  const cards = [
    { label: "收入", value: money(r.revenueCents, r.currency), note: `${n(r.orders)} 笔订单 · ${n(r.payers)} 位付费用户` },
    { label: "退款", value: money(r.refundedCents, r.currency), note: `${n(r.refundCount)} 笔退款或拒付` },
    { label: "净收入", value: money(r.netCents, r.currency) },
    { label: "客单价", value: money(r.averageOrderCents, r.currency) },
    { label: "首购 / 复购订单", value: `${n(r.firstOrders)} / ${n(r.repeatOrders)}`, note: `复购用户 ${n(r.repeatPayers)}，占付费用户 ${pct(r.repeatPayers, r.payers)}` },
    { label: "生成成本（KIE 标价）", value: usd(c.costUsd), note: `${n(c.completedJobs)} 个成功任务` },
    { label: "毛利（净收入 − 生成成本）", value: money(grossCents, r.currency), note: r.netCents > 0 ? `毛利率 ${pct(grossCents, r.netCents)}` : undefined },
  ];
  const notes = [
    r.estimatedOrders ? `${r.estimatedOrders} 笔订单是这次改动之前的老订单，金额按价目表估算，用过首月优惠的会偏高。` : "",
    r.unpricedOrders ? `${r.unpricedOrders} 笔订单对不上套餐，没计入金额。` : "",
    r.otherCurrencyOrders ? `${r.otherCurrencyOrders} 笔订单是其他币种，没计入上面的合计。` : "",
    r.refundCount > 0 && r.refundedCents === 0 ? "退款金额从这次改动之后开始记录，之前的退款只计笔数。" : "",
  ].filter(Boolean);
  return <section className="space-y-5">
    <div><h2 className="text-xl font-bold">收入与成本</h2><p className="mt-1 text-sm text-muted-foreground">收入按 Stripe 实收金额；生成成本按每个成功任务的参数和 KIE 标价计算，不是 KIE 账单，失败的任务不计成本。</p></div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{cards.map(card => <Card key={card.label} {...card} />)}</div>
    {notes.length ? <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">{notes.map(note => <li key={note}>{note}</li>)}</ul> : null}
    <div className="grid gap-5 xl:grid-cols-3">
      <List title="套餐分布" rows={r.byProduct.map(p => [p.label, `${n(p.orders)} 笔 · ${money(p.cents, r.currency)}`])} empty="这段时间没有付费订单" />
      <List title="积分发放" rows={[["购买和订阅", n(c.granted.purchased)], ["注册赠送", n(c.granted.signupGift)], ["手动调整和首购赠送", n(c.granted.adjust)]]} />
      <List title="积分去向" rows={[["生成消耗", n(c.consumed)], [`失败退还（${n(c.releasedJobs)} 个任务）`, n(c.releasedCredits)], ["退款收回", n(c.revokedByRefund)], ["过期", n(c.expired)], [`免扣积分的生成（超级账号）`, `${n(c.freeJobs)} 个 · 成本 ${usd(c.freeCostUsd)}`]]} />
    </div>
    <section className="overflow-x-auto rounded-2xl border border-border bg-card p-5">
      <h2 className="font-semibold">按模型的成本和毛利</h2>
      <p className="mt-1 text-xs text-muted-foreground">积分收入 = 消耗积分 × 每积分实收 {usd(r.usdPerCredit)}{r.usdPerCreditFromSales ? "（全部付费订单的收入 ÷ 售出积分）" : "（还没有付费订单，按积分标价）"}。注册赠送的积分也按这个价算，所以积分收入偏乐观。</p>
      <table className="mt-4 w-full min-w-[40rem] text-sm"><thead><tr className="border-b border-border text-left text-muted-foreground"><th className="py-2 font-normal">模型</th><th className="font-normal">成功任务</th><th className="font-normal">消耗积分</th><th className="font-normal">KIE 成本</th><th className="font-normal">积分收入</th><th className="font-normal">毛利</th></tr></thead>
        <tbody>{c.byModel.length ? c.byModel.map(m => <tr key={m.label} className="border-b border-border"><td className="py-2">{m.label}{m.freeJobs ? <small className="ml-1 text-muted-foreground">含 {m.freeJobs} 个免费</small> : null}{m.unpriced ? <small className="ml-1 text-amber-500">{m.unpriced} 个无标价</small> : null}</td><td>{n(m.jobs)}</td><td>{n(m.credits)}</td><td>{usd(m.costUsd)}</td><td>{usd(m.valueUsd)}</td><td className={m.marginUsd < 0 ? "text-destructive" : ""}>{usd(m.marginUsd)}{m.valueUsd > 0 ? <small className="ml-1 text-muted-foreground">{pct(m.marginUsd, m.valueUsd)}</small> : null}</td></tr>) : <tr><td colSpan={6} className="py-3 text-muted-foreground">这段时间没有成功的生成</td></tr>}</tbody>
      </table>
      {c.truncated ? <p className="mt-2 text-xs text-amber-500">任务太多，只统计了前 20000 个，请缩短时间范围。</p> : null}
    </section>
  </section>;
}

export function ChannelSection({ data }: { data: Data }) {
  const ch = data.channels;
  return <section className="space-y-5">
    <div><h2 className="text-xl font-bold">来源渠道</h2><p className="mt-1 text-sm text-muted-foreground">每次访问按来源网站和 UTM/ref 参数归到一个渠道。注册和付费按账号第一次访问的渠道算：注册 {n(ch.signupTotal)} 人中有 {n(ch.linkedSignups)} 人关联到了访问记录。这次改动之前的访问没有来源网站，会显示为「未识别」。</p></div>
    <section className="overflow-x-auto rounded-2xl border border-border bg-card p-5">
      <table className="w-full min-w-[36rem] text-sm"><thead><tr className="border-b border-border text-left text-muted-foreground"><th className="py-2 font-normal">渠道</th><th className="font-normal">访问次数</th><th className="font-normal">访客</th><th className="font-normal">注册</th><th className="font-normal">付费用户</th><th className="font-normal">收入</th></tr></thead>
        <tbody>{ch.channels.length ? ch.channels.map(row => <tr key={row.label} className="border-b border-border"><td className="py-2">{row.label}</td><td>{n(row.sessions)}</td><td>{n(row.visitors)}</td><td>{n(row.signups)}</td><td>{n(row.payers)}</td><td>{money(row.cents)}</td></tr>) : <tr><td colSpan={6} className="py-3 text-muted-foreground">暂无数据</td></tr>}</tbody>
      </table>
    </section>
    <div className="grid gap-5 xl:grid-cols-3">
      <List title="来源网站" rows={ch.referrers.map(r => [r.label, n(r.total)])} empty="还没有从其他网站来的访问" />
      <List title="落地页" rows={ch.landings.map(r => [r.label, n(r.total)])} />
      <List title="注册方式" rows={ch.signupMethods.map(r => [r.label, n(r.total)])} />
    </div>
  </section>;
}
