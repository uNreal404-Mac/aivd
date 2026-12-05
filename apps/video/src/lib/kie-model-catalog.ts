// Models with a dedicated page in KIE's official Market documentation.
import { secondsBetween } from "@/lib/video-durations";
import { isMarketModelAvailable } from "@/ai/kie-market";
// This is a discovery catalogue. A model is only ready to generate when it is
// also present in the app's server-side model mapping and pricing configuration.
export type CatalogModel = {
  id: string;
  name: string;
  family: string;
  icon: string;
  detail: string;
  badge?: "Top" | "New";
};

export const VIDEO_CATALOG: CatalogModel[] = ([
  { id: "bytedance/seedance-2-5", name: "Seedance 2.5", family: "Seedance", icon: "S", detail: "Text · image · multimodal", badge: "Top" },
  { id: "bytedance/seedance-2-5-draft", name: "Seedance 2.5 Draft", family: "Seedance", icon: "S", detail: "480p draft, same price as Seedance 2.5 at 480p" },
  { id: "bytedance/seedance-2", name: "Seedance 2.0", family: "Seedance", icon: "S", detail: "Text · image" },
  { id: "bytedance/seedance-2-fast", name: "Seedance 2.0 Fast", family: "Seedance", icon: "S", detail: "Fast generation" },
  { id: "bytedance/seedance-2-mini", name: "Seedance 2.0 Mini", family: "Seedance", icon: "S", detail: "Fast generation" },
  { id: "seedance-1.5-pro", name: "Seedance 1.5 Pro", family: "Seedance", icon: "S", detail: "4–12s · 480p–1080p" },
  { id: "kling/v4-reference-to-video", name: "Kling 4.0 Reference", family: "Kling", icon: "K", detail: "Reference to video", badge: "New" },
  { id: "kling/v4-flash-reference-to-video", name: "Kling 4.0 Flash Reference", family: "Kling", icon: "K", detail: "Reference to video", badge: "New" },
  { id: "kling/kling-3-0", name: "Kling 3.0", family: "Kling", icon: "K", detail: "Text · image" },
  { id: "wan/3-0-video-prime", name: "Wan 3.0 Prime", family: "Wan", icon: "W", detail: "Video generation" },
  { id: "wan/3-0-video", name: "Wan 3.0", family: "Wan", icon: "W", detail: "Video generation" },
  { id: "wan2.6", name: "Wan 2.6", family: "Wan", icon: "W", detail: "5/10s · 720p–1080p" },
  { id: "google/gemini-omni-flash-1-1", name: "Gemini Omni Flash 1.1", family: "Gemini Omni Flash", icon: "G", detail: "Multimodal video", badge: "New" },
  { id: "veo-3.1", name: "Veo 3.1", family: "Google Veo", icon: "G", detail: "8s · sound" },
  { id: "minimax-h3/text-to-video", name: "MiniMax H3", family: "MiniMax Hailuo", icon: "M", detail: "Text to video" },
  { id: "minimax-h3-max/text-to-video", name: "MiniMax H3 Max", family: "MiniMax Hailuo", icon: "M", detail: "Text · image to video", badge: "New" },
  { id: "hailuo/02-text-to-video-pro", name: "MiniMax Hailuo 02 Pro", family: "MiniMax Hailuo", icon: "M", detail: "Text to video" },
  { id: "hailuo/02-text-to-video-standard", name: "MiniMax Hailuo 02 Standard", family: "MiniMax Hailuo", icon: "M", detail: "Text to video" },
  { id: "grok-imagine/text-to-video", name: "Grok Imagine", family: "Grok Imagine", icon: "X", detail: "Text to video" },
  { id: "happyhorse/text-to-video", name: "HappyHorse", family: "HappyHorse", icon: "H", detail: "Text to video" },
  { id: "sora-2", name: "Sora 2", family: "Sora", icon: "O", detail: "10/15s · sound" },
  { id: "seedance-2-5-flash", name: "Seedance 2.5 Flash", family: "Seedance", icon: "S", detail: "Fast · 480p–720p", badge: "New" },
  { id: "gemini-omni-flash-1-2", name: "Gemini Omni Flash 1.2", family: "Gemini Omni Flash", icon: "G", detail: "Multimodal video · up to 4K", badge: "New" },
  { id: "grok-imagine-1-5", name: "Grok Imagine 1.5", family: "Grok Imagine", icon: "X", detail: "Image to video · sound" },
  { id: "happyhorse-1-1", name: "HappyHorse 1.1", family: "HappyHorse", icon: "H", detail: "Text · image to video" },
  { id: "magi-2", name: "MAGI-2", family: "MAGI", icon: "M", detail: "Text · image · reference · sound", badge: "New" },
  { id: "bytedance/v1-pro-text-to-video", name: "Seedance 1.0 Pro", family: "Seedance", icon: "S", detail: "Text · image to video" },
  { id: "bytedance/v1-pro-fast-image-to-video", name: "Seedance 1.0 Pro Fast", family: "Seedance", icon: "S", detail: "Image to video" },
  { id: "wan/2-7-text-to-video", name: "Wan 2.7", family: "Wan", icon: "W", detail: "Text · image to video" },
  { id: "wan/2-5-text-to-video", name: "Wan 2.5", family: "Wan", icon: "W", detail: "Text · image to video" },
  { id: "wan/2-6-flash-image-to-video", name: "Wan 2.6 Flash", family: "Wan", icon: "W", detail: "Image to video" },
  { id: "kling/v3-turbo-text-to-video", name: "Kling 3.0 Turbo", family: "Kling", icon: "K", detail: "Text · image to video" },
  { id: "kling/v3-omni-text-to-video", name: "Kling 3.0 Omni", family: "Kling", icon: "K", detail: "Text · image · reference to video" },
  { id: "kling/text-to-video", name: "Kling 2.6", family: "Kling", icon: "K", detail: "Text · image to video" },
  { id: "kling/v25-turbo-text-to-video-pro", name: "Kling 2.5 Turbo", family: "Kling", icon: "K", detail: "Text · image to video" },
  { id: "hailuo/2-3-image-to-video-pro", name: "Hailuo 2.3 Pro", family: "MiniMax Hailuo", icon: "M", detail: "Image to video" },
  { id: "hailuo/2-3-image-to-video-standard", name: "Hailuo 2.3 Standard", family: "MiniMax Hailuo", icon: "M", detail: "Image to video" },
  { id: "vidu-q4/image-to-video", name: "Vidu Q4", family: "Vidu", icon: "V", detail: "Image · reference to video" },
  { id: "pixverse/text-to-video", name: "PixVerse V6", family: "PixVerse", icon: "P", detail: "Text · image to video" },
  { id: "wan/2-2-a14b-text-to-video-turbo", name: "Wan 2.2 Turbo", family: "Wan", icon: "W", detail: "Text · image to video" },
  { id: "gemini-omni-video", name: "Gemini Omni Video", family: "Gemini Omni Flash", icon: "G", detail: "Text · image to video" },
] satisfies CatalogModel[]).filter((item) => isMarketModelAvailable(item.id));

