import { describe, expect, it } from "vitest";

import { CREDIT_EXPIRATION } from "@/config/pricing-user";
import { modelGuide } from "@/lib/model-guides";
import { platformGuide, platformGuideSlugs } from "@/lib/platform-guides";
import { packOffers, usd } from "@/lib/pricing-offers";
import { LIMITS, displayWidth } from "@/lib/site-check";

const SUFFIX = " | aivd.ai";

describe("platform pricing guides", () => {
  const slugs = platformGuideSlugs();

  it("are the planned guides and do not collide with model guides", () => {
    expect(slugs).toEqual(["higgsfield-pricing", "kling-ai-pricing"]);
    for (const slug of slugs) expect(modelGuide(slug, false)).toBeNull();
    expect(platformGuide("nobody-pricing", false)).toBeNull();
  });

  it.each(slugs)("%s fits a search result, names its source and dates the check", (slug) => {
    for (const zh of [false, true]) {
      const guide = platformGuide(slug, zh);
      if (!guide) throw new Error(slug);
      expect(displayWidth(guide.question + SUFFIX)).toBeLessThanOrEqual(LIMITS.title[1]);
      expect(displayWidth(guide.description)).toBeLessThanOrEqual(LIMITS.description[1]);
      expect(displayWidth(guide.description)).toBeGreaterThanOrEqual(LIMITS.description[0]);
      expect(guide.source.startsWith("https://")).toBe(true);
      expect(guide.answer).toContain(new URL(guide.source).host);
      expect(guide.answer).toContain(guide.updated);
      expect(guide.updated).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("quotes Higgsfield's published plans and our own pack from the config", () => {
    const guide = platformGuide("higgsfield-pricing", false);
    if (!guide) throw new Error("missing guide");
    const plans = guide.sections[0].bullets ?? [];
    expect(plans).toHaveLength(5);
    expect(plans[0]).toContain("Starter, 270 credits a month: $19 a month");
    expect(plans[1]).toContain("$30 a month billed yearly ($360 up front)");
    expect(plans[4]).toContain("$259 for the first month on monthly billing, then $375 a month");
    expect(guide.sections[2].bullets?.[0]).toContain("$0.070 a credit");
    const pack = packOffers().reduce((a, b) => (b.priceUsd < a.priceUsd ? b : a));
    const ours = guide.sections[4].paragraphs[0];
    expect(ours).toContain(usd(pack.priceUsd));
    expect(ours).toContain(String(CREDIT_EXPIRATION.purchaseDays));
  });

  it("quotes Kling AI's list and offer prices apart, and its credit validity", () => {
    const guide = platformGuide("kling-ai-pricing", false);
    if (!guide) throw new Error("missing guide");
    const plans = guide.sections[0].bullets ?? [];
    expect(plans).toHaveLength(4);
    expect(plans[0]).toContain("Standard, 660 credits a month: list price $10 a month");
    expect(plans[0]).toContain("$6.50 a month for the first 3 months, then $8.80 a month");
    expect(plans[1]).toContain("$222 for the first year, then $293.04 a year");
    expect(guide.sections[1].bullets?.[0]).toContain("31 days");
    expect(guide.sections[1].bullets?.[1]).toContain("2 years");
    expect(guide.sections[2].bullets?.[0]).toContain("$1.52 per 100 credits");
    expect(guide.answer).toContain("limited-time discount");
  });

  it.each(slugs)("%s promises nothing the site cannot do and does not disparage", (slug) => {
    for (const zh of [false, true]) {
      const text = JSON.stringify(platformGuide(slug, zh));
      expect(text).not.toMatch(/undefined|\bNaN\b|unlimited|无限|scam|rip[- ]?off|overpriced|坑|割韭菜/i);
    }
  });
});
