import { describe, expect, it } from "vitest";
import { CLIENT_EVENTS, sanitizeAnalyticsProperties, type AnalyticsEvent } from "@/lib/analytics-events";
import { growthInsights } from "@/lib/admin/growth-insights";

describe("conversion funnel telemetry", () => {
  it("registers all five pricing & checkout attribution events and safe properties", () => {
    for (const eventName of [
      "paywall_hit",
      "pricing_plan_clicked",
      "auth_modal_opened",
      "checkout_error",
      "checkout_abandoned",
    ] as const) {
      expect(CLIENT_EVENTS).toContain(eventName);
    }

    expect(
      sanitizeAnalyticsProperties({
        path: "/pricing",
        product_id: "prod_aivd_pack_trial",
        reason: "pricing_cta",
        secret_key: "should-be-dropped",
      }),
    ).toEqual({
      path: "/pricing",
      product_id: "prod_aivd_pack_trial",
      reason: "pricing_cta",
    });
    const serverEvents: AnalyticsEvent[] = [
      "sign_up", "generation_started", "generation_succeeded", "generation_failed", "purchase_completed",
    ];
    expect(serverEvents).toHaveLength(5);
    expect(CLIENT_EVENTS).toContain("auth_failed");
  });

  it("raises actionable pricing diagnostics in admin growth insights", () => {
    const out = growthInsights({
      channelFunnel: [{ label: "搜索（SEO）", visitors: 40, registered: 4, topSources: "google 40" }],
      dropOff: [{ label: "来到网站", count: 40, lost: 0, previous: 40 }],
      days: 14,
      pricingFunnel: {
        paywallHits: 6,
        pricingViewed: 10,
        planClicks: 0,
        authGates: 3,
        checkoutStarted: 1,
        checkoutAbandoned: 2,
        checkoutErrors: 1,
        paid: 0,
      },
    });

    expect(out[0].level).toBe("red");
    expect(out[0].text).toContain("结账报错");
    expect(out.some((item) => item.text.includes("没人点购买按钮"))).toBe(true);
    expect(out.some((item) => item.text.includes("登录弹窗流失"))).toBe(true);
    expect(out.some((item) => item.text.includes("取消返回"))).toBe(true);
  });
});
