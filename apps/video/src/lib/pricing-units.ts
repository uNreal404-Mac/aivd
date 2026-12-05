import { type MarketModel, allowedDuration, getMarketModel, imageResolution, isMarketModelAvailable, marketCredits, marketModelsOf } from "@/ai/kie-market";
import { calculateModelCredits } from "@/config/credits";

export type PricingKind = "video" | "image" | "audio";

/** One typical generation and what it costs. */
export type PricingUnit = {
  id: string;
  kind: PricingKind;
  name: string;
  spec: { zh: string; en: string };
  credits: number;
};

const market = (id: string, req: Parameters<typeof marketCredits>[1]) => {
  const model = getMarketModel(id);
  return model ? marketCredits(model, req) : 0;
};

/**
 * What one generation costs on each model, from the same pricing the studios
 * charge. The pricing tables and the homepage FAQ both read these, so a number
 * quoted in one place cannot drift from the other.
 *
 * Within each kind the rows run from the most searched model down (Google
 * search volume, October 2026): the tables show the first three by default.
 */
export const PRICING_UNITS: PricingUnit[] = ([
  { id: "bytedance/seedance-2-5", kind: "video", name: "Seedance 2.5", spec: { zh: "5 秒 · 720p", en: "5s · 720p" }, credits: market("bytedance/seedance-2-5", { prompt: "", duration: 5, resolution: "720p" }) },
  { id: "kling/v4-reference-to-video", kind: "video", name: "Kling 4.0", spec: { zh: "5 秒 · 720p", en: "5s · 720p" }, credits: market("kling/v4-reference-to-video", { prompt: "", duration: 5, resolution: "720p" }) },
  { id: "veo-3.1", kind: "video", name: "Veo 3.1", spec: { zh: "8 秒 · 720p · 有声", en: "8s · 720p · sound" }, credits: calculateModelCredits("veo-3.1", { duration: 8, quality: "720p" }) },
  { id: "seedance-2-5-flash", kind: "video", name: "Seedance 2.5 Flash", spec: { zh: "5 秒 · 720p", en: "5s · 720p" }, credits: market("seedance-2-5-flash", { prompt: "", duration: 5, resolution: "720p" }) },
  { id: "kling/v4-flash-reference-to-video", kind: "video", name: "Kling 4.0 Flash", spec: { zh: "5 秒 · 720p", en: "5s · 720p" }, credits: market("kling/v4-flash-reference-to-video", { prompt: "", duration: 5, resolution: "720p" }) },
  { id: "wan2.6", kind: "video", name: "Wan 2.6", spec: { zh: "5 秒 · 720p", en: "5s · 720p" }, credits: calculateModelCredits("wan2.6", { duration: 5, quality: "720p" }) },
  { id: "grok-imagine/text-to-video", kind: "video", name: "Grok Imagine", spec: { zh: "6 秒 · 720p", en: "6s · 720p" }, credits: market("grok-imagine/text-to-video", { prompt: "", duration: 6, resolution: "720p" }) },
  { id: "nano-banana-2-1", kind: "image", name: "Nano Banana 2.1", spec: { zh: "1K · 每张", en: "1K · per image" }, credits: market("nano-banana-2-1", { prompt: "", resolution: "1K" }) },
  { id: "nano-banana-pro", kind: "image", name: "Nano Banana Pro", spec: { zh: "1K · 每张", en: "1K · per image" }, credits: market("nano-banana-pro", { prompt: "", resolution: "1K" }) },
  { id: "gpt-image-2", kind: "image", name: "GPT Image 2", spec: { zh: "1K · 每张", en: "1K · per image" }, credits: market("gpt-image-2", { prompt: "", resolution: "1K" }) },
  { id: "gpt-image-2-6-sunburst", kind: "image", name: "GPT Image 2.6", spec: { zh: "1K · 每张", en: "1K · per image" }, credits: market("gpt-image-2-6-sunburst", { prompt: "", resolution: "1K" }) },
  { id: "flux3/klein-text-to-image", kind: "image", name: "FLUX 3", spec: { zh: "1K · 每张", en: "1K · per image" }, credits: market("flux3/klein-text-to-image", { prompt: "", resolution: "1K" }) },
  { id: "grok-imagine-image-2-0/text-to-image", kind: "image", name: "Grok Imagine 2.0", spec: { zh: "每张", en: "per image" }, credits: market("grok-imagine-image-2-0/text-to-image", { prompt: "" }) },
  { id: "elevenlabs-turbo-2-5", kind: "audio", name: "Eleven Turbo 2.5", spec: { zh: "每 1000 字", en: "per 1,000 chars" }, credits: market("elevenlabs-turbo-2-5", { prompt: "x".repeat(1000) }) },
  { id: "elevenlabs-multilingual-v2", kind: "audio", name: "Eleven Multilingual v2", spec: { zh: "每 1000 字", en: "per 1,000 chars" }, credits: market("elevenlabs-multilingual-v2", { prompt: "x".repeat(1000) }) },
  { id: "elevenlabs-v3", kind: "audio", name: "Eleven v3", spec: { zh: "每 1000 字", en: "per 1,000 chars" }, credits: market("elevenlabs-v3", { prompt: "x".repeat(1000) }) },
  { id: "gemini-3-8-flash-tts", kind: "audio", name: "Gemini 3.8 Flash TTS", spec: { zh: "每 1000 字", en: "per 1,000 chars" }, credits: market("gemini-3-8-flash-tts", { prompt: "x".repeat(1000) }) },
  { id: "suno-music", kind: "audio", name: "Suno V6", spec: { zh: "每首歌", en: "per song" }, credits: market("suno-music", { prompt: "" }) },
  { id: "suno-sounds", kind: "audio", name: "Suno Sounds", spec: { zh: "每条音效", en: "per SFX clip" }, credits: market("suno-sounds", { prompt: "" }) },
  { id: "suno-speech", kind: "audio", name: "Suno Speech", spec: { zh: "每段配音", en: "per speech" }, credits: market("suno-speech", { prompt: "" }) },
] satisfies PricingUnit[]).filter((unit) => isMarketModelAvailable(unit.id));

