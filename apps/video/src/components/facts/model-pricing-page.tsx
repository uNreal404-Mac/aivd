import Link from "next/link";

import { FactTable } from "@/components/facts/fact-table";
import { localizedHref } from "@/lib/locale-path";
import { creditsUsd, factsVerified } from "@/lib/model-facts";
import { landingHref, studioHref } from "@/lib/model-landing";
import { COST_PER_SECOND_PATH, type CostPerSecondPage, type ModelPricingPage, hasPricingPage, pricingHref } from "@/lib/model-pricing-pages";
import "@/styles/legal-tokens.css";
import "@/components/help/help.css";
import "@/components/compare/compare.css";

function Faqs({ faqs, zh }: { faqs: { q: string; a: string }[]; zh: boolean }) {
  return (
    <section className="help-section" aria-labelledby="price-faq">
      <h2 id="price-faq">{zh ? "常见问题" : "Questions"}</h2>
      <div className="cmp-faq">
        {faqs.map((faq, index) => (
          <details key={faq.q} open={index === 0}>
            <summary>{faq.q}</summary>
            <p>{faq.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function Updated({ zh }: { zh: boolean }) {
  const verified = factsVerified(zh);
  return (
    <p className="help-updated">
      {zh ? "最后核对：" : "Last verified: "}
      <time dateTime={verified.iso}>{verified.text}</time>
    </p>
  );
}

/** /models/<slug>/pricing: the answer, the fact table, every length × quality, questions. */
export function ModelPricingPageView({ page, lang }: { page: ModelPricingPage; lang: string }) {
  const zh = lang === "zh";
  const href = (path: string) => localizedHref(lang, path);
  const model = page.facts.model;
  return (
    <div className="help">
      <article className="help-inner cmp-inner">
        <nav className="help-crumbs" aria-label={zh ? "面包屑" : "Breadcrumb"}>
          <Link href={href("/")}>{zh ? "首页" : "Home"}</Link>
          <span aria-hidden="true">/</span>
          <Link href={href(landingHref(model.slug))}>{model.name}</Link>
          <span aria-hidden="true">/</span>
          <span>{zh ? "价格" : "Pricing"}</span>
        </nav>
        <h1 className="help-title">{page.h1}</h1>
        <Updated zh={zh} />
        <p className="help-answer">{page.answer}</p>

        <FactTable models={[page.facts]} lang={lang} title={zh ? `${model.name} 关键数据` : `${model.name} key facts`} />

        <section className="help-section" aria-labelledby="price-grid">
          <h2 id="price-grid">{zh ? `${model.name} 每种时长和画质的价格` : `${model.name} price by length and quality`}</h2>
          <div className="cmp-scroll">
            <table className="cmp-table">
              <thead>
                <tr>
                  <th scope="col" className="cmp-label">
                    {zh ? "时长" : "Length"}
                  </th>
                  {page.grid.resolutions.map((resolution) => (
                    <th key={resolution} scope="col">
                      {resolution}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {page.grid.rows.map((row) => (
                  <tr key={row.seconds}>
                    <th scope="row" className="cmp-label">
                      {zh ? `${row.seconds} 秒` : `${row.seconds} s`}
                    </th>
                    {row.cells.map((cell, index) => (
                      <td key={page.grid.resolutions[index]}>
                        {cell ? (zh ? `${cell.credits} 积分（${cell.perSecond}/秒 · ${cell.usd}）` : `${cell.credits} credits (${cell.perSecond}/s · ${cell.usd})`) : "—"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="cmp-note">
            {page.gridNote}{" "}
            <Link className="cmp-more" href={href(COST_PER_SECOND_PATH)}>
              {zh ? "所有视频模型的每秒价格 →" : "Cost per second for every video model →"}
            </Link>
          </p>
        </section>

        <p>
          <Link className="cmp-more" href={href(studioHref(model))}>
            {zh ? `打开生成器，用 ${model.name} 生成（按钮上显示准确积分）` : `Open the generator with ${model.name} (the button shows the exact cost)`}
          </Link>
        </p>

        <Faqs faqs={page.faqs} zh={zh} />

        <aside className="help-more">
          <h2>{zh ? "相关页面" : "Related pages"}</h2>
          <ul>
            <li>
              <Link href={href(landingHref(model.slug))}>{zh ? `${model.name} 介绍和样片` : `${model.name}: overview and samples`}</Link>
            </li>
            {page.comparisons.slice(0, 3).map((item) => (
              <li key={item.slug}>
                <Link href={href(`/compare/${item.slug}`)}>{item.label}</Link>
              </li>
            ))}
            <li>
              <Link href={href("/pricing")}>{zh ? "积分包和套餐" : "Credit packs and plans"}</Link>
            </li>
          </ul>
        </aside>
      </article>
    </div>
  );
}

/** /pricing/ai-video-cost-per-second: one row per live video model. */
export function CostPerSecondPageView({ page, lang }: { page: CostPerSecondPage; lang: string }) {
  const zh = lang === "zh";
  const href = (path: string) => localizedHref(lang, path);
  const modelHref = (slug: string) => href(hasPricingPage(slug) ? pricingHref(slug) : landingHref(slug));
  return (
    <div className="help">
      <article className="help-inner cmp-inner">
        <nav className="help-crumbs" aria-label={zh ? "面包屑" : "Breadcrumb"}>
          <Link href={href("/")}>{zh ? "首页" : "Home"}</Link>
          <span aria-hidden="true">/</span>
          <Link href={href("/pricing")}>{zh ? "价格" : "Pricing"}</Link>
        </nav>
        <h1 className="help-title">{page.h1}</h1>
        <Updated zh={zh} />
        <p className="help-answer">{page.answer}</p>

        <section className="help-section" aria-labelledby="cps-table">
          <h2 id="cps-table">{zh ? "每秒和每条价格" : "Price per second and per clip"}</h2>
          <div className="cmp-scroll">
            <table className="cmp-table">
              <thead>
                <tr>
                  <th scope="col">{zh ? "模型" : "Model"}</th>
                  <th scope="col">{zh ? "每秒最低" : "Per second, from"}</th>
                  <th scope="col">{zh ? "每条最低" : "Per clip, from"}</th>
                  <th scope="col">{zh ? "时长" : "Length"}</th>
                  <th scope="col">{zh ? "最高画质" : "Top resolution"}</th>
                  <th scope="col">{zh ? "原生声音" : "Native sound"}</th>
                </tr>
              </thead>
              <tbody>
                {page.facts.map((facts) => (
                  <tr key={facts.model.slug}>
                    <th scope="row">
                      <Link href={modelHref(facts.model.slug)}>{facts.model.name}</Link>
                    </th>
                    <td>{zh ? `${facts.perSecond.credits} 积分 ≈ ${creditsUsd(facts.perSecond.credits)}` : `${facts.perSecond.credits} credits ≈ ${creditsUsd(facts.perSecond.credits)}`}</td>
                    <td>{zh ? `${facts.clip.credits} 积分（${facts.clip.seconds} 秒 · ${facts.clip.resolution}）` : `${facts.clip.credits} credits (${facts.clip.seconds}s · ${facts.clip.resolution})`}</td>
                    <td>{facts.durations[0] === facts.durations.at(-1) ? `${facts.durations[0]}${zh ? " 秒" : " s"}` : `${facts.durations[0]}–${facts.durations.at(-1)}${zh ? " 秒" : " s"}`}</td>
                    <td>{facts.resolutions.at(-1)}</td>
                    <td>{facts.sound ? (zh ? "有" : "Yes") : zh ? "无" : "No"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="cmp-note">
            {zh
              ? "美元价格按在售积分包或套餐的积分单价换算（从最便宜到最贵）；每秒价格是所有时长和画质里最低的“积分 ÷ 秒数”。数据直接读取生成器的计费配置。"
              : "US$ figures use the credit price of what is on sale, cheapest to dearest; price per second is the lowest credits ÷ seconds over every length and quality. Figures are read from the generator's pricing config."}
          </p>
        </section>

        <Faqs faqs={page.faqs} zh={zh} />

        <aside className="help-more">
          <h2>{zh ? "相关页面" : "Related pages"}</h2>
          <ul>
            <li>
              <Link href={href("/pricing")}>{zh ? "积分包和套餐" : "Credit packs and plans"}</Link>
            </li>
            <li>
              <Link href={href("/video-cost-calculator")}>{zh ? "AI 视频成本计算器" : "AI video cost calculator"}</Link>
            </li>
            <li>
              <Link href={href("/compare")}>{zh ? "模型对比" : "Model comparisons"}</Link>
            </li>
          </ul>
        </aside>
      </article>
    </div>
  );
}
