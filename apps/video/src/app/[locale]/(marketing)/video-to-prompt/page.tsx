import type { Metadata } from "next";

import { VideoToPromptTool } from "@/components/free-tools/video-to-prompt-tool";
import { CONTENT_UPDATED } from "@/config/content-dates";
import type { Locale } from "@/config/i18n-config";
import { siteConfig } from "@/config/site";
import { pickBi } from "@/lib/free-tools/prompt-builder";
import {
  VIDEO_TO_PROMPT_META,
  VIDEO_TO_PROMPT_PATH,
  videoToPromptFaqs,
} from "@/lib/free-tools/video-to-prompt";
import { buildAlternates, defaultShareImages, openGraphLocale } from "@/lib/seo";
import { breadcrumbList, jsonLd } from "@/lib/structured-data";

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const zh = locale === "zh";
  const title = pickBi(VIDEO_TO_PROMPT_META.title, zh);
  const description = pickBi(VIDEO_TO_PROMPT_META.description, zh);
  const alternates = buildAlternates(VIDEO_TO_PROMPT_PATH, locale);

  return {
    title,
    description,
    alternates: { canonical: alternates.canonical, languages: alternates.languages },
    openGraph: {
      type: "website",
      title,
      description,
      url: alternates.canonical,
      ...openGraphLocale(locale),
      images: defaultShareImages(title),
    },
  };
}

export default async function VideoToPromptPage({ params }: Props) {
  const { locale } = await params;
  const lang = locale === "zh" ? "zh" : "en";
  const zh = lang === "zh";
  const faqs = videoToPromptFaqs(zh);
  const url = `${siteConfig.url}${zh ? `/zh${VIDEO_TO_PROMPT_PATH}` : VIDEO_TO_PROMPT_PATH}`;

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: pickBi(VIDEO_TO_PROMPT_META.h1, zh),
        dateModified: CONTENT_UPDATED.features,
        isPartOf: { "@id": `${siteConfig.url}/#website` },
        inLanguage: zh ? "zh-CN" : "en",
      },
      {
        "@type": "SoftwareApplication",
        name: zh ? "aivd.ai 视频转提示词" : "aivd.ai Video to Prompt",
        applicationCategory: "UtilitiesApplication",
        operatingSystem: "Web",
        url,
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
        publisher: { "@id": `${siteConfig.url}/#organization` },
      },
      breadcrumbList(
        [
          { name: zh ? "首页" : "Home", path: "/" },
          { name: zh ? "视频转提示词" : "Video to Prompt", path: VIDEO_TO_PROMPT_PATH },
        ],
        lang,
      ),
      {
        "@type": "FAQPage",
        mainEntity: faqs.map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: { "@type": "Answer", text: item.a },
        })),
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(schema) }} />
      <VideoToPromptTool lang={lang} />
    </>
  );
}