export const VIDEO_FEATURED_IDS = [
  // Ready to generate, in menu order.
  "veo-3.1", "wan2.6",
  "bytedance/seedance-2-5", "seedance-2-5-flash", "magi-2", "kling/v4-reference-to-video",
  "kling/v4-flash-reference-to-video", "gemini-omni-flash-1-2", "minimax-h3/text-to-video",
  "wan/3-0-video", "grok-imagine/text-to-video", "grok-imagine-1-5", "happyhorse-1-1",
];

/** Public KIE model capabilities for the video picker. These describe the model,
 * not necessarily every setting currently exposed by this site's generator. */
export const VIDEO_MODEL_SPECS: Record<string, { resolution: string; duration: string }> = {
  "bytedance/seedance-2-5": { resolution: "1080p", duration: "4–30s" },
  "seedance-2-5-flash": { resolution: "720p", duration: "4–30s" },
  "bytedance/seedance-2-5-draft": { resolution: "480p", duration: "4–30s" },
  "bytedance/seedance-2": { resolution: "1080p", duration: "4–15s" },
  "bytedance/seedance-2-fast": { resolution: "720p", duration: "4–15s" },
  "bytedance/seedance-2-mini": { resolution: "720p", duration: "4–15s" },
  "kling/v4-reference-to-video": { resolution: "1080p", duration: "3–30s" },
  "kling/v4-flash-reference-to-video": { resolution: "720p", duration: "3–20s" },
  "minimax-h3/text-to-video": { resolution: "2K", duration: "4–15s" },
  "minimax-h3-max/text-to-video": { resolution: "768p", duration: "5–15s" },
  "wan/3-0-video": { resolution: "1080p", duration: "2–30s" },
  "wan/3-0-video-prime": { resolution: "1080p", duration: "2–30s" },
  "wan2.6": { resolution: "1080p", duration: "5/10s" },
  "veo-3.1": { resolution: "720p", duration: "8s" },
  "google/gemini-omni-flash-1-1": { resolution: "4K", duration: "4–10s" },
  "kling/kling-3-0": { resolution: "1080p", duration: "3–15s" },
  "seedance-1.5-pro": { resolution: "1080p", duration: "4–12s" },
  "sora-2": { resolution: "720p", duration: "10/15s" },
  "gemini-omni-flash-1-2": { resolution: "4K", duration: "3–15s" },
  "grok-imagine/text-to-video": { resolution: "720p", duration: "6–15s" },
  "grok-imagine-1-5": { resolution: "720p", duration: "1–15s" },
  "happyhorse-1-1": { resolution: "1080p", duration: "3–15s" },
  "happyhorse/text-to-video": { resolution: "1080p", duration: "3–15s" },
  "hailuo/02-text-to-video-pro": { resolution: "1080p", duration: "6s" },
  "hailuo/02-text-to-video-standard": { resolution: "768p", duration: "6/10s" },
  "magi-2": { resolution: "1080p", duration: "4–30s" },
  "bytedance/v1-pro-text-to-video": { resolution: "1080p", duration: "5/10s" },
  "bytedance/v1-pro-fast-image-to-video": { resolution: "1080p", duration: "5/10s" },
  "wan/2-7-text-to-video": { resolution: "1080p", duration: "2–15s" },
  "wan/2-5-text-to-video": { resolution: "1080p", duration: "5/10s" },
  "wan/2-6-flash-image-to-video": { resolution: "1080p", duration: "5/10/15s" },
  "kling/v3-turbo-text-to-video": { resolution: "1080p", duration: "3–15s" },
  "kling/v3-omni-text-to-video": { resolution: "1080p", duration: "3–15s" },
  "kling/text-to-video": { resolution: "1080p", duration: "5/10s" },
  "kling/v25-turbo-text-to-video-pro": { resolution: "1080p", duration: "5/10s" },
  "hailuo/2-3-image-to-video-pro": { resolution: "1080p", duration: "6s" },
  "hailuo/2-3-image-to-video-standard": { resolution: "768p", duration: "6/10s" },
  "vidu-q4/image-to-video": { resolution: "4K", duration: "3–16s" },
  "pixverse/text-to-video": { resolution: "1080p", duration: "1–15s" },
  "wan/2-2-a14b-text-to-video-turbo": { resolution: "720p", duration: "5s" },
  "gemini-omni-video": { resolution: "720p", duration: "4/6/8/10s" },
};

