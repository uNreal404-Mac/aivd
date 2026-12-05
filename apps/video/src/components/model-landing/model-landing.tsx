import Link from "next/link";
import { preload } from "react-dom";
import { ArrowRight, AudioLines, Check, ChevronDown, Clapperboard, Image as ImageIcon, Sparkles } from "lucide-react";

import { WallCard } from "@/components/hf/wall-card";
import { InViewVideo } from "@/components/hf/in-view-video";
import { VideoPlayToggle } from "@/components/hf/video-play-toggle";
import { ModelPrompt } from "@/components/model-landing/model-prompt";
import { ModelCreditsGap } from "@/components/upgrade/credits-shortfall";
import { localizedHref } from "@/lib/du-home";
import { SAMPLE_PROMPTS, withPrompt } from "@/lib/home-showcase";
import {
  kindLabel,
  landingAbout,
  landingFaqs,
  landingHeadingName,
  landingHeadingSuffix,
  landingHighlights,
  landingHref,
  landingIntro,
  landingMedia,
  landingPrice,
  landingPriceAnswer,
  landingPriceRows,
  landingPromptTips,
  landingSpecs,
  landingTitle,
  landingUseCases,
  liveAlternative,
  relatedModels,
  studioHref,
  type LandingModel,
} from "@/lib/model-landing";
import { CONTENT_UPDATED, formatUpdated } from "@/config/content-dates";
import { siteConfig } from "@/config/site";
import { comparisonsFor } from "@/lib/compare-pages";
import { COST_PER_SECOND_PATH, hasPricingPage, pricingHref } from "@/lib/model-pricing-pages";
import { guideFor } from "@/lib/model-guides";
import { GOOGLE_SIGNUP_GIFT_CREDITS, NEW_USER_GIFT } from "@/config/pricing-user";
import { googleGiftClip } from "@/lib/signup-gift";
import { getLocaleUrl } from "@/lib/seo";
import { ORGANIZATION_ID, WEBSITE_ID, breadcrumbList, faqPage, jsonLd, pricingOffers, videoObject } from "@/lib/structured-data";
import { subscriptionsEnabled } from "@/lib/subscriptions";
import "@/components/hf/home-showcase.css";
import "./model-landing.css";

const WALL_RATIOS = ["3 / 4", "4 / 3", "1 / 1", "4 / 5", "16 / 10", "3 / 4"];
const KIND_ICON = { video: Clapperboard, image: ImageIcon, audio: AudioLines } as const;

