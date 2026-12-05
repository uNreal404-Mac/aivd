"use client";

import type { ReactNode } from "react";
import { AudioLines, Check, ChevronDown, Image as ImageIcon, Video } from "lucide-react";

import { CREDIT_EXPIRATION, REFUND_POLICY } from "@/config/pricing-user";
import {
  type PaidTier,
  type PlanOffer,
  creditPriceUsd,
  generationsFor,
  type packOffers,
  usd,
} from "@/lib/pricing-offers";
import { ALL_PRICING_UNITS, PRICING_UNITS } from "@/lib/pricing-units";
import "./pricing-cards.css";

type Pack = ReturnType<typeof packOffers>[number];
type Action = (options: { productId: string; label: string; className: string }) => ReactNode;

const count = (value: number) => value.toLocaleString("en-US");

/** Lowest and highest of a list, as "a–b" (or just "a" when they match). */
function span(values: number[]): string {
  const low = Math.min(...values);
  const high = Math.max(...values);
  return low === high ? count(low) : `${count(low)}–${count(high)}`;
}

/**
 * What a credit balance makes, one model at a time: every video model on its own row
 * (with the per-clip price at this card's credit price), then images and voice as ranges
 * across their models. All figures come from PRICING_UNITS, so the cards and the full
 * price table never disagree.
 */
function MakesList({ credits, zh, perCreditUsd }: { credits: number; zh: boolean; perCreditUsd?: number }) {
  const videos = PRICING_UNITS.filter((unit) => unit.kind === "video" && unit.credits > 0);
  const images = PRICING_UNITS.filter((unit) => unit.kind === "image" && unit.credits > 0);
  const voices = PRICING_UNITS.filter((unit) => unit.kind === "audio" && unit.credits > 0);
  return (
    <ul className="pc-makes" aria-label={zh ? "这些积分能做什么（任选其一）" : "What these credits make (any one of)"}>
      <li className="pc-makes-head">{zh ? "全部用来做其中一种，大约能做" : "Spend it all on one, and you get about"}</li>
      {videos.map((unit) => {
        const made = generationsFor(credits, unit.credits);
        const each = perCreditUsd ? usd(unit.credits * perCreditUsd, 2) : null;
        return (
          <li key={unit.id}>
            <span className="pc-make-name">
              <Video className="pc-make-icon" aria-hidden="true" />
              <span>{unit.name}</span>
            </span>
            <strong>
              {count(made)} {zh ? "条" : made === 1 ? "clip" : "clips"}
              {each ? <small className="pc-each">{zh ? `${each}/条` : `${each} each`}</small> : null}
            </strong>
          </li>
        );
      })}
      {images.length ? (
        <li>
          <span className="pc-make-name">
            <ImageIcon className="pc-make-icon" aria-hidden="true" />
            <span>{zh ? `图片 · 常用 ${images.length} 个` : `Images · top ${images.length}`}</span>
          </span>
          <strong>
            {span(images.map((unit) => generationsFor(credits, unit.credits)))} {zh ? "张" : ""}
          </strong>
        </li>
      ) : null}
      {voices.length ? (
        <li>
          <span className="pc-make-name">
            <AudioLines className="pc-make-icon" aria-hidden="true" />
            <span>{zh ? `配音 · ${voices.length} 个模型` : `Voice · ${voices.length} models`}</span>
          </span>
          <strong>
            {span(voices.map((unit) => generationsFor(credits, unit.credits)))} {zh ? "千字" : "k chars"}
          </strong>
        </li>
      ) : null}
      <li className="pc-makes-all">
        <a href={zh ? "/zh/pricing#rates" : "/pricing#rates"}>
          {zh
            ? `全部 ${kindCount("video")} 个视频、${kindCount("image")} 个图片、${kindCount("audio")} 个配音模型都能用 · 看完整价目表`
            : `All ${kindCount("video")} video, ${kindCount("image")} image and ${kindCount("audio")} voice models included · Full price list`}
        </a>
      </li>
    </ul>
  );
}

function kindCount(kind: "video" | "image" | "audio"): number {
  return ALL_PRICING_UNITS.filter((unit) => unit.kind === kind).length;
}

/** Whole percent more credits per dollar than the smallest pack gives. */
export function packBonusPercent(pack: Pack, packs: Pack[]): number {
  const base = packs.reduce((low, item) => (item.priceUsd < low.priceUsd ? item : low), packs[0]);
  return Math.round((pack.credits / pack.priceUsd / (base.credits / base.priceUsd) - 1) * 100);
}

