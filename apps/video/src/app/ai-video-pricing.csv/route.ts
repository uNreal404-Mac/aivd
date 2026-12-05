import { siteConfig } from "@/config/site";
import { isNoIndexEnvironment } from "@/lib/indexing";
import { pricingIndexCsv, videoPricingIndex } from "@/lib/ai-video-pricing-index";

// Read the environment on each request: preview must not publish a second copy.
export const dynamic = "force-dynamic";

/**
 * /ai-video-pricing.csv: every video model × duration × resolution from the
 * live billing config, with USD at the cheapest and default pack rates.
 */
export function GET() {
  if (isNoIndexEnvironment()) return new Response("Not Found", { status: 404 });
  return new Response(pricingIndexCsv(videoPricingIndex(), siteConfig.url), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'inline; filename="aivd-ai-video-pricing.csv"',
      "Cache-Control": "public, max-age=3600",
    },
  });
}
