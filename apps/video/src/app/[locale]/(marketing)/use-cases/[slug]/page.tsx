import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { UseCasePageView, caseFaqs } from "@/components/use-cases/use-case-page";
import { CONTENT_UPDATED } from "@/config/content-dates";
import { i18n, type Locale } from "@/config/i18n-config";
import { buildAlternates, defaultShareImages, openGraphLocale } from "@/lib/seo";
import { featurePageGraph, jsonLd } from "@/lib/structured-data";
import { USE_CASE_SLUGS, pick, caseHref, findUseCase } from "@/lib/use-case-pages";

export const dynamicParams = false;

type Props = { params: Promise<{ locale: Locale; slug: string }> };

export function generateStaticParams() {
  return i18n.locales.flatMap((locale) => USE_CASE_SLUGS.map((slug) => ({ locale, slug })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const page = findUseCase(slug);
  if (!page) return {};
  const zh = locale === "zh";
  const title = pick(page.title, zh);
  const description = pick(page.description, zh);
  const alternates = buildAlternates(caseHref(slug), locale);
  return {
    title,
    description,
    alternates: { canonical: alternates.canonical, languages: alternates.languages },
    openGraph: {
      type: "article",
      title,
      description,
      url: alternates.canonical,
      modifiedTime: CONTENT_UPDATED.useCases,
      ...openGraphLocale(locale),
      images: defaultShareImages(title),
    },
    twitter: { card: "summary_large_image", title, description, images: defaultShareImages(title) },
  };
}

export default async function UseCaseRoute({ params }: Props) {
  const { locale, slug } = await params;
  const lang = locale === "zh" ? "zh" : "en";
  const page = findUseCase(slug);
  if (!page) notFound();
  const zh = lang === "zh";
  // WebPage + BreadcrumbList + FAQPage, the same graph the comparison pages use.
  const graph = featurePageGraph({
    path: caseHref(slug),
    name: pick(page.h1, zh),
    description: pick(page.description, zh),
    locale: lang,
    faqs: caseFaqs(page, zh),
    dateModified: CONTENT_UPDATED.useCases,
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(graph) }} />
      <UseCasePageView page={page} lang={lang} />
    </>
  );
}
