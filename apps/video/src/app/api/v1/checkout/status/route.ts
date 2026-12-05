import { NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";

import { db } from "@/db";
import { creditPackages } from "@/db/schema";
import { requireAuth } from "@/lib/api/auth";
import { analyticsDb } from "@/lib/analytics-events";
import { apiError, apiSuccess, handleApiError } from "@/lib/api/response";
import {
  isValidSessionId,
  orderNoForSession,
  toCheckoutStatus,
} from "@/lib/checkout-status";
import { REFERRAL_REWARD_CREDITS, referralRewardedForOrder } from "@/lib/growth/referral";

export const dynamic = "force-dynamic";

/** What the webhook recorded the checkout charged, for the GA4 purchase event. Null when unknown. */
async function purchaseValue(sessionId: string, userId: string): Promise<{ value: number; currency: string } | null> {
  try {
    const row = await analyticsDb()
      .prepare("SELECT properties FROM analytics_events WHERE event_key = ? AND user_id = ? LIMIT 1")
      .bind(`purchase:${orderNoForSession(sessionId)}`, userId)
      .first() as { properties: string | null } | null;
    const props = row?.properties ? (JSON.parse(row.properties) as { value?: string; currency?: string }) : null;
    const value = props?.value ? Number(props.value) : Number.NaN;
    return Number.isFinite(value) ? { value, currency: props?.currency || "USD" } : null;
  } catch {
    return null;
  }
}

/**
 * Read-only lookup of the credits granted for a checkout session.
 * Never calls Stripe, never writes to the database.
 */
export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request);

    const sessionId = request.nextUrl.searchParams.get("session_id");

    if (!isValidSessionId(sessionId)) {
      return apiError("Invalid session id", 400, {
        code: "INVALID_SESSION_ID",
      });
    }

    const rows = await db
      .select({ initialCredits: creditPackages.initialCredits })
      .from(creditPackages)
      .where(
        and(
          eq(creditPackages.orderNo, orderNoForSession(sessionId)),
          eq(creditPackages.userId, user.id)
        )
      )
      .limit(1);

    const orderNo = orderNoForSession(sessionId);
    const referral =
      rows[0] && (await referralRewardedForOrder(user.id, orderNo))
        ? { rewarded: true, credits: REFERRAL_REWARD_CREDITS }
        : null;
    return apiSuccess(
      toCheckoutStatus(
        rows[0],
        rows[0] ? await purchaseValue(sessionId, user.id) : null,
        referral
      )
    );
  } catch (error) {
    return handleApiError(error);
  }
}
