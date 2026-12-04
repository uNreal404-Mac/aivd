import { describe, expect, it } from "vitest";
import { eq, like } from "drizzle-orm";

import { getProductById } from "@/config/credits";
import { SUBSCRIPTION_PRODUCTS } from "@/config/pricing-user";
import { creditInstallments, creditPackages, db } from "@/db";
import {
  addMonthsUtc,
  creditsForMonth,
  grantDueInstallments,
  installmentPlanFor,
  monthsDue,
} from "@/payment/installments";
import { grantCreditsOnce, revokeCreditsForOrder } from "@/payment/stripe-fulfillment";
import { uniqueUserId } from "./helpers";

const yearly = SUBSCRIPTION_PRODUCTS.find((p) => p.enabled && p.period === "year");
const monthly = SUBSCRIPTION_PRODUCTS.find((p) => p.enabled && p.period === "month");
if (!yearly || !monthly) throw new Error("Need an enabled yearly and monthly plan");
const yearlyProduct = getProductById(yearly.id)!;

async function packagesFor(orderNo: string) {
  return db
    .select({ orderNo: creditPackages.orderNo, initial: creditPackages.initialCredits, remaining: creditPackages.remainingCredits })
    .from(creditPackages)
    .where(like(creditPackages.orderNo, `${orderNo}%`));
}

function onlyMonths(rows: { orderNo: string | null; initial: number; remaining: number }[]) {
  return rows.filter((r) => !r.orderNo?.endsWith("_bonus"));
}

describe("installment dates", () => {
  it("adds calendar months and clamps to the month's last day", () => {
    expect(addMonthsUtc(new Date("2026-01-31T10:00:00Z"), 1).toISOString()).toBe("2026-02-28T10:00:00.000Z");
    expect(addMonthsUtc(new Date("2028-01-31T10:00:00Z"), 1).toISOString()).toBe("2028-02-29T10:00:00.000Z");
    expect(addMonthsUtc(new Date("2026-12-03T13:00:00Z"), 1).toISOString()).toBe("2027-01-03T13:00:00.000Z");
    expect(addMonthsUtc(new Date("2026-05-15T00:00:00Z"), 11).toISOString()).toBe("2027-04-15T00:00:00.000Z");
  });

  it("counts the months that have fallen due, never more than the plan", () => {
    const start = new Date("2026-12-03T13:00:00Z");
    expect(monthsDue(start, start, 12)).toBe(1);
    expect(monthsDue(start, new Date("2027-01-03T12:59:59Z"), 12)).toBe(1);
    expect(monthsDue(start, new Date("2027-01-03T13:00:00Z"), 12)).toBe(2);
    expect(monthsDue(start, new Date("2030-01-01T00:00:00Z"), 12)).toBe(12);
  });
});

describe("installment plans", () => {
  it("splits every yearly plan into 12 months that add up to the year", () => {
    for (const p of SUBSCRIPTION_PRODUCTS.filter((x) => x.enabled && x.period === "year")) {
      const product = getProductById(p.id)!;
      const plan = installmentPlanFor(product)!;
      expect(plan.months).toBe(12);
      let sum = 0;
      for (let m = 1; m <= 12; m += 1) sum += creditsForMonth(product.credits, plan, m);
      expect(sum).toBe(product.credits);
    }
  });

  it("pays monthly plans and credit packs in full", () => {
    expect(installmentPlanFor(getProductById(monthly.id)!)).toBeNull();
  });
});

describe("yearly plan fulfilment", () => {
  it("grants the first month at payment and the rest as they fall due", async () => {
    const userId = uniqueUserId("yearly_due");
    const orderNo = `stripe_test_${userId}`;
    const plan = installmentPlanFor(yearlyProduct)!;

    expect(await grantCreditsOnce({ orderNo, userId, productId: yearly.id })).toBe("granted");
    expect(onlyMonths(await packagesFor(orderNo)).map((r) => r.initial)).toEqual([plan.perMonth]);

    // A retried webhook does not grant again or add a second schedule.
    expect(await grantCreditsOnce({ orderNo, userId, productId: yearly.id })).toBe("duplicate");
    const schedules = await db.select().from(creditInstallments).where(eq(creditInstallments.orderNo, orderNo));
    expect(schedules).toHaveLength(1);
    expect(schedules[0].monthsGranted).toBe(1);

    // Nothing is due yet.
    await grantDueInstallments(new Date());
    expect(onlyMonths(await packagesFor(orderNo))).toHaveLength(1);

    // Two months later months 2 and 3 are released, once.
    const later = new Date(addMonthsUtc(schedules[0].startedAt, 2).getTime() + 60_000);
    const run = await grantDueInstallments(later);
    expect(run.find((r) => r.orderNo === orderNo)?.granted).toEqual([2, 3]);
    await grantDueInstallments(later);
    const rows = onlyMonths(await packagesFor(orderNo));
    expect(rows.map((r) => r.orderNo).sort()).toEqual([orderNo, `${orderNo}_m2`, `${orderNo}_m3`].sort());

    // After a year the whole plan has been granted and the schedule is closed.
    await grantDueInstallments(addMonthsUtc(schedules[0].startedAt, 13));
    const all = onlyMonths(await packagesFor(orderNo));
    expect(all).toHaveLength(12);
    expect(all.reduce((s, r) => s + r.initial, 0)).toBe(yearlyProduct.credits);
    const [closed] = await db.select().from(creditInstallments).where(eq(creditInstallments.orderNo, orderNo));
    expect(closed.monthsGranted).toBe(12);
  });

  it("a refund stops later months and takes back the months released", async () => {
    const userId = uniqueUserId("yearly_refund");
    const orderNo = `stripe_test_${userId}`;

    await grantCreditsOnce({ orderNo, userId, productId: yearly.id });
    const [schedule] = await db.select().from(creditInstallments).where(eq(creditInstallments.orderNo, orderNo));
    await grantDueInstallments(new Date(addMonthsUtc(schedule.startedAt, 1).getTime() + 60_000));
    expect(onlyMonths(await packagesFor(orderNo))).toHaveLength(2);

    await revokeCreditsForOrder({ orderNo, revokeOrderNo: `stripe_refund_${userId}`, ratio: 1, reason: "refund" });

    const afterRefund = onlyMonths(await packagesFor(orderNo));
    expect(afterRefund.every((r) => r.remaining === 0)).toBe(true);

    await grantDueInstallments(addMonthsUtc(schedule.startedAt, 13));
    expect(onlyMonths(await packagesFor(orderNo))).toHaveLength(2);
    const [cancelled] = await db.select().from(creditInstallments).where(eq(creditInstallments.orderNo, orderNo));
    expect(cancelled.cancelledAt).not.toBeNull();
  });

  it("monthly plans are still granted in full with no schedule", async () => {
    const userId = uniqueUserId("monthly_full");
    const orderNo = `stripe_test_${userId}`;
    await grantCreditsOnce({ orderNo, userId, productId: monthly.id });
    expect(onlyMonths(await packagesFor(orderNo)).map((r) => r.initial)).toEqual([monthly.credits]);
    expect(await db.select().from(creditInstallments).where(eq(creditInstallments.orderNo, orderNo))).toHaveLength(0);
  });
});
