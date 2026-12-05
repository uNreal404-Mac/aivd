/**
 * Referral program: each side gets REFERRAL_REWARD_CREDITS after the invitee's
 * first successful paid purchase. Attribution comes from the first-touch
 * `ref` cookie (same code share links put on /v/[id]).
 */
import { and, count, eq, isNull, sum } from "drizzle-orm";

import { CREDIT_EXPIRATION } from "@/config/pricing-user";
import { db, referralRewards, users } from "@/db";
import { CreditTransType } from "@/db/schema";
import {
  analyticsIdFromCookieHeader,
  referralCodeFromCookieHeader,
} from "@/lib/growth/attribution";
import { recordAnalyticsEvent } from "@/lib/analytics-events";
import { shareRefFor } from "@/lib/public-creation";
import { hasPaidBefore } from "@/payment/offers";
import { creditService } from "@/services/credit";

/** Credits granted to the inviter and to the invitee on first paid purchase. */
export const REFERRAL_REWARD_CREDITS = 50;

export function referralInviterOrderNo(inviteeUserId: string): string {
  return `referral:${inviteeUserId}:inviter`;
}

export function referralInviteeOrderNo(inviteeUserId: string): string {
  return `referral:${inviteeUserId}:invitee`;
}

/** Client IP from Cloudflare / proxy headers, when the edge provides one. */
export function requestClientIp(request?: Request): string | null {
  if (!request) return null;
  const cf = request.headers.get("cf-connecting-ip")?.trim();
  if (cf) return cf.slice(0, 64);
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwarded) return forwarded.slice(0, 64);
  return null;
}

/** Persist the deterministic share ref as this user's invite code. */
export async function ensureReferralCode(userId: string): Promise<string> {
  const [existing] = await db
    .select({ referralCode: users.referralCode })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (existing?.referralCode) return existing.referralCode;

  const code = await shareRefFor(userId);
  await db
    .update(users)
    .set({ referralCode: code, updatedAt: new Date() })
    .where(and(eq(users.id, userId), isNull(users.referralCode)));

  const [again] = await db
    .select({ referralCode: users.referralCode })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return again?.referralCode ?? code;
}

export async function lookupUserIdByReferralCode(
  code: string | null | undefined
): Promise<string | null> {
  const normalized = (code ?? "").trim();
  if (!normalized || normalized.length > 64) return null;
  const [row] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.referralCode, normalized))
    .limit(1);
  return row?.id ?? null;
}

/**
 * On account creation: stamp signup IP / device id, and bind referred_by from
 * the attribution cookie when the inviter code resolves and is not self.
 */
export async function bindReferralAtSignup(
  userId: string,
  request?: Request
): Promise<void> {
  const cookieHeader = request?.headers.get("cookie");
  const ip = requestClientIp(request);
  const anonymousId = analyticsIdFromCookieHeader(cookieHeader);
  const ref = referralCodeFromCookieHeader(cookieHeader);
  const inviterId = ref ? await lookupUserIdByReferralCode(ref) : null;

  const patch: {
    referralSignupIp?: string;
    referralSignupAnonymousId?: string;
    referredByUserId?: string;
    updatedAt: Date;
  } = { updatedAt: new Date() };

  if (ip) patch.referralSignupIp = ip;
  if (anonymousId) patch.referralSignupAnonymousId = anonymousId;
  if (inviterId && inviterId !== userId) patch.referredByUserId = inviterId;

  if (!patch.referralSignupIp && !patch.referralSignupAnonymousId && !patch.referredByUserId) {
    return;
  }

  await db.update(users).set(patch).where(eq(users.id, userId));
}

async function sameDeviceAsInviter(
  inviteeAnonymousId: string | null,
  inviterUserId: string
): Promise<boolean> {
  if (!inviteeAnonymousId) return false;
  try {
    const { analyticsDb } = await import("@/lib/analytics-events");
    const found = await analyticsDb()
      .prepare(
        "SELECT 1 AS ok FROM analytics_events WHERE user_id = ? AND anonymous_id = ? LIMIT 1"
      )
      .bind(inviterUserId, inviteeAnonymousId)
      .first();
    return Boolean(found);
  } catch {
    return false;
  }
}

export type ReferralRewardResult =
  | { status: "rewarded"; creditsEach: number; inviterUserId: string }
  | { status: "skipped"; reason: string };

/**
 * After a successful Stripe credit grant: if this is the invitee's first paid
 * purchase and the referral passes anti-abuse checks, grant both sides credits.
 */
