import { i18n } from "@/config/i18n-config";
import { isNoIndexEnvironment } from "@/lib/indexing";
import { creationPath } from "@/lib/public-creation";
import { getLocaleUrl } from "@/lib/seo";
import { galleryService } from "@/services/gallery";

// Read at request time: features change without a deploy.
export const dynamic = "force-dynamic";

function escapeXml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

/**
 * Public creations an admin featured, kept apart from /sitemap.xml so a
 * database hiccup never breaks the main sitemap. Unfeatured /v pages are
 * noindex and never listed; one URL each, since the pages canonicalise to
 * the default locale.
 */
export async function GET() {
  let rows: { uuid: string; updatedAt: Date }[] = [];
  if (!isNoIndexEnvironment()) {
    try {
      rows = await galleryService.listFeatured();
    } catch (error) {
      console.error("[sitemap-creations] featured creations unavailable", error);
    }
  }
  const urls = rows.map((row) =>
    `<url><loc>${escapeXml(getLocaleUrl(creationPath(row.uuid), i18n.defaultLocale))}</loc><lastmod>${row.updatedAt.toISOString()}</lastmod></url>`
  ).join("");
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>\n`;
  return new Response(body, {
    headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" },
  });
}
