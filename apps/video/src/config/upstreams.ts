/**
 * Which upstream runs each model, and the margin every model has to keep.
 *
 * What a user pays in credits is fixed by each model's price basis
 * (MarketModel.priceBasisUsd) and does not move when a model changes upstream
 * or an upstream changes its price. Changing upstream is this file: set
 * DEFAULT_UPSTREAM, or name single models in UPSTREAM_BY_MODEL, then run
 * `pnpm pricing:check`. The check lists every model whose margin on its new
 * upstream is below MIN_PACK_MARGIN; only those need a decision (raise that
 * model's price basis, keep it on the other upstream, or take it off sale).
 *
 * To add a third upstream: add its name to Upstream, give the models it runs
 * a cost function under that name (MarketModel.upstreamCosts) and a task
 * builder, and point models at it here.
 */
export type Upstream = "sandbase" | "kie";

/** Where a model runs unless UPSTREAM_BY_MODEL says otherwise. */
export const DEFAULT_UPSTREAM: Upstream = "sandbase";

/** Single models that run somewhere other than DEFAULT_UPSTREAM, by model id. */
export const UPSTREAM_BY_MODEL: Record<string, Upstream> = {};

export function upstreamFor(modelId: string): Upstream {
  return UPSTREAM_BY_MODEL[modelId] ?? DEFAULT_UPSTREAM;
}

/**
 * The least a credit pack may keep, as a share of its price, when every credit
 * in it is spent on one model: after card fees and that model's upstream cost.
 */
export const MIN_PACK_MARGIN = 0.35;

/** Card processing on one payment: Stripe's rate rounded up for cross-border cards. */
export const PAYMENT_FEE = { percent: 0.06, fixedUsd: 0.3 };
