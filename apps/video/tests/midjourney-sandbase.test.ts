import { describe, expect, it } from "vitest";

import { getMarketModel, marketCredits, marketModelsOf, midjourneyPrompt } from "@/ai/kie-market";
import { mapSandbaseRun } from "@/ai/providers/sandbase";

const model = getMarketModel("midjourney-v8-1");

describe("Midjourney V8.1 via SandBase", () => {
  it("is a text-only image model run by SandBase and listed in the image studio", () => {
    expect(model?.kind).toBe("image");
    expect(model?.provider).toBe("sandbase");
    expect(model?.options.maxImages).toBe(0);
    expect(model?.options.resolutions).toEqual(["1K", "2K"]);
    expect(marketModelsOf("image").map((item) => item.id)).toContain("midjourney-v8-1");
  });

  it("charges SandBase's price: $0.10 standard (28 credits), $0.12 HD (33 credits)", () => {
    expect(model!.costUsd({ prompt: "x", resolution: "1K" })).toBe(0.1);
    expect(model!.costUsd({ prompt: "x", resolution: "2K" })).toBe(0.12);
    expect(marketCredits(model!, { prompt: "x", resolution: "1K" })).toBe(28);
    expect(marketCredits(model!, { prompt: "x", resolution: "2K" })).toBe(33);
  });

  it("sends the SandBase model id, fast speed, quality from the size and the ratio as --ar", () => {
    expect(model!.buildTask({ prompt: " a lantern ", aspectRatio: "16:9", resolution: "2K" })).toEqual({
      model: "midjourney/midjourney-v8.1",
      input: { prompt: "a lantern --ar 16:9", speed: "fast", quality: "hd" },
    });
    expect(model!.buildTask({ prompt: "a lantern", resolution: "1K" }).input).toEqual({
      prompt: "a lantern",
      speed: "fast",
      quality: "standard",
    });
  });

  it("keeps a ratio the user already typed and ignores ratios Midjourney is not offered with", () => {
    expect(midjourneyPrompt("a cat --ar 2:3", "16:9")).toBe("a cat --ar 2:3");
    expect(midjourneyPrompt("a cat", "auto")).toBe("a cat");
  });
});

describe("SandBase run mapping", () => {
  it("completes with every output once files are there", () => {
    const run = mapSandbaseRun({
      id: "r1",
      status: "completed",
      outputs: [{ url: "https://x/0.png" }, { url: "https://x/1.png" }],
    });
    expect(run).toMatchObject({ taskId: "r1", provider: "sandbase", status: "completed", videoUrl: "https://x/0.png" });
    expect(run.resultUrls).toEqual(["https://x/0.png", "https://x/1.png"]);
  });

  it("keeps waiting while a completed run has no outputs yet", () => {
    expect(mapSandbaseRun({ id: "r1", status: "completed" }).status).toBe("pending");
    expect(mapSandbaseRun({ id: "r1", status: "running" }).status).toBe("processing");
    expect(mapSandbaseRun({ id: "r1", status: "pending" }).status).toBe("pending");
  });

  it("fails on failed or timeout with the provider's message", () => {
    expect(mapSandbaseRun({ id: "r1", status: "failed", error: { type: "x", message: "blocked" } })).toMatchObject({
      status: "failed",
      error: { message: "blocked" },
    });
    expect(mapSandbaseRun({ id: "r1", status: "timeout" }).status).toBe("failed");
  });
});