/**
 * The size chip of a picker row: the smallest to the largest size the site
 * offers ("480p–1080p"), so a "From N credits" next to it reads as the price
 * of the smallest one. Sizes must be listed smallest first, as the model
 * registry lists them.
 */
export function sizeRangeLabel(sizes: readonly string[] | undefined): string | undefined {
  if (!sizes?.length) return undefined;
  const label = (size: string) => size.replace(/k$/, "K");
  const first = label(sizes[0]);
  const last = label(sizes[sizes.length - 1]);
  return first === last ? first : `${first}–${last}`;
}

/** The length chip of a picker row: "4–30s" for a run of whole seconds, else "5/10s". */
export function durationsLabel(durations: readonly number[] | undefined): string | undefined {
  if (!durations?.length) return undefined;
  const sorted = [...new Set(durations)].sort((a, b) => a - b);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  if (sorted.length === 1) return `${first}s`;
  const isRun = sorted.length > 2 && sorted.every((value, index) => value === first + index);
  return isRun ? `${first}–${last}s` : `${sorted.join("/")}s`;
}

/** Duration shown for catalogue entries that are not connected yet. */
export function catalogVideoDurations(modelId: string): number[] {
  const value = VIDEO_MODEL_SPECS[modelId]?.duration;
  if (!value || value === "source") return [];
  const range = value.match(/^(\d+)[–-](\d+)s$/);
  if (range) return secondsBetween(Number(range[1]), Number(range[2]));
  if (/^\d+(?:\/\d+)+s$/.test(value)) return value.slice(0, -1).split("/").map(Number);
  const exact = value.match(/^(\d+)s$/);
  return exact ? [Number(exact[1])] : [];
}

