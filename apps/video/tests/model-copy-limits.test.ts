import { describe, expect, it } from "vitest";

import en from "@/messages/en.json";
import zh from "@/messages/zh.json";
import { MODEL_EDITORIAL } from "@/lib/model-editorial";
import { modelFactsBySlug } from "@/lib/model-facts";

/** Hand-written model copy has to match what the generator actually sells. */
describe("model copy matches the live registry", () => {
  it("PixVerse V6: start image, 720p/1080p, one image", () => {
    const facts = modelFactsBySlug("pixverse-v6")!;
    expect(facts.resolutions).toEqual(["720p", "1080p"]);
    expect(facts.references).toBe(1);
    expect(facts.requiresImage).toBe(true);
    const copy = JSON.stringify(MODEL_EDITORIAL["pixverse-v6"]);
    expect(copy).not.toMatch(/360p|540p|7 reference|7 images|7 张/);
  });

  it("Grok Imagine 1.5: no sound option, so no sound promises", () => {
    expect(modelFactsBySlug("grok-imagine-1-5")!.sound).toBe(false);
    const copy = MODEL_EDITORIAL["grok-imagine-1-5"]!;
    for (const text of [copy.description, copy.about, copy.intro, copy.useCases, copy.promptTips]) {
      expect(JSON.stringify(text)).not.toMatch(/synced sound|synchronized|with sound|声音|有声|口播/i);
    }
    expect(JSON.stringify([en, zh])).not.toMatch(/Image to video · sound|图片生成视频 · 有声/);
  });
});
