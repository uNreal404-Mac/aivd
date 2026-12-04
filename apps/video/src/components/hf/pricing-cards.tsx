"use client";

import type { ReactNode } from "react";
import { Image as ImageIcon, Video } from "lucide-react";

import {
  CARD_IMAGE_UNIT_ID,
  CARD_VIDEO_UNIT_IDS,
  FREE_VIDEO_UNIT_ID,
  type PaidTier,
  type PlanOffer,
  creditPriceUsd,
  generationsFor,
  type packOffers,
  pricingUnit,
  usd,
} from "@/lib/pricing-offers";
import "./pricing-cards.css";

type Pack = ReturnType<typeof packOffers>[number];
type Action = (options: { productId: string; label: string; className: string }) => ReactNode;

const count = (value: number) => value.toLocaleString("en-US");

/** What a credit balance makes: the default video model, the dearest one, and images. */
function MakesList({ credits, zh, perCreditUsd }: { credits: number; zh: boolean; perCreditUsd?: number }) {
  const rows = [FREE_VIDEO_UNIT_ID, CARD_VIDEO_UNIT_IDS[0], CARD_IMAGE_UNIT_ID].map((id) => pricingUnit(id));
  return (
    <ul className="pc-makes">
      {rows.map((unit, index) => {
        const made = generationsFor(credits, unit.credits);
        const name = unit.kind === "image" ? (zh ? "图片" : "images") : unit.name;
        // What one clip or image costs at this card's credit price, so a buyer can
        // compare per clip instead of per credit.
        const each = perCreditUsd ? usd(unit.credits * perCreditUsd, 2) : null;
        return (
          <li key={unit.id}>
            <span className="pc-make-name">
              {unit.kind === "image" ? (
                <ImageIcon className="pc-make-icon" aria-hidden="true" />
              ) : (
                <Video className="pc-make-icon" aria-hidden="true" />
              )}
              <span>
                {index > 0 ? (zh ? "或 " : "or ") : ""}
                {name}
              </span>
            </span>
            <strong>
              {count(made)} {unit.kind === "image" ? (zh ? "张" : "") : zh ? "条" : made === 1 ? "clip" : "clips"}
              {each ? (
                <small className="pc-each">
                  {zh ? `约 ${each}/${unit.kind === "image" ? "张" : "条"}` : `~${each} each`}
                </small>
              ) : null}
            </strong>
          </li>
        );
      })}
    </ul>
  );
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
