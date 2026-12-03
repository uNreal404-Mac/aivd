import { MARKET_MODELS, type MarketModel, type MarketRequest, imageResolution, isMarketModelAvailable, marketCredits } from "@/ai/kie-market";
import { calculateModelCredits } from "@/config/credits";
import { kieVideoCostUsd } from "@/config/kie-pricing";
import { CREDIT_PACKAGES } from "@/config/pricing-user";
import { PAYMENT_FEE, type Upstream } from "@/config/upstreams";

/** One sellable generation: what the user pays and what each upstream charges for it. */
export type MarginRow = {
  modelId: string;
  kind: MarketModel["kind"];
  spec: string;
  credits: number;
  /** The upstream that runs it today. */
  upstream: Upstream;
  /** List cost in USD on every upstream that can run it. */
  costs: Partial<Record<Upstream, number>>;
};

/** The requests a model is checked at: every size it offers, at short, medium and long lengths. */
function sampleRequests(model: MarketModel): { spec: string; req: MarketRequest }[] {
  if (model.kind === "audio") return [{ spec: "1,000 chars", req: { prompt: "x".repeat(1000) } }];
  const resolutions = model.options.resolutions?.length ? model.options.resolutions : [undefined];
  if (model.kind === "image") {
    return resolutions.map((resolution) => ({ spec: resolution ?? "default", req: { prompt: "", resolution } }));
  }
  const durations = model.options.durations?.length ? model.options.durations : [5, 8, 10];
  const picked = [...new Set([durations[0], durations[Math.floor(durations.length / 2)], durations[durations.length - 1]])];
  return resolutions.flatMap((resolution) =>
    picked.map((duration) => ({ spec: `${duration}s ${resolution ?? "default"}`, req: { prompt: "", duration, resolution } })),
  );
}

const sized = (model: MarketModel, req: MarketRequest) =>
  model.kind === "image" ? { ...req, resolution: imageResolution(model, req.resolution) } : req;

/** Every generation on sale, with its credit price and its cost on each upstream. */
export function marginRows(): MarginRow[] {
  const rows: MarginRow[] = [];
  for (const model of MARKET_MODELS) {
    if (!isMarketModelAvailable(model.id)) continue;
    for (const { spec, req } of sampleRequests(model)) {
      const credits = marketCredits(model, req);
      if (!(credits > 0)) continue;
      const costs: MarginRow["costs"] = {};
      for (const [upstream, costUsd] of Object.entries(model.upstreamCosts ?? {})) {
        const cost = costUsd(sized(model, req));
        if (cost > 0) costs[upstream as Upstream] = cost;
      }
      rows.push({ modelId: model.id, kind: model.kind, spec, credits, upstream: model.provider ?? "kie", costs });
    }
  }
  // The two studio models priced in kie-pricing.ts; both run on SandBase.
  for (const [modelId, params] of [
    ["veo-3.1", { duration: 8, quality: "720p" }],
    ["veo-3.1", { duration: 8, quality: "1080p" }],
    ["wan2.6", { duration: 5, quality: "720p" }],
    ["wan2.6", { duration: 10, quality: "720p" }],
    ["wan2.6", { duration: 5, quality: "1080p" }],
    ["wan2.6", { duration: 10, quality: "1080p" }],
  ] as const) {
    const cost = kieVideoCostUsd(modelId, params);
    const credits = calculateModelCredits(modelId, params);
    if (cost && credits > 0) {
      rows.push({ modelId, kind: "video", spec: `${params.duration}s ${params.quality}`, credits, upstream: "sandbase", costs: { sandbase: cost } });
    }
  }
  return rows;
}

/** What a payment leaves after card fees, in USD. */
export function netOfFees(priceUsd: number): number {
  return priceUsd * (1 - PAYMENT_FEE.percent) - PAYMENT_FEE.fixedUsd;
}

/**
 * Share of a product's price kept when every credit in it is spent on a
 * generation that costs `costUsd` upstream and `credits` credits.
 */
export function marginOn(product: { priceUsd: number; credits: number }, costUsd: number, credits: number): number {
  return (netOfFees(product.priceUsd) - product.credits * (costUsd / credits)) / product.priceUsd;
}

/** The pack that keeps the least: the one selling a credit for the least after fees. */
export function thinnestPack() {
  const packs = CREDIT_PACKAGES.filter((pack) => pack.enabled !== false);
  return packs.reduce((low, pack) => (netOfFees(pack.priceUsd) / pack.credits < netOfFees(low.priceUsd) / low.credits ? pack : low), packs[0]);
}
