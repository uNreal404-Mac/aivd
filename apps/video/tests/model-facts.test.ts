import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { GET as llms } from "@/app/llms.txt/route";
import { CONTENT_UPDATED } from "@/config/content-dates";
import { aboutDoc, BRAND_LINE } from "@/lib/about-content";
import { alternativePage } from "@/lib/alternative-pages";
import { estimateCredits } from "@/lib/ai-video-studio";
import { comparePage, compareSlugs } from "@/lib/compare-pages";
import { allVideoFacts, creditsUsd, factRows, modelFactsBySlug, zhModelName } from "@/lib/model-facts";
import { getLandingModel, landingPriceRows } from "@/lib/model-landing";
import { COST_PER_SECOND_PATH, costPerSecondPage, modelPricingPage, pricingPageSlugs } from "@/lib/model-pricing-pages";
import { LIMITS, displayWidth } from "@/lib/site-check";
import { aboutPageGraph, ORGANIZATION_DISAMBIGUATION, siteGraph } from "@/lib/structured-data";

const read = (path: string) => readFileSync(resolve(__dirname, "..", path), "utf8");
const SUFFIX = " | aivd.ai";

describe("model facts", () => {
  it("read every price from the generator's pricing config", () => {
    for (const facts of allVideoFacts()) {
      for (const option of facts.options) {
        expect(option.credits).toBe(estimateCredits({ modelId: facts.model.id, duration: option.seconds, resolution: option.resolution }));
      }
      // The cheapest clip is the one the model page and compare pages quote.
      expect(facts.clip.credits).toBe(landingPriceRows(facts.model)[0].credits);
      const lowest = Math.min(...facts.options.map((option) => option.credits / option.seconds));
      expect(facts.perSecond.credits).toBe(Math.round(lowest * 10) / 10);
    }
  });

  it("give the six facts an answer engine asks for, with no gaps", () => {
    const models = ["veo-3-1", "seedance-2-5", "kling-4-0"].map(modelFactsBySlug);
    expect(models.every(Boolean)).toBe(true);
    for (const zh of [false, true]) {
      const rows = factRows(models as NonNullable<(typeof models)[number]>[], zh);
      expect(rows.map((row) => row.key)).toEqual(["clip", "second", "length", "resolution", "sound", "references"]);
      expect(JSON.stringify(rows)).not.toMatch(/undefined|NaN/);
      for (const row of rows) expect(row.values).toHaveLength(3);
    }
    const sound = factRows([modelFactsBySlug("veo-3-1")!, modelFactsBySlug("kling-4-0")!], false).find((row) => row.key === "sound");
    expect(sound?.values).toEqual(["Yes, generated with the picture", "No (silent clips)"]);
  });

  it("names Kling and Seedance the way Chinese searchers do", () => {
    expect(zhModelName("Kling 4.0")).toBe("可灵 Kling 4.0");
    expect(zhModelName("Seedance 2.5")).toBe("即梦 Seedance 2.5");
    expect(zhModelName("Veo 3.1")).toBe("Veo 3.1");
  });

  it("are dated, and that date is a real day", () => {
    expect(CONTENT_UPDATED.facts).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    for (const file of ["src/components/facts/fact-table.tsx", "src/components/compare/compare-page.tsx", "src/components/alternatives/alternative-page.tsx"]) {
      expect(read(file)).not.toContain("use client");
    }
    expect(read("src/components/facts/fact-table.tsx")).toContain("Last verified");
  });
});

describe("fact tables on compare and alternative pages", () => {
  it.each(compareSlugs().filter((slug) => comparePage(slug, false)?.kind === "video"))("%s carries both models' facts", (slug) => {
    const page = comparePage(slug, false);
    expect(page?.facts?.map((facts) => facts.model.slug)).toEqual([page?.a.slug, page?.b.slug]);
    expect(page?.faqs[0].a).toContain("credits a second");
    expect(read("src/components/compare/compare-page.tsx")).toContain("<FactTable");
  });

  it("put 可灵 and 即梦 in the Chinese titles while they fit", () => {
    for (const slug of ["veo-3-1-vs-kling-4-0", "seedance-2-5-vs-kling-4-0", "seedance-2-5-vs-veo-3-1"]) {
      const page = comparePage(slug, true);
      if (!page) throw new Error(slug);
      expect(displayWidth(page.title + SUFFIX)).toBeLessThanOrEqual(LIMITS.title[1]);
      if (slug.includes("kling")) expect(page.title).toContain("可灵");
      if (slug.includes("seedance")) expect(page.title).toContain("即梦");
      expect(page.h1).toMatch(/可灵|即梦/);
    }
  });

  it("appear on every alternative page", () => {
    expect(read("src/components/alternatives/alternative-page.tsx")).toContain("<FactTable");
    expect(read("src/components/compare/platform-compare-page.tsx")).toContain("<FactTable");
    expect(alternativePage("pollo-ai", true)?.facts).toHaveLength(3);
  });
});

