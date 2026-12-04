import { describe, expect, it } from "vitest";

import { MARKET_MODELS, isMarketModelAvailable } from "@/ai/kie-market";
import { NAV_HIDDEN_MODEL_IDS, NAV_SOON_MODEL_IDS } from "@/lib/nav-model-status";
import {
  ALL_NAV_AUDIO_MODELS,
  ALL_NAV_IMAGE_MODELS,
  ALL_NAV_VIDEO_MODELS,
  NAV_AUDIO_MODELS,
  NAV_IMAGE_MODELS,
  NAV_VIDEO_MODELS,
  findNavModel,
  navModelHref,
} from "@/lib/nav-models";

describe("nav model lists", () => {
  it("keeps ids unique within each list", () => {
    for (const list of [NAV_VIDEO_MODELS, NAV_IMAGE_MODELS, NAV_AUDIO_MODELS]) {
      expect(new Set(list.map((item) => item.id)).size).toBe(list.length);
    }
  });

  it("leads the video list with the models that can generate today", () => {
    expect(NAV_VIDEO_MODELS.slice(0, 2).map((item) => item.id)).toEqual(["veo-3.1", "wan2.6"]);
  });

  it("links every model to its studio with the model selected", () => {
    expect(navModelHref("video", "veo-3.1")).toBe("/ai/video?model=veo-3.1");
    expect(navModelHref("image", "nano-banana-pro")).toBe("/ai/image?model=nano-banana-pro");
    expect(navModelHref("audio", "elevenlabs_v4")).toBe("/audio?voiceMode=voiceover&audioModel=elevenlabs_v4");
    expect(navModelHref("video", "kling/v4-reference-to-video")).toBe("/ai/video?model=kling%2Fv4-reference-to-video");
  });

  it("finds every listed model by id", () => {
    for (const item of NAV_VIDEO_MODELS) expect(findNavModel("video", item.id)?.name).toBe(item.name);
    for (const item of NAV_IMAGE_MODELS) expect(findNavModel("image", item.id)?.name).toBe(item.name);
    expect(findNavModel("audio", "nope")).toBeUndefined();
  });

  // The nav is on every page and must not import the model catalogue, so the
  // hidden and coming-soon lists are written out in nav-model-status.ts. This
  // keeps them equal to what the catalogue says.
  it("keeps the written-out hidden and coming-soon lists equal to the catalogue", () => {
    const all = [...ALL_NAV_VIDEO_MODELS, ...ALL_NAV_IMAGE_MODELS, ...ALL_NAV_AUDIO_MODELS];
    const live = new Set(["veo-3.1", "wan2.6", ...MARKET_MODELS.map((model) => model.id)]);
    const hidden = all.filter((item) => !isMarketModelAvailable(item.id)).map((item) => item.id);
    const soon = all.filter((item) => isMarketModelAvailable(item.id) && !live.has(item.id)).map((item) => item.id);
    expect([...NAV_HIDDEN_MODEL_IDS].sort()).toEqual(hidden.sort());
    expect([...NAV_SOON_MODEL_IDS].sort()).toEqual(soon.sort());
  });

  it("fills both languages for every description", () => {
    for (const item of [...NAV_VIDEO_MODELS, ...NAV_IMAGE_MODELS, ...NAV_AUDIO_MODELS]) {
      expect(item.desc.zh.trim()).not.toBe("");
      expect(item.desc.en.trim()).not.toBe("");
    }
  });
});
