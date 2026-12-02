import { describe, expect, it } from "vitest";
import { readCanvasEditEntry } from "@/lib/creative-space/canvas-edit-entry";
import { buildRequest, choicesFor, defaultsFor, followsReferenceAspect, quote, withModel } from "@/components/creative-space/canvas/model-options";
import { canvasTextLines } from "@/lib/creative-space/text-editor";
import { appendCanvasMention, canvasMention } from "@/components/creative-space/canvas/canvas-mentions";
import { getMarketModel } from "@/ai/kie-market";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { VIDEO_PALETTES } from "@/lib/creative-space/video-palettes";
import { applyVideoPalette, VIDEO_PALETTE_PROMPTS } from "@/lib/creative-space/video-palette-prompts";

describe("canvas inspector", () => {
  it("initializes supported image and video controls to the observed canvas presets", () => {
    expect(defaultsFor("image", "Image")).toMatchObject({ aspect: "16:9", resolution: "2K", count: 1 });
    expect(defaultsFor("video", "Video")).toMatchObject({ modelId: "bytedance/seedance-2-5", duration: 4, resolution: "480p", aspect: "16:9" });
  });
  it("uses every supported batch size and clamps it when switching models", () => {
    const original = defaultsFor("image", "Image", "Coast");
    const kling = { ...withModel(original, "kling-image-4"), count: 9, resolution: "2K" };
    expect(choicesFor("image", kling.modelId).maxCount).toBe(9);
    expect(buildRequest(kling, kling.prompt, []).body.count).toBe(9);
    expect(quote(kling, kling.prompt, 0)).toBeGreaterThan(quote({ ...kling, count: 1 }, kling.prompt, 0));
    expect(withModel(kling, "seedream-5-5").count).toBe(1);
    // FLUX 3 renders one image per run on SandBase.
    expect(withModel(kling, "flux3/klein-text-to-image").count).toBe(1);
  });
  it("identifies first-image aspect behavior using each connected model's actual mapping", () => {
    expect(followsReferenceAspect("bytedance/seedance-2-5")).toBe(false);
    expect(followsReferenceAspect("bytedance/seedance-2-5", 3)).toBe(false);
    expect(followsReferenceAspect("seedance-2-5-flash", 3)).toBe(false);
    // SandBase's Kling 4.0 references take the chosen ratio; PixVerse follows its start image.
    expect(followsReferenceAspect("kling/v4-reference-to-video")).toBe(false);
    expect(followsReferenceAspect("pixverse/text-to-video")).toBe(true);
    expect(followsReferenceAspect("minimax-h3/text-to-video")).toBe(false);
    expect(followsReferenceAspect("gemini-omni-flash-1-2")).toBe(false);
  });
  it("sends a single canvas image as a semantic reference, never an implicit first frame", () => {
    const data = defaultsFor("video", "Video", "@图片1 作为参考素材\n让人物行走");
    const request = buildRequest(data, "@Image1 作为参考素材\n让人物行走", ["uploads/ref.png"]);
    expect(request.body).toMatchObject({ imageUrls: ["uploads/ref.png"], mode: "reference-to-video" });
    expect(request.body).not.toHaveProperty("imageUrl");
    const task = getMarketModel(data.modelId)?.buildTask({ prompt: String(request.body.prompt), imageUrls: request.body.imageUrls as string[], mode: String(request.body.mode) });
    expect(task?.model).toBe("bytedance/seedance/2.5/reference-to-video");
    expect(task?.input).toMatchObject({ images: ["uploads/ref.png"] });
    expect(task?.input).not.toHaveProperty("image");
  });
  it("submits the chosen palette id while keeping the user's prompt visible and unchanged", () => {
    const data = { ...defaultsFor("video", "Video", "海边日落"), palette: "01" };
    const request = buildRequest(data, data.prompt, []);
    expect(request.body).toMatchObject({ prompt: "海边日落", canvasPaletteId: "01" });
    expect(applyVideoPalette(data.prompt, data.palette)).toBe(`海边日落\n${VIDEO_PALETTE_PROMPTS["01"]}`);
    expect(data.prompt).toBe("海边日落");
    expect(buildRequest({ ...data, palette: undefined }, data.prompt, []).body).not.toHaveProperty("canvasPaletteId");
    expect(buildRequest({ ...data, palette: "warm" }, data.prompt, []).body).not.toHaveProperty("canvasPaletteId");
  });
  it("keeps all 37 uploaded previews, names, swatches and exact prompt paragraphs together", () => {
    const document = readFileSync(resolve(process.cwd(), "../../color/37套色卡-配色插件-color palette.txt"), "utf8");
    expect(VIDEO_PALETTES).toHaveLength(37);
    for (const [index, palette] of VIDEO_PALETTES.entries()) {
      expect(palette.id).toBe(String(index + 1).padStart(2, "0"));
      expect(existsSync(resolve(process.cwd(), `public${palette.image}`))).toBe(true);
      expect(palette.colors.length).toBeGreaterThanOrEqual(3);
      expect(palette.colors.length).toBeLessThanOrEqual(6);
      expect(document).toContain(VIDEO_PALETTE_PROMPTS[palette.id]);
      expect(applyVideoPalette("a shot", palette.id)).toBe(`a shot\n${VIDEO_PALETTE_PROMPTS[palette.id]}`);
    }
  });
  it("inserts a bare mention inline and role instructions on their own lines without punctuation", () => {
    expect(appendCanvasMention("描述场景", canvasMention("图片1", ""))).toBe("描述场景 @图片1 ");
    for (const role of ["作为参考素材", "作为首帧", "作为尾帧", "参考主体、构图和风格"]) {
      expect(appendCanvasMention("描述场景", canvasMention("图片1", role))).toBe(`描述场景\n@图片1 ${role}\n`);
    }
  });
});

describe("canvas rich text", () => {
  it("recognizes editor headings, paragraphs, lists, and dividers across stored graph versions", () => {
    expect(canvasTextLines("# Coast\n1. a shot\n- reverse angle\n---\nBody")).toEqual([
      { kind: "h1", value: "Coast" }, { kind: "ol", value: "a shot" }, { kind: "ul", value: "reverse angle" },
      { kind: "hr", value: "" }, { kind: "p", value: "Body" },
    ]);
  });
  it("preserves blank lines, ordinary punctuation and literal HTML as text", () => {
    expect(canvasTextLines("C#\n\n<img src=x>")).toEqual([
      { kind: "p", value: "C#" }, { kind: "p", value: "" }, { kind: "p", value: "<img src=x>" },
    ]);
  });
});

describe("canvas image editing links", () => {
  it("opens the four implemented editing tools and the image tool chooser", () => {
    for (const tool of ["inpaint", "cutout", "upscale", "outpaint", "image"]) {
      expect(readCanvasEditEntry(tool)).toBe(tool);
    }
  });

  it("leaves ordinary and ambiguous canvas URLs alone", () => {
    for (const input of [undefined, "", "video", "toString", ["cutout", "inpaint"]]) {
      expect(readCanvasEditEntry(input)).toBeUndefined();
    }
  });
});