const PLAN_COPY: Record<PaidTier, { name: string; zh: string; en: string }> = {
  basic: { name: "Basic", zh: "偶尔做几条，个人尝试", en: "For a few clips a month" },
  pro: { name: "Pro", zh: "每周都在出片的创作者", en: "For creators publishing every week" },
  ultimate: { name: "Ultimate", zh: "高频产出、团队和接单", en: "For heavy output, teams and client work" },
};

/**
 * The three plans. One accent colour, the price as the largest thing on the
 * card, and what the month's credits make instead of a list of adjectives.
 * Every number comes from the pricing config.
 */
export function PlanCards({
  zh,
  plans,
  period,
  firstPurchase,
  action,
}: {
  zh: boolean;
  plans: PlanOffer[];
  period: "month" | "year";
  /** True when the signed-in account has never paid; the first-month price shows only then. */
  firstPurchase: boolean | null;
  action: Action;
}) {
  return (
    <div className="pc-grid pc-grid-plans">
      {plans.map((plan) => {
        const copy = PLAN_COPY[plan.tier];
        const firstMonth = period === "month" && firstPurchase === true ? plan.firstMonthPriceUsd : null;
        const price = period === "year" ? plan.yearlyPerMonthUsd : (firstMonth ?? plan.monthlyPriceUsd);
        const note =
          period === "year"
            ? zh
              ? `按年付 ${usd(plan.yearlyPriceUsd)}，比月付省 ${usd(plan.yearlySavingUsd)}`
              : `${usd(plan.yearlyPriceUsd)} billed yearly, ${usd(plan.yearlySavingUsd)} less than monthly`
            : firstMonth !== null
              ? zh
                ? `首月价，之后 ${usd(plan.monthlyPriceUsd)}/月，随时取消`
                : `First month, then ${usd(plan.monthlyPriceUsd)}/mo. Cancel anytime`
              : zh
                ? "按月计费，随时取消"
                : "Billed monthly. Cancel anytime";
        const grant =
          period === "year"
            ? zh
              ? `全年 ${count(plan.creditsPerYear)} 积分，每月到账 ${count(plan.creditsPerMonth)}`
              : `${count(plan.creditsPerYear)} credits a year, ${count(plan.creditsPerMonth)} released each month`
            : zh
              ? "每月到账，当月有效"
              : "Granted monthly, valid 30 days";
        return (
          <article key={plan.tier} className="pc-card" data-popular={plan.popular || undefined}>
            <header className="pc-head">
              <h3 className="pc-name">{copy.name}</h3>
              {plan.popular ? <span className="pc-flag">{zh ? "最多人选" : "Most picked"}</span> : null}
            </header>
            <p className="pc-blurb">{zh ? copy.zh : copy.en}</p>

            <p className="pc-price">
              <strong>{usd(price)}</strong>
              {/* Say when the monthly figure is the yearly price spread out. */}
              <span>{period === "year" ? (zh ? "/月（年付折合）" : "/mo, billed yearly") : zh ? "/月" : "/mo"}</span>
            </p>
            <p className="pc-note">{note}</p>

            <p className="pc-credits">
              <strong>{count(plan.creditsPerMonth)}</strong>
              <span>{zh ? "积分 / 月" : "credits / mo"}</span>
            </p>
            <p className="pc-note">{grant}</p>

            <MakesList credits={plan.creditsPerMonth} zh={zh} perCreditUsd={creditPriceUsd(plan, period)} />

            <ul className="pc-perks">
              <li>
                {zh
                  ? `同时生成 ${plan.concurrency} 个视频`
                  : plan.concurrency === 1
                    ? "1 video at a time"
                    : `${plan.concurrency} videos at a time`}
              </li>
              <li>{zh ? "全部模型 · 无水印 · 可商用" : "Every model · No watermark · Commercial use"}</li>
            </ul>

            {/* What the price buys, in full, without a modal or a second page. */}
            <details className="pc-details">
              <summary>
                <span>{zh ? "查看全部权益" : "See everything included"}</span>
                <ChevronDown className="pc-details-chevron" aria-hidden="true" />
              </summary>
              <ul className="pc-details-list">
                <li>
                  <Check aria-hidden="true" />
                  <span>
                    {zh
                      ? `每月 ${count(plan.creditsPerMonth)} 积分，${CREDIT_EXPIRATION.subscriptionDays} 天内有效`
                      : `${count(plan.creditsPerMonth)} credits a month, valid ${CREDIT_EXPIRATION.subscriptionDays} days`}
                  </span>
                </li>
                <li>
                  <Check aria-hidden="true" />
                  <span>
                    {zh
                      ? `年付全年 ${count(plan.creditsPerYear)} 积分，每月到账 ${count(plan.creditsPerMonth)}`
                      : `${count(plan.creditsPerYear)} credits a year on annual billing, ${count(plan.creditsPerMonth)} released each month`}
                  </span>
                </li>
                <li>
                  <Check aria-hidden="true" />
                  <span>
                    {zh
                      ? `当前周期每 100 积分 ${usd(creditPriceUsd(plan, period) * 100, 2)}`
                      : `${usd(creditPriceUsd(plan, period) * 100, 2)} per 100 credits on this billing period`}
                  </span>
                </li>
                <li>
                  <Check aria-hidden="true" />
                  <span>
                    {zh
                      ? `同时生成 ${plan.concurrency} 个视频任务`
                      : plan.concurrency === 1
                        ? "1 video job at a time"
                        : `${plan.concurrency} video jobs at a time`}
                  </span>
                </li>
                <li>
                  <Check aria-hidden="true" />
                  <span>
                    {zh
                      ? `全部 ${kindCount("video")} 个视频、${kindCount("image")} 个图片、${kindCount("audio")} 个配音模型`
                      : `All ${kindCount("video")} video, ${kindCount("image")} image and ${kindCount("audio")} voice models`}
                  </span>
                </li>
                <li>
                  <Check aria-hidden="true" />
                  <span>{zh ? "成片无水印 · 完整商业使用权" : "No watermark · Full commercial rights"}</span>
                </li>
                <li>
                  <Check aria-hidden="true" />
                  <span>
                    {zh
                      ? `生成失败自动退积分；首次购买 ${REFUND_POLICY.days} 天内未用可退`
                      : `Credits back on failed runs; ${REFUND_POLICY.days}-day refund on an unused first purchase`}
                  </span>
                </li>
                <li>
                  <Check aria-hidden="true" />
                  <span>{zh ? "Stripe 安全支付 · 账户页随时取消" : "Secure Stripe checkout · Cancel anytime in Account"}</span>
                </li>
              </ul>
            </details>

            {action({
              productId: period === "year" ? plan.yearlyId : plan.monthlyId,
              label: zh ? `开通 ${copy.name}` : `Get ${copy.name}`,
              className: plan.popular ? "pc-btn pc-btn-accent" : "pc-btn",
            })}
          </article>
        );
      })}
    </div>
  );
}

