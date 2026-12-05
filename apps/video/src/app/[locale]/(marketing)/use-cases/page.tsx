import type { Metadata } from "next";
import Link from "next/link";

import { CONTENT_UPDATED } from "@/config/content-dates";
import type { Locale } from "@/config/i18n-config";
import { localizedHref } from "@/lib/locale-path";
import { PROMPT_TOPICS } from "@/lib/prompt-library";
import { buildAlternates, defaultShareImages, openGraphLocale } from "@/lib/seo";
import { featurePageGraph, jsonLd } from "@/lib/structured-data";
import { USE_CASE_PAGES, pick, caseHref } from "@/lib/use-case-pages";
import "@/styles/legal-tokens.css";
import "@/components/help/help.css";
import "@/components/compare/compare.css";
import "@/components/use-cases/use-cases.css";

type Props = { params: Promise<{ locale: Locale }> };

function copy(zh: boolean) {
  return zh
    ? {
        title: "AI 视频用途：广告、UGC、动漫、网红、数字人",
        description: "按用途找 AI 视频做法：产品广告、UGC、动漫、AI 网红 / 虚拟人和会说话的数字人，每页都有一键套用的提示词和适合的模型。",
        h1: "AI 视频用途",
        answer:
          "按你要做的东西来选：每个用途页都写清楚该用哪个模型、提示词怎么写、常见的坑在哪里，并附上点一下就能打开工作台的提示词。做 AI 网红请用参考图模型保持形象一致，且不要未经同意使用真人肖像。所有模型共用一个积分余额，生成前显示积分，失败自动退回。",
        faqs: [
          {
            q: "用途页里的提示词可以直接用吗？",
            a: "可以。点“用这条提示词生成”会打开工作台并填好模型、比例和提示词，把主体换成你自己的就能生成；也可以复制提示词到别处使用。",
          },
          {
            q: "一个用途要用哪个模型？",
            a: "每个用途页都列出了最适合的模型和原因。需要还原产品或角色时选支持参考图的模型（如 Kling 4.0），需要台词和声音时选 Veo 3.1 或 Seedance 2.5。",
          },
        ],
      }
    : {
        title: "AI Video Use Cases: Ads, UGC, Anime, Influencers",
        description: "Pick the job you need done: product ads, UGC, anime, AI influencer / avatar video or talking presenters. Each page has one-click prompts and the right models.",
        h1: "AI video use cases",
        answer:
          "Start from the job you need done. Each page explains which model fits, how to write the prompt and what usually goes wrong, with prompts that open the studio already filled in. For AI influencers, use reference-image models and never recreate a real person without consent. Every model runs on one credit balance, the cost shows before you generate, and failed runs are refunded.",
        faqs: [
          {
            q: "Can I use the prompts on these pages as they are?",
            a: "Yes. \"Use this prompt\" opens the studio with the model, aspect ratio and prompt filled in; swap the subject for your own and generate. You can also copy a prompt and use it elsewhere.",
          },
          {
            q: "Which model should I use for each job?",
            a: "Every use-case page lists the models that fit and why. Pick a reference-based model such as Kling 4.0 to keep a product or character exact, and Veo 3.1 or Seedance 2.5 when you need speech and sound.",
          },
        ],
      };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const text = copy(locale === "zh");
  const alternates = buildAlternates("/use-cases", locale);
  return {
    title: text.title,
    description: text.description,
    alternates: { canonical: alternates.canonical, languages: alternates.languages },
    openGraph: {
      type: "website",
      title: text.title,
      description: text.description,
      url: alternates.canonical,
      ...openGraphLocale(locale),
      images: defaultShareImages(text.title),
    },
  };
}

export default async function UseCasesIndex({ params }: Props) {
  const { locale } = await params;
  const lang = locale === "zh" ? "zh" : "en";
  const zh = lang === "zh";
  const text = copy(zh);
  const href = (path: string) => localizedHref(lang, path);
  const graph = featurePageGraph({
    path: "/use-cases",
    name: text.h1,
    description: text.description,
    locale: lang,
    faqs: text.faqs,
    dateModified: CONTENT_UPDATED.useCases,
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(graph) }} />
      <div className="help">
        <article className="help-inner uc-inner">
          <nav className="help-crumbs" aria-label={zh ? "面包屑" : "Breadcrumb"}>
            <Link href={href("/")}>{zh ? "首页" : "Home"}</Link>
          </nav>
          <h1 className="help-title">{text.h1}</h1>
          <p className="help-answer">{text.answer}</p>
          <div className="uc-cards">
            {USE_CASE_PAGES.map((page) => (
              <Link key={page.slug} className="uc-card" href={href(caseHref(page.slug))}>
                <strong>{pick(page.h1, zh)}</strong>
                <span>{pick(page.description, zh)}</span>
              </Link>
            ))}
          </div>
          <section className="help-section" aria-labelledby="uc-library">
            <h2 id="uc-library">{zh ? "按主题找提示词" : "Prompts by topic"}</h2>
            <ul>
              {PROMPT_TOPICS.map((topic) => (
                <li key={topic.id}>
                  <Link className="cmp-more" href={href(`/prompts#${topic.id}`)}>
                    {pick(topic.title, zh)}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          <section className="help-section" aria-labelledby="uc-faq">
            <h2 id="uc-faq">{zh ? "常见问题" : "Questions"}</h2>
            <div className="cmp-faq">
              {text.faqs.map((faq) => (
                <details key={faq.q}>
                  <summary>{faq.q}</summary>
                  <p>{faq.a}</p>
                </details>
              ))}
            </div>
          </section>
        </article>
      </div>
    </>
  );
}
