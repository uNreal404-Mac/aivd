import type { Metadata } from "next";
import Link from "next/link";

import { PromptCards } from "@/components/use-cases/prompt-cards";
import { CONTENT_UPDATED, formatUpdated } from "@/config/content-dates";
import type { Locale } from "@/config/i18n-config";
import { localizedHref } from "@/lib/locale-path";
import { getLandingModel, landingHref } from "@/lib/model-landing";
import { PROMPT_COUNT, PROMPT_TOPICS } from "@/lib/prompt-library";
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
        title: "AI 视频提示词库：一键套用的提示词",
        description: `AI 视频和图片提示词库：通用视频、JSON 结构化、图生视频、80 年代照片、角色设定图和 Nano Banana，共 ${PROMPT_COUNT} 条，点一下就能在工作台里生成。`,
        h1: "AI 视频提示词库",
        answer:
          "这里按主题整理了可以直接用的提示词。每条都标明会用哪个模型、什么比例、是否带声音；点“用这条提示词生成”就会打开工作台并填好，改掉主体再生成即可。提示词保留英文原文，因为模型对英文的理解最准确。",
        faqs: [
          {
            q: "AI 视频提示词怎么写效果最好？",
            a: "按顺序写清主体、动作、场景、镜头运动和光线，支持声音的模型再加上声音。一次只描述一个主要动作，少用“高质量、超清”这类空泛的词。",
          },
          {
            q: "这些提示词能用在其他工具里吗？",
            a: "可以，点“复制”即可。不过每个模型对写法的反应不同，这里的提示词是按标注的模型调过的，在 aivd.ai 上效果最稳定。",
          },
          {
            q: "套用提示词要额外付费吗？",
            a: "不用。浏览、复制和载入提示词都免费，只有真正点生成时才按所选模型扣积分，生成按钮上会显示准确数量，失败自动退回。",
          },
          {
            q: "JSON 提示词比普通提示词效果更好吗？",
            a: "不一定更好，但更容易修改和复用：每个字段单独写，换镜头或换光线时不会影响其他部分，适合要保持一致的一组镜头。",
          },
        ],
      }
    : {
        title: "AI Video Prompt Library: Copy & Use Prompts",
        description: `A prompt library for AI video and images: video, JSON, image-to-video, 1980s photo, character sheet and Nano Banana prompts. ${PROMPT_COUNT} prompts, each one click from the studio.`,
        h1: "AI video prompt library",
        answer:
          "Prompts that work, grouped by topic. Each one shows the model it opens with, the aspect ratio and whether sound is on. \"Use this prompt\" opens the studio with everything filled in, so you only swap the subject and generate.",
        faqs: [
          {
            q: "How do I write a good AI video prompt?",
            a: "Name the subject, the action, the setting, the camera move and the light, in that order, then the sound if the model has it. Describe one main action per clip and skip empty words such as \"high quality\" or \"ultra HD\".",
          },
          {
            q: "Can I use these prompts in other tools?",
            a: "Yes, use the Copy button. Each model reacts to wording a little differently; these prompts were written for the model shown on each card and work most reliably there.",
          },
          {
            q: "Do prompts cost anything?",
            a: "No. Browsing, copying and loading prompts is free. You only spend credits when you generate, the exact amount shows on the generate button, and failed runs are refunded.",
          },
          {
            q: "Are JSON prompts better than plain prompts?",
            a: "Not by themselves, but they are easier to edit and reuse: each field stands alone, so you can change the camera or the light without rewriting the rest, which helps keep a series of shots consistent.",
          },
        ],
      };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const text = copy(locale === "zh");
  const alternates = buildAlternates("/prompts", locale);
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
    twitter: { card: "summary_large_image", title: text.title, description: text.description, images: defaultShareImages(text.title) },
  };
}

export default async function PromptsPage({ params }: Props) {
  const { locale } = await params;
  const lang = locale === "zh" ? "zh" : "en";
  const zh = lang === "zh";
  const text = copy(zh);
  const href = (path: string) => localizedHref(lang, path);
  const graph = featurePageGraph({
    path: "/prompts",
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
            <span aria-hidden="true">/</span>
            <Link href={href("/templates")}>{zh ? "模板" : "Templates"}</Link>
          </nav>
          <h1 className="help-title">{text.h1}</h1>
          <p className="help-updated">
            {zh ? "最后更新：" : "Last updated: "}
            <time dateTime={CONTENT_UPDATED.useCases}>{formatUpdated(CONTENT_UPDATED.useCases, zh)}</time>
          </p>
          <p className="help-answer">{text.answer}</p>

          <nav aria-label={zh ? "提示词主题" : "Prompt topics"}>
            <ul className="uc-toc">
              {PROMPT_TOPICS.map((topic) => (
                <li key={topic.id}>
                  <a href={`#${topic.id}`}>{pick(topic.title, zh)}</a>
                </li>
              ))}
            </ul>
          </nav>

          {PROMPT_TOPICS.map((topic) => {
            const models = topic.models.flatMap((slug) => {
              const model = getLandingModel(slug);
              return model?.live ? [model] : [];
            });
            return (
              <section key={topic.id} id={topic.id} className="help-section uc-topic" aria-labelledby={`${topic.id}-h`}>
                <h2 id={`${topic.id}-h`}>{pick(topic.title, zh)}</h2>
                <p>{pick(topic.intro, zh)}</p>
                {models.length ? (
                  <p className="uc-topic-models">
                    {zh ? "适用模型：" : "Written for: "}
                    {models.map((model, index) => (
                      <span key={model.slug}>
                        {index ? (zh ? "、" : ", ") : null}
                        <Link href={href(landingHref(model.slug))}>{model.name}</Link>
                      </span>
                    ))}
                  </p>
                ) : null}
                <PromptCards prompts={topic.prompts} lang={lang} />
              </section>
            );
          })}

          <section className="help-section" aria-labelledby="pl-faq">
            <h2 id="pl-faq">{zh ? "常见问题" : "Questions"}</h2>
            <div className="cmp-faq">
              {text.faqs.map((faq, index) => (
                <details key={faq.q} open={index === 0}>
                  <summary>{faq.q}</summary>
                  <p>{faq.a}</p>
                </details>
              ))}
            </div>
          </section>

          <aside className="help-more">
            <h2>{zh ? "按用途找做法" : "Prompts by use case"}</h2>
            <ul>
              {USE_CASE_PAGES.map((page) => (
                <li key={page.slug}>
                  <Link href={href(caseHref(page.slug))}>{pick(page.h1, zh)}</Link>
                </li>
              ))}
              <li>
                <Link href={href("/templates")}>{zh ? "AI 视频模板" : "AI video templates"}</Link>
              </li>
            </ul>
          </aside>
        </article>
      </div>
    </>
  );
}
