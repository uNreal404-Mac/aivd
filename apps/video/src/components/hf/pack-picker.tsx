"use client";

import Link from "next/link";
import { useState } from "react";

import { CARD_IMAGE_UNIT_ID, CARD_VIDEO_UNIT_IDS, FREE_VIDEO_UNIT_ID, generationsFor, packOffers, pricingUnit, usd } from "@/lib/pricing-offers";
import "./pack-picker.css";

type Pack = ReturnType<typeof packOffers>[number];

/** Whole percent more credits per dollar than the smallest pack gives. */
export function packBonusPercent(pack: Pack, packs: Pack[]): number {
  const base = packs.reduce((low, item) => (item.priceUsd < low.priceUsd ? item : low), packs[0]);
  return Math.round(((pack.credits / pack.priceUsd) / (base.credits / base.priceUsd) - 1) * 100);
}

/**
 * Credit packs as one choice: pick a pack on the left, see what it makes on
 * the right, buy with the single button. Every number comes from the pricing
 * config, so a changed pack or model price changes the panel with it.
 */
export function PackPicker({
  zh,
  packs,
  pendingId,
  buyHref,
  onBuy,
  disabled,
  disabledLabel,
  redirectingLabel,
  otherModels,
  note,
}: {
  zh: boolean;
  packs: Pack[];
  pendingId: string | null;
  /** Where the button goes when the page cannot check out in place. */
  buyHref: string;
  /** Buy in place; absent on pages that only link to /pricing. */
  onBuy?: (productId: string) => void;
  disabled: boolean;
  disabledLabel: string;
  redirectingLabel: string;
  /** How many other models the same credits work on, for the line above the button. */
  otherModels: number;
  /** Payment and refund reassurance, shown under the button. */
  note: string;
}) {
  const [selectedId, setSelectedId] = useState((packs.find((pack) => pack.popular) ?? packs[0]).id);
  const selected = packs.find((pack) => pack.id === selectedId) ?? packs[0];

  const names: Record<string, { zh: string; en: string; forZh: string; forEn: string }> = {
    "Trial Pack": { zh: "体验包", en: "Trial", forZh: "先做几条看看", forEn: "Try a few clips" },
    "Starter Pack": { zh: "入门包", en: "Starter", forZh: "做完一支短片的量", forEn: "Enough for one short" },
    "Standard Pack": { zh: "标准包", en: "Standard", forZh: "每周都在做", forEn: "For weekly output" },
    "Pro Pack": { zh: "大额包", en: "Pro", forZh: "团队和接单", forEn: "Teams and client work" },
  };

  const rows = [FREE_VIDEO_UNIT_ID, CARD_VIDEO_UNIT_IDS[1], CARD_VIDEO_UNIT_IDS[0], CARD_IMAGE_UNIT_ID].map((id) => {
    const unit = pricingUnit(id);
    return { unit, count: generationsFor(selected.credits, unit.credits) };
  });

  const price = usd(selected.priceUsd);
  const creditCount = selected.credits.toLocaleString("en-US");
  const label = disabled
    ? disabledLabel
    : pendingId === selected.id
      ? redirectingLabel
      : zh
        ? `${price} · 购买 ${creditCount} 积分`
        : `Buy ${creditCount} credits · ${price}`;

  return (
    <div className="pk">
      <div className="pk-options" role="radiogroup" aria-labelledby="pk-step-1">
        <p id="pk-step-1" className="pk-step">
          {zh ? "1 · 选一个积分包" : "1 · Pick a pack"}
        </p>
        {packs.map((pack) => {
          const bonus = packBonusPercent(pack, packs);
          const name = names[pack.name];
          return (
            <label key={pack.id} className="pk-option" data-on={pack.id === selected.id || undefined}>
              <input
                type="radio"
                name="credit-pack"
                className="sr-only"
                checked={pack.id === selected.id}
                onChange={() => setSelectedId(pack.id)}
              />
              <span className="pk-radio" aria-hidden="true" />
              <span className="pk-option-main">
                <span className="pk-option-credits">
                  <strong>{pack.credits.toLocaleString("en-US")}</strong>
                  <span>{zh ? "积分" : "credits"}</span>
                  {bonus > 0 ? <em>{zh ? `多送 ${bonus}%` : `+${bonus}%`}</em> : null}
                </span>
                <span className="pk-option-for">
                  {name ? (zh ? `${name.zh} · ${name.forZh}` : `${name.en} · ${name.forEn}`) : pack.name}
                </span>
              </span>
              <span className="pk-option-price">{usd(pack.priceUsd)}</span>
              {pack.popular ? <span className="pk-popular">{zh ? "最多人选" : "Most picked"}</span> : null}
            </label>
          );
        })}
      </div>

      <div className="pk-summary" aria-live="polite">
        <p className="pk-step pk-step-accent">{zh ? "2 · 这些积分能做出" : "2 · What it makes"}</p>
        <p className="pk-total">
          <strong>{creditCount}</strong>
          <span>{zh ? "积分，下面任选或混着用" : "credits, on any of these or a mix"}</span>
        </p>
        <ul className="pk-rows">
          {rows.map(({ unit, count }, index) => (
            <li key={unit.id}>
              <span className="pk-row-model">
                <span>
                  {index > 0 ? <i>{zh ? "或" : "or"}</i> : null}
                  {unit.name}
                </span>
                <small>
                  {unit.spec[zh ? "zh" : "en"]} · {unit.credits} {zh ? "积分" : "credits"}
                </small>
              </span>
              <span className="pk-row-count">
                {count > 0 ? (
                  <>
                    <strong>{count.toLocaleString("en-US")}</strong>
                    <small>{unit.kind === "image" ? (zh ? "张" : "images") : zh ? "条" : "clips"}</small>
                  </>
                ) : (
                  <small>{zh ? "积分不够" : "not enough"}</small>
                )}
              </span>
            </li>
          ))}
        </ul>
        {otherModels > 0 ? (
          <p className="pk-more">
            {zh
              ? `同一份积分也能用在其余 ${otherModels} 个视频、图片和配音模型上`
              : `The same credits work on ${otherModels} more video, image and voice models`}
          </p>
        ) : null}
        {onBuy ? (
          <button type="button" className="pk-buy" disabled={disabled || pendingId !== null} onClick={() => onBuy(selected.id)}>
            {label}
          </button>
        ) : (
          <Link href={buyHref} className="pk-buy">
            {label}
          </Link>
        )}
        <p className="pk-note">{note}</p>
      </div>
    </div>
  );
}
