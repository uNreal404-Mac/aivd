import { describe, expect, it, vi } from "vitest";
import { attributionProperties, classifyChannel, referrerHost } from "@/lib/analytics-attribution";
import { getBusinessAnalytics, generationCostUsd } from "@/lib/admin/business-analytics";
import { recordAnalyticsEvent } from "@/lib/analytics-events";
import { recordPaymentCompleted, recordPaymentRefunded } from "@/lib/revenue-events";
import { CREDITS_CONFIG } from "@/config/credits";

vi.mock("@/lib/api/auth", () => ({ getAuthUser: vi.fn().mockResolvedValue(null) }));
import { POST } from "@/app/api/v1/analytics/event/route";

const db = () => globalThis.__D1_TEST_ANALYTICS_DB__!;
const now = () => Math.floor(Date.now() / 1000);

async function addUser(id: string, superAccount = false) {
  await db().prepare("INSERT INTO user (id, email, isSuperAccount, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?)")
    .bind(id, `${id}@aivd.test`, superAccount ? 1 : 0, now(), now()).run();
}
async function addPaid(userId: string, orderNo: string, credits: number, remark: string, type = "ORDER_PAY", at = now()) {
  await db().prepare(`INSERT INTO credit_transactions (trans_no, user_id, trans_type, credits, balance_after, order_no, remark, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).bind(`T${orderNo}`, userId, type, credits, credits, orderNo, remark, at).run();
}
async function addVideo(userId: string, model: string, parameters: Record<string, unknown>, creditsUsed: number, mediaType = "video") {
  await db().prepare(`INSERT INTO videos (uuid, user_id, prompt, model, media_type, parameters, status, credits_used, duration, resolution, created_at, updated_at)
    VALUES (?, ?, 'p', ?, ?, ?, 'COMPLETED', ?, ?, ?, ?, ?)`)
    .bind(crypto.randomUUID(), userId, model, mediaType, JSON.stringify(parameters), creditsUsed,
      (parameters.duration as number | undefined) ?? null, (parameters.resolution as string | undefined) ?? null, now(), now()).run();
}

describe("traffic channels", () => {
  it("classifies visits by tags first, then the referring site", () => {
    expect(classifyChannel({ referrerHost: "google.com" })).toBe("search");
    expect(classifyChannel({ referrerHost: "chatgpt.com" })).toBe("ai");
    expect(classifyChannel({ referrerHost: "perplexity.ai" })).toBe("ai");
    expect(classifyChannel({ referrerHost: "t.co" })).toBe("social");
    expect(classifyChannel({ referrerHost: "xiaohongshu.com" })).toBe("social");
    expect(classifyChannel({ referrerHost: "youtube.com" })).toBe("video");
    expect(classifyChannel({ referrerHost: "mail.google.com" })).toBe("email");
    expect(classifyChannel({ referrerHost: "someblog.dev" })).toBe("referral");
    expect(classifyChannel({})).toBe("direct");
    expect(classifyChannel({ utmSource: "google", utmMedium: "cpc", referrerHost: "google.com" })).toBe("paid");
    expect(classifyChannel({ utmSource: "twitter" })).toBe("social");
    expect(classifyChannel({ utmSource: "partner-launch" })).toBe("campaign");
    expect(classifyChannel({ ref: "producthunt" })).toBe("social");
  });

  it("keeps only external referrer hosts", () => {
    expect(referrerHost("https://www.google.com/search?q=aivd", "aivd.ai")).toBe("google.com");
    expect(referrerHost("https://aivd.ai/zh/video", "www.aivd.ai")).toBeNull();
    expect(referrerHost("android-app://com.google.android.gm/", "aivd.ai")).toBeNull();
    expect(referrerHost("", "aivd.ai")).toBeNull();
  });

  it("computes the channel on the server and ignores one sent by the browser", () => {
    expect(attributionProperties("page_view", { session_start: "1", referrer_host: "bing.com", channel: "paid", landing_path: "/zh/video" }))
      .toEqual({ session_start: "1", referrer_host: "bing.com", channel: "search", landing_path: "/zh/video" });
    expect(attributionProperties("page_view", { channel: "paid", utm_term: "ai video" })).toEqual({ utm_term: "ai video" });
    expect(attributionProperties("generator_opened", { session_start: "1", referrer_host: "bing.com" })).toEqual({});
    expect(attributionProperties("page_view", { session_start: "1", referrer_host: "bad host!" })).toEqual({ session_start: "1", channel: "direct" });
  });
});

describe("generation cost", () => {
  it("prices a completed market generation from its saved parameters", () => {
    const cost = generationCostUsd({ model: "seedance-2-5-flash", parameters: JSON.stringify({ duration: 5, resolution: "720p" }), duration: 5, resolution: "720p" });
    expect(cost).not.toBeNull();
    expect(cost!).toBeGreaterThan(0);
    expect(generationCostUsd({ model: "no-such-model", parameters: "{}", duration: null, resolution: null })).toBeNull();
  });
});

describe("business analytics", () => {
  it("adds up revenue, refunds, credits, cost and channels", async () => {
    const product = Object.values(CREDITS_CONFIG.packages)[0];
    const anonSearch = "0b8b0f0d-2cb1-46ba-96b5-e2974f496001";
    const anonDirect = "0b8b0f0d-2cb1-46ba-96b5-e2974f496002";
    await addUser("u_search");
    await addUser("u_direct");
    await addUser("u_super", true);

    // Visits: one from Google that later signs in, one direct visit with no account.
    const visit = (anonymousId: string, properties: Record<string, string>) => POST(new Request("https://aivd.test/api/v1/analytics/event", {
      method: "POST", headers: { Origin: "https://aivd.test", "Content-Type": "application/json" },
      body: JSON.stringify({ name: "page_view", anonymousId, properties }),
    }));
    expect((await visit(anonSearch, { path: "/zh", session_start: "1", landing_path: "/zh", referrer_host: "google.com" })).status).toBe(200);
    expect((await visit(anonDirect, { path: "/zh/video", session_start: "1", landing_path: "/zh/video" })).status).toBe(200);
    await recordAnalyticsEvent({ name: "page_view", anonymousId: anonSearch, userId: "u_search", properties: { path: "/zh/video" } });

    // Orders: one with the Stripe amount, one older order priced from the list, a repeat purchase and a partial refund.
    await addPaid("u_search", "stripe_cs_1", product.credits, `Stripe payment: ${product.name}`, "ORDER_PAY", now() - 100);
    await recordPaymentCompleted({ orderNo: "stripe_cs_1", userId: "u_search", productId: product.id, productType: product.type,
      amountCents: 500, currency: "usd", firstPurchase: true, provider: "stripe" });
    await addPaid("u_search", "stripe_cs_2", product.credits, `Stripe payment: ${product.name}`);
    await addPaid("u_direct", "stripe_cs_3", product.credits, `Stripe payment: ${product.name}`);
    await recordPaymentRefunded({ orderNo: "stripe_cs_1", refundKey: "stripe_refund_evt_a", refundedCents: 100, currency: "usd", reason: "refund" });
    await recordPaymentRefunded({ orderNo: "stripe_cs_1", refundKey: "stripe_refund_evt_b", refundedCents: 200, currency: "usd", reason: "refund" });

    // Generations: a paid one and a free one by a super account.
    await db().prepare(`INSERT INTO credit_transactions (trans_no, user_id, trans_type, credits, balance_after, created_at) VALUES ('Tc1','u_search','VIDEO_CONSUME',-40,0,?)`).bind(now()).run();
    await addVideo("u_search", "seedance-2-5-flash", { duration: 5, resolution: "720p" }, 40);
    await addVideo("u_super", "seedance-2-5-flash", { duration: 5, resolution: "720p" }, 0);

    const { revenue, credits, channels } = await getBusinessAnalytics(30);
    expect(revenue.orders).toBe(3);
    expect(revenue.revenueCents).toBe(500 + 2 * product.price.amount);
    expect(revenue.estimatedOrders).toBe(2);
    expect(revenue.refundedCents).toBe(200);
    expect(revenue.netCents).toBe(revenue.revenueCents - 200);
    expect(revenue.firstOrders).toBe(2);
    expect(revenue.repeatOrders).toBe(1);
    expect(revenue.repeatPayers).toBe(1);
    expect(revenue.byProduct[0].orders).toBe(3);

    expect(credits.consumed).toBe(40);
    expect(credits.completedJobs).toBe(2);
    expect(credits.freeJobs).toBe(1);
    expect(credits.costUsd).toBeGreaterThan(0);
    expect(credits.freeCostUsd).toBeCloseTo(credits.costUsd / 2, 6);
    expect(credits.byModel[0].label).toBe("seedance-2-5-flash");

    const search = channels.channels.find((c) => c.label === "自然搜索");
    expect(search).toMatchObject({ sessions: 1, visitors: 1, signups: 1, payers: 1 });
    expect(search!.cents).toBe(500 + product.price.amount);
    expect(channels.channels.find((c) => c.label === "直接访问")).toMatchObject({ sessions: 1, signups: 0 });
    expect(channels.channels.find((c) => c.label === "未关联到访问记录")).toMatchObject({ signups: 2, payers: 1 });
    expect(channels.referrers).toEqual([{ label: "google.com", total: 1 }]);
    expect(channels.linkedSignups).toBe(1);
    expect(channels.signupMethods).toEqual([{ label: "邮件链接", total: 3 }]);
  });
});
