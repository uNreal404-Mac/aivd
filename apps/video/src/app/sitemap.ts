import type { MetadataRoute } from "next";

import { CONTENT_UPDATED } from "@/config/content-dates";
import { LEGAL_CONFIG } from "@/config/legal";
import { i18n, localeConfig } from "@/config/i18n-config";
import { PUBLIC_ROUTES, SITEMAP_LOCALES, type PublicRoute } from "@/config/indexing-paths";
import { ALTERNATIVE_SLUGS } from "@/lib/alternative-pages";
import { compareLinks, compareSlugs } from "@/lib/compare-pages";
import { guideSlugs } from "@/lib/model-guides";
import { PLATFORM_COMPARE_SLUGS } from "@/lib/platform-compare";
import { liveHelpSlugs } from "@/lib/help-articles";
import { isNoIndexEnvironment } from "@/lib/indexing";
import { INDEXED_LANDING_SLUGS } from "@/lib/model-landing";
import { COST_PER_SECOND_PATH, pricingHref, pricingPageSlugs } from "@/lib/model-pricing-pages";
import { getLocaleUrl } from "@/lib/seo";

// Built per request: Workers have neither the source tree nor git, so the
// list is written out (config/indexing-paths) and the environment is read at
// run time, never baked in at build time.
export const dynamic = "force-dynamic";

/**
 * The listed language versions of a page, plus x-default, as hreflang links.
 * With one listed language there are none: the pages' own hreflang links
 * still point to every language.
 */
function languageAlternates(path: string): Record<string, string> | null {
  if (SITEMAP_LOCALES.length < 2) return null;
  const languages: Record<string, string> = {};
  for (const locale of SITEMAP_LOCALES) {
    languages[localeConfig[locale].hreflang] = getLocaleUrl(path, locale);
  }
  languages["x-default"] = getLocaleUrl(path, i18n.defaultLocale);
  return languages;
}

const LEGAL_PATHS = new Set(["/privacy", "/terms", "/refund-policy", "/contact"]);

// Video comparisons carry a fact table; image and audio ones do not.
const VIDEO_COMPARE_PATHS = new Set(compareLinks().map((link) => `/compare/${link.slug}`));

function lastModifiedFor(path: string): string {
  if (path === "/pricing") return CONTENT_UPDATED.pricing;
  if (path === "/ai-video-pricing") return CONTENT_UPDATED.facts;
  if (path === "/prompts" || path === "/use-cases" || path.startsWith("/use-cases/")) return CONTENT_UPDATED.useCases;
  // Pages built around the fact tables carry the date those were verified.
  if (path === COST_PER_SECOND_PATH || path.endsWith("/pricing") || path.startsWith("/alternatives/") || VIDEO_COMPARE_PATHS.has(path)) return CONTENT_UPDATED.facts;
  if (LEGAL_PATHS.has(path)) return LEGAL_CONFIG.lastUpdated;
  if (
    path === "/models" ||
    path === "/compare" ||
    path === "/guides" ||
    path === "/alternatives" ||
    path.startsWith("/models/") ||
    path.startsWith("/compare/") ||
    path.startsWith("/alternatives/") ||
    path.startsWith("/guides/")
  ) {
    return CONTENT_UPDATED.models;
  }
  return CONTENT_UPDATED.features;
}

export default function sitemap(): MetadataRoute.Sitemap {
  if (isNoIndexEnvironment()) {
    return [];
  }

  // Live models and announced ones with a pre-launch page; other not-yet-open pages are noindex.
  const modelRoutes: PublicRoute[] = INDEXED_LANDING_SLUGS.map((slug) => ({
    path: `/models/${slug}`,
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  // The help centre: its index and one page per question.
  const helpRoutes: PublicRoute[] = [
    { path: "/help", changeFrequency: "monthly", priority: 0.6 },
    ...liveHelpSlugs().map((slug): PublicRoute => ({ path: `/help/${slug}`, changeFrequency: "monthly", priority: 0.5 })),
  ];

  // Model comparisons, while both of their models are live.
  const compareRoutes: PublicRoute[] = [...compareSlugs(), ...PLATFORM_COMPARE_SLUGS].map((slug) => ({ path: `/compare/${slug}`, changeFrequency: "weekly", priority: 0.6 }));

  // Competitor alternative pages.
  const alternativeRoutes: PublicRoute[] = ALTERNATIVE_SLUGS.map((slug) => ({
    path: `/alternatives/${slug}`,
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  // Model pricing pages and the per-second price table.
  const pricingRoutes: PublicRoute[] = [
    { path: COST_PER_SECOND_PATH, changeFrequency: "weekly", priority: 0.7 },
    ...pricingPageSlugs().map((slug): PublicRoute => ({ path: pricingHref(slug), changeFrequency: "weekly", priority: 0.7 })),
  ];

  // "Use <model> without a subscription" guides, one per live video model.
  const guideRoutes: PublicRoute[] = guideSlugs().map((slug) => ({ path: `/guides/${slug}`, changeFrequency: "weekly", priority: 0.6 }));

  return [...PUBLIC_ROUTES, ...modelRoutes, ...helpRoutes, ...compareRoutes, ...alternativeRoutes, ...pricingRoutes, ...guideRoutes].flatMap((route) => {
    const languages = languageAlternates(route.path);
    const lastModified = lastModifiedFor(route.path);
    return SITEMAP_LOCALES.map((locale) => ({
      url: getLocaleUrl(route.path, locale),
      lastModified,
      changeFrequency: route.changeFrequency,
      priority: route.priority,
      ...(languages ? { alternates: { languages } } : {}),
    }));
  });
}
