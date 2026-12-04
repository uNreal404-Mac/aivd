import { describe, expect, it } from "vitest";

import { CREDIT_EXPIRATION, NEW_USER_GIFT } from "@/config/pricing-user";
import { guideFor, guideSlugs, modelGuide } from "@/lib/model-guides";
import { LANDING_MODELS, landingPriceRows } from "@/lib/model-landing";
import { packOffers, usd } from "@/lib/pricing-offers";
import { LIMITS, displayWidth } from "@/lib/site-check";

const SUFFIX = " | aivd.ai";

describe("model guides", () => {
  const slugs = guideSlugs();

  it("cover every live video model and nothing else", () => {
    const live = LANDING_MODELS.filter((model) => model.live && model.kind === "video" && landingPriceRows(model).length);
    expect(slugs).toEqual(live.map((model) => `${model.slug}-without-subscription`));
    expect(slugs).toContain("veo-3-1-without-subscription");
    expect(guideFor("veo-3-1")).toBe("veo-3-1-without-subscription");
    expect(guideFor("not-a-model")).toBeNull();
    expect(modelGuide("not-a-model-without-subscription", false)).toBeNull();
    const image = LANDING_MODELS.find((model) => model.kind === "image");
    if (image) expect(guideFor(image.slug)).toBeNull();
  });

  it.each(slugs)("%s fits a search result and quotes the pricing config", (slug) => {
    const pack = packOffers().reduce((a, b) => (b.priceUsd < a.priceUsd ? b : a));
    for (const zh of [false, true]) {
      const guide = modelGuide(slug, zh);
      if (!guide) throw new Error(slug);
      expect(displayWidth(guide.question + SUFFIX)).toBeLessThanOrEqual(LIMITS.title[1]);
      expect(displayWidth(guide.description)).toBeLessThanOrEqual(LIMITS.description[1]);
      expect(displayWidth(guide.description)).toBeGreaterThanOrEqual(LIMITS.description[0]);
      const credits = landingPriceRows(guide.model)[0].credits;
      for (const text of [guide.question, guide.answer]) expect(text).toContain(guide.model.name);
      expect(guide.answer).toContain(String(credits));
      expect(guide.answer).toContain(usd(pack.priceUsd));
      expect(guide.answer).toContain(String(CREDIT_EXPIRATION.purchaseDays));
      expect(guide.answer).toContain(usd((pack.priceUsd / pack.credits) * credits, 2));
      expect(guide.sections[1].bullets).toHaveLength(packOffers().length);
      expect(guide.links[0].path).toBe(`/models/${guide.model.slug}`);
    }
  });

  it("never promises a free video the free credits cannot make", () => {
    const gift = NEW_USER_GIFT.enabled ? NEW_USER_GIFT.credits : 0;
    for (const slug of slugs) {
      const guide = modelGuide(slug, false);
      if (!guide) throw new Error(slug);
      const credits = landingPriceRows(guide.model)[0].credits;
      const free = guide.sections[3].paragraphs[0];
      if (gift < credits) expect(free.startsWith("No.") || free.startsWith("There are no")).toBe(true);
      else expect(free.startsWith("Yes.")).toBe(true);
    }
  });
});
