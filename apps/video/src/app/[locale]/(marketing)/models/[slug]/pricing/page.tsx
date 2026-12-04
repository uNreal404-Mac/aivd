import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ModelPricingPageView } from "@/components/facts/model-pricing-page";
import { CONTENT_UPDATED } from "@/config/content-dates";
import { i18n, type Locale } from "@/config/i18n-config";
import { modelPricingPage, pricingHref, pricingPageSlugs } from "@/lib/model-pricing-pages";
import { buildAlternates, defaultShareImages, openGraphLocale } from "@/lib/seo";
import { featurePageGraph, jsonLd } from "@/lib/structured-data";

export const dynamicParams = false;

type Props = { params: Promise<{ locale: Locale; slug: string }> };

export function generateStaticParams() {
  return i18n.locales.flatMap((locale) => pricingPageSlugs().map((slug) => ({ locale, slug })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const page = modelPricingPage(slug, locale === "zh");
  if (!page) return {};
  const alternates = buildAlternates(pricingHref(slug), locale);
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

export default async function ModelPricingRoute({ params }: Props) {
  const { locale, slug } = await params;
  const lang = locale === "zh" ? "zh" : "en";
  const page = modelPricingPage(slug, lang === "zh");
  if (!page) notFound();
  const graph = featurePageGraph({
    path: pricingHref(slug),
    name: page.h1,
    description: page.description,
    locale: lang,
    faqs: page.faqs,
    dateModified: CONTENT_UPDATED.facts,
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(graph) }} />
      <ModelPricingPageView page={page} lang={lang} />
    </>
  );
}
