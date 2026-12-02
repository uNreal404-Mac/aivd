import type { Metadata } from "next";

import { HubPageView } from "@/components/hubs/hub-page";
import type { Locale } from "@/config/i18n-config";
import { modelsHubDoc } from "@/lib/hub-pages";
import { buildAlternates, defaultShareImages, openGraphLocale } from "@/lib/seo";

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const doc = modelsHubDoc(locale === "zh");
  const alternates = buildAlternates(doc.path, locale);
  return {
    title: doc.title,
    description: doc.description,
    alternates: { canonical: alternates.canonical, languages: alternates.languages },
    openGraph: {
      type: "website",
      title: doc.title,
      description: doc.description,
      url: alternates.canonical,
      ...openGraphLocale(locale),
      images: defaultShareImages(doc.title),
    },
  };
}

export default async function ModelsHubPage({ params }: Props) {
  const { locale } = await params;
  const lang = locale === "zh" ? "zh" : "en";
  return <HubPageView doc={modelsHubDoc(lang === "zh")} lang={lang} />;
}