describe("model pricing pages", () => {
  it("exist for Veo 3.1, Seedance 2.5 and Kling 4.0, titled for the searches", () => {
    expect(pricingPageSlugs()).toEqual(["veo-3-1", "seedance-2-5", "kling-4-0"]);
    expect(modelPricingPage("kling-4-0", false)?.title.toLowerCase()).toContain("kling ai pricing");
    expect(modelPricingPage("seedance-2-5", false)?.title.toLowerCase()).toContain("seedance pricing");
    expect(modelPricingPage("veo-3-1", false)?.title.toLowerCase()).toContain("veo 3.1 price");
    expect(modelPricingPage("kling-4-0", true)?.title).toContain("可灵");
    expect(modelPricingPage("seedance-2-5", true)?.title).toContain("即梦");
    expect(modelPricingPage("wan-3-0", false)).toBeNull();
  });

  it.each(["veo-3-1", "seedance-2-5", "kling-4-0"])("%s quotes the config and fits a search result", (slug) => {
    for (const zh of [false, true]) {
      const page = modelPricingPage(slug, zh);
      if (!page) throw new Error(slug);
      expect(displayWidth(page.title + SUFFIX)).toBeLessThanOrEqual(LIMITS.title[1]);
      expect(displayWidth(page.description)).toBeGreaterThanOrEqual(LIMITS.description[0]);
      expect(displayWidth(page.description)).toBeLessThanOrEqual(LIMITS.description[1]);
      expect(page.answer).toContain(String(page.facts.clip.credits));
      expect(page.answer).toContain(creditsUsd(page.facts.clip.credits));
      expect(page.faqs).toHaveLength(5);
      for (const row of page.grid.rows) {
        page.grid.resolutions.forEach((resolution, index) => {
          const cell = row.cells[index];
          if (cell) expect(cell.credits).toBe(estimateCredits({ modelId: page.facts.model.id, duration: row.seconds, resolution }));
        });
      }
      expect(JSON.stringify(page)).not.toMatch(/undefined|NaN|unlimited|无限|Sora/);
    }
  });

  it("never quote a free clip the sign-up credits cannot pay for", () => {
    for (const slug of pricingPageSlugs()) {
      const page = modelPricingPage(slug, false)!;
      const free = page.faqs.find((faq) => faq.q.startsWith("Can I try"))?.a ?? "";
      if (free.startsWith("One clip")) expect(page.facts.clip.credits).toBeLessThanOrEqual(30);
    }
  });

  it("include the per-second table of every live video model", () => {
    const page = costPerSecondPage(false);
    expect(page.facts.length).toBe(allVideoFacts().length);
    const seconds = page.facts.map((facts) => facts.perSecond.credits);
    expect(seconds).toEqual([...seconds].sort((a, b) => a - b));
    expect(displayWidth(page.title + SUFFIX)).toBeLessThanOrEqual(LIMITS.title[1]);
    expect(displayWidth(costPerSecondPage(true).title + SUFFIX)).toBeLessThanOrEqual(LIMITS.title[1]);
    for (const zh of [false, true]) {
      const description = costPerSecondPage(zh).description;
      expect(displayWidth(description)).toBeLessThanOrEqual(LIMITS.description[1]);
      expect(displayWidth(description)).toBeGreaterThanOrEqual(LIMITS.description[0]);
    }
  });

  it("are in the sitemap, the site check, llms.txt and linked from the model pages", async () => {
    expect(read("src/app/sitemap.ts")).toContain("pricingPageSlugs()");
    expect(read("scripts/site-check.ts")).toContain("pricingPageSlugs()");
    expect(read("src/components/model-landing/model-landing.tsx")).toContain("pricingHref(model.slug)");
    const text = await llms().text();
    expect(text).toContain(COST_PER_SECOND_PATH);
    for (const slug of pricingPageSlugs()) expect(text).toContain(`/models/${slug}/pricing`);
    expect(getLandingModel("veo-3-1")?.live).toBe(true);
  });
});

describe("about page", () => {
  it("says first what aivd.ai is and that it is not the Dutch AIVD", () => {
    expect(aboutDoc("en", { companyName: "" }).intro.startsWith(BRAND_LINE.en)).toBe(true);
    expect(aboutDoc("zh", { companyName: "" }).intro.startsWith(BRAND_LINE.zh)).toBe(true);
    expect(BRAND_LINE.en).toMatch(/^aivd\.ai is an AI video and image generation platform/);
    expect(BRAND_LINE.en).toContain("Dutch");
  });

  it("describes the Organization in structured data, with the disambiguation", () => {
    const org = (siteGraph()["@graph"] as Record<string, unknown>[])[0];
    expect(org.disambiguatingDescription).toBe(ORGANIZATION_DISAMBIGUATION);
    const graph = aboutPageGraph({ path: "/about", name: "About aivd.ai", description: "x", locale: "en", dateModified: "2026-12-04" })["@graph"] as Record<string, unknown>[];
    expect(graph[0]["@type"]).toBe("AboutPage");
    expect(graph[1]["@type"]).toBe("Organization");
    expect(graph[1].disambiguatingDescription).toContain("Dutch");
    expect(read("src/app/[locale]/(marketing)/about/page.tsx")).toContain("aboutPageGraph(");
  });
});
