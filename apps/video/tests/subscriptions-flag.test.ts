import { afterEach, describe, expect, it, vi } from "vitest";
import { subscriptionsEnabled } from "@/lib/subscriptions";

afterEach(() => vi.unstubAllEnvs());

describe("subscriptions switch", () => {
  it("keeps plans on unless the flag is exactly false", () => {
    expect(subscriptionsEnabled({})).toBe(true);
    expect(subscriptionsEnabled({ NEXT_PUBLIC_SUBSCRIPTIONS_ENABLED: "true" })).toBe(true);
    expect(subscriptionsEnabled({ NEXT_PUBLIC_SUBSCRIPTIONS_ENABLED: "false" })).toBe(false);
    expect(subscriptionsEnabled({ NEXT_PUBLIC_SUBSCRIPTIONS_ENABLED: " false " })).toBe(false);
  });

  it("drops plan offers from the structured data in packs-only mode", async () => {
    const { pricingOffers } = await import("@/lib/structured-data");
    const withPlans = JSON.stringify(pricingOffers("en"));
    vi.stubEnv("NEXT_PUBLIC_SUBSCRIPTIONS_ENABLED", "false");
    const packsOnly = JSON.stringify(pricingOffers("en"));
    expect(withPlans).toContain("monthly");
    expect(packsOnly).not.toContain("monthly");
    expect(packsOnly).not.toContain("yearly");
  });

  it("keeps plan prices and the cancel-subscription article off the pages in packs-only mode", async () => {
    const { liveHelpSlugs, helpArticle } = await import("@/lib/help-articles");
    const { alternativePage, ALTERNATIVE_SLUGS } = await import("@/lib/alternative-pages");
    const { homeFaqs } = await import("@/lib/home-faq");
    expect(liveHelpSlugs()).toContain("cancel-subscription");
    vi.stubEnv("NEXT_PUBLIC_SUBSCRIPTIONS_ENABLED", "false");
    expect(liveHelpSlugs()).not.toContain("cancel-subscription");
    for (const slug of liveHelpSlugs()) expect(helpArticle(slug, "en").related).not.toContain("cancel-subscription");
    for (const zh of [false, true]) {
      const text = JSON.stringify([ALTERNATIVE_SLUGS.map((slug) => alternativePage(slug, zh)), homeFaqs(zh), helpArticle("credit-expiry", zh ? "zh" : "en")]);
      // Competitor cells may say "monthly"; only our own plan prices must go.
      expect(text).not.toMatch(/monthly plans? (start|from)|\/mo\b|月付套餐|月付 US\$|\/月起/);
    }
  });
});

const getUser = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth", () => ({ getCurrentUser: getUser }));

describe("checkout in packs-only mode", () => {
  it("refuses a subscription product before talking to Stripe and still sells packs", async () => {
    const { CREDITS_CONFIG } = await import("@/config/credits");
    const { POST } = await import("@/app/api/payments/checkout/route");
    vi.stubEnv("NEXT_PUBLIC_PAYMENTS_ENABLED", "true");
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_not_real");
    vi.stubEnv("NEXT_PUBLIC_SUBSCRIPTIONS_ENABLED", "false");
    getUser.mockResolvedValue({ id: "packs-only-user", email: "a@example.invalid" });
    const plan = Object.values(CREDITS_CONFIG.subscriptions)[0];
    const res = await POST(
      new Request("https://site.test/api/payments/checkout", {
        method: "POST",
        body: JSON.stringify({ productId: plan.id }),
      }) as never,
    );
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "subscriptions_disabled" });
  });
});
