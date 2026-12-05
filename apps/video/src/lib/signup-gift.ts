import { getMarketModel, isMarketModelAvailable, marketCredits } from "@/ai/kie-market";
import { CREDIT_PACKAGES, GOOGLE_SIGNUP_GIFT_CREDITS, NEW_USER_GIFT } from "@/config/pricing-user";
import { STUDIO_MODELS, estimateCredits } from "@/lib/ai-video-studio";
import { NAV_VIDEO_MODELS } from "@/lib/nav-models";

export type CheapestVideoClip = { modelId: string; name: string; duration?: number; resolution?: string; credits: number };

/**
 * Shortest clip the gift copy may count. A one- or two-second clip is cheaper
 * (PixVerse V6 goes down to 1 s) but is not what "one video" means to a
 * visitor, so the gift is sized and described against clips of 3 s or more.
 */
export const MIN_GIFT_CLIP_SECONDS = 3;

const longEnough = (duration: number | undefined) => duration === undefined || duration >= MIN_GIFT_CLIP_SECONDS;

/**
 * The cheapest clip of at least MIN_GIFT_CLIP_SECONDS a user can actually
 * generate: every video model in the menus, every length and resolution it
 * offers, sound off where it can be turned off. Priced the same way the server
 * freezes credits.
 */
export function cheapestVideoClip(): CheapestVideoClip | null {
  let best: CheapestVideoClip | null = null;
  for (const nav of NAV_VIDEO_MODELS) {
    const clip = cheapestClipForModel(nav.id);
    if (clip && (!best || clip.credits < best.credits)) best = clip;
  }
  return best;
}

/**
 * One model's cheapest clip of at least MIN_GIFT_CLIP_SECONDS (every length
 * and resolution it offers, sound off where it can be), priced the way the
 * server freezes credits. Null when the model is not in the menus or cannot
 * generate.
 */
export function cheapestClipForModel(modelId: string): CheapestVideoClip | null {
  if (!NAV_VIDEO_MODELS.some((nav) => nav.id === modelId) || !isMarketModelAvailable(modelId)) return null;
  let best: CheapestVideoClip | null = null;
  const consider = (clip: CheapestVideoClip) => {
    if (clip.credits > 0 && (!best || clip.credits < best.credits)) best = clip;
  };
  const market = getMarketModel(modelId);
  if (market && market.kind === "video" && !market.tool) {
    const { durations, resolutions, audioToggle, requiresImage } = market.options;
    for (const duration of (durations?.length ? durations : [undefined]).filter(longEnough)) {
      for (const resolution of resolutions?.length ? resolutions : [undefined]) {
        consider({
          modelId,
          name: market.name,
          duration,
          resolution,
          credits: marketCredits(market, { prompt: "", duration, resolution, audio: audioToggle ? false : undefined, imageUrls: requiresImage ? ["ref"] : [] }),
        });
      }
    }
    return best;
  }
  const studio = STUDIO_MODELS.find((item) => item.id === modelId && item.available);
  if (!studio) return null;
  for (const duration of studio.durations.filter(longEnough)) {
    for (const resolution of studio.resolutions) {
      consider({ modelId, name: studio.name, duration, resolution, credits: estimateCredits({ modelId, duration, resolution }) });
    }
  }
  return best;
}

/** Credits a signed-out visitor would start with: the larger (Google) sign-up gift, or 0 when the gift is off. */
export function signedOutCredits(): number {
  return NEW_USER_GIFT.enabled ? GOOGLE_SIGNUP_GIFT_CREDITS : 0;
}

/**
 * A model whose cheapest clip costs more than the credits in hand (a balance,
 * or the sign-up gift for a signed-out visitor): what one clip costs, and the
 * cheapest clip on another model those credits do cover, if any.
 */
export type CreditsGap = { clip: CheapestVideoClip; credits: number; fallback: CheapestVideoClip | null };

/**
 * Null when the model's cheapest clip fits, or the model has no price.
 * `usable` narrows the fallback to models that can run here (the studio's
 * connected models); by default every model in the menus.
 */
export function creditsGap(modelId: string, credits: number, usable?: readonly string[]): CreditsGap | null {
  const clip = cheapestClipForModel(modelId);
  if (!clip || clip.credits <= credits) return null;
  let fallback: CheapestVideoClip | null = null;
  for (const nav of NAV_VIDEO_MODELS) {
    if (nav.id === modelId || (usable && !usable.includes(nav.id))) continue;
    const other = cheapestClipForModel(nav.id);
    if (other && other.credits <= credits && (!fallback || other.credits < fallback.credits)) fallback = other;
  }
  return { clip, credits, fallback };
}

