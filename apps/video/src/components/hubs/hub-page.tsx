import Link from "next/link";

import { CONTENT_UPDATED, formatUpdated } from "@/config/content-dates";
import { siteConfig } from "@/config/site";
import { localizedHref } from "@/lib/locale-path";
import { getLocaleUrl } from "@/lib/seo";
import { ORGANIZATION_ID, WEBSITE_ID, breadcrumbList, faqPage, jsonLd } from "@/lib/structured-data";
import "@/styles/legal-tokens.css";
import "@/components/help/help.css";
import "@/components/compare/compare.css";

export type HubTable = {
  id: string;
  heading: string;
  columns: string[];
  rows: { label: string; href: string; cells: string[] }[];
};

export type HubDoc = {
  path: string;
  crumb: string;
  title: string;
  description: string;
  h1: string;
  answer: string;
  tables: HubTable[];
  guideHeading: string;
  guidePoints: string[];
  faqs: { q: string; a: string }[];
  related: { href: string; label: string }[];
};

/**
 * Shared server-rendered topic-cluster hub layout for /models, /compare and
 * /alternatives. Outputs WebPage + BreadcrumbList + ItemList + FAQPage JSON-LD
 * and structured HTML <table> directories for both users and AI search crawlers.
 */
export function HubPageView({ doc, lang }: { doc: HubDoc; lang: string }) {
  const zh = lang === "zh";
  const href = (path: string) => localizedHref(lang, path);
  const pageUrl = getLocaleUrl(doc.path, zh ? "zh" : "en");
  const allItems = doc.tables.flatMap((table) => table.rows);

  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${pageUrl}#webpage`,
        url: pageUrl,
        name: doc.h1,
        description: doc.description,
        inLanguage: zh ? "zh-CN" : "en",
        dateModified: CONTENT_UPDATED.models,
        isPartOf: { "@id": WEBSITE_ID },
        publisher: { "@id": ORGANIZATION_ID },
      },
      breadcrumbList(
        [
          { name: siteConfig.name, path: "/" },
          { name: doc.crumb, path: doc.path },
        ],
        lang,
      ),
      {
        "@type": "ItemList",
        name: doc.h1,
        numberOfItems: allItems.length,
        itemListElement: allItems.map((item, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: item.label,
          url: getLocaleUrl(item.href, zh ? "zh" : "en"),
        })),
      },
      faqPage(doc.faqs, lang),
    ],
  };

  return (
    <div className="help">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(graph) }} />
      <article className="help-inner cmp-inner">
        <nav className="help-crumbs" aria-label={zh ? "面包屑" : "Breadcrumb"}>
          <Link href={href("/")}>{zh ? "首页" : "Home"}</Link>
          <span aria-hidden="true">/</span>
          <span>{doc.crumb}</span>
        </nav>

        <h1 className="help-title">{doc.h1}</h1>
        <p className="help-updated">
          {zh ? "最后核对：" : "Last checked: "}
          <time dateTime={CONTENT_UPDATED.models}>{formatUpdated(CONTENT_UPDATED.models, zh)}</time>
        </p>
        <p className="help-answer">{doc.answer}</p>

        {doc.tables.map((table) => (
          <section key={table.id} className="help-section" aria-labelledby={table.id}>
            <h2 id={table.id}>{table.heading}</h2>
            <div className="cmp-scroll">
              <table className="cmp-table">
                <thead>
                  <tr>
                    {table.columns.map((column, index) => (
                      <th key={column} scope="col" className={index === 0 ? "cmp-label" : undefined}>
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((row) => (
                    <tr key={row.href}>
                      <th scope="row" className="cmp-label">
                        <Link href={href(row.href)}>{row.label}</Link>
                      </th>
                      {row.cells.map((cell, idx) => (
                        <td key={`${row.href}-${idx}`}>{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}

        <section className="help-section" aria-labelledby="hub-guide">
          <h2 id="hub-guide">{doc.guideHeading}</h2>
          <ul>
            {doc.guidePoints.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </section>

        <section className="help-section" aria-labelledby="hub-faq">
          <h2 id="hub-faq">{zh ? "常见问题" : "Frequently asked questions"}</h2>
          <div className="cmp-faq">
            {doc.faqs.map((faq, index) => (
              <details key={faq.q} open={index === 0}>
                <summary>{faq.q}</summary>
                <p>{faq.a}</p>
              </details>
            ))}
          </div>
        </section>

        <aside className="help-more">
          <h2>{zh ? "继续探索" : "Keep exploring"}</h2>
          <ul>
            {doc.related.map((item) => (
              <li key={item.href}>
                <Link href={href(item.href)}>{item.label}</Link>
              </li>
            ))}
          </ul>
        </aside>
      </article>
    </div>
  );
}
