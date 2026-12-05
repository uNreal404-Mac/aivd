import { describe, expect, it } from "vitest";

import {
  FAQ_ITEMS,
  FAQ_ITEMS_ZH,
  PRICING_COPY,
  asPricingProducts,
  costPer100Credits,
  displayPlanName,
  faqItemsFor,
  monthlyEquivalentCents,
  offersFaq,
  plansForPeriod,
  pricingCopy,
  type PricingCopy,
  type PricingProduct,
} from "../src/components/pricing/pricing-data";
import { FIRST_MONTH_OFFER, LAUNCH_OFFER } from "../src/config/pricing-user";

const monthly: PricingProduct = {
  id: "pro-monthly",
  name: "Pro",
  credits: 2000,
  price: { amount: 3900, currency: "USD" },
  billingPeriod: "month",
};

const yearly: PricingProduct = {
  id: "pro-yearly",
  name: "Pro (Yearly)",
  credits: 24000,
  price: { amount: 39000, currency: "USD" },
  billingPeriod: "year",
};

describe("plansForPeriod", () => {
  it("keeps only the requested billing period", () => {
    expect(plansForPeriod([monthly, yearly], "month")).toEqual([monthly]);
    expect(plansForPeriod([monthly, yearly], "year")).toEqual([yearly]);
  });

  it("preserves the original order", () => {
    const second: PricingProduct = { ...monthly, id: "team-monthly" };
    expect(plansForPeriod([monthly, second], "month")).toEqual([monthly, second]);
  });

  it("returns an empty array when nothing matches", () => {
    expect(plansForPeriod([monthly], "year")).toEqual([]);
    expect(plansForPeriod([], "month")).toEqual([]);
  });
});

describe("monthlyEquivalentCents", () => {
  it("returns the monthly price unchanged", () => {
    expect(monthlyEquivalentCents(monthly)).toBe(3900);
  });

  it("divides yearly prices by twelve", () => {
    expect(monthlyEquivalentCents(yearly)).toBe(3250);
  });

  it("rounds to the nearest cent", () => {
    const odd: PricingProduct = {
      ...yearly,
      price: { amount: 10000, currency: "USD" },
    };
    expect(monthlyEquivalentCents(odd)).toBe(833);
  });
});

describe("costPer100Credits", () => {
  it("computes the cost of 100 credits in cents", () => {
    expect(costPer100Credits(monthly)).toBe(195);
  });

  it("rounds fractional results", () => {
    expect(costPer100Credits(yearly)).toBe(163);
  });

  it("returns 0 when the product has no credits", () => {
    expect(costPer100Credits({ ...monthly, credits: 0 })).toBe(0);
  });
});

describe("displayPlanName", () => {
  it("strips a yearly suffix", () => {
    expect(displayPlanName("Pro (Yearly)")).toBe("Pro");
  });

  it("strips an annual suffix case-insensitively", () => {
    expect(displayPlanName("Team (annual)")).toBe("Team");
  });

  it("leaves unrelated names untouched", () => {
    expect(displayPlanName("Basic")).toBe("Basic");
    expect(displayPlanName("Pro Plan")).toBe("Pro Plan");
  });

  it("trims trailing whitespace", () => {
    expect(displayPlanName("Pro (Yearly)  ")).toBe("Pro");
  });
});

describe("asPricingProducts", () => {
  it("narrows config objects to the render props", () => {
    const result = asPricingProducts([
      {
        id: "basic-monthly",
        name: "Basic",
        credits: 1000,
        price: { amount: 1900, currency: "USD" },
        type: "subscription",
        billingPeriod: "month",
      },
    ]);

    expect(result).toEqual([
      {
        id: "basic-monthly",
        name: "Basic",
        credits: 1000,
        price: { amount: 1900, currency: "USD" },
        billingPeriod: "month",
      },
    ]);
  });
});

describe("FAQ_ITEMS", () => {
  it("exposes answered questions with unique ids", () => {
    expect(FAQ_ITEMS.length).toBeGreaterThanOrEqual(7);
    expect(FAQ_ITEMS.length).toBeLessThanOrEqual(9);
    for (const item of FAQ_ITEMS) {
      expect(item.question.length).toBeGreaterThan(0);
      expect(item.answer.length).toBeGreaterThan(0);
    }
    expect(new Set(FAQ_ITEMS.map((item) => item.id)).size).toBe(FAQ_ITEMS.length);
  });
});