/** The cheapest generation of a kind, ignoring models with no price yet. */
export function cheapestUnit(kind: PricingKind): PricingUnit | undefined {
  return PRICING_UNITS.filter((unit) => unit.kind === kind && unit.credits > 0).sort((a, b) => a.credits - b.credits)[0];
}

const MARKET_KINDS: PricingKind[] = ["video", "image", "audio"];

/** A typical request for a market model: 5 s (or its nearest length) at 720p, one image, 1,000 characters. */
function typicalUnit(model: MarketModel): PricingUnit | null {
  if (model.kind === "video") {
    const duration = allowedDuration(model, 5) ?? 5;
    const resolutions = model.options.resolutions ?? [];
    const resolution = resolutions.includes("720p") ? "720p" : resolutions[0];
    const credits = marketCredits(model, { prompt: "", duration, resolution });
    const res = resolution ? ` · ${resolution}` : "";
    return { id: model.id, kind: "video", name: model.name, spec: { zh: `${duration} 秒${res}`, en: `${duration}s${res}` }, credits };
  }
  if (model.kind === "image") {
    const resolution = imageResolution(model);
    const credits = marketCredits(model, { prompt: "", resolution, count: 1 });
    const res = resolution ? `${resolution} · ` : "";
    return { id: model.id, kind: "image", name: model.name, spec: { zh: `${res}每张`, en: `${res}per image` }, credits };
  }
  const credits = marketCredits(model, { prompt: "x".repeat(1000) });
  return { id: model.id, kind: "audio", name: model.name, spec: { zh: "每 1000 字", en: "per 1,000 chars" }, credits };
}

/**
 * Every model a user can run today, priced at a typical request. The hand-picked
 * PRICING_UNITS come first (they carry the most searched models and a few studio-only
 * ones such as Veo 3.1); every other available market model follows, cheapest last,
 * so a newly added model shows up on the pricing page without anyone listing it.
 */
export const ALL_PRICING_UNITS: PricingUnit[] = (() => {
  const seen = new Set(PRICING_UNITS.map((unit) => unit.id));
  const names = new Set(PRICING_UNITS.map((unit) => unit.name.toLowerCase()));
  const extra = MARKET_KINDS.flatMap((kind) =>
    marketModelsOf(kind)
      .filter((model) => !seen.has(model.id) && !names.has(model.name.toLowerCase()))
      .map(typicalUnit)
      .filter((unit): unit is PricingUnit => unit !== null && unit.credits > 0)
      .sort((a, b) => b.credits - a.credits),
  );
  return [...PRICING_UNITS.filter((unit) => unit.credits > 0), ...extra];
})();
