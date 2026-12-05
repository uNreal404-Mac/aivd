import { CONTENT_UPDATED } from "@/config/content-dates";
import { STUDIO_MODELS, estimateCredits } from "@/lib/ai-video-studio";
import { LANDING_MODELS, landingHref } from "@/lib/model-landing";
import { packOffers } from "@/lib/pricing-offers";

export type VideoPricingIndexRow = {
  id: string;
  model: string;
  modelPath: string | null;
  durationSeconds: number;
  resolution: string;
  credits: number;
  cheapestPackUsd: number;
  defaultPackUsd: number;
  cheapestPackPerSecondUsd: number;
  defaultPackPerSecondUsd: number;
};

export type VideoPricingIndex = {
  generatedAt: string;
  cheapestPack: { name: string; priceUsd: number; credits: number };
  defaultPack: { name: string; priceUsd: number; credits: number };
  rows: VideoPricingIndexRow[];
};

function buildDate(): string {
  // BUILD_DATE makes CI/reproducible builds explicit; the fallback is evaluated
  // during static generation, so the page records the build date, not request time.
  return process.env.BUILD_DATE?.slice(0, 10) || new Date().toISOString().slice(0, 10);
}

export function videoPricingIndex(): VideoPricingIndex {
  const packs = packOffers().filter((pack) => pack.credits > 0 && pack.priceUsd > 0);
  const defaultPack = packs[0];
  const cheapestPack = packs.reduce((best, pack) => (pack.priceUsd / pack.credits < best.priceUsd / best.credits ? pack : best), defaultPack);
  if (!defaultPack || !cheapestPack) throw new Error("At least one credit pack is required for the video pricing index");
  const landingById = new Map(LANDING_MODELS.filter((model) => model.kind === "video").map((model) => [model.id, model]));
  const seen = new Set<string>();
  const rows: VideoPricingIndexRow[] = [];
  for (const studio of STUDIO_MODELS) {
    if (!studio.available || seen.has(studio.id)) continue;
    seen.add(studio.id);
    const model = landingById.get(studio.id);
    for (const resolution of studio.resolutions) {
      for (const durationSeconds of studio.durations) {
        const credits = estimateCredits({ modelId: studio.id, duration: durationSeconds, resolution });
        if (!credits) continue;
        rows.push({
          id: `${studio.id}:${durationSeconds}:${resolution}`,
          model: model?.name ?? studio.name,
          modelPath: model ? landingHref(model.slug) : null,
          durationSeconds,
          resolution,
          credits,
          cheapestPackUsd: credits * cheapestPack.priceUsd / cheapestPack.credits,
          defaultPackUsd: credits * defaultPack.priceUsd / defaultPack.credits,
          cheapestPackPerSecondUsd: credits * cheapestPack.priceUsd / cheapestPack.credits / durationSeconds,
          defaultPackPerSecondUsd: credits * defaultPack.priceUsd / defaultPack.credits / durationSeconds,
        });
      }
    }
  }
  return {
    generatedAt: buildDate(),
    cheapestPack: { name: cheapestPack.name, priceUsd: cheapestPack.priceUsd, credits: cheapestPack.credits },
    defaultPack: { name: defaultPack.name, priceUsd: defaultPack.priceUsd, credits: defaultPack.credits },
    rows,
  };
}

export function pricingIndexCsv(index: VideoPricingIndex, siteUrl: string): string {
  const cell = (value: string | number) => {
    const text = String(value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const header = ["model", "duration_seconds", "resolution", "credits", "cheapest_pack_usd", "default_pack_usd", "cheapest_pack_usd_per_second", "default_pack_usd_per_second", "generated_at", "model_url"];
  const rows = index.rows.map((row) => [row.model, row.durationSeconds, row.resolution, row.credits, row.cheapestPackUsd.toFixed(4), row.defaultPackUsd.toFixed(4), row.cheapestPackPerSecondUsd.toFixed(4), row.defaultPackPerSecondUsd.toFixed(4), index.generatedAt, row.modelPath ? `${siteUrl}${row.modelPath}` : ""].map(cell).join(","));
  return `${header.join(",")}\n${rows.join("\n")}\n`;
}

export const PRICING_INDEX_UPDATED = CONTENT_UPDATED.facts;
