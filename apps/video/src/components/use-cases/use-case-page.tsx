import Link from "next/link";

import { PromptCards } from "@/components/use-cases/prompt-cards";
import { CONTENT_UPDATED, formatUpdated } from "@/config/content-dates";
import { NEW_USER_GIFT } from "@/config/pricing-user";
import { comparePage, compareSlugs } from "@/lib/compare-pages";
import { localizedHref } from "@/lib/locale-path";
import { getLandingModel, landingHref, landingPriceRows } from "@/lib/model-landing";
import { giftVideoUnit } from "@/lib/pricing-offers";
import { USE_CASE_PAGES, pick, caseHref, type UseCasePage } from "@/lib/use-case-pages";
import "@/styles/legal-tokens.css";
import "@/components/help/help.css";
import "@/components/compare/compare.css";
import "./use-cases.css";

/** Model cards for the models that can generate today. */
export function liveModels(page: UseCasePage) {
  return page.models.flatMap((entry) => {
    const model = getLandingModel(entry.slug);
    return model?.live ? [{ model, why: entry.why }] : [];
  });
}

/** Comparisons on the page, while both of their models are live. */
export function liveComparisons(page: UseCasePage, zh: boolean) {
  const live = new Set(compareSlugs());
  return page.compare.flatMap((slug) => {
    const compare = live.has(slug) ? comparePage(slug, zh) : null;
    return compare ? [{ slug, label: compare.h1 }] : [];
  });
}

/**
 * The page's questions plus one on cost, worked out from the live price of
 * its first model and the current sign-up gift, so it never goes stale.
 */
export function caseFaqs(page: UseCasePage, zh: boolean): { q: string; a: string }[] {
  const faqs = page.faqs.map((faq) => ({ q: pick(faq.q, zh), a: pick(faq.a, zh) }));
  const first = liveModels(page).find(({ model }) => model.kind === "video");
  const row = first ? landingPriceRows(first.model)[0] : undefined;
  if (!first || !row) return faqs;
  const gift = NEW_USER_GIFT.enabled ? NEW_USER_GIFT.credits : 0;
  const giftCovers = gift > 0 && giftVideoUnit(gift);
  const giftLine = !gift
    ? ""
    : giftCovers
      ? zh
        ? `新账号赠送 ${gift} 积分（${NEW_USER_GIFT.validDays} 天有效），够先做一条视频试试。`
        : `New accounts get ${gift} free credits (valid ${NEW_USER_GIFT.validDays} days), enough to try a video first.`
      : zh
        ? `新账号赠送 ${gift} 积分（${NEW_USER_GIFT.validDays} 天有效），可以先用来生成图片；视频需要购买积分包。`
        : `New accounts get ${gift} free credits (valid ${NEW_USER_GIFT.validDays} days), which cover images; video needs a credit pack.`;
  faqs.push({
    q: zh ? "做一条要花多少钱？" : "How much does one clip cost?",
    a: zh
      ? `以 ${first.model.name} 为例，最低一档（${row.option.zh}）是 ${row.credits} 积分，约合 ${row.cost}。生成按钮上会显示准确积分，失败自动退回，不需要订阅。${giftLine}`
      : `On ${first.model.name}, the lowest option (${row.option.en}) is ${row.credits} credits, about ${row.cost}. The generate button shows the exact cost, failed runs are refunded, and no subscription is needed. ${giftLine}`.trim(),
  });
  return faqs;
}

