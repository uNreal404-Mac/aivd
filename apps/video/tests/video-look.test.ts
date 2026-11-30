import { describe, expect, it } from "vitest";
import { buildRequest } from "@/components/creative-space/canvas/model-options";
import { normalizeData } from "@/lib/creative-space/canvas-graph";
import { CAMERA_MOVES, LENS_PRESETS, lookDirections, PALETTE_PRESETS, promptWithLook, sanitizeLook, STYLE_PRESETS } from "@/lib/creative-space/video-look";
import type { GenerateData } from "@/lib/creative-space/canvas-graph";

const image = (look?: GenerateData["look"]): GenerateData => ({
  kind: "image", title: "i", prompt: "", modelId: "nano-banana-pro", status: "idle", look,
});

const video = (look?: GenerateData["look"]): GenerateData => ({
  kind: "video", title: "v", prompt: "", modelId: "bytedance/seedance-2-5", duration: 4, aspect: "16:9", resolution: "480p", status: "idle", look,
});

describe("video look", () => {
  it("appends the Chinese prompt pack to a Chinese prompt", () => {
    const prompt = promptWithLook("一只猫在屋顶奔跑", { style: "noir", cameras: ["fpv"], palette: { id: "x", name: "x", colors: ["#112233", "#aabbcc"] } });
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
    for (const row of [...PALETTE_PRESETS, ...STYLE_PRESETS, ...CAMERA_MOVES, ...LENS_PRESETS]) {
      expect(row.prompt.length).toBeGreaterThan(40);
      expect(row.promptZh).toMatch(/[\u4e00-\u9fff]/);
    }
  });

  it("leaves the prompt alone without a look", () => {
    expect(promptWithLook(" hello ", undefined)).toBe("hello");
    expect(lookDirections({})).toBe("");
  });

  it("sends the look in the video request", () => {
    const body = buildRequest(video({ cameras: ["truck-left"] }), "A city street.", []).body;
    expect(body.prompt).toMatch(/^A city street\. Camera movement: Truck left: the camera slides smoothly from right to left/);
  });

  it("drops unknown presets and bad colors when loading a stored canvas", () => {
    expect(sanitizeLook({ style: "nope", cameras: ["orbit", "nope"], lens: "nope", palette: { colors: ["red", "#00ff00"] } })).toEqual({
      cameras: ["orbit"], palette: { id: "custom", name: "", colors: ["#00ff00"] },
    });
    expect(sanitizeLook({ style: "nope" })).toBeUndefined();
  });

  it("keeps a video node's look across save and load", () => {
    const look = { style: "anime", lens: "film-35", cameras: ["rush-in", "orbit"] };
    const loaded = normalizeData({ ...video(look) } as unknown as Record<string, unknown>, "unknown") as GenerateData;
    expect(loaded.look).toEqual(look);
  });

  it("reads a canvas saved with a single camera move", () => {
    expect(sanitizeLook({ camera: "orbit" })).toEqual({ cameras: ["orbit"] });
  });

  it("keeps at most five camera moves, in the order picked", () => {
    const ids = CAMERA_MOVES.slice(0, 7).map((row) => row.id);
    expect(sanitizeLook({ cameras: ids })?.cameras).toEqual(ids.slice(0, 5));
  });

  it("chains several camera moves into one continuous shot", () => {
    const zh = promptWithLook("海边的灯塔", { cameras: ["push-in", "orbit", "crane-up"] });
    expect(zh).toMatch(/运镜（3 段，按顺序衔接成一个连续镜头）：先.+然后.+最后/);
    const en = promptWithLook("A lighthouse", { cameras: ["push-in", "pull-out"] });
    expect(en).toMatch(/Camera movement in 2 parts, flowing into one continuous shot\. First, .+ Finally, /);
    const [push, pull] = ["push-in", "pull-out"].map((id) => CAMERA_MOVES.find((row) => row.id === id)?.prompt.slice(0, 20) ?? "?");
    expect(en.indexOf(push)).toBeGreaterThan(0);
    expect(en.indexOf(push)).toBeLessThan(en.indexOf(pull));
  });

  it("adds the lens look before the color and camera", () => {
    const prompt = promptWithLook("A street", { lens: "vhs", palette: { id: "x", name: "x", colors: ["#112233"] }, cameras: ["orbit"] });
    expect(prompt).toContain("Camera and lens:");
    expect(prompt.indexOf("Camera and lens:")).toBeLessThan(prompt.indexOf("Color grade:"));
    expect(prompt.indexOf("Color grade:")).toBeLessThan(prompt.indexOf("Camera movement:"));
  });

  it("gives image nodes style, palette and lens but no camera moves", () => {
    const look = { style: "noir", lens: "tele-135", cameras: ["orbit"] };
    const body = buildRequest(image(look), "A portrait.", []).body;
    expect(body.prompt).toContain("Visual style:");
    expect(body.prompt).toContain("Camera and lens:");
    expect(body.prompt).not.toContain("Camera movement");
    const loaded = normalizeData({ ...image(look) } as unknown as Record<string, unknown>, "unknown") as GenerateData;
    expect(loaded.look).toEqual({ style: "noir", lens: "tele-135" });
  });
});
