import { describe, expect, it } from "vitest";
import { buildRequest } from "@/components/creative-space/canvas/model-options";
import { normalizeData } from "@/lib/creative-space/canvas-graph";
import { CAMERA_MOVES, lookDirections, PALETTE_PRESETS, promptWithLook, sanitizeLook, STYLE_PRESETS } from "@/lib/creative-space/video-look";
import type { GenerateData } from "@/lib/creative-space/canvas-graph";

const video = (look?: GenerateData["look"]): GenerateData => ({
  kind: "video", title: "v", prompt: "", modelId: "bytedance/seedance-2-5", duration: 4, aspect: "16:9", resolution: "480p", status: "idle", look,
});

describe("video look", () => {
  it("appends the Chinese prompt pack to a Chinese prompt", () => {
    const prompt = promptWithLook("一只猫在屋顶奔跑", { style: "noir", camera: "fpv", palette: { id: "x", name: "x", colors: ["#112233", "#aabbcc"] } });
    expect(prompt).toContain("一只猫在屋顶奔跑。画面风格：黑白黑色电影");
    expect(prompt).toContain("调色：以 #112233, #aabbcc 为主色调统一画面色彩。");
    expect(prompt).toContain("运镜：FPV 穿越机");
  });

  it("appends the English prompt pack to an English prompt", () => {
    const prompt = promptWithLook("A cat runs across a roof", { style: "anime", palette: { id: "golden-hour", name: "Golden hour", colors: ["#0f0a03"] } });
    expect(prompt).toContain("A cat runs across a roof. Visual style: Japanese-style 2D hand-drawn animation");
    expect(prompt).toContain("Color grade: golden-hour grade: low warm sun");
    expect(prompt).toContain("key colors #0f0a03.");
  });

  it("every preset has a prompt pack in both languages", () => {
    for (const row of [...PALETTE_PRESETS, ...STYLE_PRESETS, ...CAMERA_MOVES]) {
      expect(row.prompt.length).toBeGreaterThan(40);
      expect(row.promptZh).toMatch(/[\u4e00-\u9fff]/);
    }
  });

  it("leaves the prompt alone without a look", () => {
    expect(promptWithLook(" hello ", undefined)).toBe("hello");
    expect(lookDirections({})).toBe("");
  });

  it("sends the look in the video request", () => {
    const body = buildRequest(video({ camera: "truck-left" }), "A city street.", []).body;
    expect(body.prompt).toMatch(/^A city street\. Camera movement: Truck left: the camera slides smoothly from right to left/);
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
