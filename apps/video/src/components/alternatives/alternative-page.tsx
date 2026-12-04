import Link from "next/link";

import { FactTable } from "@/components/facts/fact-table";
import { formatUpdated } from "@/config/content-dates";
import type { AlternativePage } from "@/lib/alternative-pages";
import { compareLinks } from "@/lib/compare-pages";
import { localizedHref } from "@/lib/locale-path";
import { factsVerified } from "@/lib/model-facts";
import "@/styles/legal-tokens.css";
import "@/components/help/help.css";
import "@/components/compare/compare.css";

/**
 * Server-rendered competitor alternative page: Answer-First summary, side-by-side
 * comparison <table>, live model pricing table, balanced "when to pick" columns,
 * native <details> FAQ, and internal links to live models and pricing.
 */
export function AlternativePageView({ page, lang }: { page: AlternativePage; lang: string }) {
  const zh = lang === "zh";
  const href = (path: string) => localizedHref(lang, path);
  const topComparisons = compareLinks().slice(0, 3);
  const verified = factsVerified(zh);
  const theirs = page.competitorPrices;

  return (
    <div className="help">
      <article className="help-inner cmp-inner">
        <nav className="help-crumbs" aria-label={zh ? "面包屑" : "Breadcrumb"}>
          <Link href={href("/")}>{zh ? "首页" : "Home"}</Link>
          <span aria-hidden="true">/</span>
          <Link href={href("/alternatives")}>{zh ? "替代方案" : "Alternatives"}</Link>
        </nav>

        <h1 className="help-title">{page.h1}</h1>
        <p className="help-updated">
          {zh ? "最后核对：" : "Last verified: "}
          <time dateTime={verified.iso}>{verified.text}</time>
        </p>
        <p className="help-answer">{page.answer}</p>

        {page.facts.length ? (
          <FactTable models={page.facts} lang={lang} title={zh ? "aivd.ai 热门模型关键数据" : "aivd.ai's most used models: key facts"} />
        ) : null}

        <section className="help-section" aria-labelledby="alt-table">
          <h2 id="alt-table">{zh ? `aivd.ai 与 ${page.competitor} 核心差异` : `aivd.ai vs ${page.competitor} at a glance`}</h2>
          <div className="cmp-scroll">
            <table className="cmp-table">
              <thead>
                <tr>
                  {page.columns.map((column, index) => (
                    <th key={column} scope="col" className={index === 0 ? "cmp-label" : undefined}>
                      {column}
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
                    <td>{row.aivd}</td>
                    <td>{row.competitor}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {theirs ? (
          <section className="help-section" aria-labelledby="alt-their-prices">
            <h2 id="alt-their-prices">{zh ? `${theirs.name} 官方公布的价格` : `${theirs.name}'s published prices`}</h2>
            <div className="cmp-scroll">
              <table className="cmp-table">
                <tbody>
                  {theirs.rows.map((row) => (
                    <tr key={row.label}>
                      <th scope="row" className="cmp-label">
                        {row.label}
                      </th>
                      <td>{row.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="cmp-note">
              {zh ? "来源：" : "Source: "}
              <a href={theirs.source.href} rel="noreferrer nofollow noopener" target="_blank">
                {theirs.source.label}
              </a>
              {zh ? "，读取于 " : ", read on "}
              <time dateTime={theirs.checked}>{formatUpdated(theirs.checked, zh)}</time>
              {zh ? "。价格以对方页面为准。" : ". Their page is the authority on their prices."}
            </p>
          </section>
        ) : null}

        <div className="cmp-picks">
          <section className="help-section cmp-pick">
            <h2>{page.switchTitle}</h2>
            <ul>
              {page.switchReasons.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <Link className="cmp-more" href={href("/pricing")}>
              {zh ? "查看积分包与套餐定价" : "See credit packs & plans"}
            </Link>
          </section>

          <section className="help-section cmp-pick">
            <h2>{page.stayTitle}</h2>
            <ul>
              {page.stayReasons.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <Link className="cmp-more" href={href("/text-to-video")}>
              {zh ? "打开在线视频生成器" : "Try the video generator"}
            </Link>
          </section>
        </div>

        <section className="help-section" aria-labelledby="alt-models">
          <h2 id="alt-models">{zh ? "aivd.ai 热门在线视频模型起步积分" : "Flagship video models live on aivd.ai"}</h2>
          <div className="cmp-scroll">
            <table className="cmp-table">
              <thead>
                <tr>
                  <th scope="col">{zh ? "模型" : "Model"}</th>
                  <th scope="col">{zh ? "每条最低积分" : "Starting credits"}</th>
                  <th scope="col">{zh ? "约合美元" : "Est. cost in US$"}</th>
                </tr>
              </thead>
              <tbody>
                {page.featuredModels.map((model) => (
                  <tr key={model.slug}>
                    <th scope="row">
                      <Link href={href(model.href)}>{model.name}</Link>
                    </th>
                    <td>{zh ? `${model.credits} 积分（${model.option}）` : `${model.credits} credits (${model.option})`}</td>
                    <td>{model.cost}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="cmp-note">
            {zh
              ? "我们如何对比：以上 aivd.ai 积分与能力直接读取自站内实时模型与计费配置（核验日期见文首），对第三方平台仅作结构化客观对比、不猜测第三方实时定价，且本页不包含任何联盟推广链接。"
              : "How we compare: every aivd.ai figure comes directly from our live model and billing config (verified on the date above). Third-party tools are compared structurally without guessed pricing, and this page contains zero affiliate links."}
          </p>
        </section>

        <section className="help-section" aria-labelledby="alt-faq">
          <h2 id="alt-faq">{zh ? "常见问题" : "Frequently asked questions"}</h2>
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
          <h2>{zh ? "继续对比与体验" : "Related comparisons & tools"}</h2>
          <ul>
            {topComparisons.map((item) => (
              <li key={item.slug}>
                <Link href={href(`/compare/${item.slug}`)}>{zh ? `${item.a} vs ${item.b} 哪个好？` : `${item.a} vs ${item.b}`}</Link>
              </li>
            ))}
            <li>
              <Link href={href("/pricing")}>{zh ? "价格与积分包" : "Pricing & credit packs"}</Link>
            </li>
            <li>
              <Link href={href("/text-to-video")}>{zh ? "AI 文生视频" : "Text to video AI"}</Link>
            </li>
          </ul>
        </aside>
      </article>
    </div>
  );
}
