import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ComparePageView } from "@/components/compare/compare-page";
import { PlatformComparePageView } from "@/components/compare/platform-compare-page";
import { CONTENT_UPDATED } from "@/config/content-dates";
import { i18n, type Locale } from "@/config/i18n-config";
import { comparePage, compareSlugs } from "@/lib/compare-pages";
import { PLATFORM_COMPARE_SLUGS, PLATFORM_FACTS_CHECKED, isPlatformCompareSlug, platformComparePage } from "@/lib/platform-compare";
import { buildAlternates, defaultShareImages, openGraphLocale } from "@/lib/seo";
import { featurePageGraph, jsonLd } from "@/lib/structured-data";

export const dynamicParams = false;

type Props = { params: Promise<{ locale: Locale; slug: string }> };

export function generateStaticParams() {
  const slugs = [...compareSlugs(), ...PLATFORM_COMPARE_SLUGS];
  return i18n.locales.flatMap((locale) => slugs.map((slug) => ({ locale, slug })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  // Platform pages (Higgsfield vs Runway) carry the date their figures were checked.
  const platform = isPlatformCompareSlug(slug) ? platformComparePage(slug, locale === "zh") : null;
  const page = platform ?? comparePage(slug, locale === "zh");
  if (!page) return {};
  const alternates = buildAlternates(`/compare/${slug}`, locale);
  return {
    title: page.title,
    description: page.description,
    alternates: { canonical: alternates.canonical, languages: alternates.languages },
    openGraph: {
      type: "article",
      title: page.title,
      description: page.description,
      url: alternates.canonical,
      modifiedTime: platform ? PLATFORM_FACTS_CHECKED : "facts" in page && page.facts ? CONTENT_UPDATED.facts : CONTENT_UPDATED.models,
      ...openGraphLocale(locale),
      images: defaultShareImages(page.title),
    },
    // Without its own twitter tags the page inherits the site-wide card,
    // whose title is just the brand name.
    twitter: {
      card: "summary_large_image",
      title: page.title,
      description: page.description,
      images: defaultShareImages(page.title),
    },
  };
}

export default async function ComparePageRoute({ params }: Props) {
  const { locale, slug } = await params;
  const lang = locale === "zh" ? "zh" : "en";
  if (isPlatformCompareSlug(slug)) {
    const platform = platformComparePage(slug, lang === "zh");
    if (!platform) notFound();
    const platformGraph = featurePageGraph({
      path: `/compare/${slug}`,
      name: platform.h1,
      description: platform.description,
      locale: lang,
      faqs: platform.faqs,
      dateModified: PLATFORM_FACTS_CHECKED,
    });
    return (
      <>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(platformGraph) }} />
        <PlatformComparePageView page={platform} lang={lang} />
      </>
    );
  }
  const page = comparePage(slug, lang === "zh");
  if (!page) notFound();
  // WebPage + BreadcrumbList + FAQPage, from structured-data.ts.
  const graph = featurePageGraph({
    path: `/compare/${slug}`,
    name: page.h1,
    description: page.description,
    locale: lang,
    faqs: page.faqs,
    // Video pairs carry a fact table checked on CONTENT_UPDATED.facts.
    dateModified: page.facts ? CONTENT_UPDATED.facts : CONTENT_UPDATED.models,
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(graph) }} />
      <ComparePageView page={page} lang={lang} />
    </>
  );
}
