import { and, eq, isNull, lt, sql } from "drizzle-orm";

import {
  type CreditPackageConfig,
  getProductById,
  getProductExpiryDays,
} from "@/config/credits";
import { creditInstallments, db } from "@/db";
import { CreditTransType, creditService } from "@/services/credit";

/**
 * Yearly plans are charged once a year but release their credits monthly:
 * month 1 at payment, months 2 to 12 by the cron trigger on the same day of
 * each later month. Credits per month are the yearly total split in 12, with
 * any remainder added to the last month so the year adds up exactly.
 */
export const INSTALLMENT_MONTHS = 12;

export interface InstallmentPlan {
  months: number;
  perMonth: number;
}

/** The installment plan for a product, or null when it is paid out at once. */
export function installmentPlanFor(product: CreditPackageConfig): InstallmentPlan | null {
  if (product.type !== "subscription" || product.billingPeriod !== "year") return null;
  return { months: INSTALLMENT_MONTHS, perMonth: Math.floor(product.credits / INSTALLMENT_MONTHS) };
}

/** Credits released in month `month` (1-based) of a plan for `totalCredits`. */
export function creditsForMonth(totalCredits: number, plan: InstallmentPlan, month: number): number {
  if (month < plan.months) return plan.perMonth;
  return totalCredits - plan.perMonth * (plan.months - 1);
}

/** Order number of month `month` (2 and later) of an installment order. */
export function installmentOrderNo(orderNo: string, month: number): string {
  return `${orderNo}_m${month}`;
}

/**
 * `date` plus `months` calendar months in UTC. A day that does not exist in
 * the target month falls back to that month's last day (Jan 31 + 1 = Feb 28).
 */
export function addMonthsUtc(date: Date, months: number): Date {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const result = new Date(date.getTime());
  result.setUTCFullYear(year, month, Math.min(date.getUTCDate(), lastDay));
  return result;
}

/** How many months of a plan started at `startedAt` are due at `now`. */
export function monthsDue(startedAt: Date, now: Date, monthsTotal: number): number {
  let due = 0;
  while (due < monthsTotal && addMonthsUtc(startedAt, due).getTime() <= now.getTime()) {
    due += 1;
  }
  return due;
}

/**
 * Records the installment schedule for a yearly order whose first month was
 * just granted. Idempotent on `orderNo`, so webhook retries are harmless.
 */
export async function recordInstallments(args: {
  orderNo: string;
  userId: string;
  productId: string;
  plan: InstallmentPlan;
  startedAt: Date;
}): Promise<void> {
  await db
    .insert(creditInstallments)
    .values({
      orderNo: args.orderNo,
      userId: args.userId,
      productId: args.productId,
      creditsPerMonth: args.plan.perMonth,
      monthsTotal: args.plan.months,
      monthsGranted: 1,
      startedAt: args.startedAt,
    })
    .onConflictDoNothing({ target: creditInstallments.orderNo });
}

/**
 * Stops the months not yet granted for an order (refund or dispute) and
 * returns the months already granted, so their credits can be revoked too.
 * Returns 0 when the order has no installment schedule.
 */
export async function cancelInstallments(orderNo: string, now = new Date()): Promise<number> {
  const [row] = await db
    .select({ monthsGranted: creditInstallments.monthsGranted, cancelledAt: creditInstallments.cancelledAt })
    .from(creditInstallments)
    .where(eq(creditInstallments.orderNo, orderNo))
    .limit(1);
  if (!row) return 0;
  if (!row.cancelledAt) {
    await db
      .update(creditInstallments)
      .set({ cancelledAt: now })
      .where(and(eq(creditInstallments.orderNo, orderNo), isNull(creditInstallments.cancelledAt)));
  }
  return row.monthsGranted;
}

export interface InstallmentRunResult {
  orderNo: string;
  granted: number[];
  error?: string;
}

/**
 * Grants every month that has fallen due on open schedules. Each month has
 * its own order number, so a run that overlaps another, or repeats after a
 * failure, never grants a month twice.
 */
export async function grantDueInstallments(now = new Date()): Promise<InstallmentRunResult[]> {
  const open = await db
    .select()
    .from(creditInstallments)
    .where(
      and(
        isNull(creditInstallments.cancelledAt),
        lt(creditInstallments.monthsGranted, creditInstallments.monthsTotal),
      ),
    )
    .limit(200);

  const results: InstallmentRunResult[] = [];
  for (const row of open) {
    const due = monthsDue(row.startedAt, now, row.monthsTotal);
    if (due <= row.monthsGranted) continue;

    const product = getProductById(row.productId);
    const result: InstallmentRunResult = { orderNo: row.orderNo, granted: [] };
    results.push(result);
    if (!product) {
      result.error = "unknown_product";
      console.error(`❌ Installments for ${row.orderNo}: unknown product ${row.productId}`);
      continue;
    }
    const plan: InstallmentPlan = { months: row.monthsTotal, perMonth: row.creditsPerMonth };

    try {
      for (let month = row.monthsGranted + 1; month <= due; month += 1) {
        await creditService.recharge({
          userId: row.userId,
          credits: creditsForMonth(product.credits, plan, month),
          orderNo: installmentOrderNo(row.orderNo, month),
          transType: CreditTransType.SUBSCRIPTION,
          expiryDays: getProductExpiryDays(product),
          remark: `Stripe yearly plan month ${month}/${row.monthsTotal}: ${product.name}`,
        });
        await db
          .update(creditInstallments)
          .set({ monthsGranted: sql`max(${creditInstallments.monthsGranted}, ${month})` })
          .where(and(eq(creditInstallments.id, row.id), isNull(creditInstallments.cancelledAt)));
        result.granted.push(month);
      }
    } catch (error) {
      result.error = error instanceof Error ? error.message : "unknown_error";
      console.error(`❌ Installments for ${row.orderNo} failed: ${result.error}`);
    }
  }
  return results;
}
