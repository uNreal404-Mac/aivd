import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { GET as llms } from "@/app/llms.txt/route";
import { comparePage, compareSlugs, comparisonsFor } from "@/lib/compare-pages";
import { getLandingModel, landingPriceRows } from "@/lib/model-landing";
import { LIMITS, displayWidth } from "@/lib/site-check";

const read = (path: string) => readFileSync(resolve(__dirname, "..", path), "utf8");
const SUFFIX = " | aivd.ai";

describe("comparison pages", () => {
  const slugs = compareSlugs();

  it("are the planned pairs, all between live video models", () => {
    expect(slugs).toEqual([
      "veo-3-1-vs-kling-4-0",
      "seedance-2-5-vs-kling-4-0",
      "seedance-2-5-vs-veo-3-1",
      "seedance-2-5-vs-wan-3-0",
      "veo-3-1-vs-wan-3-0",
      "kling-4-0-vs-wan-3-0",
      "seedance-2-5-vs-minimax-h3",
      "grok-imagine-vs-veo-3-1",
      "kling-4-0-vs-minimax-h3",
      "veo-3-1-vs-minimax-h3",
      "wan-3-0-vs-minimax-h3",
      "seedance-2-5-vs-grok-imagine",
      "gemini-omni-flash-1-2-vs-veo-3-1",
      "wan-3-0-vs-wan-2-6",
      "gemini-omni-flash-1-2-vs-wan-3-0",
      "gpt-image-2-6-sunburst-vs-nano-banana-2-1",
      "nano-banana-2-1-vs-nano-banana-pro",
      "nano-banana-pro-vs-gpt-image-2",
      "midjourney-v8-1-vs-seedream-5-5",
      "eleven-v3-vs-gemini-3-8-flash-tts",
      "eleven-multilingual-v2-vs-gemini-3-8-flash-tts",
    ]);
    for (const slug of slugs) {
      const page = comparePage(slug, false);
      expect(page?.a.live && page.b.live).toBe(true);
      expect(page?.a.kind).toBe(page?.kind);
      expect(page?.b.kind).toBe(page?.kind);
    }
    expect(comparePage("nano-banana-2-1-vs-nano-banana-pro", false)?.kind).toBe("image");
    expect(comparePage("veo-3-1-vs-kling-4-0", false)?.kind).toBe("video");
    expect(comparePage("veo-3-1-vs-nothing", false)).toBeNull();
  });

  it.each(slugs)("%s fits a search result and names both models", (slug) => {
    for (const zh of [false, true]) {
      const page = comparePage(slug, zh);
      if (!page) throw new Error(slug);
      expect(displayWidth(page.title + SUFFIX)).toBeLessThanOrEqual(LIMITS.title[1]);
      expect(displayWidth(page.description)).toBeLessThanOrEqual(LIMITS.description[1]);
      expect(displayWidth(page.description)).toBeGreaterThanOrEqual(LIMITS.description[0]);
      for (const name of [page.a.name, page.b.name]) {
        expect(page.title).toContain(name);
        expect(page.h1).toContain(name);
        expect(page.answer).toContain(name);
      }
    }
  });

  it.each(slugs)("%s quotes credits and costs from the pricing config", (slug) => {
    const page = comparePage(slug, false);
    if (!page) throw new Error(slug);
    for (const model of [page.a, page.b]) {
      const cheapest = landingPriceRows(model)[0];
      expect(page.answer).toContain(`${cheapest.credits} credits`);
      expect(page.answer).toContain(cheapest.cost);
    }
    const labels = page.rows.map((row) => row.label);
    expect(labels).toEqual(
      page.kind === "image"
        ? ["Resolution", "Aspect ratio", "References", "Credits an image, from", "Cost in US$"]
        : page.kind === "audio"
          ? ["Voices", "Text per run", "Credits per 200 characters, from", "Cost in US$"]
          : ["Length", "Resolution", "Aspect ratio", "Sound", "Input", "Credits a clip, from", "Cost in US$"],
    );
    expect(page.faqs.length).toBeGreaterThanOrEqual(4);
    expect(page.faqs.length).toBeLessThanOrEqual(5);
  });

  it.each(slugs)("%s promises nothing the site cannot do", (slug) => {
    for (const zh of [false, true]) {
      const text = JSON.stringify(comparePage(slug, zh));
      expect(text).not.toMatch(/undefined|\bNaN\b|unlimited|无限|no sign[- ]?up|免登录|Sora|no watermark on free|免费版无水印/i);
    }
  });

  it("builds image advice only from figures that differ", () => {
    const page = comparePage("nano-banana-2-1-vs-nano-banana-pro", false);
    if (!page) throw new Error("missing image comparison");
    expect(page.pickA.length).toBeGreaterThan(page.pickB.length);
    expect(page.answer).toContain("an image");
    expect(page.answer).not.toMatch(/clip|sound/i);
    expect(JSON.stringify(page.faqs)).not.toMatch(/clip|sound|video/i);
  });

  it("builds distinct voice advice from voice model data", () => {
    const first = comparePage("eleven-v3-vs-gemini-3-8-flash-tts", false);
    const second = comparePage("eleven-multilingual-v2-vs-gemini-3-8-flash-tts", false);
    expect(first?.kind).toBe("audio");
    expect(second?.kind).toBe("audio");
    expect(first?.answer).toContain("Eleven v3");
    expect(first?.answer).toContain("Gemini 3.8 Flash TTS");
    expect(JSON.stringify(first)).not.toEqual(JSON.stringify(second));
    expect(JSON.stringify(first)).not.toMatch(/video|clip|resolution/i);
  });

  it("says a model is silent only when its config has no sound", () => {
    const page = comparePage("veo-3-1-vs-kling-4-0", false);
    const sound = page?.rows.find((row) => row.label === "Sound");
    expect(sound?.a).toBe("Generated with the picture");
    expect(sound?.b).toBe("Silent");
  });

  it("are rendered on the server, in the sitemap, the site check and llms.txt", async () => {
    expect(read("src/components/compare/compare-page.tsx")).not.toContain("use client");
    expect(read("src/components/compare/compare-page.tsx")).toContain("<table");
    expect(read("src/components/compare/compare-page.tsx")).toContain("<details");
    expect(read("src/app/sitemap.ts")).toContain("compareSlugs()");
    expect(read("scripts/site-check.ts")).toContain("compareSlugs()");
    const text = await llms().text();
    for (const slug of slugs) expect(text).toContain(`/compare/${slug}`);
  });

  it("are linked from both models' pages", () => {
    expect(comparisonsFor("veo-3-1").map((item) => item.slug)).toEqual([
      "veo-3-1-vs-kling-4-0",
      "seedance-2-5-vs-veo-3-1",
      "veo-3-1-vs-wan-3-0",
      "grok-imagine-vs-veo-3-1",
      "veo-3-1-vs-minimax-h3",
      "gemini-omni-flash-1-2-vs-veo-3-1",
    ]);
    expect(comparisonsFor("kling-4-0").map((item) => item.other.slug)).toEqual(["veo-3-1", "seedance-2-5", "wan-3-0", "minimax-h3"]);
    expect(comparisonsFor("wan-2-6").map((item) => item.other.slug)).toEqual(["wan-3-0"]);
    expect(comparisonsFor("happyhorse-1-1")).toEqual([]);
    expect(comparisonsFor("nano-banana-2-1").map((item) => item.other.slug)).toEqual(["gpt-image-2-6-sunburst", "nano-banana-pro"]);
    expect(comparisonsFor("eleven-v3").map((item) => item.other.slug)).toEqual(["gemini-3-8-flash-tts"])
    expect(comparisonsFor("eleven-multilingual-v2").map((item) => item.other.slug)).toEqual(["gemini-3-8-flash-tts"]);
    expect(read("src/components/model-landing/model-landing.tsx")).toContain("comparisonsFor(model.slug)");
    expect(getLandingModel("kling-4-0")?.live).toBe(true);
  });
});

