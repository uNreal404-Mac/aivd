import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PlatformComparePageView } from "@/components/compare/platform-compare-page";

import { CREDIT_PACKAGES, NEW_USER_GIFT } from "@/config/pricing-user";
import { PLATFORM_COMPARE_SLUGS, PLATFORM_FACTS_CHECKED, platformComparePage } from "@/lib/platform-compare";
import { usd } from "@/lib/pricing-offers";

afterEach(() => vi.unstubAllEnvs());

describe("Higgsfield vs Runway", () => {
  for (const zh of [false, true]) {
    const page = platformComparePage("higgsfield-vs-runway", zh)!;

    it(`${zh ? "zh" : "en"}: leads with the answer and dates the competitor figures`, () => {
      expect(page.answer).toContain(page.checked);
      expect(page.answer).toMatch(/\$15/);
      expect(page.answer).toMatch(/\$19/);
      expect(PLATFORM_FACTS_CHECKED).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(page.sources.map((source) => source.href)).toEqual(["https://higgsfield.ai/pricing", "https://runway.com/pricing"]);
    });

    it(`${zh ? "zh" : "en"}: fills every cell for all three columns`, () => {
      expect(page.columns.slice(1)).toEqual(["Higgsfield", "Runway", "aivd.ai"]);
      for (const row of page.rows) for (const cell of row.cells) expect(cell.length).toBeGreaterThan(3);
      expect(page.picks).toHaveLength(3);
      expect(page.faqs.length).toBeGreaterThanOrEqual(4);
    });

    it(`${zh ? "zh" : "en"}: quotes our own packs and gift from the config`, () => {
      const cheapest = Math.min(...CREDIT_PACKAGES.filter((pack) => pack.enabled !== false).map((pack) => pack.priceUsd));
      const text = JSON.stringify(page);
      expect(text).toContain(usd(cheapest));
      if (NEW_USER_GIFT.enabled) expect(text).toContain(String(NEW_USER_GIFT.credits));
      // The gift no longer pays for a video, so the page must not say it does.
      expect(text).not.toMatch(/free credits?[^.]*(clip|video)|免费积分[^。]*视频/i);
    });
  }

  it("keeps the search title inside a result (60 with the site name)", () => {
    for (const zh of [false, true]) expect(`${platformComparePage("higgsfield-vs-runway", zh)!.title} | aivd.ai`.length).toBeLessThanOrEqual(60);
  });

  it("says packs only, with no plan prices, while subscriptions are off", () => {
    vi.stubEnv("NEXT_PUBLIC_SUBSCRIPTIONS_ENABLED", "false");
    const page = platformComparePage("higgsfield-vs-runway", false)!;
    expect(page.rows[0].cells[2]).toMatch(/packs only/i);
  });

  it("is the only platform page and unknown slugs return null", () => {
    expect(PLATFORM_COMPARE_SLUGS).toEqual(["higgsfield-vs-runway"]);
    expect(platformComparePage("nope", false)).toBeNull();
  });

  it("renders the table, picks, questions and sources", () => {
    const page = platformComparePage("higgsfield-vs-runway", false)!;
    const html = renderToStaticMarkup(createElement(PlatformComparePageView, { page, lang: "en" }));
    expect(html).toContain("<h1");
    expect(html).toContain(page.h1);
    // The platform table (rows + head), then the aivd.ai fact table (head + 6 facts).
    expect((html.match(/<tr>/g) ?? []).length).toBe(page.rows.length + 1 + 7);
    expect(html).toContain("Last verified");
    expect(html).toContain("https://runway.com/pricing");
    expect(html).toContain("/alternatives/higgsfield");
  });
});
