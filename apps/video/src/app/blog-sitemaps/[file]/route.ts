import { i18n } from "@/config/i18n-config";
import { escapeXml, sitemapResponse } from "@/lib/blog-sitemap";
import { isNoIndexEnvironment } from "@/lib/indexing";
import { getLocaleUrl } from "@/lib/seo";
import { listPublishedBlogUrls } from "@/services/blog";

export const dynamic = "force-dynamic";

/** /blog-sitemaps/<n>.xml: page n of the published posts. */
export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const page = Number((await params).file.match(/^([1-9]\d{0,4})\.xml$/)?.[1]);
  if (!page || isNoIndexEnvironment()) return new Response("Not Found", { status: 404 });
  let rows: Awaited<ReturnType<typeof listPublishedBlogUrls>>;
  try {
    rows = await listPublishedBlogUrls(page);
  } catch (error) {
    console.error("[blog-sitemap] unavailable", error);
    return new Response("Unavailable", { status: 503 });
  }
  if (!rows.length) return new Response("Not Found", { status: 404 });
  const urls = rows
    .map((row) => {
      const lastmod = (row.publishedAt ?? row.updatedAt).toISOString();
      return `<url><loc>${escapeXml(getLocaleUrl(`/blog/${row.slug}`, i18n.defaultLocale))}</loc><lastmod>${lastmod}</lastmod></url>`;
    })
    .join("");
  return sitemapResponse("urlset", urls);
}
