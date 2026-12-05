import { describe, expect, it } from "vitest";
import { INDEXED_LANDING_SLUGS, LANDING_MODELS, LANDING_SLUGS, landingHighlights, getLandingModel, landingFaqs, landingPrice, landingSlug, landingSpecs, studioCanonicalPath } from "@/lib/model-landing";

describe("model landing pages", () => {
  it("makes readable, unique slugs", () => {
    expect(landingSlug("GPT Image 2.6 Sunburst")).toBe("gpt-image-2-6-sunburst");
    expect(landingSlug("Veo 3.1")).toBe("veo-3-1");
    expect(new Set(LANDING_SLUGS).size).toBe(LANDING_SLUGS.length);
  });

  it("covers every nav model plus the older SEO pages", () => {
    for (const slug of ["veo-3-1", "wan-2-6", "seedance-2-5", "kling-4-0", "nano-banana-pro", "eleven-v3", "suno-v6", "sora-2", "seedance-1-5-pro"]) {
      expect(getLandingModel(slug), slug).toBeDefined();
    }
  });

  it("prices live models and never prices models that are not open", () => {
    for (const model of LANDING_MODELS) {
      const price = landingPrice(model);
      if (!model.live) expect(price, model.slug).toBeNull();
      else expect(price?.credits ?? 1, model.slug).toBeGreaterThan(0);
    }
    expect(getLandingModel("sora-2")?.live).toBe(false);
  });

  it("offers only live models to search engines", () => {
    expect(INDEXED_LANDING_SLUGS).not.toContain("sora-2");
    expect(INDEXED_LANDING_SLUGS).toContain("veo-3-1");
    expect(INDEXED_LANDING_SLUGS.length).toBe(LANDING_MODELS.filter((model) => model.live).length);
  });

  it("lists specs for live video and image models", () => {
    for (const model of LANDING_MODELS.filter((item) => item.live && item.kind !== "audio")) {
      expect(landingSpecs(model).length, model.slug).toBeGreaterThan(0);
    }
  });

  it("answers at least four questions in both languages", () => {
    for (const model of LANDING_MODELS) {
      expect(landingFaqs(model, true).length).toBeGreaterThanOrEqual(4);
      expect(landingFaqs(model, false).length).toBeGreaterThanOrEqual(4);
    }
  });

  it("prints only numbers the studio offers", () => {
    const kling = landingHighlights(getLandingModel("kling-4-0")!);
    expect(kling.find((item) => item.label.en === "Longest clip")?.big).toBe("30");
    expect(kling.find((item) => item.label.en === "Top resolution")?.big).toBe("1080p");
    expect(kling.find((item) => item.label.en === "Reference images")?.big).toBe("10");
    const kimg = landingHighlights(getLandingModel("kling-image-4-0")!);
    expect(kimg.find((item) => item.label.en === "Top resolution")?.big).toBe("8K");
    for (const model of LANDING_MODELS.filter((item) => item.live)) {
      expect(landingHighlights(model).length, model.slug).toBeGreaterThan(0);
    }
  });
});

describe("studio canonical", () => {
  it("points a studio link opened on a live video model at that model's page", () => {
    expect(studioCanonicalPath("bytedance/seedance-2-5")).toBe("/models/seedance-2-5");
    expect(studioCanonicalPath(["veo-3.1", "x"])).toBe("/models/veo-3-1");
  });

  it("falls back to /text-to-video for no model, an unknown one, or one without a live page", () => {
    expect(studioCanonicalPath(undefined)).toBe("/text-to-video");
    expect(studioCanonicalPath("not-a-model")).toBe("/text-to-video");
    expect(studioCanonicalPath("sora-2")).toBe("/text-to-video");
  });
});
