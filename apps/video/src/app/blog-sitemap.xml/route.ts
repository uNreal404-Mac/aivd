import { siteConfig } from "@/config/site";
import { sitemapResponse, escapeXml } from "@/lib/blog-sitemap";
import { isNoIndexEnvironment } from "@/lib/indexing";
import { BLOG_SITEMAP_PAGE_SIZE, countPublishedBlogPosts } from "@/services/blog";

export const dynamic = "force-dynamic";

/**
 * Blog-only sitemap index for Bing Webmaster submission; each file under
 * /blog-sitemaps/ holds at most 5,000 posts.
 * Intentionally NOT listed in robots.txt Sitemap lines (those are global).
 * Main /sitemap.xml never includes /blog URLs (Google sees googlebot noindex).
 */
export async function GET() {
  let total = 0;
  if (!isNoIndexEnvironment()) {
    try {
      total = await countPublishedBlogPosts();
    } catch (error) {
      console.error("[blog-sitemap] unavailable", error);
    }
  }
  const files = Array.from(
    { length: Math.ceil(total / BLOG_SITEMAP_PAGE_SIZE) },
    (_, i) => `<sitemap><loc>${escapeXml(`${siteConfig.url}/blog-sitemaps/${i + 1}.xml`)}</loc></sitemap>`,
  ).join("");
  return sitemapResponse("sitemapindex", files);
}
