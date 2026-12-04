import { CONTENT_UPDATED } from "@/config/content-dates";
import { siteConfig } from "@/config/site";
import { isNoIndexEnvironment } from "@/lib/indexing";
import { benchmarkCsv } from "@/lib/video-cost-calculator";

// Read the environment on each request, like /llms.txt: the preview site
// shares this build and must not publish a second copy of the table.
export const dynamic = "force-dynamic";

/**
 * /video-model-costs.csv: the cost-per-clip table from the calculator page
 * as a file people can download and cite. Built from the billing config on
 * each request, so it cannot drift from what the studio charges.
 */
export function GET() {
  if (isNoIndexEnvironment()) return new Response("Not Found", { status: 404 });
  return new Response(benchmarkCsv(siteConfig.url, CONTENT_UPDATED.models), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'inline; filename="aivd-video-model-costs.csv"',
      "Cache-Control": "public, max-age=3600",
    },
  });
}