describe("production config", () => {
  it("needs a real support email before it builds", () => {
    expect(read("wrangler.prod.jsonc")).toMatch(/"NEXT_PUBLIC_SUPPORT_EMAIL":\s*"REPLACE_support_email"|"NEXT_PUBLIC_SUPPORT_EMAIL":\s*"[^"@\s]+@[^"\s]+"/);
  });
});

describe("comparison addresses", () => {
  it("use the model pages' slugs, and the old kling-4 addresses answer 301", async () => {
    const { LANDING_SLUGS } = await import("@/lib/model-landing");
    const { legacyRedirects } = await import("../redirects.mjs");
    const { compareSlugs: slugs } = await import("@/lib/compare-pages");
    for (const slug of slugs()) {
      const [a, b] = slug.split("-vs-");
      expect(LANDING_SLUGS, slug).toContain(a);
      expect(LANDING_SLUGS, slug).toContain(b);
    }
    const rules = legacyRedirects();
    for (const [from, to] of [
      ["/compare/veo-3-1-vs-kling-4", "/compare/veo-3-1-vs-kling-4-0"],
      ["/zh/compare/seedance-2-5-vs-kling-4", "/zh/compare/seedance-2-5-vs-kling-4-0"],
    ]) {
      expect(rules.find((rule) => rule.source === from)).toMatchObject({ destination: to, statusCode: 301 });
    }
  });
});
