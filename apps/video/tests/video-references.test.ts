import { describe, expect, it } from "vitest";

import { hasVideoImageMention, maxVideoReferences, prepareVideoReferencePrompt, removeVideoReferenceToken } from "@/lib/video-references";

describe("homepage video references", () => {
  it("uses the selected model's reference limit", () => {
    expect(maxVideoReferences("veo-3.1")).toBe(3);
    expect(maxVideoReferences("kling/v4-reference-to-video")).toBe(10);
    expect(maxVideoReferences("bytedance/seedance-2-5")).toBe(12);
    expect(maxVideoReferences("seedance-2-5-flash")).toBe(10);
    expect(maxVideoReferences("bytedance/seedance-2")).toBe(9);
  });

  it("maps Chinese and English @ references to the uploaded image order", () => {
    expect(hasVideoImageMention("以 @图片1 作为素材生成视频")).toBe(true);
    expect(hasVideoImageMention("@视频1 作为动作参考")).toBe(false);
    expect(prepareVideoReferencePrompt("以 @图片1 作为素材", 1, "image", "bytedance/seedance-2-5")).toEqual({ ok: true, prompt: "以 @Image1 作为素材" });
    expect(prepareVideoReferencePrompt("让 @图片2 跟随 @Image1", 2)).toEqual({
      ok: true,
      prompt: "让 image 2 跟随 image 1",
    });
    expect(prepareVideoReferencePrompt("让 @图片2 跟随 @Image1", 2, "image", "seedance-2-5-flash")).toEqual({
      ok: true,
      prompt: "让 @Image2 跟随 @Image1",
    });
  });

  it("rejects references without a matching image", () => {
    expect(prepareVideoReferencePrompt("模仿 @图片3", 2)).toEqual({ ok: false, index: 3 });
    expect(prepareVideoReferencePrompt("模仿 @图片0", 2)).toEqual({ ok: false, index: 0 });
  });

  it("keeps video and image mentions tied to the matching kind and order", () => {
    expect(prepareVideoReferencePrompt("@视频2 then @Video1", 2, "video")).toEqual({ ok: true, prompt: "video 2 then video 1" });
    expect(prepareVideoReferencePrompt("@图片1", 2, "video")).toEqual({ ok: false, index: 1 });
    expect(prepareVideoReferencePrompt("@Video1", 1)).toEqual({ ok: false, index: 1 });
    expect(removeVideoReferenceToken("@视频1 @Video2", 1)).toBe(" @Video1");
  });
  it("removes a deleted reference and renumbers the rest", () => {
    expect(removeVideoReferenceToken("@图片1 转到 @图片3 and @Image2", 2)).toBe("@图片1 转到 @图片2 and ");
  });
});
