import { describe, expect, it } from "vitest";

import { getMarketModel, marketCredits } from "@/ai/kie-market";

const model = getMarketModel("gpt-image-2");

describe("GPT Image 2", () => {
  it("is registered as an image model with 1K/2K/4K and up to 16 references", () => {
    expect(model?.kind).toBe("image");
    expect(model?.options.resolutions).toEqual(["1K", "2K", "4K"]);
    expect(model?.options.maxImages).toBe(16);
    expect(model?.options.maxCount).toBe(1);
  });

  it("charges SandBase's medium-quality price: 1K $0.06, 2K $0.10, 4K $0.18 (17 / 28 / 50 credits)", () => {
    const at = (resolution: string) => marketCredits(model!, { prompt: "x", resolution });
    expect(model!.costUsd({ prompt: "x", resolution: "1K" })).toBe(0.06);
    expect(model!.costUsd({ prompt: "x", resolution: "2K" })).toBe(0.1);
    expect(model!.costUsd({ prompt: "x", resolution: "4K" })).toBe(0.18);
    expect([at("1K"), at("2K"), at("4K")]).toEqual([17, 28, 50]);
  });

  it("charges the edit price once references are attached, whatever their number", () => {
    const one = marketCredits(model!, { prompt: "x", resolution: "2K", imageUrls: ["a"] });
    const three = marketCredits(model!, { prompt: "x", resolution: "2K", imageUrls: ["a", "b", "c"] });
    expect(model!.costUsd({ prompt: "x", resolution: "2K", imageUrls: ["a"] })).toBe(0.11);
    expect(three).toBe(one);
  });

  it("calls the text model without images and the edit model with them, resolution always set", () => {
    expect(model!.buildTask({ prompt: "a cat", aspectRatio: "16:9", resolution: "2K" })).toEqual({
      model: "openai/gpt-image-2",
      input: { prompt: "a cat", quality: "medium", aspect_ratio: "16:9", resolution: "2k", output_format: "png" },
    });
    const urls = Array.from({ length: 20 }, (_, index) => `https://example.com/${index}.png`);
    const task = model!.buildTask({ prompt: "a cat", imageUrls: urls });
    expect(task.model).toBe("openai/gpt-image-2/edit");
    expect(task.input).toMatchObject({ resolution: "1k" });
    expect(task.input.aspect_ratio).toBeUndefined();
    expect((task.input.images as string[]).length).toBe(16);
  });

  it("offers only aspect ratios accepted at every resolution at every resolution", () => {
    const rejectedAtHigherRes = ["5:4", "4:5", "3:1", "1:3", "9:21"];
    for (const aspect of model!.options.aspects ?? []) expect(rejectedAtHigherRes).not.toContain(aspect);
  });
});
