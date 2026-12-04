import Link from "next/link";

import { FactTable } from "@/components/facts/fact-table";
import { localizedHref } from "@/lib/locale-path";
import { type ModelFacts, modelFactsBySlug } from "@/lib/model-facts";
import { PLATFORM_FACTS_CHECKED, type PlatformComparePage } from "@/lib/platform-compare";
import "@/styles/legal-tokens.css";
import "@/components/help/help.css";
import "./compare.css";

/**
 * Two AI video platforms side by side, with aivd.ai as a third column: the
 * answer first, then the table, when to pick each, the questions and the
 * sources. Shares the model comparison layout.
 */
export function PlatformComparePageView({ page, lang }: { page: PlatformComparePage; lang: string }) {
  const zh = lang === "zh";
  const href = (path: string) => localizedHref(lang, path);
  const ours = ["veo-3-1", "seedance-2-5", "kling-4-0"].map(modelFactsBySlug).filter((item): item is ModelFacts => item !== null);
  return (
    <div className="help">
      <article className="help-inner cmp-inner">
        <nav className="help-crumbs" aria-label={zh ? "面包屑" : "Breadcrumb"}>
          <Link href={href("/")}>{zh ? "首页" : "Home"}</Link>
          <span aria-hidden="true">/</span>
          <Link href={href("/compare")}>{zh ? "模型对比" : "Compare"}</Link>
        </nav>
        <h1 className="help-title">{page.h1}</h1>
        <p className="help-updated">
          {zh ? "价格核对于：" : "Prices checked: "}
          <time dateTime={PLATFORM_FACTS_CHECKED}>{page.checked}</time>
        </p>
        <p className="help-answer">{page.answer}</p>

        <section className="help-section" aria-labelledby="cmp-table">
          <h2 id="cmp-table">{zh ? "价格、积分和模型对比" : "Prices, credits and models side by side"}</h2>
          <div className="cmp-scroll">
            <table className="cmp-table">
              <thead>
                <tr>
                  {page.columns.map((column, index) => (
                    <th key={column || "label"} scope="col" className={index === 0 ? "cmp-label" : undefined}>
                      {index === 3 ? <Link href={href("/pricing")}>{column}</Link> : column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {page.rows.map((row) => (
                  <tr key={row.label}>
                    <th scope="row" className="cmp-label">
                      {row.label}
                    </th>
                    {row.cells.map((cell, index) => (
                      <td key={index}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="cmp-note">
            {zh
              ? `Higgsfield 和 Runway 的数字抄自它们的官方价格页（${page.checked}），以美元计，可能随时调整，下单前请以官方页面为准。aivd.ai 的数字直接读取本站计费配置。`
              : `Higgsfield and Runway figures are from their own pricing pages on ${page.checked}, in US dollars, and can change at any time; check their pages before you buy. aivd.ai figures are read from our billing config.`}
          </p>
        </section>

        {ours.length ? <FactTable models={ours} lang={lang} id="cmp-facts" title={zh ? "在 aivd.ai 上用这些模型：关键数据" : "The same models on aivd.ai: key facts"} /> : null}

        <div className="cmp-picks">
          {page.picks.map((pick) => (
            <section key={pick.name} className="help-section cmp-pick">
              <h2>{pick.title}</h2>
              <ul>
                {pick.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <section className="help-section" aria-labelledby="cmp-faq">
          <h2 id="cmp-faq">{zh ? "常见问题" : "Questions"}</h2>
          <div className="cmp-faq">
            {page.faqs.map((faq, index) => (
              <details key={faq.q} open={index === 0}>
                <summary>{faq.q}</summary>
                <p>{faq.a}</p>
              </details>
            ))}
          </div>
        </section>

        <aside className="help-more">
          <h2>{zh ? "来源和相关页面" : "Sources and related pages"}</h2>
          <ul>
            {page.sources.map((source) => (
              <li key={source.href}>
                <a href={source.href} rel="noreferrer noopener nofollow" target="_blank">
                  {source.label}
                </a>
              </li>
            ))}
            <li>
              <Link href={href("/alternatives/higgsfield")}>{zh ? "Higgsfield 替代方案" : "Higgsfield alternative"}</Link>
            </li>
            <li>
              <Link href={href("/alternatives/runway")}>{zh ? "Runway 替代方案" : "Runway alternative"}</Link>
            </li>
            <li>
              <Link href={href("/pricing")}>{zh ? "aivd.ai 价格" : "aivd.ai pricing"}</Link>
            </li>
          </ul>
        </aside>
      </article>
    </div>
  );
}
