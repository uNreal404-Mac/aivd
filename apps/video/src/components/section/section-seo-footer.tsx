import Link from "next/link";

import { localizedHref } from "@/lib/locale-path";
import { faqPage, jsonLd } from "@/lib/structured-data";
import "@/styles/legal-tokens.css";
import "@/components/help/help.css";
import "@/components/compare/compare.css";

export type SectionSeoContent = {
  heading: string;
  intro: string;
  points: string[];
  faqs: { q: string; a: string }[];
  links: { href: string; label: string }[];
};

/**
 * Compact server-rendered guide + FAQ footer mounted beneath interactive
 * marketing sections (/templates, /creative-space, /video) so crawlers and AI
 * assistants always receive complete Answer-First context and FAQPage schema
 * without altering the interactive UI above.
 */
export function SectionSeoFooter({
  content,
  lang,
  omitSchema = false,
}: {
  content: SectionSeoContent;
  lang: string;
  omitSchema?: boolean;
}) {
  const zh = lang.toLowerCase().startsWith("zh");
  const href = (path: string) => localizedHref(lang, path);

  return (
    <div className="help">
      {!omitSchema ? (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(faqPage(content.faqs, lang)) }} />
      ) : null}
      <section className="help-inner cmp-inner" aria-labelledby="sec-seo-title">
        <h2 id="sec-seo-title" className="help-title">
          {content.heading}
        </h2>
        <p className="help-answer">{content.intro}</p>

        <section className="help-section">
          <ul>
            {content.points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </section>

        <section className="help-section">
          <h2>{zh ? "常见问题" : "Frequently asked questions"}</h2>
          <div className="cmp-faq">
            {content.faqs.map((faq, index) => (
              <details key={faq.q} open={index === 0}>
                <summary>{faq.q}</summary>
                <p>{faq.a}</p>
              </details>
            ))}
          </div>
        </section>

        <aside className="help-more">
          <h2>{zh ? "相关入口" : "Related pages"}</h2>
          <ul>
            {content.links.map((item) => (
              <li key={item.href}>
                <Link href={href(item.href)}>{item.label}</Link>
              </li>
            ))}
          </ul>
        </aside>
      </section>
    </div>
  );
}
