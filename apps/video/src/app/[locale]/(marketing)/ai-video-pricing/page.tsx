import type { Metadata } from "next";
import { PricingIndexPage } from "@/components/pricing-index/pricing-index-page";
import { buildAlternates, defaultShareImages, openGraphLocale } from "@/lib/seo";
import { jsonLd, faqPage } from "@/lib/structured-data";
import { videoPricingIndex } from "@/lib/ai-video-pricing-index";
import type { Locale } from "@/config/i18n-config";

export const revalidate = false;

type Props = { params: Promise<{ locale: Locale }> };

const CSV_PATH = "/ai-video-pricing.csv";

function copy(zh: boolean) {
  return zh
    ? {
        title: "AI 视频价格索引 | aivd.ai",
        description: "按模型、时长和分辨率查询 aivd.ai AI 视频生成的积分、每条价格和每秒价格。",
        faqs: [
          {
            q: "这些价格和生成器一致吗？",
            a: "一致。积分直接来自生成器使用的计费配置，页面在构建时生成。",
          },
          {
            q: "美元价格包括什么？",
            a: "美元价格是积分包售价换算，不包含第三方平台价格或未经核实的竞品声明。",
          },
          {
            q: "如何引用本页？",
            a: "用页面上的「引用本页」短句，并附上生成日期与链接；也可下载 CSV 数据集。",
          },
        ],
      }
    : {
        title: "AI Video Pricing Index | aivd.ai",
        description: "A citation-ready index of aivd.ai AI video credits and USD cost by model, duration and resolution.",
        faqs: [
          {
            q: "Do these prices match the generator?",
            a: "Yes. Credits are calculated from the same billing configuration used by the generator, then rendered at build time.",
          },
          {
            q: "What do the USD figures include?",
            a: "They convert aivd.ai credit-pack prices into USD. No unsourced competitor claims are included.",
          },
          {
            q: "How should I cite this page?",
            a: "Use the cite-this-page snippet with the generated date and URL, or download the CSV dataset.",
          },
        ],
      };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const text = copy(locale === "zh");
  const alternates = buildAlternates("/ai-video-pricing", locale);
  return {
    title: text.title,
    description: text.description,
    alternates: { canonical: alternates.canonical, languages: alternates.languages },
    openGraph: {
      type: "article",
      title: text.title,
      description: text.description,
      url: alternates.canonical,
      ...openGraphLocale(locale),
      images: defaultShareImages(text.title),
    },
    twitter: {
      card: "summary_large_image",
      title: text.title,
      description: text.description,
      images: defaultShareImages(text.title),
    },
  };
}

export default async function AiVideoPricingPage({ params }: Props) {
  const { locale } = await params;
  const zh = locale === "zh";
  const text = copy(zh);
  const index = videoPricingIndex();
  const url = `https://aivd.ai${locale === "zh" ? "/zh" : ""}/ai-video-pricing`;
  const dataset = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: text.title,
    description: text.description,
    url,
    dateModified: index.generatedAt,
    inLanguage: zh ? "zh-CN" : "en",
    license: "https://creativecommons.org/licenses/by/4.0/",
    creator: { "@type": "Organization", name: "aivd.ai", url: "https://aivd.ai" },
    distribution: {
      "@type": "DataDownload",
      encodingFormat: "text/csv",
      contentUrl: `https://aivd.ai${CSV_PATH}`,
    },
    variableMeasured: ["credits", "USD per clip", "USD per second"],
  };
  const graph = { "@context": "https://schema.org", "@graph": [dataset, faqPage(text.faqs, locale)] };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(graph) }} />
      <PricingIndexPage index={index} lang={locale} csvPath={CSV_PATH} faqs={text.faqs} />
    </>
  );
}
