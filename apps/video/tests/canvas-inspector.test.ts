import { describe, expect, it } from "vitest";
import { readCanvasEditEntry } from "@/lib/creative-space/canvas-edit-entry";
import { buildRequest, choicesFor, defaultsFor, followsReferenceAspect, quote, withModel } from "@/components/creative-space/canvas/model-options";
import { canvasTextLines } from "@/lib/creative-space/text-editor";
import { appendCanvasMention, canvasMention } from "@/components/creative-space/canvas/canvas-mentions";
import { getMarketModel } from "@/ai/kie-market";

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
    expect(withModel(kling, "flux3/klein-text-to-image").count).toBe(4);
  });
  it("identifies first-image aspect behavior using each connected model's actual mapping", () => {
    expect(followsReferenceAspect("bytedance/seedance-2-5")).toBe(false);
    expect(followsReferenceAspect("bytedance/seedance-2-5", 3)).toBe(false);
    expect(followsReferenceAspect("seedance-2-5-flash", 3)).toBe(false);
    expect(followsReferenceAspect("kling/v4-reference-to-video")).toBe(true);
    expect(followsReferenceAspect("minimax-h3/text-to-video")).toBe(false);
    expect(followsReferenceAspect("gemini-omni-flash-1-2")).toBe(false);
  });
  it("sends a single canvas image as a semantic reference, never an implicit first frame", () => {
    const data = defaultsFor("video", "Video", "@图片1 作为参考素材\n让人物行走");
    const request = buildRequest(data, "@Image1 作为参考素材\n让人物行走", ["uploads/ref.png"]);
    expect(request.body).toMatchObject({ imageUrls: ["uploads/ref.png"], mode: "reference-to-video" });
    expect(request.body).not.toHaveProperty("imageUrl");
    const task = getMarketModel(data.modelId)?.buildTask({ prompt: String(request.body.prompt), imageUrls: request.body.imageUrls as string[], mode: String(request.body.mode) });
    expect(task?.input).toMatchObject({ reference_image_urls: ["uploads/ref.png"] });
    expect(task?.input).not.toHaveProperty("first_frame_url");
  });
  it("adds the four selected video directions to the generated prompt without changing the editor text", () => {
    const data = { ...defaultsFor("video", "Video", "海边日落"), palette: "warm", visualStyle: "cinematic", rhythm: "slow", cameraMotion: "push" };
    const request = buildRequest(data, data.prompt, []);
    expect(request.body.prompt).toContain("海边日落\nVisual direction:");
    expect(request.body.prompt).toContain("warm amber and cream color palette");
    expect(request.body.prompt).toContain("cinematic photorealistic style");
    expect(request.body.prompt).toContain("slow, unhurried pacing");
    expect(request.body.prompt).toContain("slow camera push in");
    expect(data.prompt).toBe("海边日落");
    expect(buildRequest({ ...data, cameraMotion: undefined }, data.prompt, []).body.prompt).not.toContain("camera push in");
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
