import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CanvasVideoPreview } from "@/components/creative-space/canvas/canvas-video-preview";

describe("canvas generated video preview", () => {
  it("starts paused and exposes playback controls separately from the draggable picture", () => {
    const html = renderToStaticMarkup(React.createElement(CanvasVideoPreview, { url: "https://example.test/result.mp4", zh: true }));
    expect(html).toContain('class="uvp-video"');
    expect(html).toContain('aria-label="播放"');
    expect(html).toContain('class="uvp-controls nodrag nowheel"');
    expect(html).toContain('aria-label="音量" value="0.3"');
    expect(html).not.toContain("autoplay");
    expect(html).not.toContain("controls=\"\"");
  });
});
