// Payment amounts for the admin revenue figures.
//
// credit_transactions only stores credits, so the amount actually charged is
// written to analytics_events when a payment is granted or refunded. Both are
// server-only event names: the public /api/v1/analytics/event route cannot
// send them. A failure here is logged and never blocks granting credits.

import { analyticsDb } from "@/lib/analytics-events";

export type PaymentEventName = "payment_completed" | "payment_refunded";

async function insert(name: PaymentEventName, userId: string | null, eventKey: string, properties: Record<string, string>) {
  try {
    await analyticsDb().prepare(`
      INSERT OR IGNORE INTO analytics_events (event_name, anonymous_id, user_id, event_key, properties)
      VALUES (?, NULL, ?, ?, ?)
    `).bind(name, userId, eventKey, JSON.stringify(properties)).run();
  } catch (error) {
    console.warn(`[analytics] could not record ${name}`, String(error).slice(0, 200));
  }
}

const cents = (value: number) => String(Math.max(0, Math.round(value)));

/** One per order. `estimated` marks an amount taken from the price list instead of the processor. */
export async function recordPaymentCompleted(input: {
  orderNo: string; userId: string; productId: string; productType: string; amountCents: number; currency: string;
  firstPurchase: boolean; provider: "stripe" | "creem"; estimated?: boolean;
}): Promise<void> {
  await insert("payment_completed", input.userId, `payment:${input.orderNo}`.slice(0, 120), {
    order_no: input.orderNo.slice(0, 100),
    product_id: input.productId.slice(0, 100),
    product_type: input.productType.slice(0, 30),
    amount_cents: cents(input.amountCents),
    currency: input.currency.toUpperCase().slice(0, 10),
    first_purchase: input.firstPurchase ? "1" : "0",
    provider: input.provider,
    ...(input.estimated ? { estimated: "1" } : {}),
  });
}

/**
 * `refundedCents` is the order's refunded total so far (Stripe reports it
 * cumulatively); the dashboard keeps the largest value per order.
 */
export async function recordPaymentRefunded(input: {
  orderNo: string; refundKey: string; refundedCents: number; currency: string; reason: "refund" | "dispute";
}): Promise<void> {
  await insert("payment_refunded", null, `refund:${input.refundKey}`.slice(0, 120), {
    order_no: input.orderNo.slice(0, 100),
    amount_cents: cents(input.refundedCents),
    currency: input.currency.toUpperCase().slice(0, 10),
    reason: input.reason,
  });
}
