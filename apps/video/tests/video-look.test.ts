import { describe, expect, it } from "vitest";
import { buildRequest } from "@/components/creative-space/canvas/model-options";
import { normalizeData } from "@/lib/creative-space/canvas-graph";
import { lookDirections, promptWithLook, sanitizeLook } from "@/lib/creative-space/video-look";
import type { GenerateData } from "@/lib/creative-space/canvas-graph";

const video = (look?: GenerateData["look"]): GenerateData => ({
  kind: "video", title: "v", prompt: "", modelId: "bytedance/seedance-2-5", duration: 4, aspect: "16:9", resolution: "480p", status: "idle", look,
});

describe("video look", () => {
  it("appends style, palette and camera directions to the prompt", () => {
    const prompt = promptWithLook("一只猫在屋顶奔跑", { style: "noir", camera: "fpv", palette: { id: "x", name: "x", colors: ["#112233", "#aabbcc"] } });
    expect(prompt).toContain("一只猫在屋顶奔跑. Visual style: black and white film noir");
    expect(prompt).toContain("Color palette: grade the video around #112233, #aabbcc.");
    expect(prompt).toContain("Camera: FPV drone shot");
  });

  it("leaves the prompt alone without a look", () => {
    expect(promptWithLook(" hello ", undefined)).toBe("hello");
    expect(lookDirections({})).toBe("");
  });

  it("sends the look in the video request", () => {
    const body = buildRequest(video({ camera: "truck-left" }), "A city street.", []).body;
    expect(body.prompt).toBe("A city street. Camera: Camera trucks smoothly to the left across the scene.");
  });

  it("drops unknown presets and bad colors when loading a stored canvas", () => {
    expect(sanitizeLook({ style: "nope", camera: "orbit", palette: { colors: ["red", "#00ff00"] } })).toEqual({
      camera: "orbit", palette: { id: "custom", name: "", colors: ["#00ff00"] },
    });
    expect(sanitizeLook({ style: "nope" })).toBeUndefined();
  });

  it("keeps a video node's look across save and load", () => {
    const look = { style: "anime", camera: "rush-in" };
    const loaded = normalizeData({ ...video(look) } as unknown as Record<string, unknown>, "unknown") as GenerateData;
    expect(loaded.look).toEqual(look);
  });
});
