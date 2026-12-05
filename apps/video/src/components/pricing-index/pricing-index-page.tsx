"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { localizedHref } from "@/lib/locale-path";
import type { VideoPricingIndex, VideoPricingIndexRow } from "@/lib/ai-video-pricing-index";
import "@/styles/legal-tokens.css";
import "@/components/help/help.css";
import "@/components/compare/compare.css";

type Props = {
  index: VideoPricingIndex;
  lang: string;
  csvPath: string;
  faqs: { q: string; a: string }[];
};

const money = (value: number, digits = 2) => `US$${value.toFixed(digits)}`;

export function PricingIndexPage({ index, lang, csvPath, faqs }: Props) {
  const zh = lang === "zh";
  const href = (path: string) => localizedHref(lang, path);
  const [sort, setSort] = useState<keyof VideoPricingIndexRow>("model");
  const [ascending, setAscending] = useState(true);
  const rows = useMemo(
    () =>
      [...index.rows].sort((a, b) => {
        const av = a[sort];
        const bv = b[sort];
        const cmp =
          typeof av === "number" && typeof bv === "number"
            ? av - bv
            : String(av).localeCompare(String(bv));
        return cmp * (ascending ? 1 : -1);
      }),
    [index.rows, sort, ascending],
  );

  const changeSort = (key: keyof VideoPricingIndexRow) => {
    if (sort === key) setAscending((value) => !value);
    else {
      setSort(key);
      setAscending(true);
    }
  };

  const sortButton = (key: keyof VideoPricingIndexRow, label: string) => (
    <button
      type="button"
      onClick={() => changeSort(key)}
      aria-label={`${label}, ${ascending && sort === key ? "ascending" : "descending"}`}
    >
      {label}
      {sort === key ? (ascending ? " ↑" : " ↓") : ""}
    </button>
  );

  return (
    <div className="help">
      <article className="help-inner cmp-inner">
        <nav className="help-crumbs" aria-label={zh ? "面包屑" : "Breadcrumb"}>
          <Link href={href("/")}>{zh ? "首页" : "Home"}</Link>
          <span>/</span>
          <Link href={href("/pricing")}>{zh ? "价格" : "Pricing"}</Link>
          <span>/</span>
          <span>{zh ? "AI 视频价格索引" : "AI Video Pricing Index"}</span>
        </nav>
        <h1 className="help-title">{zh ? "AI 视频价格索引" : "AI Video Pricing Index"}</h1>
        <p className="help-updated">
          {zh ? "上次更新：" : "Last updated: "}
          <time dateTime={index.generatedAt}>{index.generatedAt}</time>
        </p>
        <p className="help-answer">
          {zh
            ? "按 aivd.ai 生成器当前计费配置，列出每个视频模型在每种时长和分辨率下的积分、每条价格与每秒价格。美元数字按最便宜积分包和默认积分包换算。"
            : "A citation-ready table of every video model, duration and resolution in the aivd.ai generator. Credits come from the same live billing config used at generation; USD is shown at the cheapest and default credit-pack rates."}
        </p>
        <div className="help-more">
          <a href={csvPath} download>
            {zh ? "下载 CSV 数据" : "Download CSV dataset"}
          </a>
        </div>
        <section className="help-section" aria-labelledby="price-index-table">
          <h2 id="price-index-table">{zh ? "按模型、时长和分辨率" : "By model, duration and resolution"}</h2>
          <div className="cmp-scroll">
            <table className="cmp-table">
              <thead>
                <tr>
                  <th scope="col">{sortButton("model", zh ? "模型" : "Model")}</th>
                  <th scope="col">{sortButton("durationSeconds", zh ? "秒" : "Seconds")}</th>
                  <th scope="col">{sortButton("resolution", zh ? "分辨率" : "Resolution")}</th>
                  <th scope="col">{sortButton("credits", zh ? "积分" : "Credits")}</th>
                  <th scope="col">{sortButton("cheapestPackUsd", zh ? "最低积分包/条" : "Cheapest pack / clip")}</th>
                  <th scope="col">{sortButton("defaultPackUsd", zh ? "默认积分包/条" : "Default pack / clip")}</th>
                  <th scope="col">{sortButton("cheapestPackPerSecondUsd", zh ? "最低积分包/秒" : "Cheapest pack / second")}</th>
                  <th scope="col">{sortButton("defaultPackPerSecondUsd", zh ? "默认积分包/秒" : "Default pack / second")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <th scope="row">
                      {row.modelPath ? <Link href={href(row.modelPath)}>{row.model}</Link> : row.model}
                    </th>
                    <td>{row.durationSeconds}</td>
                    <td>{row.resolution}</td>
                    <td>{row.credits}</td>
                    <td>{money(row.cheapestPackUsd)}</td>
                    <td>{money(row.defaultPackUsd)}</td>
                    <td>{money(row.cheapestPackPerSecondUsd, 4)}</td>
                    <td>{money(row.defaultPackPerSecondUsd, 4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="help-section">
          <h2>{zh ? "方法" : "Methodology"}</h2>
          <p>
            {zh
              ? `积分直接调用生成器的 estimateCredits；没有手工覆盖。最低积分包是 ${index.cheapestPack.name}（${index.cheapestPack.credits} 积分 / US$${index.cheapestPack.priceUsd}），默认积分包是 ${index.defaultPack.name}（${index.defaultPack.credits} 积分 / US$${index.defaultPack.priceUsd}）。每秒价格等于每条价格除以时长。本页不含未经核实、未附来源链接的竞品价格。`
              : `Credits call the generator's estimateCredits function for every supported duration × resolution. The cheapest pack is ${index.cheapestPack.name} (${index.cheapestPack.credits} credits for US$${index.cheapestPack.priceUsd}); the default pack is ${index.defaultPack.name} (${index.defaultPack.credits} credits for US$${index.defaultPack.priceUsd}). Per-second price is clip price divided by duration. This page does not include unsourced competitor prices.`}
          </p>
        </section>
        <section className="help-section">
          <h2>{zh ? "引用本页" : "Cite this page"}</h2>
          <p>
            <code>
              AI Video Pricing Index, aivd.ai, {index.generatedAt}, {"https://aivd.ai"}
              {localizedHref(lang, "/ai-video-pricing")}
            </code>
          </p>
        </section>
        <section className="help-section" aria-labelledby="price-index-faq">
          <h2 id="price-index-faq">{zh ? "常见问题" : "FAQ"}</h2>
          <div className="cmp-faq">
            {faqs.map((faq, i) => (
              <details key={faq.q} open={i === 0}>
                <summary>{faq.q}</summary>
                <p>{faq.a}</p>
              </details>
            ))}
          </div>
        </section>
      </article>
    </div>
  );
}
