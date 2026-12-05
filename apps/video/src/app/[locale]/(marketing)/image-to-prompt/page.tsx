import type { Metadata } from "next";

import { ImageToPromptTool } from "@/components/free-tools/image-to-prompt-tool";
import { CONTENT_UPDATED } from "@/config/content-dates";
import type { Locale } from "@/config/i18n-config";
import { siteConfig } from "@/config/site";
import {
  IMAGE_TO_PROMPT_META,
  IMAGE_TO_PROMPT_PATH,
  imageToPromptFaqs,
} from "@/lib/free-tools/image-to-prompt";
import { pickBi } from "@/lib/free-tools/prompt-builder";
import { buildAlternates, defaultShareImages, openGraphLocale } from "@/lib/seo";
import { breadcrumbList, jsonLd } from "@/lib/structured-data";

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const zh = locale === "zh";
  const title = pickBi(IMAGE_TO_PROMPT_META.title, zh);
  const description = pickBi(IMAGE_TO_PROMPT_META.description, zh);
  const alternates = buildAlternates(IMAGE_TO_PROMPT_PATH, locale);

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

export default async function ImageToPromptPage({ params }: Props) {
  const { locale } = await params;
  const lang = locale === "zh" ? "zh" : "en";
  const zh = lang === "zh";
  const faqs = imageToPromptFaqs(zh);
  const url = `${siteConfig.url}${zh ? `/zh${IMAGE_TO_PROMPT_PATH}` : IMAGE_TO_PROMPT_PATH}`;

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: pickBi(IMAGE_TO_PROMPT_META.h1, zh),
        dateModified: CONTENT_UPDATED.features,
        isPartOf: { "@id": `${siteConfig.url}/#website` },
        inLanguage: zh ? "zh-CN" : "en",
      },
      {
        "@type": "SoftwareApplication",
        name: zh ? "aivd.ai 图片转提示词" : "aivd.ai Image to Prompt",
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
          { name: zh ? "图片转提示词" : "Image to Prompt", path: IMAGE_TO_PROMPT_PATH },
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
      <ImageToPromptTool lang={lang} />
    </>
  );
}
