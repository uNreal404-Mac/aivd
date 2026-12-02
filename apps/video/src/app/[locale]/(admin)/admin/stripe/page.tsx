import Link from "next/link";
import { localizedHref } from "@/lib/locale-path";
import { getStripeAdminPage, stripeAdminConfigured, stripeSections, type StripeSection } from "@/lib/admin/stripe";

export const dynamic = "force-dynamic";

export default async function AdminStripePage({ params, searchParams }: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ section?: string; cursor?: string }>;
}) {
  const { locale } = await params;
  const query = await searchParams;
  const section = stripeSections.find(item => item.id === query.section)?.id ?? "payments";
  const cursor = query.cursor && /^[a-zA-Z0-9_]{1,100}$/.test(query.cursor) ? query.cursor : undefined;
  const configured = stripeAdminConfigured();
  let page: Awaited<ReturnType<typeof getStripeAdminPage>> | null = null;
  let failed = false;
  if (configured) {
    try {
      page = await getStripeAdminPage(section, cursor);
    } catch (error) {
      console.error("Stripe admin read failed", error instanceof Error ? error.name : "unknown");
      failed = true;
    }
  }
  const href = (target: StripeSection, nextCursor?: string) => localizedHref(locale, `/admin/stripe?section=${target}${nextCursor ? `&cursor=${encodeURIComponent(nextCursor)}` : ""}`);

  return <div className="space-y-6">
    <div><h1 className="text-3xl font-bold">Stripe</h1><p className="mt-2 text-sm text-muted-foreground">直接读取 Stripe 账户记录 · 只读视图 · 每页最多 25 条</p></div>
    <nav aria-label="Stripe 数据分类" className="flex flex-wrap gap-2">{stripeSections.map(item => <Link key={item.id} href={href(item.id)} className={`rounded-lg px-4 py-2 text-sm ${section === item.id ? "bg-primary text-primary-foreground" : "border border-border bg-card hover:bg-muted"}`}>{item.label}</Link>)}</nav>
    {!configured && <div className="rounded-2xl border border-border bg-card p-6 text-sm">当前 Worker 未配置 STRIPE_ADMIN_READ_KEY。</div>}
    {failed && <div className="rounded-2xl border border-border bg-card p-6 text-sm">暂时无法读取 Stripe 数据。请检查密钥、账户及该数据类别的读取权限。</div>}
    {page && <section className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-5 py-4"><h2 className="font-semibold">{stripeSections.find(item => item.id === section)?.label}记录</h2><span className="text-xs text-muted-foreground">当前页 {page.rows.length} 条</span></div>
      <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-muted/40 text-muted-foreground"><tr>{page.columns.map(label => <th key={label} className="whitespace-nowrap px-5 py-3 font-medium">{label}</th>)}<th className="px-5 py-3 font-medium">详情</th></tr></thead><tbody>{page.rows.map(row => <tr key={row.id} className="border-t border-border">{row.cells.map((cell, index) => <td key={index} className="max-w-64 truncate whitespace-nowrap px-5 py-3" title={cell}>{cell}</td>)}<td className="whitespace-nowrap px-5 py-3"><a className="text-primary hover:underline" href={row.url} target="_blank" rel="noopener noreferrer">在 Stripe 查看</a></td></tr>)}</tbody></table>{page.rows.length === 0 && <p className="px-5 py-8 text-center text-sm text-muted-foreground">暂无记录</p>}</div>
      {(cursor || page.nextCursor) && <div className="flex justify-between border-t border-border px-5 py-4 text-sm">{cursor ? <Link className="text-primary hover:underline" href={href(section)}>返回第一页</Link> : <span />}{page.nextCursor ? <Link className="text-primary hover:underline" href={href(section, page.nextCursor)}>下一页 →</Link> : null}</div>}
    </section>}
    <p className="text-xs text-muted-foreground">金额按交易币种展示；不同币种未合并统计。此页面不提供付款、退款或订阅修改操作。</p>
  </div>;
}
