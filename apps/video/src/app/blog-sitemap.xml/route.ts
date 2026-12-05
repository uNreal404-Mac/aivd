import { i18n } from "@/config/i18n-config";
import { isNoIndexEnvironment } from "@/lib/indexing";
import { getLocaleUrl } from "@/lib/seo";
import { listPublishedBlogUrls } from "@/services/blog";

export const dynamic = "force-dynamic";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Blog-only sitemap for Bing Webmaster submission.
 * Intentionally NOT listed in robots.txt Sitemap lines (those are global).
 * Main /sitemap.xml never includes /blog URLs (Google sees googlebot noindex).
 */
export async function GET() {
  let rows: { slug: string; updatedAt: Date; publishedAt: Date | null }[] = [];
  if (!isNoIndexEnvironment()) {
    try {
      rows = await listPublishedBlogUrls();
    } catch (error) {
      console.error("[blog-sitemap] unavailable", error);
    }
  }
  const urls = rows
    .map((row) => {
      const lastmod = (row.publishedAt ?? row.updatedAt).toISOString();
      return `<url><loc>${escapeXml(getLocaleUrl(`/blog/${row.slug}`, i18n.defaultLocale))}</loc><lastmod>${lastmod}</lastmod></url>`;
    })
    .join("");
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>\n`;
  return new Response(body, {
    headers: {
      "content-type": "application/xml; charset=utf-8",
      "cache-control": "public, max-age=3600",
    },
  });
}