/** A model's own page, from the shared landing data. */
export function ModelLanding({ model, lang }: { model: LandingModel; lang: string }) {
  const zh = lang.toLowerCase().startsWith("zh");
  const href = (path: string) => localizedHref(lang, path);
  const kind = kindLabel(model.kind);
  const KindIcon = KIND_ICON[model.kind];
  const specs = landingSpecs(model);
  const price = landingPrice(model);
  const priceRows = landingPriceRows(model);
  const priceAnswer = landingPriceAnswer(model, zh, NEW_USER_GIFT.enabled ? NEW_USER_GIFT.credits : 0);
  const highlights = landingHighlights(model);
  const media = landingMedia(model);
  // The hero picture (a clip's poster, or the still) is the largest thing on
  // the first screen: fetch it first.
  const heroStill = model.kind === "audio" ? undefined : media.hero.video ? media.hero.poster : media.hero.src;
  if (heroStill) preload(heroStill, { as: "image", fetchPriority: "high" });
  const faqs = landingFaqs(model, zh);
  const related = relatedModels(model);
  const comparisons = comparisonsFor(model.slug);
  const guide = guideFor(model.slug);
  const alternative = model.live ? undefined : liveAlternative(model);
  const target = model.live ? model : alternative;
  const title = landingTitle(model, zh);
  const headingName = landingHeadingName(model, zh);
  const about = landingAbout(model, zh);
  const promptTips = landingPromptTips(model, zh);
  const pageUrl = getLocaleUrl(landingHref(model.slug), zh ? "zh" : "en");
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${pageUrl}#webpage`,
        url: pageUrl,
        name: title,
        description: landingIntro(model, zh),
        inLanguage: zh ? "zh-CN" : "en",
        dateModified: CONTENT_UPDATED.models,
        isPartOf: { "@id": WEBSITE_ID },
        publisher: { "@id": ORGANIZATION_ID },
      },
      ...(model.kind === "video" && media.hero.video
        ? [
            videoObject({
              name: `${model.name} example video`,
              description: SAMPLE_PROMPTS[media.hero.src]?.[zh ? "zh" : "en"] ?? `${model.name} example generation on aivd.ai.`,
              contentUrl: `${siteConfig.url}${media.hero.src}`,
              thumbnailUrl: media.hero.poster ? `${siteConfig.url}${media.hero.poster}` : undefined,
              uploadDate: CONTENT_UPDATED.models,
              pageUrl,
            }),
          ]
        : []),
      ...(model.live
        ? [
            {
              "@type": "SoftwareApplication",
              name: `${model.name} on ${siteConfig.name}`,
              url: pageUrl,
              description: landingIntro(model, zh),
              applicationCategory: "MultimediaApplication",
              operatingSystem: "Web",
              publisher: { "@id": ORGANIZATION_ID },
              dateModified: CONTENT_UPDATED.models,
              offers: pricingOffers(lang),
            },
          ]
        : []),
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

  const steps = zh
    ? [
        {
          title: "写下想法",
          body:
            model.kind === "audio"
              ? "输入要读的文本，或描述想要的音乐和音效。"
              : model.kind === "image"
                ? "描述主体、场景、构图和风格，也可以上传参考图。"
                : "描述主体、场景、动作和风格，也可以上传参考图。",
        },
        {
          title: "调好参数",
          body:
            model.kind === "audio"
              ? "选择音色、语言或曲风，按钮上会实时显示本次要用的积分。"
              : model.kind === "image"
                ? "选择比例和画质，按钮上会实时显示本次要用的积分。"
                : "选择时长、比例和画质，按钮上会实时显示本次要用的积分。",
        },
        { title: "生成下载", body: "生成完成后可以预览、下载，失败会自动退回积分。" },
      ]
    : [
        {
          title: "Write the idea",
          body:
            model.kind === "audio"
              ? "Type the script, or describe the music and sound you want."
              : model.kind === "image"
                ? "Describe the subject, scene, composition and style, or add references."
                : "Describe the subject, scene, motion and style, or add references.",
        },
        {
          title: "Set the options",
          body:
            model.kind === "audio"
              ? "Pick the voice, language or style; the button shows the credit cost as you go."
              : model.kind === "image"
                ? "Pick ratio and quality; the button shows the credit cost as you go."
                : "Pick length, ratio and quality; the button shows the credit cost as you go.",
        },
        { title: "Generate and download", body: "Preview and download when it is done. Failed runs are refunded." },
      ];

  return (
    <div className="ml">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structuredData) }} />

      {/* 1. Hero: the picture fills the first screen, words sit centred at the foot */}
      <section
        className={`ml-hero ${model.kind === "audio" ? "ml-hero-audio" : ""}`}
        data-video-scope={model.kind !== "audio" && media.hero.video ? true : undefined}
      >
        <div className="ml-hero-media" aria-hidden="true">
          {model.kind === "audio" ? (
            <div className="ml-wave">
              {Array.from({ length: 64 }, (_, index) => (
                <span key={index} style={{ height: `${14 + Math.round(Math.abs(Math.sin(index * 0.55) * 64) + (index % 7) * 3)}%` }} />
              ))}
            </div>
          ) : media.hero.video ? (
            // Fills the first screen: with reduced motion it plays from the
            // play button only, since hover would amount to autoplay.
            <InViewVideo src={media.hero.src} poster={media.hero.poster} threshold={0.2} hoverPlay={false} deferAutoplay />
          ) : (
            <img src={media.hero.src} alt="" />
          )}
          <span className="ml-hero-shade" />
        </div>
        <div className="ml-hero-text">
          <p className="ml-kicker">
            <KindIcon aria-hidden="true" />
            {zh ? `AI ${kind.zh}模型` : `AI ${kind.en.toLowerCase()} model`}
            {model.live ? null : <span className="ml-soon">{zh ? "即将上线" : "Coming soon"}</span>}
            {model.live && model.badge ? <span className="ml-badge">{model.badge === "hot" ? (zh ? "热门" : "Hot") : zh ? "新" : "New"}</span> : null}
          </p>
          {/* The resolution tag sits beside the heading, not in it, so the
              heading reads "Veo 3.1 AI Video Generator", not "Veo 3.1720p".
              The name stays large; the searched-for action is a smaller line. */}
          <div className="ml-title-row">
            <h1 className="ml-title">
              {headingName}
              <span className="ml-title-sub"> {landingHeadingSuffix(model, zh)}</span>
            </h1>
            {highlights.find((item) => item.label.en === "Top resolution") ? (
              <span className="ml-title-tag">{highlights.find((item) => item.label.en === "Top resolution")?.big}</span>
            ) : null}
          </div>
          <p className="ml-intro">{landingIntro(model, zh)}</p>
          {target ? (
            <ModelPrompt
              href={href(studioHref(target))}
              placeholder={
                model.kind === "audio"
                  ? zh
                    ? "输入要读的文本，或描述想要的声音……"
                    : "Type a script or describe a sound…"
                  : zh
                    ? `描述你想用 ${target.name} 生成的画面……`
                    : `Describe what ${target.name} should make…`
              }
              label={model.live ? (zh ? "开始生成" : "Generate") : zh ? `用 ${target.name} 生成` : `Use ${target.name}`}
            />
          ) : null}
          <p className="ml-note">
            {model.live
              ? price
                ? zh
                  ? `${price.label.zh} · 生成前显示积分 · 失败自动退回`
                  : `${price.label.en} · cost shown before you start · failed runs refunded`
                : null
              : zh
                ? `${model.name} 还没有开放生成。现在可以先用 ${target?.name ?? "其他模型"} 创作。`
                : `${model.name} is not open yet. You can create with ${target?.name ?? "another model"} today.`}
          </p>
          {/* Before the click: the cheapest clip costs more than the visitor's credits (or the sign-up gift). */}
          {model.live && model.kind === "video" ? <ModelCreditsGap modelId={model.id} lang={lang} /> : null}
        </div>
        {model.kind === "audio" ? null : <span className="ml-hero-caption">{zh ? "示例画面" : "Sample"}</span>}
        {model.kind !== "audio" && media.hero.video ? <VideoPlayToggle zh={zh} className="ml-hero-play" /> : null}
      </section>

      {/* 1b. Brand overview for high-volume model searches */}
      {about ? (
        <section className="ml-section" aria-labelledby="ml-about">
          <div className="ml-head-c">
            <p className="ml-eyebrow">{zh ? "简介" : "About"}</p>
            <h2 id="ml-about" className="ml-h2">
              {zh ? `${headingName} 是什么` : `What ${headingName} is`}
            </h2>
          </div>
          <p className="ml-price-answer">{about}</p>
        </section>
      ) : null}

      {/* 2. Headline numbers, then the full list */}
      {highlights.length || specs.length ? (
        <section className="ml-section" aria-labelledby="ml-specs">
          <div className="ml-head-c">
            <p className="ml-eyebrow">{zh ? "参数" : "Specs"}</p>
            <h2 id="ml-specs" className="ml-h2">
              {model.live ? (zh ? `${headingName} 能做到什么` : `What ${headingName} can do`) : zh ? `${headingName} 的参数` : `${headingName} specs`}
            </h2>
          </div>
          {highlights.length ? (
            <div className={`ml-bento ml-bento-${Math.min(highlights.length, 5)}`}>
              {highlights.map((item) => (
                <div key={item.label.en} className="ml-big">
                  <span className="ml-big-num">
                    {item.big}
                    {(zh ? item.unit.zh : item.unit.en) ? <small>{zh ? item.unit.zh : item.unit.en}</small> : null}
                  </span>
                  <span className="ml-big-label">{zh ? item.label.zh : item.label.en}</span>
                </div>
              ))}
            </div>
          ) : null}
          {specs.length ? (
            <dl className="ml-specs">
              {specs.map((spec) => (
                <div key={spec.label.en} className="ml-spec">
                  <dt>{zh ? spec.label.zh : spec.label.en}</dt>
                  <dd>{zh ? spec.value.zh : spec.value.en}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </section>
      ) : null}

      {/* 3. Ideas wall */}
      {model.kind !== "audio" && target ? (
        <section className="ml-section" aria-labelledby="ml-ideas">
          <div className="ml-head-c">
            <p className="ml-eyebrow">{zh ? "灵感" : "Ideas"}</p>
            <h2 id="ml-ideas" className="ml-h2">{zh ? `用 ${model.name} 做同款` : `Make one with ${model.name}`}</h2>
            <p className="ml-sub">{zh ? "点一张，带着提示词去生成" : "Pick one to open the studio with its prompt"}</p>
          </div>
          <div className="hs-wall ml-wall">
            {media.wall.map((item, position) => {
              const text = item.prompt ? (zh ? item.prompt.zh : item.prompt.en) : undefined;
              return (
                <WallCard
                  key={item.media.src}
                  media={item.media}
                  href={href(withPrompt(studioHref(target), text))}
                  prompt={text}
                  cta={zh ? "做同款" : "Make one like this"}
                  ratio={WALL_RATIOS[position % WALL_RATIOS.length]}
                  position={position}
                  zh={zh}
                />
              );
            })}
          </div>
        </section>
      ) : null}

      {/* 4. Steps and use cases */}
      <section className="ml-section ml-two" aria-labelledby="ml-how">
        <div>
          <h2 id="ml-how" className="ml-h2">{zh ? `三步用 ${model.name} 创作` : `Create with ${model.name} in three steps`}</h2>
          <ol className="ml-steps">
            {steps.map((step, index) => (
              <li key={step.title} className="ml-step">
                <span className="ml-step-n">{index + 1}</span>
                <span>
                  <strong>{step.title}</strong>
                  <span>{step.body}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
        <div>
          <h2 className="ml-h2">{zh ? "适合用来做" : "Good for"}</h2>
          <ul className="ml-uses">
            {landingUseCases(model, zh).map((item) => (
              <li key={item}>
                <Check aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 4b. Practical prompting & workflow tips */}
      <section className="ml-section" aria-labelledby="ml-tips">
        <div className="ml-head-c">
          <p className="ml-eyebrow">{zh ? "技巧" : "Tips"}</p>
          <h2 id="ml-tips" className="ml-h2">
            {zh ? `用好 ${model.name} 的实用建议` : `Practical tips for ${model.name}`}
          </h2>
        </div>
        <ul className="ml-uses">
          {promptTips.map((tip) => (
            <li key={tip}>
              <Check aria-hidden="true" />
              {tip}
            </li>
          ))}
        </ul>
      </section>

      {/* Price: a one-sentence answer and the table behind it, for price searches. */}
      {priceAnswer ? (
        <section className="ml-section" aria-labelledby="ml-price">
          <div className="ml-head-c">
            <p className="ml-eyebrow">{zh ? "价格" : "Price"}</p>
            <h2 id="ml-price" className="ml-h2">
              {zh ? `${model.name} 多少钱一${model.kind === "video" ? "条" : model.kind === "image" ? "张" : "次"}？` : `How much does ${model.name} cost?`}
            </h2>
          </div>
          <p className="ml-price-answer">{priceAnswer}</p>
          <table className="ml-price-table">
            <thead>
              <tr>
                <th scope="col">{zh ? "选项" : "Option"}</th>
                <th scope="col">{zh ? "积分" : "Credits"}</th>
                <th scope="col">{zh ? "约合美元" : "Cost in US$"}</th>
              </tr>
            </thead>
            <tbody>
              {priceRows.map((row) => (
                <tr key={row.option.en}>
                  <th scope="row">{zh ? row.option.zh : row.option.en}</th>
                  <td>{row.credits.toLocaleString("en-US")}</td>
                  <td>{row.cost}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="ml-updated">
            {subscriptionsEnabled()
              ? zh
                ? "“约合美元”按各订阅套餐的积分单价换算（最便宜的是年付大套餐，最贵的是月付入门套餐）。价格更新于 "
                : "“Cost in US$” uses the credit price of each subscription, from the largest yearly plan to the smallest monthly one. Prices last updated "
              : zh
                ? "“约合美元”按各积分包的积分单价换算（最便宜的是最大的积分包，最贵的是最小的积分包）。价格更新于 "
                : "“Cost in US$” uses the credit price of each credit pack, from the largest pack to the smallest. Prices last updated "}
            <time dateTime={CONTENT_UPDATED.models}>{formatUpdated(CONTENT_UPDATED.models, zh)}</time>
            {zh ? "。" : "."}{" "}
            {model.kind === "video" ? (
              <>
                <Link href={href(hasPricingPage(model.slug) ? pricingHref(model.slug) : COST_PER_SECOND_PATH)}>
                  {hasPricingPage(model.slug)
                    ? zh
                      ? `${model.name} 每种时长和画质的完整价格表 →`
                      : `Full ${model.name} price list by length and quality →`
                    : zh
                      ? "所有视频模型的每秒价格 →"
                      : "Cost per second for every video model →"}
                </Link>
                <span> · </span>
                <Link href={href("/ai-video-pricing")}>{zh ? "完整 AI 视频价格索引" : "Full AI Video Pricing Index"}</Link>
              </>
            ) : null}
          </p>
        </section>
      ) : null}

      {/* 5. FAQ */}
      <section className="ml-section" aria-labelledby="ml-faq">
        <div className="ml-head-c">
          <p className="ml-eyebrow">{zh ? "常见问题" : "FAQ"}</p>
          <h2 id="ml-faq" className="ml-h2">{zh ? "使用前常问的问题" : "Questions"}</h2>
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

      {/* 6. Other models */}
      {related.length || comparisons.length ? (
        <section className="ml-section" aria-labelledby="ml-more">
          <div className="ml-head-c">
            <p className="ml-eyebrow">{zh ? "更多模型" : "More models"}</p>
            <h2 id="ml-more" className="ml-h2">
              {comparisons.length
                ? zh
                  ? "同类模型与对比"
                  : `Similar models and comparisons`
                : zh
                  ? `其他 AI ${kind.zh}模型`
                  : `Other AI ${kind.en.toLowerCase()} models`}
            </h2>
          </div>
          <div className="ml-related">
            {guide ? (
              <Link href={href(`/guides/${guide}`)} className="ml-rel">
                <span className="ml-rel-name">{zh ? `不订阅怎么用 ${model.name}` : `Use ${model.name} without a subscription`}</span>
                <span className="ml-rel-desc">{zh ? "每条多少钱，每个积分包能生成多少条" : "What a clip costs and how many each credit pack makes"}</span>
                <ArrowRight className="ml-rel-go" aria-hidden="true" />
              </Link>
            ) : null}
            {comparisons.map((item) => (
              <Link key={item.slug} href={href(`/compare/${item.slug}`)} className="ml-rel">
                <span className="ml-rel-name">{zh ? `${model.name} vs ${item.other.name} 哪个好？` : `${model.name} vs ${item.other.name}`}</span>
                <span className="ml-rel-desc">{zh ? "价格、时长、分辨率和音画同步，逐项对比" : "Price, length, resolution and sound, side by side"}</span>
                <ArrowRight className="ml-rel-go" aria-hidden="true" />
              </Link>
            ))}
            {related.map((item) => (
              <Link key={item.slug} href={href(landingHref(item.slug))} className="ml-rel">
                <span className="ml-rel-name">
                  {item.name}
                  {item.live ? null : <span className="ml-soon">{zh ? "即将上线" : "Soon"}</span>}
                </span>
                <span className="ml-rel-desc">{zh ? item.desc.zh : item.desc.en}</span>
                <ArrowRight className="ml-rel-go" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* 7. Closing call to action */}
      {target ? (
        <section className="ml-cta">
          <Sparkles aria-hidden="true" />
          <h2 className="ml-cta-title">{zh ? `现在就用 ${target.name} 试一次` : `Try ${target.name} now`}</h2>
          <p>
            {model.kind === "video" && !(NEW_USER_GIFT.enabled && googleGiftClip())
              ? zh ? `新用户注册即送 ${NEW_USER_GIFT.credits} 积分，可以先免费试图片生成；视频需要购买积分。` : `New accounts get ${NEW_USER_GIFT.credits} free credits to try image generation; videos need purchased credits.`
              : zh ? `用 Google 注册送 ${GOOGLE_SIGNUP_GIFT_CREDITS} 积分，可以免费生成第一条作品；邮箱注册送 ${NEW_USER_GIFT.credits} 积分。` : `Sign up with Google for ${GOOGLE_SIGNUP_GIFT_CREDITS} free credits to make a first creation; email sign-ups get ${NEW_USER_GIFT.credits}.`}
          </p>
          <Link href={href(studioHref(target))} className="ml-cta-btn">
            {zh ? "打开生成器" : "Open the generator"}
            <ArrowRight aria-hidden="true" />
          </Link>
        </section>
      ) : null}
    </div>
  );
}
