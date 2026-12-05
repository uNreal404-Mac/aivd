/**
 * Public creation pages (/v/<uuid>): which ones search engines may index,
 * the share link with the sharer's ref, and the VideoObject data.
 *
 * A page only exists for a creation its author published to the gallery;
 * private creations are never reachable here (see GalleryService.getPublic).
 */
import { siteConfig } from "@/config/site";
import type { GalleryItem } from "@/lib/gallery";

/** Uuids we generate, and nothing that could carry a path or query. */
const CREATION_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

export function isCreationId(value: string): boolean {
  return CREATION_ID_PATTERN.test(value);
}

/** Path of the public page for a creation, without a locale prefix. */
export function creationPath(uuid: string): string {
  return `/v/${encodeURIComponent(uuid)}`;
}

/**
 * Stable media URLs under the page path. Storage URLs are signed and expire
 * after minutes, and /api/ is closed to crawlers, so the page, its share
 * cards and its VideoObject point here and are redirected to a fresh URL.
 */
export function creationMediaPath(uuid: string, kind: "video" | "poster"): string {
  return `${creationPath(uuid)}/${kind}`;
}

/**
 * Robots for a creation page. Every page is noindex until an admin features
 * it; links on it are still followed so it passes visitors on to the site.
 */
export function creationRobots(featured: boolean, noIndexEnvironment: boolean) {
  if (noIndexEnvironment) return { index: false, follow: false } as const;
  return featured ? ({ index: true, follow: true } as const) : ({ index: false, follow: true } as const);
}

/**
 * The ref a user's share links carry: a short one-way hash of the account id,
 * so the link names the sharer for attribution without exposing the id. The
 * attribution cookie stores it as `ref` when someone arrives on the link.
 */
export async function shareRefFor(userId: string): Promise<string> {
  const bytes = new TextEncoder().encode(`aivd-share:${userId}`);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const hex = Array.from(digest.slice(0, 6), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `u${hex}`;
}

/** Add `ref` (when there is one) to an absolute or root-relative URL. */
export function withShareRef(url: string, ref: string | null | undefined): string {
  if (!ref) return url;
  const absolute = /^https?:\/\//i.test(url);
  const parsed = new URL(url, siteConfig.url);
  parsed.searchParams.set("ref", ref);
  return absolute ? parsed.toString() : `${parsed.pathname}${parsed.search}${parsed.hash}`;
}

/** Title shown for a creation, with the site name only where it fits. */
export function creationTitle(item: Pick<GalleryItem, "title" | "modelLabel">): string {
  const base = item.title.length > 70 ? `${item.title.slice(0, 67).trimEnd()}…` : item.title;
  return `${base} · ${item.modelLabel}`;
}

/** Meta description: the public prompt, else a plain line about the model. */
export function creationDescription(item: Pick<GalleryItem, "publicPrompt" | "modelLabel" | "description">, zh: boolean): string {
  const source = (item.description || item.publicPrompt || "").replace(/\s+/g, " ").trim();
  if (source) return source.length > 155 ? `${source.slice(0, 152).trimEnd()}…` : source;
  return zh ? `用 ${item.modelLabel} 在 ${siteConfig.name} 上生成的 AI 视频。` : `An AI video made with ${item.modelLabel} on ${siteConfig.name}.`;
}

/** ISO 8601 duration (PT8S) for whole seconds, or undefined. */
export function isoDuration(seconds: number | null | undefined): string | undefined {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return undefined;
  return `PT${Math.round(seconds)}S`;
}

/** schema.org VideoObject for a public video creation. */
export function creationVideoObject(input: {
  item: Pick<GalleryItem, "uuid" | "title" | "publicPrompt" | "description" | "modelLabel" | "duration" | "publishedAt" | "authorName">;
  pageUrl: string;
  zh: boolean;
}): Record<string, unknown> {
  const { item, pageUrl, zh } = input;
  const origin = new URL(pageUrl).origin;
  const uploadDate = item.publishedAt ? new Date(item.publishedAt).toISOString() : undefined;
  return {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    "@id": `${pageUrl}#video`,
    name: item.title,
    description: creationDescription(item, zh),
    thumbnailUrl: [`${origin}${creationMediaPath(item.uuid, "poster")}`],
    contentUrl: `${origin}${creationMediaPath(item.uuid, "video")}`,
    ...(uploadDate ? { uploadDate } : {}),
    ...(isoDuration(item.duration) ? { duration: isoDuration(item.duration) } : {}),
    url: pageUrl,
    inLanguage: zh ? "zh-CN" : "en",
    creator: { "@type": "Person", name: item.authorName },
    publisher: { "@type": "Organization", name: siteConfig.name, url: siteConfig.url },
    keywords: item.modelLabel,
  };
}
