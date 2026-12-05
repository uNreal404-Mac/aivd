import type { CSSProperties } from "react";
import type { Metadata } from "next";

import type { Locale } from "@/config/i18n-config";
import { DIRECTORY_BADGE_PAGE_HTML } from "@/config/directory-badge-embeds";
import { FEATURED_PAGE_PATH, featuredPageBadges } from "@/config/featured-on";
import { buildAlternates } from "@/lib/seo";
import "@/styles/legal-tokens.css";

/**
 * /featured: the directories that list aivd.ai, each with its official badge
 * linking back to the listing. Kept out of the navigation and the sitemap;
 * its address is handed to directories that check for a badge. The links are
 * ordinary followed links and the page is not noindex, so a directory's
 * checker can fetch it and see the badge.
 */

const wrapperStyle: CSSProperties = { backgroundColor: "var(--lg-bg)", color: "var(--lg-text)", fontSize: "var(--lg-body-size)" };
const containerStyle: CSSProperties = { maxWidth: "var(--lg-max-width)", margin: "0 auto", padding: "48px 20px 64px" };
const titleStyle: CSSProperties = { fontSize: "var(--lg-heading-size)", fontWeight: 700, lineHeight: 1.2, margin: "0 0 12px" };
const introStyle: CSSProperties = { lineHeight: 1.7, margin: "0 0 28px" };
const listStyle: CSSProperties = { display: "flex", flexWrap: "wrap", gap: "12px", listStyle: "none", margin: 0, padding: 0 };
const linkStyle: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  minWidth: "176px",
  height: "64px",
  padding: "6px 10px",
  backgroundColor: "var(--lg-surface)",
  border: "1px solid var(--lg-border)",
  borderRadius: "var(--lg-radius)",
};
const imageStyle: CSSProperties = { display: "block", maxHeight: "54px", maxWidth: "100%", width: "auto", height: "auto" };
const embedStyle: CSSProperties = { margin: "0 0 28px", lineHeight: 2 };

function copy(zh: boolean) {
  return zh
    ? {
        title: "收录 aivd.ai 的网站",
        description: "收录了 aivd.ai 的 AI 工具目录，每个徽章都链接到对方的收录页。",
        intro: "aivd.ai 是一个按条付费的多模型 AI 视频生成站。下面这些目录收录了我们，点击徽章可以打开对方的收录页。",
        empty: "目录收录确认后会显示在这里。",
      }
    : {
        title: "aivd.ai is featured on",
        description: "AI tool directories that list aivd.ai, each badge linking to its listing.",
        intro: "aivd.ai is a pay-per-video AI video generator with many models in one place. These directories list it; each badge links to the listing.",
        empty: "Directory listings will appear here once they are confirmed.",
      };
}

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const { title, description } = copy(locale === "zh");
  const alternates = buildAlternates(FEATURED_PAGE_PATH, locale);
  return { title, description, alternates: { canonical: alternates.canonical, languages: alternates.languages } };
}

export default async function FeaturedPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const text = copy(locale === "zh");
  const badges = featuredPageBadges();

  return (
    <div style={wrapperStyle}>
      <div style={containerStyle}>
        <h1 style={titleStyle}>{text.title}</h1>
        <p style={introStyle}>{text.intro}</p>
        <div className="featured-badges-embed" style={embedStyle} dangerouslySetInnerHTML={{ __html: DIRECTORY_BADGE_PAGE_HTML }} />
        {badges.length > 0 ? (
          <ul style={listStyle}>
            {badges.map((badge) => (
              <li key={badge.href}>
                <a href={badge.href} style={linkStyle}>
                  <img src={badge.imageSrc} alt={badge.alt} style={imageStyle} loading="lazy" decoding="async" />
                </a>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
