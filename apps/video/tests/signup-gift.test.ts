import { describe, expect, it } from "vitest";
import { CREDIT_PACKAGES, GOOGLE_SIGNUP_GIFT_CREDITS, NEW_USER_GIFT } from "@/config/pricing-user";
import { NAV_VIDEO_MODELS } from "@/lib/nav-models";
import { LANDING_MODELS, landingPrice } from "@/lib/model-landing";
import {
  type CheapestVideoClip,
  MIN_GIFT_CLIP_SECONDS,
  cheapestClipForModel,
  cheapestImageToVideoClip,
  cheapestVideoClip,
  clipStudioHref,
  creditsGap,
  googleGiftClip,
  signedOutCredits,
  signupGiftSentence,
  starterPack,
} from "@/lib/signup-gift";
import { newUserGiftCredits } from "@/services/credit";
import { faqItemsFor } from "@/components/pricing/pricing-data";

describe("sign-up gift", () => {
  it("gives Google sign-ups exactly one cheapest video", () => {
    const clip = cheapestVideoClip();
    expect(clip).not.toBeNull();
    // Clips shorter than 3 s (PixVerse V6 renders 1 s) do not count as "one video".
    expect(clip!.duration ?? MIN_GIFT_CLIP_SECONDS).toBeGreaterThanOrEqual(MIN_GIFT_CLIP_SECONDS);
    // If this fails, the cheapest video's price changed: update GOOGLE_SIGNUP_GIFT_CREDITS.
    expect(GOOGLE_SIGNUP_GIFT_CREDITS).toBe(clip!.credits);
    expect(GOOGLE_SIGNUP_GIFT_CREDITS).toBeLessThan(2 * clip!.credits);
    expect(googleGiftClip()).toEqual(clip);
    const imageClip = cheapestImageToVideoClip();
    expect(imageClip?.duration ?? MIN_GIFT_CLIP_SECONDS).toBeGreaterThanOrEqual(MIN_GIFT_CLIP_SECONDS);
  });

  it("matches the lowest 'from' price any live video page quotes", () => {
    const quoted = LANDING_MODELS.filter((model) => model.kind === "video" && model.live)
      .map((model) => landingPrice(model)?.credits ?? Number.POSITIVE_INFINITY);
    expect(Math.min(...quoted)).toBeGreaterThanOrEqual(GOOGLE_SIGNUP_GIFT_CREDITS);
  });

  it("keeps email sign-ups at the smaller gift", () => {
    expect(NEW_USER_GIFT.credits).toBe(20);
    expect(newUserGiftCredits("email")).toBe(NEW_USER_GIFT.credits);
    expect(newUserGiftCredits("google")).toBe(GOOGLE_SIGNUP_GIFT_CREDITS);
  });

  it("says both amounts in pricing copy", () => {
    for (const zh of [false, true]) {
      const sentence = signupGiftSentence(zh);
      expect(sentence).toContain(String(GOOGLE_SIGNUP_GIFT_CREDITS));
      expect(sentence).toContain(String(NEW_USER_GIFT.credits));
      expect(sentence).toContain("Google");
      const faq = faqItemsFor(zh ? "zh" : "en", false).map((item) => item.answer).join(" ");
      expect(faq).toContain(sentence.trim());
    }
  });
});

describe("credits gap before generate", () => {
  const priced = NAV_VIDEO_MODELS.map((nav) => cheapestClipForModel(nav.id)).filter((clip): clip is CheapestVideoClip => clip !== null);

  it("prices each model's cheapest clip of 3 s or more, and the overall cheapest matches", () => {
    expect(priced.length).toBeGreaterThan(1);
    for (const clip of priced) expect(clip.duration ?? MIN_GIFT_CLIP_SECONDS).toBeGreaterThanOrEqual(MIN_GIFT_CLIP_SECONDS);
    expect(Math.min(...priced.map((clip) => clip.credits))).toBe(cheapestVideoClip()!.credits);
  });

  it("says nothing when the cheapest clip fits", () => {
    const cheapest = cheapestVideoClip()!;
    expect(creditsGap(cheapest.modelId, cheapest.credits)).toBeNull();
    expect(creditsGap("no-such-model", 0)).toBeNull();
  });

  it("offers the cheapest other model the sign-up gift covers", () => {
    const dear = [...priced].sort((a, b) => b.credits - a.credits)[0];
    const gap = creditsGap(dear.modelId, signedOutCredits());
    expect(gap).not.toBeNull();
    expect(gap!.clip).toEqual(dear);
    expect(gap!.credits).toBe(GOOGLE_SIGNUP_GIFT_CREDITS);
    expect(gap!.fallback).not.toBeNull();
    expect(gap!.fallback!.modelId).not.toBe(dear.modelId);
    expect(gap!.fallback!.credits).toBeLessThanOrEqual(GOOGLE_SIGNUP_GIFT_CREDITS);
  });

  it("has no fallback with zero credits, or when the usable list rules it out", () => {
    const dear = [...priced].sort((a, b) => b.credits - a.credits)[0];
    expect(creditsGap(dear.modelId, 0)!.fallback).toBeNull();
    expect(creditsGap(dear.modelId, 1_000_000)).toBeNull();
    expect(creditsGap(dear.modelId, GOOGLE_SIGNUP_GIFT_CREDITS, [dear.modelId])!.fallback).toBeNull();
  });

  it("links the fallback clip with its settings, sound off", () => {
    expect(clipStudioHref({ modelId: "seedance-2.5", name: "x", duration: 4, resolution: "480p", credits: 1 })).toBe(
      "/ai/video?model=seedance-2.5&duration=4&resolution=480p&audio=false",
    );
  });

  it("names the cheapest pack from the pricing config", () => {
    const pack = starterPack()!;
    const sellable = CREDIT_PACKAGES.filter((item) => item.enabled !== false && item.allowFreeUser !== false);
    expect(pack.priceUsd).toBe(Math.min(...sellable.map((item) => item.priceUsd)));
    expect(pack.credits).toBeGreaterThan(0);
  });
});
