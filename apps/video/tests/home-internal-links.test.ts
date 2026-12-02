import { describe, expect, it } from "vitest";

import { PUBLIC_ROUTES } from "@/config/indexing-paths";
import { AI_CAPABILITY_PILLS, EXAMPLE_LABELS, MEDIA } from "@/lib/home-showcase";
import { INDEXED_LANDING_SLUGS } from "@/lib/model-landing";

const publicPaths = new Set(PUBLIC_ROUTES.map((route) => route.path));

describe("homepage links point at the pages meant to rank", () => {
  it("sends model pills to a live /models page", () => {
    for (const pill of AI_CAPABILITY_PILLS.filter((item) => item.href.startsWith("/models/"))) {
      expect(INDEXED_LANDING_SLUGS).toContain(pill.href.slice("/models/".length));
    }
  });

  it("sends the text, image and reference to video pills to their own landing pages", () => {
    const byLabel = new Map(AI_CAPABILITY_PILLS.map((pill) => [pill.label.en, pill.href]));
    expect(byLabel.get("Text to Video")).toBe("/text-to-video");
    expect(byLabel.get("Image to Video")).toBe("/image-to-video");
    expect(byLabel.get("Multi-Ref @Mentions")).toBe("/reference-to-video");
    for (const path of ["/text-to-video", "/image-to-video", "/reference-to-video"]) expect(publicPaths.has(path)).toBe(true);
  });

  it("never points a pill at a studio address whose canonical is elsewhere", () => {
    for (const pill of AI_CAPABILITY_PILLS) {
      expect(pill.href.startsWith("/ai/video")).toBe(false);
      expect(pill.href.startsWith("/ai/image")).toBe(false);
    }
  });

  it("has a short description for every example clip opened by id", () => {
    for (const media of Object.values(MEDIA)) {
      if (!("promptId" in media) || !media.promptId) continue;
      expect(EXAMPLE_LABELS[media.promptId]?.en.length).toBeGreaterThan(10);
      expect(EXAMPLE_LABELS[media.promptId]?.zh.length).toBeGreaterThan(4);
    }
  });
});
