/**
 * Dump the live model registry, credit estimator and prompt library to
 * scripts/blog-automation/data/registry.json, the only source of facts the blog
 * publisher uses. Run after any model or price change:
 *   pnpm blog:registry
 */
import fs from "node:fs";
import path from "node:path";

import { getMarketModel, marketCredits } from "@/ai/kie-market";
import { CREDIT_PACKAGES, GOOGLE_SIGNUP_GIFT_CREDITS, NEW_USER_GIFT, SUBSCRIPTION_PRODUCTS } from "@/config/pricing-user";
import { BLOG_CATEGORIES } from "@/lib/blog-categories";
import { modelFacts } from "@/lib/model-facts";
import { LANDING_MODELS, landingPriceRows } from "@/lib/model-landing";
import { planCostRange } from "@/lib/pricing-offers";
import { PROMPT_TOPICS } from "@/lib/prompt-library";
import { USE_CASE_PAGES, type StudioPrompt } from "@/lib/use-case-pages";

const live = LANDING_MODELS.filter((model) => model.live);

const models = live.map((model) => {
  const base = { slug: model.slug, id: model.id, name: model.name, kind: model.kind };
  const facts = modelFacts(model);
  if (facts) {
    return {
      ...base,
      durations: facts.durations,
      resolutions: facts.resolutions,
      sound: facts.sound,
      references: facts.references,
      requiresImage: facts.requiresImage,
      options: facts.options.map((o) => ({ resolution: o.resolution, seconds: o.seconds, credits: o.credits, usd: planCostRange(o.credits) })),
    };
  }
  const market = getMarketModel(model.id);
  const resolutions = market?.options.resolutions ?? [];
  let options: { resolution: string; seconds: number; credits: number; usd: string; label?: string }[] = [];
  if (market?.kind === "image") {
    options = (resolutions.length ? resolutions : ["default"]).map((resolution) => {
      const credits = marketCredits(market, { prompt: "x", resolution });
      return { resolution, seconds: 0, credits, usd: planCostRange(credits) };
    });
  } else {
    options = landingPriceRows(model).map((row) => ({ resolution: "default", seconds: 0, credits: row.credits, usd: row.cost, label: row.option.en }));
  }
  return {
    ...base,
    durations: [],
    resolutions,
    sound: model.kind === "audio",
    references: market?.options.maxImages ?? 0,
    requiresImage: Boolean(market?.options.requiresImage),
    options: options.filter((o) => o.credits > 0),
  };
});

/** Studio ids used by prompts, mapped back to the model page they belong to. */
const ALIASES: Record<string, string> = {
  "veo-3.1": "veo-3-1",
  "bytedance/seedance-2-5": "seedance-2-5",
  "kling/v4-reference-to-video": "kling-4-0",
  "wan/3-0-video": "wan-3-0",
  "vidu-q4/image-to-video": "vidu-q4",
  "minimax-h3/text-to-video": "minimax-h3",
};
const slugOf = (id: string) => ALIASES[id] ?? live.find((m) => m.id === id || m.slug === id)?.slug ?? null;

const toPrompt = (item: StudioPrompt, source: string, useCase: string | null) => ({
  title: item.title.en,
  prompt: item.prompt.replace(/\s+/g, " ").trim(),
  kind: item.kind,
  model: slugOf(item.modelId),
  aspect: item.aspect ?? null,
  audio: item.audio ?? null,
  note: item.note?.en ?? null,
  source,
  useCase,
});

const prompts = [
  ...USE_CASE_PAGES.flatMap((page) => page.prompts.map((p) => toPrompt(p, `/use-cases/${page.slug}`, page.slug))),
  ...PROMPT_TOPICS.flatMap((topic) => topic.prompts.map((p) => toPrompt(p, `/prompts#${topic.id}`, null))),
];

const registry = {
  site: "https://aivd.ai",
  gift: { google: GOOGLE_SIGNUP_GIFT_CREDITS, email: NEW_USER_GIFT.credits, validDays: NEW_USER_GIFT.validDays },
  packs: CREDIT_PACKAGES.filter((p) => p.enabled !== false).map((p) => ({ priceUsd: p.priceUsd, credits: p.credits })),
  plans: SUBSCRIPTION_PRODUCTS.filter((p) => p.enabled).map((p) => ({ priceUsd: p.priceUsd, credits: p.credits })),
  models,
  notLive: LANDING_MODELS.filter((m) => !m.live).map((m) => m.name),
  useCases: BLOG_CATEGORIES.filter((c) => c.kind === "use-case").map((c) => ({
    slug: c.key,
    name: c.name.en,
    hasPage: USE_CASE_PAGES.some((p) => p.slug === c.key),
    models: USE_CASE_PAGES.find((p) => p.slug === c.key)?.models.map((m) => m.slug) ?? [],
  })),
  prompts,
};

const out = path.resolve(process.cwd(), "../../scripts/blog-automation/data/registry.json");
fs.writeFileSync(out, `${JSON.stringify(registry, null, 1)}\n`);
console.log(`registry.json: ${models.length} live models, ${prompts.length} prompts, ${registry.useCases.length} use cases`);
