import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { HelpArticleView } from "@/components/help/help-pages";
import { i18n, type Locale } from "@/config/i18n-config";
import { helpArticle, liveHelpSlugs } from "@/lib/help-articles";
import { guideSlugs, modelGuide } from "@/lib/model-guides";
import { platformGuide, platformGuideSlugs } from "@/lib/platform-guides";
import { buildAlternates, defaultShareImages, openGraphLocale } from "@/lib/seo";
import { helpPageGraph, jsonLd } from "@/lib/structured-data";

export const dynamicParams = false;

type Props = { params: Promise<{ locale: Locale; slug: string }> };

export function generateStaticParams() {
  return i18n.locales.flatMap((locale) => [...guideSlugs(), ...platformGuideSlugs()].map((slug) => ({ locale, slug })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const guide = modelGuide(slug, locale === "zh") ?? platformGuide(slug, locale === "zh");
  if (!guide) return {};
  const alternates = buildAlternates(`/guides/${slug}`, locale);
  return {
    title: guide.question,
    description: guide.description,
    alternates: { canonical: alternates.canonical, languages: alternates.languages },
    openGraph: {
      type: "article",
      title: guide.question,
      description: guide.description,
      url: alternates.canonical,
      modifiedTime: guide.updated,
      ...openGraphLocale(locale),
      images: defaultShareImages(guide.question),
    },
    twitter: {
      card: "summary_large_image",
      title: guide.question,
      description: guide.description,
      images: defaultShareImages(guide.question),
    },
  };
}

export default async function GuidePage({ params }: Props) {
  const { locale, slug } = await params;
  const lang = locale === "zh" ? "zh" : "en";
  const guide = modelGuide(slug, lang === "zh") ?? platformGuide(slug, lang === "zh");
  if (!guide) notFound();
  const live = liveHelpSlugs();
  const related = guide.related.filter((item) => live.includes(item)).map((item) => helpArticle(item, lang));
  const graph = helpPageGraph({
    path: `/guides/${slug}`,
    name: guide.question,
    description: guide.description,
    locale: lang,
    faqs: [{ q: guide.question, a: guide.answer }],
    dateModified: guide.updated,
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(graph) }} />
      <HelpArticleView article={guide} related={related} lang={lang} />
    </>
  );
}
