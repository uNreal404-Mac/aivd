import { describe, expect, it } from "vitest";
import { nextCanvasName } from "@/lib/creative-space/canvas-name";

describe("default canvas names", () => {
  it("reuses the first number after all earlier canvases have been renamed", () => {
    expect(nextCanvasName(["海边", "人物", "广告", "短片", "草稿", "封面"], true)).toBe("画布1");
  });

  it("fills a deleted number without renaming existing canvases", () => {
    expect(nextCanvasName(["画布1", "画布2", "画布4", "我的画布"], true)).toBe("画布3");
    expect(nextCanvasName(["Canvas 1", "Canvas 3"], false)).toBe("Canvas 2");
  });
});
