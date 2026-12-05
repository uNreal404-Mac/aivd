import Link from "next/link";
import { ArrowRight, AudioLines, ChevronDown, Clapperboard, Image as ImageIcon } from "lucide-react";

import { NotifyForm } from "@/components/model-landing/notify-form";
import { CONTENT_UPDATED } from "@/config/content-dates";
import { localizedHref } from "@/lib/du-home";
import { kindLabel, landingFaqs, landingHeadingSuffix, landingHref, landingIntro, landingTitle, liveAlternative, relatedModels, studioHref, type LandingModel } from "@/lib/model-landing";
import { getLocaleUrl } from "@/lib/seo";
import { ORGANIZATION_ID, WEBSITE_ID, breadcrumbList, faqPage, jsonLd } from "@/lib/structured-data";
import { getUpcomingModel } from "@/lib/upcoming-models";
import "@/components/hf/home-showcase.css";
import "./model-landing.css";

const KIND_ICON = { video: Clapperboard, image: ImageIcon, audio: AudioLines } as const;

function formatDate(date: string, zh: boolean): string {
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString(zh ? "zh-CN" : "en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

/**
 * Page for a model that is announced but cannot generate yet: indexable, says
 * so plainly, lists what is known with sources, and takes launch sign-ups.
 * At launch the same URL renders ModelLanding instead.
 */
export function ModelPreindex({ model, lang }: { model: LandingModel; lang: string }) {
  const zh = lang.toLowerCase().startsWith("zh");
  const href = (path: string) => localizedHref(lang, path);
  const upcoming = getUpcomingModel(model.slug);
  const kind = kindLabel(model.kind);
  const KindIcon = KIND_ICON[model.kind];
  const faqs = landingFaqs(model, zh);
  const alternative = liveAlternative(model);
  const related = relatedModels(model, 3);
  const suggestions = [...(alternative ? [alternative] : []), ...related.filter((item) => item.slug !== alternative?.slug)].slice(0, 3);
  const pageUrl = getLocaleUrl(landingHref(model.slug), zh ? "zh" : "en");
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${pageUrl}#webpage`,
        url: pageUrl,
        name: landingTitle(model, zh),
        description: landingIntro(model, zh),
        inLanguage: zh ? "zh-CN" : "en",
        dateModified: CONTENT_UPDATED.models,
        isPartOf: { "@id": WEBSITE_ID },
        publisher: { "@id": ORGANIZATION_ID },
      },
      faqPage(faqs, lang),
      breadcrumbList(
        [
          { name: zh ? "首页" : "Home", path: "/" },
          { name: zh ? "AI 模型" : "Models", path: "/models" },
          { name: model.name, path: landingHref(model.slug) },
        ],
        lang,
      ),
    ],
  };

  return (
    <div className="ml">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structuredData) }} />

      <section className="ml-pre-hero">
        <p className="ml-kicker">
          <KindIcon aria-hidden="true" />
          {zh ? `AI ${kind.zh}模型` : `AI ${kind.en.toLowerCase()} model`}
          <span className="ml-soon">{zh ? "尚未上线" : "Not live yet"}</span>
        </p>
        <h1 className="ml-title">
          {model.name}
          <span className="ml-title-sub"> {landingHeadingSuffix(model, zh)}</span>
        </h1>
        <p className="ml-intro">{landingIntro(model, zh)}</p>
        <p className="ml-pre-status">
          <strong>{zh ? `${model.name} 现在还不能在 aivd.ai 生成。` : `${model.name} can't generate on aivd.ai yet.`}</strong>{" "}
          {zh ? "上线后，这个页面会在同一个网址变成它的生成器。" : "When it launches, this same page becomes its generator."}
          {upcoming ? (
            <>
              {" "}
              {zh ? `发布消息：${formatDate(upcoming.announced, zh)}` : `Announced ${formatDate(upcoming.announced, zh)}`}
              {upcoming.vendor ? (zh ? `，${upcoming.vendor}` : ` by ${upcoming.vendor}`) : ""}
              {upcoming.expected ? (zh ? `。预计：${upcoming.expected.zh}` : `. Expected: ${upcoming.expected.en}`) : ""}
              {"."}
            </>
          ) : null}
        </p>
        <NotifyForm slug={model.slug} name={model.name} locale={zh ? "zh" : "en"} />
        <p className="ml-note">{zh ? "只在上线时发一封邮件，不做别的用途。" : "One email at launch. Nothing else."}</p>
      </section>

      <section className="ml-section" aria-labelledby="ml-known">
        <div className="ml-head-c">
          <p className="ml-eyebrow">{zh ? "已知信息" : "What we know"}</p>
          <h2 id="ml-known" className="ml-h2">
            {zh ? `${model.name} 已公布的信息` : `What's known about ${model.name}`}
          </h2>
          <p className="ml-sub">{zh ? "每一条都附来源，有新消息就更新" : "Each point links to its source; updated when there is news"}</p>
        </div>
        {upcoming?.known.length ? (
          <ul className="ml-pre-facts">
            {upcoming.known.map((item) => (
              <li key={item.fact.en}>
                <span>{zh ? item.fact.zh : item.fact.en}</span>
                <a href={item.source.url} target="_blank" rel="noopener noreferrer">
                  {zh ? "来源：" : "Source: "}
                  {item.source.label}
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="ml-pre-empty">{zh ? "除了发布消息本身，目前还没有更多公开信息。" : "Beyond the announcement itself, nothing more has been published yet."}</p>
        )}
      </section>

      {suggestions.length ? (
        <section className="ml-section" aria-labelledby="ml-live">
          <div className="ml-head-c">
            <p className="ml-eyebrow">{zh ? "现在就能用" : "Available today"}</p>
            <h2 id="ml-live" className="ml-h2">{zh ? `等 ${model.name} 的时候，先试试这些` : `While you wait for ${model.name}`}</h2>
            <p className="ml-sub">{zh ? "积分通用，上线后同一份余额可以直接用" : "Credits work across every model, so your balance is ready at launch"}</p>
          </div>
          <div className="ml-related">
            {suggestions.map((item) => (
              <Link key={item.slug} href={href(landingHref(item.slug))} className="ml-rel">
                <span className="ml-rel-name">{item.name}</span>
                <span className="ml-rel-desc">{zh ? item.desc.zh : item.desc.en}</span>
                <ArrowRight className="ml-rel-go" aria-hidden="true" />
              </Link>
            ))}
          </div>
          {alternative ? (
            <p className="ml-pre-empty">
              <Link href={href(studioHref(alternative))} className="ml-cta-btn">
                {zh ? `用 ${alternative.name} 生成` : `Create with ${alternative.name}`}
                <ArrowRight aria-hidden="true" />
              </Link>
            </p>
          ) : null}
        </section>
      ) : null}

      <section className="ml-section" aria-labelledby="ml-faq">
        <div className="ml-head-c">
          <p className="ml-eyebrow">FAQ</p>
          <h2 id="ml-faq" className="ml-h2">{zh ? "常见问题" : "Questions"}</h2>
        </div>
        <div className="ml-faq">
          {faqs.map((faq, index) => (
            <details key={faq.q} open={index === 0}>
              <summary>
                {faq.q}
                <ChevronDown aria-hidden="true" />
              </summary>
              <p>{faq.a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