const PACK_NAMES: Record<string, { zh: string; en: string; forZh: string; forEn: string }> = {
  "Trial Pack": { zh: "体验包", en: "Trial", forZh: "先做两条看看效果", forEn: "Try a couple of clips first" },
  "Starter Pack": { zh: "入门包", en: "Starter", forZh: "做完一支短视频的量", forEn: "Enough for one short video" },
  "Standard Pack": { zh: "标准包", en: "Standard", forZh: "每周都在出片", forEn: "For creators posting weekly" },
  "Pro Pack": { zh: "大额包", en: "Max", forZh: "团队、接单和批量出片", forEn: "For teams and client work" },
};

/** The one-time credit packs, in the same card language as the plans. */
export function PackCards({ zh, packs, action }: { zh: boolean; packs: Pack[]; action: Action }) {
  return (
    <div className="pc-grid pc-grid-packs">
      {packs.map((pack) => {
        const bonus = packBonusPercent(pack, packs);
        const name = PACK_NAMES[pack.name];
        return (
          <article key={pack.id} className="pc-card pc-card-pack" data-popular={pack.popular || undefined}>
            <header className="pc-head">
              <h3 className="pc-name">{name ? (zh ? name.zh : name.en) : pack.name}</h3>
              {pack.popular ? (
                <span className="pc-flag">{zh ? "最多人选" : "Most picked"}</span>
              ) : bonus > 0 ? (
                <span className="pc-bonus">{zh ? `多送 ${bonus}%` : `+${bonus}% credits`}</span>
              ) : null}
            </header>
            {name ? <p className="pc-blurb">{zh ? name.forZh : name.forEn}</p> : null}

            <p className="pc-credits pc-credits-lead">
              <strong>{count(pack.credits)}</strong>
              <span>{zh ? "积分" : "credits"}</span>
            </p>
            <p className="pc-pack-price">{usd(pack.priceUsd)}</p>
            <p className="pc-note">
              {zh
                ? `一次付款，不续费${bonus > 0 && pack.popular ? ` · 多送 ${bonus}%` : ""}`
                : `Paid once, no renewal${bonus > 0 && pack.popular ? ` · +${bonus}% credits` : ""}`}
            </p>

            <MakesList credits={pack.credits} zh={zh} perCreditUsd={pack.priceUsd / pack.credits} />

            {action({
              productId: pack.id,
              label: zh ? `购买 ${count(pack.credits)} 积分` : `Buy ${count(pack.credits)} credits`,
              className: pack.popular ? "pc-btn pc-btn-accent" : "pc-btn",
            })}
          </article>
        );
      })}
    </div>
  );
}
