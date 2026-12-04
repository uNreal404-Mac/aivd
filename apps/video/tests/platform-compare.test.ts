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

  it("is one of the platform pages and unknown slugs return null", () => {
    expect(PLATFORM_COMPARE_SLUGS).toEqual(["higgsfield-vs-runway", "openart-vs-higgsfield", "magnific-vs-higgsfield"]);
    expect(platformComparePage("nope", false)).toBeNull();
  });

  it("renders the table, picks, questions and sources", () => {
    const page = platformComparePage("higgsfield-vs-runway", false)!;
    const html = renderToStaticMarkup(createElement(PlatformComparePageView, { page, lang: "en" }));
    expect(html).toContain("<h1");
    expect(html).toContain(page.h1);
    expect((html.match(/<tr>/g) ?? []).length).toBe(page.rows.length + 1);
    expect(html).toContain("https://runway.com/pricing");
    expect(html).toContain("/alternatives/higgsfield");
  });
});

describe("OpenArt vs Higgsfield", () => {
  for (const zh of [false, true]) {
    const page = platformComparePage("openart-vs-higgsfield", zh)!;

    it(`${zh ? "zh" : "en"}: leads with the answer, dates the figures and names both sources`, () => {
      expect(page.answer).toContain(page.checked);
      expect(page.answer).toMatch(/\$14/);
      expect(page.answer).toMatch(/\$19/);
      expect(page.checkedIso).toBe("2026-12-04");
      expect(page.sources.map((source) => source.href)).toEqual(["https://openart.ai/pricing", "https://higgsfield.ai/pricing"]);
    });

    it(`${zh ? "zh" : "en"}: fills every cell and keeps the row order the hub reads`, () => {
      expect(page.columns.slice(1)).toEqual(["OpenArt", "Higgsfield", "aivd.ai"]);
      expect(page.rows).toHaveLength(9);
      for (const row of page.rows) for (const cell of row.cells) expect(cell.length).toBeGreaterThan(3);
      expect(page.rows[2].cells[0]).toContain("$14");
      expect(page.rows[5].cells[0]).toMatch(/30/);
      expect(page.picks).toHaveLength(3);
      expect(page.faqs).toHaveLength(5);
      const text = JSON.stringify(page);
      expect(text).not.toMatch(/undefined|\bNaN\b|scam|rip[- ]?off|overpriced|割韭菜/i);
      expect(text).not.toMatch(/free credits?[^.]*(clip|video)|免费积分[^。]*视频/i);
    });
  }

  it("keeps the search title and description inside a result", () => {
    for (const zh of [false, true]) {
      const page = platformComparePage("openart-vs-higgsfield", zh)!;
      expect(`${page.title} | aivd.ai`.length).toBeLessThanOrEqual(60);
      expect(page.description.length).toBeLessThanOrEqual(160);
    }
  });

  it("renders its own platform names and only the alternative page that exists", () => {
    const page = platformComparePage("openart-vs-higgsfield", false)!;
    const html = renderToStaticMarkup(createElement(PlatformComparePageView, { page, lang: "en" }));
    expect(html).toContain("OpenArt and Higgsfield figures are from");
    expect(html).toContain("/alternatives/higgsfield");
    expect(html).not.toContain("/alternatives/runway");
    expect(html).not.toContain("/alternatives/openart");
  });
});

describe("Magnific vs Higgsfield", () => {
  for (const zh of [false, true]) {
    const page = platformComparePage("magnific-vs-higgsfield", zh)!;

    it(`${zh ? "zh" : "en"}: says Magnific is the former Freepik, dates the figures and fills every cell`, () => {
      expect(page.h1).toContain("Freepik");
      expect(page.answer).toContain("freepik.com");
      expect(page.answer).toContain(page.checked);
      expect(page.checkedIso).toBe("2026-12-04");
      expect(page.sources.map((source) => source.href)).toEqual(["https://www.magnific.com/pricing", "https://higgsfield.ai/pricing"]);
      expect(page.columns.slice(1)).toEqual(["Magnific", "Higgsfield", "aivd.ai"]);
      expect(page.rows).toHaveLength(9);
      for (const row of page.rows) for (const cell of row.cells) expect(cell.length).toBeGreaterThan(3);
      expect(page.rows[2].cells[0]).toContain("$14.50");
      expect(page.faqs).toHaveLength(5);
      const text = JSON.stringify(page);
      expect(text).not.toMatch(/undefined|\bNaN\b|scam|rip[- ]?off|overpriced|割韭菜/i);
      expect(text).not.toMatch(/free credits?[^.]*(clip|video)|免费积分[^。]*视频/i);
      expect(`${page.title} | aivd.ai`.length).toBeLessThanOrEqual(60);
      expect(page.description.length).toBeLessThanOrEqual(160);
    });
  }
});
