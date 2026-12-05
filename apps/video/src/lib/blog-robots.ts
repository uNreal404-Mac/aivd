import type { Metadata } from "next";

/**
 * Blog indexing policy:
 * - Googlebot: noindex, follow (meta + X-Robots-Tag)
 * - Everyone else (Bingbot included): index, follow
 * Blog URLs stay crawlable in robots.txt; they are listed only in /blog-sitemap.xml
 * (not the main sitemap), and that sitemap is submitted to Bing Webmaster directly
 * rather than listed under a global Sitemap: line in robots.txt.
 */
export const BLOG_GOOGLEBOT_NOINDEX = "googlebot: noindex, follow";

export const BLOG_PAGE_ROBOTS: Metadata["robots"] = {
  index: true,
  follow: true,
  googleBot: {
    index: false,
    follow: true,
  },
};

/** True for /blog and /blog/... with optional locale prefix. */
export function isBlogPath(pathname: string): boolean {
  const bare = pathname.replace(/^\/(zh|en|ko|ja|es|pt|fr|de)(?=\/|$)/, "") || "/";
  return bare === "/blog" || bare.startsWith("/blog/");
}
