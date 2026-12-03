/**
 * Whether monthly and yearly plans are on sale.
 *
 * Production starts with credit packs only (decided 2026-12-03: sell packs,
 * look at 30 days of real costs, then decide on plans). Set
 * NEXT_PUBLIC_SUBSCRIPTIONS_ENABLED to "false" in the Worker's vars to hide
 * every plan surface and refuse subscription checkouts; anything else keeps
 * plans on (the preview's behaviour).
 *
 * The literal process.env.NEXT_PUBLIC_SUBSCRIPTIONS_ENABLED is inlined into the
 * browser bundle at build time; on the server the runtime value is read too,
 * so the checkout check follows the Worker's vars.
 */
export function subscriptionsEnabled(env?: Record<string, string | undefined>): boolean {
  const value = env ? env["NEXT_PUBLIC_SUBSCRIPTIONS_ENABLED"] : process.env.NEXT_PUBLIC_SUBSCRIPTIONS_ENABLED;
  return value?.trim() !== "false";
}