export async function maybeGrantReferralRewards(input: {
  inviteeUserId: string;
  orderNo: string;
}): Promise<ReferralRewardResult> {
  const [invitee] = await db
    .select({
      referredByUserId: users.referredByUserId,
      referralSignupIp: users.referralSignupIp,
      referralSignupAnonymousId: users.referralSignupAnonymousId,
    })
    .from(users)
    .where(eq(users.id, input.inviteeUserId))
    .limit(1);

  const inviterId = invitee?.referredByUserId ?? null;
  if (!inviterId) return { status: "skipped", reason: "no_referrer" };
  if (inviterId === input.inviteeUserId) {
    return { status: "skipped", reason: "self_referral" };
  }

  if (await hasPaidBefore(input.inviteeUserId, input.orderNo)) {
    return { status: "skipped", reason: "not_first_purchase" };
  }

  const [existing] = await db
    .select({ id: referralRewards.id })
    .from(referralRewards)
    .where(eq(referralRewards.inviteeUserId, input.inviteeUserId))
    .limit(1);
  if (existing) return { status: "skipped", reason: "already_rewarded" };

  const [inviter] = await db
    .select({
      id: users.id,
      referralSignupIp: users.referralSignupIp,
      referralSignupAnonymousId: users.referralSignupAnonymousId,
    })
    .from(users)
    .where(eq(users.id, inviterId))
    .limit(1);
  if (!inviter) return { status: "skipped", reason: "inviter_missing" };

  if (
    invitee.referralSignupIp &&
    inviter.referralSignupIp &&
    invitee.referralSignupIp === inviter.referralSignupIp
  ) {
    return { status: "skipped", reason: "same_ip" };
  }

  if (
    invitee.referralSignupAnonymousId &&
    inviter.referralSignupAnonymousId &&
    invitee.referralSignupAnonymousId === inviter.referralSignupAnonymousId
  ) {
    return { status: "skipped", reason: "same_device" };
  }

  if (await sameDeviceAsInviter(invitee.referralSignupAnonymousId, inviterId)) {
    return { status: "skipped", reason: "same_device" };
  }

  const credits = REFERRAL_REWARD_CREDITS;
  const expiryDays = CREDIT_EXPIRATION.purchaseDays;

  // Claim the invitee slot first so concurrent webhooks cannot double-pay.
  await db
    .insert(referralRewards)
    .values({
      inviteeUserId: input.inviteeUserId,
      inviterUserId: inviterId,
      orderNo: input.orderNo,
      creditsEach: credits,
    })
    .onConflictDoNothing({ target: referralRewards.inviteeUserId });

  const [claimed] = await db
    .select({ orderNo: referralRewards.orderNo })
    .from(referralRewards)
    .where(eq(referralRewards.inviteeUserId, input.inviteeUserId))
    .limit(1);

  if (!claimed) {
    return { status: "skipped", reason: "claim_failed" };
  }
  if (claimed.orderNo !== input.orderNo) {
    return { status: "skipped", reason: "already_rewarded" };
  }

  const inviterGrant = await creditService.recharge({
    userId: inviterId,
    credits,
    orderNo: referralInviterOrderNo(input.inviteeUserId),
    transType: CreditTransType.SYSTEM_ADJUST,
    expiryDays,
    remark: `Referral reward (inviter) from ${input.inviteeUserId}`,
  });
  const inviteeGrant = await creditService.recharge({
    userId: input.inviteeUserId,
    credits,
    orderNo: referralInviteeOrderNo(input.inviteeUserId),
    transType: CreditTransType.SYSTEM_ADJUST,
    expiryDays,
    remark: `Referral reward (invitee) via ${inviterId}`,
  });

  if (inviterGrant.created || inviteeGrant.created) {
    await Promise.all([
      recordAnalyticsEvent({
        name: "referral_rewarded",
        userId: inviterId,
        eventKey: `referral_rewarded:${input.inviteeUserId}:inviter`,
        properties: {
          source: "inviter",
          credits: String(credits),
          product_id: input.orderNo,
        },
      }).catch(() => undefined),
      recordAnalyticsEvent({
        name: "referral_rewarded",
        userId: input.inviteeUserId,
        eventKey: `referral_rewarded:${input.inviteeUserId}:invitee`,
        properties: {
          source: "invitee",
          credits: String(credits),
          product_id: input.orderNo,
        },
      }).catch(() => undefined),
    ]);
  }

  return { status: "rewarded", creditsEach: credits, inviterUserId: inviterId };
}

/** Account page stats for the signed-in inviter. */
export async function referralStatsFor(userId: string): Promise<{
  code: string;
  inviteCount: number;
  creditsEarned: number;
}> {
  const code = await ensureReferralCode(userId);
  const [invited] = await db
    .select({ value: count() })
    .from(users)
    .where(eq(users.referredByUserId, userId));
  const [earned] = await db
    .select({ value: sum(referralRewards.creditsEach) })
    .from(referralRewards)
    .where(eq(referralRewards.inviterUserId, userId));
  return {
    code,
    inviteCount: Number(invited?.value ?? 0),
    creditsEarned: Number(earned?.value ?? 0),
  };
}

/** Whether this paid order triggered a referral payout for the buyer. */
export async function referralRewardedForOrder(
  inviteeUserId: string,
  orderNo: string
): Promise<boolean> {
  const [row] = await db
    .select({ id: referralRewards.id })
    .from(referralRewards)
    .where(
      and(
        eq(referralRewards.inviteeUserId, inviteeUserId),
        eq(referralRewards.orderNo, orderNo)
      )
    )
    .limit(1);
  return Boolean(row);
}