/** The cheapest credit pack anyone can buy (the US$4.9 trial pack today), from the pricing config. */
export function starterPack(): { priceUsd: number; credits: number } | null {
  const packs = CREDIT_PACKAGES.filter((pack) => pack.enabled !== false && pack.allowFreeUser !== false);
  if (!packs.length) return null;
  const pack = packs.reduce((a, b) => (b.priceUsd < a.priceUsd ? b : a));
  return { priceUsd: pack.priceUsd, credits: pack.credits };
}

/** Studio link that opens a clip with its model, length and resolution, sound off. Locale-free. */
export function clipStudioHref(clip: CheapestVideoClip): string {
  const query = new URLSearchParams({ model: clip.modelId });
  if (clip.duration) query.set("duration", String(clip.duration));
  if (clip.resolution) query.set("resolution", clip.resolution);
  query.set("audio", "false");
  return `/ai/video?${query.toString()}`;
}

const clipSpec = (clip: CheapestVideoClip, zh: boolean) =>
  [clip.duration ? (zh ? `${clip.duration} 秒` : `${clip.duration}s`) : "", clip.resolution ?? ""].filter(Boolean).join(" · ");

/**
 * The cheapest clip of at least MIN_GIFT_CLIP_SECONDS that starts from an
 * uploaded image (image to video), priced with one image attached, the way
 * the server freezes credits.
 */
export function cheapestImageToVideoClip(): CheapestVideoClip | null {
  let best: CheapestVideoClip | null = null;
  for (const nav of NAV_VIDEO_MODELS) {
    if (!isMarketModelAvailable(nav.id)) continue;
    const market = getMarketModel(nav.id);
    if (!market || market.kind !== "video" || market.tool || !(market.options.maxImages && market.options.maxImages >= 1)) continue;
    const { durations, resolutions, audioToggle } = market.options;
    for (const duration of (durations?.length ? durations : [undefined]).filter(longEnough)) {
      for (const resolution of resolutions?.length ? resolutions : [undefined]) {
        const credits = marketCredits(market, { prompt: "", duration, resolution, audio: audioToggle ? false : undefined, imageUrls: ["start-frame"] });
        if (credits > 0 && (!best || credits < best.credits)) best = { modelId: nav.id, name: market.name, duration, resolution, credits };
      }
    }
  }
  return best;
}

/** The image to video clip the Google sign-up gift pays for, or null. */
export function googleGiftImageClip(): CheapestVideoClip | null {
  const clip = cheapestImageToVideoClip();
  return NEW_USER_GIFT.enabled && clip && clip.credits <= GOOGLE_SIGNUP_GIFT_CREDITS ? clip : null;
}

export function giftClipSpec(clip: CheapestVideoClip, zh: boolean): string {
  return clipSpec(clip, zh);
}

/** The video the Google sign-up gift pays for, or null when it no longer covers one. */
export function googleGiftClip(): CheapestVideoClip | null {
  const clip = cheapestVideoClip();
  return clip && clip.credits <= GOOGLE_SIGNUP_GIFT_CREDITS ? clip : null;
}

/** One sentence on the sign-up gift, for pricing pages and FAQs. Empty when the gift is off. */
export function signupGiftSentence(zh: boolean): string {
  if (!NEW_USER_GIFT.enabled) return "";
  const clip = googleGiftClip();
  const days = NEW_USER_GIFT.validDays;
  if (zh) {
    const video = clip ? `，够用 ${clip.name} 生成一条视频（${clipSpec(clip, true)}，${clip.credits} 积分）` : "";
    return `用 Google 注册送 ${GOOGLE_SIGNUP_GIFT_CREDITS} 积分${video}；用邮箱注册送 ${NEW_USER_GIFT.credits} 积分，够试几张图片。赠送积分 ${days} 天内有效，无需绑卡。`;
  }
  const video = clip ? `, enough for one ${clip.name} video (${clipSpec(clip, false)}, ${clip.credits} credits)` : "";
  return `Sign up with Google and get ${GOOGLE_SIGNUP_GIFT_CREDITS} free credits${video}; email sign-ups get ${NEW_USER_GIFT.credits}, enough to try a few images. Free credits last ${days} days, no card needed.`;
}