export function UseCasePageView({ page, lang }: { page: UseCasePage; lang: string }) {
  const zh = lang === "zh";
  const href = (path: string) => localizedHref(lang, path);
  const models = liveModels(page);
  const comparisons = liveComparisons(page, zh);
  const faqs = caseFaqs(page, zh);
  const others = USE_CASE_PAGES.filter((item) => item.slug !== page.slug);
  return (
    <div className="help">
      <article className="help-inner uc-inner">
        <nav className="help-crumbs" aria-label={zh ? "面包屑" : "Breadcrumb"}>
          <Link href={href("/")}>{zh ? "首页" : "Home"}</Link>
          <span aria-hidden="true">/</span>
          <Link href={href("/use-cases")}>{zh ? "用途" : "Use cases"}</Link>
        </nav>
        <h1 className="help-title">{pick(page.h1, zh)}</h1>
        <p className="help-updated">
          {zh ? "最后更新：" : "Last updated: "}
          <time dateTime={CONTENT_UPDATED.useCases}>{formatUpdated(CONTENT_UPDATED.useCases, zh)}</time>
        </p>
        <p className="help-answer">{pick(page.answer, zh)}</p>

        {page.sample ? (
          <figure className="uc-sample">
            <video
              src={page.sample.media.src}
              poster={page.sample.media.poster}
              muted
              loop
              playsInline
              controls
              preload="none"
              style={{ aspectRatio: page.sample.media.aspectRatio }}
            />
            <figcaption>{pick(page.sample.caption, zh)}</figcaption>
          </figure>
        ) : null}

        <section className="help-section" aria-labelledby="uc-prompts">
          <h2 id="uc-prompts">{zh ? "一键套用的提示词" : "Prompts you can use in one click"}</h2>
          <p>
            {zh
              ? "点“用这条提示词生成”会打开工作台，模型、比例和提示词都已填好；改一改主体再生成即可。提示词用英文，模型理解得最准确。"
              : "Each button opens the studio with the model, aspect ratio and prompt filled in. Change the subject to your own, then generate."}
          </p>
          <PromptCards prompts={page.prompts} lang={lang} />
        </section>

        <section className="help-section" aria-labelledby="uc-steps">
          <h2 id="uc-steps">{pick(page.steps.heading, zh)}</h2>
          <ol className="uc-steps">
            {page.steps.items.map((item) => (
              <li key={item.en}>{pick(item, zh)}</li>
            ))}
          </ol>
        </section>

        <section className="help-section" aria-labelledby="uc-tips">
          <h2 id="uc-tips">{pick(page.tips.heading, zh)}</h2>
          <ul>
            {page.tips.items.map((item) => (
              <li key={item.en}>{pick(item, zh)}</li>
            ))}
          </ul>
        </section>

        {models.length ? (
          <section className="help-section" aria-labelledby="uc-models">
            <h2 id="uc-models">{zh ? "适合这个用途的模型" : "Models that suit this job"}</h2>
            <div className="uc-models">
              {models.map(({ model, why }) => (
                <Link key={model.slug} className="uc-model" href={href(landingHref(model.slug))}>
                  <strong>{model.name}</strong>
                  <span>{pick(why, zh)}</span>
                </Link>
              ))}
            </div>
            {comparisons.length ? (
              <p className="uc-compare">
                {zh ? "还在挑模型？看看对比：" : "Still choosing? Read the comparisons: "}
                {comparisons.map((item, index) => (
                  <span key={item.slug}>
                    {index ? (zh ? "，" : ", ") : null}
                    <Link className="cmp-more" href={href(`/compare/${item.slug}`)}>
                      {item.label}
                    </Link>
                  </span>
                ))}
              </p>
            ) : null}
          </section>
        ) : null}

        <section className="help-section" aria-labelledby="uc-faq">
          <h2 id="uc-faq">{zh ? "常见问题" : "Questions"}</h2>
          <div className="cmp-faq">
            {faqs.map((faq, index) => (
              <details key={faq.q} open={index === 0}>
                <summary>{faq.q}</summary>
                <p>{faq.a}</p>
              </details>
            ))}
          </div>
        </section>

        <aside className="help-more">
          <h2>{zh ? "更多用途和提示词" : "More use cases and prompts"}</h2>
          <ul>
            {others.map((item) => (
              <li key={item.slug}>
                <Link href={href(caseHref(item.slug))}>{pick(item.h1, zh)}</Link>
              </li>
            ))}
            <li>
              <Link href={href("/prompts")}>{zh ? "AI 视频提示词库" : "AI video prompt library"}</Link>
            </li>
            <li>
              <Link href={href("/pricing")}>{zh ? "价格与积分包" : "Pricing and credit packs"}</Link>
            </li>
          </ul>
        </aside>
      </article>
    </div>
  );
}
