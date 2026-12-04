import Link from "next/link";

import { localizedHref } from "@/lib/locale-path";
import { type ModelFacts, factRows, factsVerified } from "@/lib/model-facts";
import { hasPricingPage, pricingHref } from "@/lib/model-pricing-pages";
import { landingHref } from "@/lib/model-landing";
import { subscriptionsEnabled } from "@/lib/subscriptions";
import "@/components/compare/compare.css";

/**
 * The citation-ready fact table at the top of the compare, alternative and
 * pricing pages: one column per model, price per clip and per second in
 * credits and US$, length, resolution, native sound and reference images,
 * with the date it was last verified. Server-rendered, a plain <table>.
 */
export function FactTable({
  models,
  lang,
  title,
  id = "facts",
  pricingLinks = true,
}: {
  models: ModelFacts[];
  lang: string;
  title?: string;
  id?: string;
  /** Link each model's name to its pricing page when it has one. */
  pricingLinks?: boolean;
}) {
  const zh = lang === "zh";
  const href = (path: string) => localizedHref(lang, path);
  const verified = factsVerified(zh);
  const rows = factRows(models, zh);
  const single = models.length === 1;
  return (
    <section className="help-section cmp-facts" aria-labelledby={id}>
      <h2 id={id}>{title ?? (zh ? "关键数据" : "Key facts")}</h2>
      <p className="cmp-verified">
        {zh ? "最后核对：" : "Last verified "}
        <time dateTime={verified.iso}>{verified.text}</time>
        {zh ? "，数据直接读取 aivd.ai 生成器的计费配置" : ", read from the aivd.ai generator's pricing config"}
      </p>
      <div className="cmp-scroll">
        <table className="cmp-table">
          <thead>
            <tr>
              <th scope="col" className="cmp-label">
                {zh ? "项目" : "Fact"}
              </th>
              {models.map((facts) => (
                <th key={facts.model.slug} scope="col">
                  {single ? facts.model.name : <Link href={href(pricingLinks && hasPricingPage(facts.model.slug) ? pricingHref(facts.model.slug) : landingHref(facts.model.slug))}>{facts.model.name}</Link>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                <th scope="row" className="cmp-label">
                  {row.label}
                </th>
                {row.values.map((value, index) => (
                  <td key={models[index].model.slug}>{value}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="cmp-note">
        {subscriptionsEnabled()
          ? zh
            ? "美元价格按订阅套餐的积分单价换算，从最便宜的年付套餐到最贵的月付套餐；"
            : "US$ figures use the credit price of each plan, from the largest yearly plan to the smallest monthly one; "
          : zh
            ? "美元价格按积分包的积分单价换算，从最大的积分包到最小的积分包；"
            : "US$ figures use the credit price of each credit pack, from the largest pack to the smallest; "}
        {zh ? "每秒价格是所有时长和画质里最低的“积分 ÷ 秒数”。不用订阅也能按次买积分，生成前按钮上会显示准确积分，失败自动退回。" : "price per second is the lowest credits ÷ seconds over every length and quality. No subscription is needed; the generate button shows the exact cost and failed runs are refunded."}
      </p>
    </section>
  );
}