export const IMAGE_CATALOG: CatalogModel[] = ([
  { id: "grok-imagine-image-2-0/text-to-image", name: "Grok Imagine Image 2.0", family: "Grok Imagine", icon: "X", detail: "Text to image", badge: "New" },
  { id: "flux3/klein-text-to-image", name: "FLUX.3 Klein", family: "FLUX", icon: "F", detail: "Text to image", badge: "New" },
  { id: "flux2/pro-text-to-image", name: "FLUX.2 Pro", family: "FLUX", icon: "F", detail: "Text to image" },
  { id: "flux2/flex-text-to-image", name: "FLUX.2 Flex", family: "FLUX", icon: "F", detail: "Text to image" },
  { id: "seedream/5-pro-text-to-image", name: "Seedream 5 Pro", family: "Seedream", icon: "S", detail: "Text to image" },
  { id: "seedream/5-flash-text-to-image", name: "Seedream 5 Flash", family: "Seedream", icon: "S", detail: "Text to image" },
  { id: "google/imagen4", name: "Imagen 4", family: "Google Imagen", icon: "G", detail: "Text to image" },
  { id: "google/imagen4-fast", name: "Imagen 4 Fast", family: "Google Imagen", icon: "G", detail: "Text to image" },
  { id: "ideogram/v3-text-to-image", name: "Ideogram V3", family: "Ideogram", icon: "I", detail: "Text to image" },
  { id: "qwen3/text-to-image", name: "Qwen3", family: "Qwen", icon: "Q", detail: "Text to image" },
  { id: "z-image/z-image", name: "Z-Image", family: "Z-Image", icon: "Z", detail: "Text to image" },
  { id: "seedream-5-5", name: "Seedream 5.5", family: "Seedream", icon: "S", detail: "Text · image to image", badge: "New" },
  { id: "gpt-image-2-6-sunburst", name: "GPT Image 2.6 Sunburst", family: "GPT Image", icon: "O", detail: "Text · image to image", badge: "New" },
  { id: "gpt-image-2-6-flare", name: "GPT Image 2.6 Flare", family: "GPT Image", icon: "O", detail: "Text · image to image", badge: "New" },
  { id: "gpt-image-2", name: "GPT Image 2", family: "GPT Image", icon: "O", detail: "Text · image to image", badge: "New" },
  { id: "midjourney-v8-1", name: "Midjourney V8.1", family: "Midjourney", icon: "M", detail: "Text to image · 4 per run", badge: "New" },
  { id: "nano-banana-2-1", name: "Nano Banana 2.1", family: "Nano Banana", icon: "G", detail: "Text · image to image" },
  { id: "nano-banana-pro", name: "Nano Banana Pro", family: "Nano Banana", icon: "G", detail: "Up to 4K" },
  { id: "kling-image-4", name: "Kling Image 4.0", family: "Kling", icon: "K", detail: "Up to 8K · up to 9 images", badge: "New" },
  { id: "minimax-h3-image", name: "MiniMax H3 Image", family: "MiniMax Hailuo", icon: "M", detail: "Text · image to image" },
  { id: "kling-4-0/long-image", name: "Kling Long Image 4.0", family: "Kling", icon: "K", detail: "Text · image to image" },
  { id: "gpt/gpt-image-2-5-sunburst-text-to-image", name: "GPT Image 2.5 Sunburst", family: "GPT Image", icon: "O", detail: "Text · image to image" },
  { id: "gpt/gpt-image-2-5-flare-text-to-image", name: "GPT Image 2.5 Flare", family: "GPT Image", icon: "O", detail: "Text · image to image" },
  { id: "gpt-image/1-5-text-to-image", name: "GPT Image 1.5", family: "GPT Image", icon: "O", detail: "Text · image to image" },
  { id: "seedream/5-lite-text-to-image", name: "Seedream 5 Lite", family: "Seedream", icon: "S", detail: "Text · image to image" },
  { id: "seedream/4-5-text-to-image", name: "Seedream 4.5", family: "Seedream", icon: "S", detail: "Text · image to image" },
  { id: "seedream/seedream-v4-text-to-image", name: "Seedream 4.0", family: "Seedream", icon: "S", detail: "Text · image to image" },
  { id: "google/nanobanana2", name: "Nano Banana 2", family: "Nano Banana", icon: "G", detail: "Text · image to image" },
  { id: "google/nano-banana-2-lite", name: "Nano Banana 2 Lite", family: "Nano Banana", icon: "G", detail: "Text · image to image" },
  { id: "qwen3-pro/text-to-image", name: "Qwen Image 3.0 Pro", family: "Qwen", icon: "Q", detail: "Text · image to image" },
  { id: "wan/2-7-image", name: "Wan 2.7 Image", family: "Wan", icon: "W", detail: "Text · image to image" },
  { id: "wan/2-7-image-pro", name: "Wan 2.7 Image Pro", family: "Wan", icon: "W", detail: "Text · image to image" },
  { id: "grok-imagine/text-to-image", name: "Grok Imagine", family: "Grok Imagine", icon: "X", detail: "Text · image to image" },
] satisfies CatalogModel[]).filter((item) => isMarketModelAvailable(item.id));

export const IMAGE_FEATURED_IDS = [
  // Ready to generate, in menu order.
  "seedream-5-5", "gpt-image-2-6-sunburst", "gpt-image-2-6-flare", "nano-banana-2-1",
  "midjourney-v8-1", "kling-image-4", "minimax-h3-image", "nano-banana-pro", "flux3/klein-text-to-image",
  "grok-imagine-image-2-0/text-to-image",
];

/** Message key for a model's subtitle under ModelPicker.details (next-intl keys cannot contain "/" or "."). */
export function catalogDetailKey(id: string): string {
  return id.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}