describe("pricingCopy", () => {
  it("returns English for any non-zh locale", () => {
    expect(pricingCopy("en")).toBe(PRICING_COPY.en);
    expect(pricingCopy("fr")).toBe(PRICING_COPY.en);
  });

  it("returns Chinese for zh", () => {
    expect(pricingCopy("zh")).toBe(PRICING_COPY.zh);
  });

  it("differs from English for the hero title and subtitle", () => {
    expect(pricingCopy("zh").heroTitle).not.toBe(pricingCopy("en").heroTitle);
    expect(pricingCopy("zh").heroSubtitle).not.toBe(
      pricingCopy("en").heroSubtitle
    );
  });

  it("translates every English key with a non-empty value", () => {
    const keys = Object.keys(PRICING_COPY.en) as (keyof PricingCopy)[];
    expect(keys.length).toBeGreaterThan(0);
    expect(Object.keys(PRICING_COPY.zh).sort()).toEqual([...keys].sort());

    for (const key of keys) {
      expect(typeof PRICING_COPY.zh[key]).toBe("string");
      expect(PRICING_COPY.zh[key].length).toBeGreaterThan(0);
    }
  });
});

describe("faqItemsFor", () => {
  it("has the same six ids in Chinese as in English", () => {
    expect(faqItemsFor("zh").map((item) => item.id)).toEqual(
      FAQ_ITEMS.map((item) => item.id)
    );
    expect(faqItemsFor("zh").map((item) => item.id)).toEqual(
      FAQ_ITEMS_ZH.map((item) => item.id)
    );
  });

  it("falls back to English for other locales", () => {
    expect(faqItemsFor("en")).toBe(FAQ_ITEMS);
    expect(faqItemsFor("fr")).toBe(FAQ_ITEMS);
  });
});

describe("faqItemsFor while only credit packs are sold", () => {
  const banned = /Basic|Ultimate|subscri(be|ption) plan|monthly plan|套餐方案|月付方案|首月/;
  it("does not quote unavailable plan tiers in either language", () => {
    for (const locale of ["en", "zh"]) {
      for (const item of faqItemsFor(locale, false)) {
        expect(`${item.question} ${item.answer}`).not.toMatch(banned);
      }
    }
  });

  it("explains both subscription and one-time pack options", () => {
    expect(faqItemsFor("en", false).find((item) => item.id === "packs")?.answer).toContain("one-time credit packs");
    expect(faqItemsFor("zh", false).find((item) => item.id === "packs")?.answer).toContain("一次性积分包");
  });

  it("has the same ids in Chinese as in English", () => {
    expect(faqItemsFor("zh", false).map((item) => item.id)).toEqual(faqItemsFor("en", false).map((item) => item.id));
  });

  it("keeps the plan FAQ while plans are on sale", () => {
    expect(faqItemsFor("en", true)).toBe(FAQ_ITEMS);
    expect(faqItemsFor("zh", true)).toBe(FAQ_ITEMS_ZH);
  });
});

describe("offers FAQ follows the offer switches", () => {
  const firstMonth = /first-month|first month|首月/i;
  const withOffers = (first: boolean, endsAt: string | null, run: () => void) => {
    const saved = { enabled: FIRST_MONTH_OFFER.enabled, endsAt: LAUNCH_OFFER.endsAt };
    FIRST_MONTH_OFFER.enabled = first;
    LAUNCH_OFFER.endsAt = endsAt;
    try {
      run();
    } finally {
      FIRST_MONTH_OFFER.enabled = saved.enabled;
      LAUNCH_OFFER.endsAt = saved.endsAt;
    }
  };

  it("the live FAQ only promises a first-month price while that offer is on", () => {
    for (const items of [FAQ_ITEMS, FAQ_ITEMS_ZH]) {
      const text = items.map((item) => `${item.question} ${item.answer}`).join(" ");
      if (FIRST_MONTH_OFFER.enabled) expect(text).toMatch(firstMonth);
      else expect(text).not.toMatch(firstMonth);
    }
  });

  it("has no offers question when neither offer is on", () => {
    withOffers(false, null, () => {
      expect(offersFaq(false)).toEqual([]);
      expect(offersFaq(true)).toEqual([]);
    });
  });

  it("describes only the launch offer when the first-month offer is off", () => {
    withOffers(false, "2099-01-01T00:00:00Z", () => {
      for (const zh of [false, true]) {
        const [item] = offersFaq(zh);
        expect(item.id).toBe("offers");
        expect(`${item.question} ${item.answer}`).not.toMatch(firstMonth);
        expect(item.answer).toContain(`${LAUNCH_OFFER.bonusPercent}%`);
      }
    });
  });

  it("describes the first-month price when that offer is on", () => {
    withOffers(true, null, () => {
      expect(offersFaq(false)[0].question).toBe("Is there a first-month offer?");
      expect(offersFaq(true)[0].question).toBe("有首月优惠吗？");
      expect(offersFaq(true)[0].answer).toContain("首月");
    });
  });
});
