import type { Metadata } from "next";

import { CostPerSecondPageView } from "@/components/facts/model-pricing-page";
import { CONTENT_UPDATED } from "@/config/content-dates";
import type { Locale } from "@/config/i18n-config";
import { COST_PER_SECOND_PATH, costPerSecondPage } from "@/lib/model-pricing-pages";
import { buildAlternates, defaultShareImages, openGraphLocale } from "@/lib/seo";
import { featurePageGraph, jsonLd } from "@/lib/structured-data";

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const page = costPerSecondPage(locale === "zh");
  const alternates = buildAlternates(COST_PER_SECOND_PATH, locale);
  return {
    title: page.title,
    description: page.description,
    alternates: { canonical: alternates.canonical, languages: alternates.languages },
    openGraph: {
      type: "article",
      title: page.title,
      description: page.description,
      url: alternates.canonical,
      modifiedTime: CONTENT_UPDATED.facts,
      ...openGraphLocale(locale),
      images: defaultShareImages(page.title),
    },
    twitter: { card: "summary_large_image", title: page.title, description: page.description, images: defaultShareImages(page.title) },
  };
}

export default async function CostPerSecondRoute({ params }: Props) {
  const { locale } = await params;
  const lang = locale === "zh" ? "zh" : "en";
  const page = costPerSecondPage(lang === "zh");
  const graph = featurePageGraph({
    path: COST_PER_SECOND_PATH,
    name: page.h1,
    description: page.description,
    locale: lang,
    faqs: page.faqs,
    dateModified: CONTENT_UPDATED.facts,
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(graph) }} />
      <CostPerSecondPageView page={page} lang={lang} />
    </>
  );
}
