import type { Metadata } from "next";

import { VideoCostCalculator } from "@/components/calculator/video-cost-calculator";
import { CONTENT_UPDATED } from "@/config/content-dates";
import type { Locale } from "@/config/i18n-config";
import { siteConfig } from "@/config/site";
import { buildAlternates, defaultShareImages, openGraphLocale } from "@/lib/seo";
import { breadcrumbList, jsonLd } from "@/lib/structured-data";
import { benchmarkTableRows, calculatorFaqs } from "@/lib/video-cost-calculator";

type Props = { params: Promise<{ locale: Locale }> };

const PATH = "/video-cost-calculator";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const zh = locale === "zh";
  const title = zh
    ? "AI 视频生成成本计算器：Veo 3.1 与可灵单条价格"
    : "AI Video Cost Calculator — Veo 3.1, Kling & Seedance";
  const description = zh
    ? "免费在线测算 Veo 3.1、Kling 4.0、Seedance 2.5、Wan 2.6 与 Grok Imagine 每条视频真实美元花费，一键对比免订阅积分包与订阅套餐预算。"
    : "Free AI video cost calculator comparing live per-clip prices for Veo 3.1, Kling 4.0, Seedance 2.5, Wan 2.6, and Grok Imagine across packs and plans.";
  const alternates = buildAlternates(PATH, locale);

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

export default async function VideoCostCalculatorPage({ params }: Props) {
  const { locale } = await params;
  const lang = locale === "zh" ? "zh" : "en";
  const zh = lang === "zh";
  const rows = benchmarkTableRows();
  const faqs = calculatorFaqs(zh);
  const url = `${siteConfig.url}${zh ? `/zh${PATH}` : PATH}`;

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: zh ? "AI 视频生成成本计算器" : "AI Video Generation Cost Calculator",
        dateModified: CONTENT_UPDATED.models,
        isPartOf: { "@id": `${siteConfig.url}/#website` },
        inLanguage: zh ? "zh-CN" : "en",
      },
      {
        "@type": "SoftwareApplication",
        name: zh ? "aivd.ai AI 视频成本计算器" : "aivd.ai AI Video Cost Calculator",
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
          { name: zh ? "定价" : "Pricing", path: "/pricing" },
          { name: zh ? "AI 视频成本计算器" : "AI Video Cost Calculator", path: PATH },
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
      <VideoCostCalculator lang={lang} benchmarkRows={rows} />
    </>
  );
}
