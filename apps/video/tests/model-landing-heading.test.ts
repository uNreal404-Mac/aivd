import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { INDEXED_LANDING_SLUGS, getLandingModel, landingHeading, landingTitle } from "@/lib/model-landing";
import { checkPage, type PageFacts } from "@/lib/site-check";

const facts = (title: string, h1: string): PageFacts => ({
  title,
  description: "x".repeat(120),
  canonical: "/models/x",
  robots: null,
  lang: "en",
  hreflangs: ["en", "zh-CN", "x-default"],
  h1: [h1],
  words: 1000,
  cjkChars: 2000,
  imagesWithoutAlt: 0,
  links: [],
  badJsonLd: 0,
});

describe("model page H1", () => {
  it("names the model and what it does, in both languages", () => {
    expect(landingHeading(getLandingModel("veo-3-1")!, false)).toBe("Veo 3.1 AI Video Generator");
    expect(landingHeading(getLandingModel("veo-3-1")!, true)).toBe("Veo 3.1 AI 视频生成器");
    expect(landingHeading(getLandingModel("nano-banana-pro")!, false)).toBe("Nano Banana Pro AI Image Generator");
  });

  it("shares a keyword with the page title on every indexed model page", () => {
    for (const slug of INDEXED_LANDING_SLUGS) {
      const model = getLandingModel(slug)!;
      for (const zh of [false, true]) {
        const issues = checkPage(facts(landingTitle(model, zh), landingHeading(model, zh)), {
          path: zh ? `/zh/models/${slug}` : `/models/${slug}`,
          language: zh ? "zh" : "en",
          home: false,
          hreflangs: ["en", "zh-CN", "x-default"],
          preview: false,
        });
        expect(issues.filter((issue) => /share no keyword/.test(issue.message)), `${slug} ${zh ? "zh" : "en"}`).toEqual([]);
      }
    }
  });

  it("is what the page renders inside its one <h1>", () => {
    const source = readFileSync(resolve(__dirname, "../src/components/model-landing/model-landing.tsx"), "utf8");
    const h1 = source.match(/<h1 className="ml-title">([\s\S]*?)<\/h1>/)?.[1] ?? "";
    expect(h1).toContain("{headingName}");
    expect(h1).toContain("landingHeadingSuffix(model, zh)");
    expect(source.match(/<h1\b/g)?.length).toBe(1);
  });

  it("uses searched brand names for high-volume model pages", () => {
    expect(landingHeading(getLandingModel("minimax-h3")!, false)).toBe("Hailuo AI (MiniMax H3) Video Generator");
    expect(landingHeading(getLandingModel("grok-imagine")!, false)).toBe("Grok Imagine Video Generator");
    expect(landingHeading(getLandingModel("kling-4-0")!, false)).toBe("Kling AI (Kling 4.0) Video Generator");
    expect(landingHeading(getLandingModel("vidu-q4")!, false)).toBe("Vidu AI (Vidu Q4) Video Generator");
  });
});
