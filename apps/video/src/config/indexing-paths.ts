import { i18n } from "@/config/i18n-config";

/**
 * Which addresses search engines may list, shared by the sitemap, robots.txt
 * and the middleware's X-Robots-Tag, so the three never disagree.
 */

/** Signed-in, checkout and admin pages, without the locale prefix. */
export const PRIVATE_PATHS = [
  "/my-creations",
  "/credits",
  "/settings",
  "/account",
  "/checkout",
  "/admin",
  "/admin-login",
  "/team-mark",
  "/login",
  "/register",
] as const;

/** The locale prefixes as they appear in URLs: "" for the default language. */
export function localePrefixes(): string[] {
  return i18n.locales.map((locale) => (locale === i18n.defaultLocale ? "" : `/${locale}`));
}

/**
 * Query-string studio URLs that create combinatorial crawl waste (?model=&prompt=&preset=).
 * Bare /ai/video and /ai/image remain crawlable so search engines see their noindex + canonical.
 */
export const STUDIO_QUERY_DISALLOW_PATHS = ["/ai/video?*", "/ai/image?*"] as const;

/** robots.txt Disallow lines: private paths and parameterized studio traps under every locale, plus the API. */
export function privateDisallowPaths(): string[] {
  return [
    "/api/",
    ...localePrefixes().flatMap((prefix) => PRIVATE_PATHS.map((path) => `${prefix}${path}`)),
    ...localePrefixes().flatMap((prefix) => STUDIO_QUERY_DISALLOW_PATHS.map((path) => `${prefix}${path}`)),
  ];
}

/** Whether a request path is private, with or without a locale prefix. */
export function isPrivatePath(pathname: string): boolean {
  // Drop a leading locale segment: /zh/settings -> /settings.
  const segments = pathname.split("/");
  const hasLocale = (i18n.locales as readonly string[]).includes(segments[1] ?? "");
  const path = hasLocale ? `/${segments.slice(2).join("/")}` : pathname;
  return PRIVATE_PATHS.some((segment) => path === segment || path.startsWith(`${segment}/`));
}

/**
 * Search and AI crawlers named explicitly. A crawler that finds a group with
 * its own name ignores the "*" group, so each named group repeats the same
 * Disallow list; otherwise the private pages would be open to them.
 */
export const NAMED_CRAWLERS = [
  "Googlebot",
  "Bingbot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "GPTBot",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  // Robots tokens rather than crawlers: allowing them lets Gemini and Apple's
  // AI features use the public pages.
  "Google-Extended",
  "Applebot-Extended",
] as const;

export type ChangeFrequency = "daily" | "weekly" | "monthly";

export interface PublicRoute {
  /** Path without the locale prefix; "/" for the homepage. */
  path: string;
  changeFrequency: ChangeFrequency;
  priority: number;
}

/**
 * Languages whose pages the sitemap lists. The first batch was English only;
 * Chinese joined once its pages were reviewed. Each entry carries hreflang
 * alternates for both languages plus x-default (English).
 */
export const SITEMAP_LOCALES: readonly (typeof i18n.locales)[number][] = ["en", "zh"];

/**
 * Finished public pages offered in the sitemap. Model pages are added from
 * INDEXED_LANDING_SLUGS. Left out on purpose: old addresses that redirect,
 * /ai/video and /ai/image (interactive studios whose canonicals point to
 * /text-to-video and /image), and draft pages (/effects, /gallery).
 */
export const PUBLIC_ROUTES: PublicRoute[] = [
  { path: "/", changeFrequency: "daily", priority: 1 },
  { path: "/pricing", changeFrequency: "weekly", priority: 0.9 },
  { path: "/ai-video-pricing", changeFrequency: "weekly", priority: 0.8 },
  { path: "/video-cost-calculator", changeFrequency: "weekly", priority: 0.8 },
  { path: "/image-to-prompt", changeFrequency: "weekly", priority: 0.8 },
  { path: "/video-to-prompt", changeFrequency: "weekly", priority: 0.8 },
  { path: "/video", changeFrequency: "weekly", priority: 0.8 },

  { path: "/image", changeFrequency: "weekly", priority: 0.8 },
  { path: "/text-to-video", changeFrequency: "weekly", priority: 0.8 },
  { path: "/image-to-video", changeFrequency: "weekly", priority: 0.8 },
  { path: "/reference-to-video", changeFrequency: "weekly", priority: 0.8 },
  { path: "/audio", changeFrequency: "weekly", priority: 0.7 },
  { path: "/models", changeFrequency: "weekly", priority: 0.8 },
  { path: "/compare", changeFrequency: "weekly", priority: 0.8 },
  { path: "/guides", changeFrequency: "weekly", priority: 0.8 },
  { path: "/alternatives", changeFrequency: "weekly", priority: 0.8 },
  { path: "/templates", changeFrequency: "weekly", priority: 0.7 },
  { path: "/prompts", changeFrequency: "weekly", priority: 0.7 },
  { path: "/use-cases", changeFrequency: "weekly", priority: 0.7 },
  // One per entry in lib/use-case-pages.ts (a test keeps the two in step).
  { path: "/use-cases/product-ads", changeFrequency: "weekly", priority: 0.7 },
  { path: "/use-cases/ugc-ads", changeFrequency: "weekly", priority: 0.7 },
  { path: "/use-cases/anime-video", changeFrequency: "weekly", priority: 0.7 },
  { path: "/use-cases/ai-avatar-video", changeFrequency: "weekly", priority: 0.7 },
  { path: "/use-cases/ai-influencer", changeFrequency: "weekly", priority: 0.7 },
  { path: "/use-cases/christmas-video", changeFrequency: "weekly", priority: 0.7 },
  { path: "/creative-space", changeFrequency: "weekly", priority: 0.7 },
  { path: "/about", changeFrequency: "monthly", priority: 0.4 },
  { path: "/contact", changeFrequency: "monthly", priority: 0.3 },
  { path: "/privacy", changeFrequency: "monthly", priority: 0.3 },
  { path: "/terms", changeFrequency: "monthly", priority: 0.3 },
  { path: "/refund-policy", changeFrequency: "monthly", priority: 0.3 },
];
