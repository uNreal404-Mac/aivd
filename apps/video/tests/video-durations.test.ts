import { describe, expect, it } from "vitest";
import { marketModelsOf } from "@/ai/kie-market";
import { STUDIO_MODELS } from "@/lib/ai-video-studio";
import { VIDEO_CATALOG, catalogVideoDurations, durationsLabel, sizeRangeLabel } from "@/lib/kie-model-catalog";
import { closestDuration, durationLabel, secondsBetween } from "@/lib/video-durations";

describe("video duration choices", () => {
  it("uses every whole second in the continuous SandBase ranges", () => {
    const ranges: Record<string, [number, number]> = {
      "bytedance/seedance-2-5": [4, 30],
      "seedance-2-5-flash": [4, 30],
      "kling/v4-reference-to-video": [3, 30],
      "kling/v4-flash-reference-to-video": [3, 20],
      "gemini-omni-flash-1-2": [3, 15],
      "minimax-h3/text-to-video": [4, 15],
      "wan/3-0-video": [2, 30],
      "grok-imagine/text-to-video": [6, 15],
      "grok-imagine-1-5": [1, 15],
      "happyhorse-1-1": [3, 15],
      "bytedance/seedance-2": [4, 15],
      "bytedance/seedance-2-fast": [4, 15],
      "bytedance/seedance-2-mini": [4, 15],
      "kling/kling-3-0": [3, 15],
      "wan/3-0-video-prime": [2, 30],
      "happyhorse/text-to-video": [3, 15],
      "magi-2": [4, 30],
      "bytedance/seedance-2-5-draft": [4, 30],
      "wan/2-7-text-to-video": [2, 15],
      "kling/v3-omni-text-to-video": [3, 15],
      "vidu-q4/image-to-video": [3, 16],
      "pixverse/text-to-video": [1, 15],
    };
    // Models SandBase only renders at fixed lengths.
    const fixed: Record<string, number[]> = {
      "google/gemini-omni-flash-1-1": [4, 6, 8, 10],
      "wan/2-5-text-to-video": [5, 10],
      "wan/2-6-flash-image-to-video": [5, 10, 15],
      "kling/text-to-video": [5, 10],
      "kling/v25-turbo-text-to-video-pro": [5, 10],
      "hailuo/2-3-image-to-video-pro": [6],
      "hailuo/2-3-image-to-video-standard": [6, 10],
      "gemini-omni-video": [4, 6, 8, 10],
    };
    expect(marketModelsOf("video").map((model) => model.id).sort()).toEqual([...Object.keys(ranges), ...Object.keys(fixed)].sort());
    for (const [id, durations] of Object.entries(fixed)) {
      const model = marketModelsOf("video").find((item) => item.id === id)!;
      expect(model.options.durations, id).toEqual(durations);
      expect(STUDIO_MODELS.find((item) => item.id === id)?.durations, id).toEqual(durations);
    }
    for (const model of marketModelsOf("video").filter((item) => item.id in ranges)) {
      const [min, max] = ranges[model.id];
      const allowed = secondsBetween(min, max);
      expect(model.options.durations, model.id).toEqual(allowed);
      expect(STUDIO_MODELS.find((item) => item.id === model.id)?.durations, model.id).toEqual(allowed);
      for (const duration of [min, min + 1, max - 1, max]) {
        expect(Number(model.buildTask({ prompt: "test", duration }).input.duration), `${model.id} ${duration}s`).toBe(duration);
      }
    }
  });

  it("gives every catalogued model a duration or a source-task duration", () => {
    for (const model of VIDEO_CATALOG) {
      expect(catalogVideoDurations(model.id).length || model.id === "bytedance/seedance-2-5-draft", model.id).toBeTruthy();
    }
    expect(catalogVideoDurations("sora-2")).toEqual([10, 15]);
    expect(catalogVideoDurations("wan2.6")).toEqual([5, 10]);
    expect(STUDIO_MODELS.find((item) => item.id === "seedance-1.5-pro")?.durations).toEqual(secondsBetween(4, 12));
    expect(STUDIO_MODELS.find((item) => item.id === "kling-3")?.durations).toEqual(secondsBetween(3, 15));
    expect(closestDuration([5, 10, 15], 9)).toBe(10);
    expect(durationLabel(secondsBetween(4, 30))).toBe("4–30");
    expect(durationLabel([5, 10, 15])).toBe("5、10、15");
  });

  it("offers Wan 2.6 only at the lengths SandBase renders", () => {
    // sandbaseWan26Duration sends anything over 5 s as 10 s.
    expect(STUDIO_MODELS.find((item) => item.id === "wan2.6")?.durations).toEqual([5, 10]);
  });

  it("labels a picker row with the sizes and lengths the site offers, smallest first", () => {
    expect(sizeRangeLabel(["480p", "720p", "1080p"])).toBe("480p–1080p");
    expect(sizeRangeLabel(["360p", "720p", "1080p", "4k"])).toBe("360p–4K");
    expect(sizeRangeLabel(["1080p"])).toBe("1080p");
    expect(sizeRangeLabel([])).toBeUndefined();
    expect(durationsLabel(secondsBetween(4, 30))).toBe("4–30s");
    expect(durationsLabel([5, 10])).toBe("5/10s");
    expect(durationsLabel([8])).toBe("8s");
    // Every model on sale lists its sizes smallest first, so the range reads right.
    const rank = (size: string) => (/k$/i.test(size) ? Number.parseInt(size, 10) * 1000 : Number.parseInt(size, 10));
    for (const model of STUDIO_MODELS.filter((item) => item.available)) {
      const ranks = model.resolutions.map(rank);
      expect(ranks, model.id).toEqual([...ranks].sort((a, b) => a - b));
    }
  });
});
