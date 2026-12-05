import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

import { CREDIT_PACKAGES } from "@/config/pricing-user";
import { db, users } from "@/db";
import {
  ANALYTICS_ID_COOKIE,
  parseAttributionCookieHeader,
  referralCodeFromCookieHeader,
} from "@/lib/growth/attribution";
import {
  REFERRAL_REWARD_CREDITS,
  bindReferralAtSignup,
  ensureReferralCode,
  maybeGrantReferralRewards,
  referralInviteeOrderNo,
  referralInviterOrderNo,
  referralStatsFor,
} from "@/lib/growth/referral";
import { ATTRIBUTION_COOKIE } from "@/lib/attribution";
import { grantCreditsOnce } from "@/payment/stripe-fulfillment";
import { creditService } from "@/services/credit";
import { uniqueUserId } from "./helpers";

const product = CREDIT_PACKAGES.find((p) => p.enabled);
if (!product) throw new Error("No enabled credit package configured");

async function insertUser(id: string): Promise<void> {
  await db.insert(users).values({
    id,
    email: `${id}@example.com`,
    emailVerified: true,
    name: id,
  });
}

function attributionCookie(ref: string): string {
  const payload = encodeURIComponent(JSON.stringify({ ref, landing_path: "/", first_seen: "2026-01-01" }));
  return `${ATTRIBUTION_COOKIE}=${payload}`;
}

describe("growth attribution cookie parsing", () => {
  it("reads ref from the attribution cookie header", () => {
    expect(referralCodeFromCookieHeader(attributionCookie("uabcdef123456"))).toBe("uabcdef123456");
    expect(parseAttributionCookieHeader(attributionCookie("uabcdef123456"))?.ref).toBe("uabcdef123456");
    expect(referralCodeFromCookieHeader(null)).toBeNull();
  });
});

describe("referral codes and signup binding", () => {
  it("stores a stable share-style code per user", async () => {
    const userId = uniqueUserId("ref_code");
    await insertUser(userId);
    const a = await ensureReferralCode(userId);
    const b = await ensureReferralCode(userId);
    expect(a).toMatch(/^u[0-9a-f]{12}$/);
    expect(b).toBe(a);
  });

  it("binds referred_by from the attribution cookie and stamps IP / device id", async () => {
    const inviterId = uniqueUserId("ref_inviter");
    const inviteeId = uniqueUserId("ref_invitee");
    await insertUser(inviterId);
    await insertUser(inviteeId);
    const code = await ensureReferralCode(inviterId);
    const anonymousId = "11111111-2222-4333-8444-555555555555";

    const request = new Request("https://aivd.ai/api/auth/callback", {
      headers: {
        cookie: `${attributionCookie(code)}; ${ANALYTICS_ID_COOKIE}=${anonymousId}`,
        "cf-connecting-ip": "203.0.113.10",
      },
    });

    await bindReferralAtSignup(inviteeId, request);

    const [row] = await db
      .select({
        referredByUserId: users.referredByUserId,
        referralSignupIp: users.referralSignupIp,
        referralSignupAnonymousId: users.referralSignupAnonymousId,
      })
      .from(users)
      .where(eq(users.id, inviteeId))
      .limit(1);

    expect(row?.referredByUserId).toBe(inviterId);
    expect(row?.referralSignupIp).toBe("203.0.113.10");
    expect(row?.referralSignupAnonymousId).toBe(anonymousId);
  });

  it("does not bind a self-referral when the cookie ref is the new user's own code", async () => {
    const userId = uniqueUserId("ref_self");
    await insertUser(userId);
    const code = await ensureReferralCode(userId);
    await bindReferralAtSignup(
      userId,
      new Request("https://aivd.ai/", {
        headers: { cookie: attributionCookie(code), "cf-connecting-ip": "198.51.100.1" },
      })
    );
    const [row] = await db
      .select({ referredByUserId: users.referredByUserId })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    expect(row?.referredByUserId).toBeNull();
  });
});

describe("referral rewards on first paid purchase", () => {
  it("grants both sides after the invitee's first Stripe grant", async () => {
    const inviterId = uniqueUserId("ref_pay_inv");
    const inviteeId = uniqueUserId("ref_pay_ee");
    await insertUser(inviterId);
    await insertUser(inviteeId);
    await ensureReferralCode(inviterId);
    await db
      .update(users)
      .set({
        referredByUserId: inviterId,
        referralSignupIp: "203.0.113.20",
        referralSignupAnonymousId: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
      })
      .where(eq(users.id, inviteeId));
    await db
      .update(users)
      .set({
        referralSignupIp: "198.51.100.20",
        referralSignupAnonymousId: "ffffffff-1111-4222-8333-444444444444",
      })
      .where(eq(users.id, inviterId));

    const orderNo = `stripe_cs_test_referral_${inviteeId}`;
    const granted = await grantCreditsOnce({
      orderNo,
      userId: inviteeId,
      productId: product.id,
    });
    expect(granted).toBe("granted");

    const inviterBalance = await creditService.getBalance(inviterId);
    const inviteeBalance = await creditService.getBalance(inviteeId);
    expect(inviterBalance.availableCredits).toBe(REFERRAL_REWARD_CREDITS);
    expect(inviteeBalance.availableCredits).toBe(product.credits + REFERRAL_REWARD_CREDITS);

    const stats = await referralStatsFor(inviterId);
    expect(stats.inviteCount).toBe(1);
    expect(stats.creditsEarned).toBe(REFERRAL_REWARD_CREDITS);

    // Idempotent on webhook retry
    expect(
      await maybeGrantReferralRewards({ inviteeUserId: inviteeId, orderNo })
    ).toMatchObject({ status: "skipped" });
    expect((await creditService.getBalance(inviterId)).availableCredits).toBe(REFERRAL_REWARD_CREDITS);
  });

  it("skips when inviter and invitee share the same signup IP", async () => {
    const inviterId = uniqueUserId("ref_ip_inv");
    const inviteeId = uniqueUserId("ref_ip_ee");
    await insertUser(inviterId);
    await insertUser(inviteeId);
    await db
      .update(users)
      .set({
        referredByUserId: inviterId,
        referralSignupIp: "203.0.113.99",
      })
      .where(eq(users.id, inviteeId));
    await db
      .update(users)
      .set({ referralSignupIp: "203.0.113.99" })
      .where(eq(users.id, inviterId));

    const result = await maybeGrantReferralRewards({
      inviteeUserId: inviteeId,
      orderNo: `stripe_cs_test_ip_${inviteeId}`,
    });
    expect(result).toEqual({ status: "skipped", reason: "same_ip" });
    expect((await creditService.getBalance(inviterId)).availableCredits).toBe(0);
  });

  it("uses stable order numbers for each side", () => {
    expect(referralInviterOrderNo("user_a")).toBe("referral:user_a:inviter");
    expect(referralInviteeOrderNo("user_a")).toBe("referral:user_a:invitee");
  });
});
