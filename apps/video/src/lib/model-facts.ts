/**
 * Citation-ready facts for a video model on aivd.ai: price per clip and per
 * second (credits and US$), clip length, resolution, native sound and
 * reference images. Every figure is read from the same studio and KIE market
 * config the generator charges from, so the fact tables on the compare,
 * alternative and pricing pages cannot drift from the generate button.
 */
import { getMarketModel } from "@/ai/kie-market";
import { CONTENT_UPDATED, formatUpdated } from "@/config/content-dates";
import { STUDIO_MODELS, estimateCredits } from "@/lib/ai-video-studio";
import { type LandingModel, getLandingModel, LANDING_MODELS } from "@/lib/model-landing";
import { planCreditUsdRange, usd } from "@/lib/pricing-offers";

export type FactOption = { seconds: number; resolution: string; credits: number };

export type ModelFacts = {
  model: LandingModel;
  /** Every length × resolution the generator offers, with its credits. */
  options: FactOption[];
  durations: number[];
  /** Low to high. */
  resolutions: string[];
  sound: boolean;
  /** Most images one run takes (0 when it takes none). */
  references: number;
  requiresImage: boolean;
  /** The cheapest clip. */
  clip: FactOption;
  /** The lowest credits per second over every option, to one decimal. */
  perSecond: { credits: number; option: FactOption };
};

const RES_RANK = ["360p", "480p", "540p", "720p", "768p", "1080p", "1k", "2k", "4k"];
const rank = (value: string) => {
  const index = RES_RANK.indexOf(value.toLowerCase());
  return index === -1 ? RES_RANK.length : index;
};

const round1 = (value: number) => Math.round(value * 10) / 10;

/** Facts for a live video model, or null when it cannot generate here. */
export function modelFacts(model: LandingModel | undefined): ModelFacts | null {
  if (!model || !model.live || model.kind !== "video") return null;
  const studio = STUDIO_MODELS.find((item) => item.id === model.id);
  const market = getMarketModel(model.id);
  const durations = [...(studio?.durations ?? market?.options.durations ?? [])].sort((a, b) => a - b);
  const resolutions = [...(studio?.resolutions ?? market?.options.resolutions ?? [])].sort((a, b) => rank(a) - rank(b));
  const options: FactOption[] = [];
  for (const resolution of resolutions) {
    for (const seconds of durations) {
      const credits = estimateCredits({ modelId: model.id, duration: seconds, resolution });
      if (credits > 0) options.push({ seconds, resolution, credits });
    }
  }
  if (!options.length) return null;
  const clip = options.reduce((best, item) => (item.credits < best.credits ? item : best));
  const cheapestPerSecond = options.reduce((best, item) => (item.credits / item.seconds < best.credits / best.seconds ? item : best));
  return {
    model,
    options,
    durations,
    resolutions,
    sound: Boolean(studio?.audio ?? market?.options.audioToggle),
    references: market?.options.maxImages ?? (studio ? 1 : 0),
    requiresImage: Boolean(market?.options.requiresImage),
    clip,
    perSecond: { credits: round1(cheapestPerSecond.credits / cheapestPerSecond.seconds), option: cheapestPerSecond },
  };
}

export function modelFactsBySlug(slug: string): ModelFacts | null {
  return modelFacts(getLandingModel(slug));
}

/** Every live video model with facts, in the site's model order. */
export function allVideoFacts(): ModelFacts[] {
  return LANDING_MODELS.filter((model) => model.kind === "video" && model.live)
    .map((model) => modelFacts(model))
    .filter((facts): facts is ModelFacts => facts !== null);
}

/** "US$0.25–0.35": credits at the cheapest and the dearest credit price on sale. */
export function creditsUsd(credits: number): string {
  const { min, max } = planCreditUsdRange();
  const low = usd(credits * min, 2);
  const high = usd(credits * max, 2).replace(/^US\$/, "");
  return low === `US$${high}` ? low : `${low}–${high}`;
}

const optionLabel = (option: FactOption, zh: boolean) => (zh ? `${option.seconds} 秒 · ${option.resolution}` : `${option.seconds}s · ${option.resolution}`);

function lengthLabel(facts: ModelFacts, zh: boolean): string {
  const min = facts.durations[0];
  const max = facts.durations[facts.durations.length - 1];
  if (min === max) return zh ? `${max} 秒` : `${max} s`;
  return zh ? `${min}–${max} 秒` : `${min}–${max} s`;
}

function referenceLabel(facts: ModelFacts, zh: boolean): string {
  if (facts.requiresImage) return zh ? "需要 1 张起始帧" : "1 start frame (required)";
  if (facts.references > 1) return zh ? `最多 ${facts.references} 张` : `Up to ${facts.references}`;
  if (facts.references === 1) return zh ? "1 张起始帧（可选）" : "1 start frame (optional)";
  return zh ? "不支持" : "None";
}

export type FactRow = { key: FactKey; label: string; values: string[] };
export type FactKey = "clip" | "second" | "length" | "resolution" | "sound" | "references";

/**
 * The rows of a fact table, one value per model, in the order an answer
 * engine is asked about them: price first, then what the model can do.
 */
export function factRows(models: ModelFacts[], zh: boolean): FactRow[] {
  const row = (key: FactKey, en: string, zhLabel: string, value: (facts: ModelFacts) => string): FactRow => ({
    key,
    label: zh ? zhLabel : en,
    values: models.map(value),
  });
  return [
    row("clip", "Price per clip, from", "每条最低价格", (f) =>
      zh ? `${f.clip.credits} 积分（${optionLabel(f.clip, true)}）≈ ${creditsUsd(f.clip.credits)}` : `${f.clip.credits} credits (${optionLabel(f.clip, false)}) ≈ ${creditsUsd(f.clip.credits)}`,
    ),
    row("second", "Price per second, from", "每秒最低价格", (f) =>
      zh ? `${f.perSecond.credits} 积分/秒 ≈ ${creditsUsd(f.perSecond.credits)}` : `${f.perSecond.credits} credits/s ≈ ${creditsUsd(f.perSecond.credits)}`,
    ),
    row("length", "Clip length", "单条时长", (f) => lengthLabel(f, zh)),
    row("resolution", "Resolution", "分辨率", (f) => f.resolutions.join(" / ")),
    row("sound", "Native sound", "原生声音", (f) => (f.sound ? (zh ? "有，和画面一起生成" : "Yes, generated with the picture") : zh ? "无（无声视频）" : "No (silent clips)")),
    row("references", "Reference images", "参考图", (f) => referenceLabel(f, zh)),
  ];
}

/** The visible "Last verified" date and its ISO form, shared by every fact table. */
export function factsVerified(zh: boolean): { iso: string; text: string } {
  return { iso: CONTENT_UPDATED.facts, text: formatUpdated(CONTENT_UPDATED.facts, zh) };
}

/**
 * Chinese names people search for, used in zh titles and headings next to
 * the model name: 可灵 for Kling, 即梦 for Seedance (ByteDance's app that
 * runs it).
 */
const ZH_ALIASES: Record<string, string> = { kling: "可灵", seedance: "即梦" };

export function zhModelName(name: string): string {
  const alias = ZH_ALIASES[name.split(/\s+/)[0].toLowerCase()];
  return alias ? `${alias} ${name}` : name;
}
