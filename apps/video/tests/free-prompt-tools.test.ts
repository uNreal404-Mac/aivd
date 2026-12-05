import { describe, expect, it } from "vitest";

import { PUBLIC_ROUTES } from "@/config/indexing-paths";
import { generateMetadata as imageMeta } from "@/app/[locale]/(marketing)/image-to-prompt/page";
import { generateMetadata as videoMeta } from "@/app/[locale]/(marketing)/video-to-prompt/page";
import { isEdgeCacheablePath } from "@/lib/edge-cache";
import {
  DEFAULT_IMAGE_INPUT,
  IMAGE_TO_PROMPT_PATH,
  buildImageToPrompt,
  imageToPromptFaqs,
} from "@/lib/free-tools/image-to-prompt";
import { studioGenerateHref } from "@/lib/free-tools/prompt-builder";
import {
  DEFAULT_VIDEO_INPUT,
  VIDEO_TO_PROMPT_PATH,
  buildVideoToPrompt,
  videoToPromptFaqs,
} from "@/lib/free-tools/video-to-prompt";
import { LIMITS, displayWidth } from "@/lib/site-check";

describe("free prompt tools", () => {
  it("builds a non-empty image-to-prompt string with camera and motion language", () => {
    const prompt = buildImageToPrompt({
      ...DEFAULT_IMAGE_INPUT,
      subject: "a red sports car",
      setting: "desert highway at dusk",
      extras: "heat shimmer on the asphalt",
    });
    expect(prompt.toLowerCase()).toContain("red sports car");
    expect(prompt.toLowerCase()).toContain("desert highway");
    expect(prompt.toLowerCase()).toContain("push-in");
    expect(prompt).toContain("No watermark");
  });

  it("builds a video-to-prompt string from action beats and genre", () => {
    const prompt = buildVideoToPrompt({
      ...DEFAULT_VIDEO_INPUT,
      whatHappens: "the dancer spins once and freezes",
      subject: "street dancer",
      environment: "neon alley",
      genreId: "ugc",
    });
    expect(prompt.toLowerCase()).toContain("dancer spins");
    expect(prompt.toLowerCase()).toContain("ugc");
    expect(prompt.toLowerCase()).toContain("no watermark");
  });

  it("links both tools into the sitemap and edge cache", () => {
    expect(PUBLIC_ROUTES.some((route) => route.path === IMAGE_TO_PROMPT_PATH)).toBe(true);
    expect(PUBLIC_ROUTES.some((route) => route.path === VIDEO_TO_PROMPT_PATH)).toBe(true);
    expect(isEdgeCacheablePath(IMAGE_TO_PROMPT_PATH)).toBe(true);
    expect(isEdgeCacheablePath(`/zh${VIDEO_TO_PROMPT_PATH}`)).toBe(true);
  });

  it("pre-fills the studio with prompt and aspect", () => {
    const href = studioGenerateHref("a quiet forest path at dawn", "9:16");
    expect(href.startsWith("/ai/video?")).toBe(true);
    expect(href).toContain("prompt=");
    expect(href).toContain("aspect=9%3A16");
    expect(href).toContain("model=veo-3.1");
  });

  it("ships bilingual FAQs and keeps titles within search limits", async () => {
    expect(imageToPromptFaqs(false)).toHaveLength(4);
    expect(imageToPromptFaqs(true)).toHaveLength(4);
    expect(videoToPromptFaqs(false)).toHaveLength(4);
    expect(videoToPromptFaqs(true)).toHaveLength(4);

    for (const locale of ["en", "zh"] as const) {
      const image = await imageMeta({ params: Promise.resolve({ locale }) });
      const video = await videoMeta({ params: Promise.resolve({ locale }) });
      expect(displayWidth(String(image.title))).toBeLessThanOrEqual(LIMITS.title[1]);
      expect(displayWidth(String(video.title))).toBeLessThanOrEqual(LIMITS.title[1]);
    }
  });
});
