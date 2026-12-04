import { describe, expect, it } from "vitest";
import { GOOGLE_SIGNUP_GIFT_CREDITS, NEW_USER_GIFT } from "@/config/pricing-user";
import { LANDING_MODELS, landingPrice } from "@/lib/model-landing";
import { MIN_GIFT_CLIP_SECONDS, cheapestImageToVideoClip, cheapestVideoClip, googleGiftClip, signupGiftSentence } from "@/lib/signup-gift";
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
