import { isNoIndexEnvironment } from "@/lib/indexing";

export const dynamic = "force-dynamic";

/**
 * Serves the IndexNow verification key at /indexnow-key.txt (used via
 * `keyLocation` when pushing URLs to Bing / ChatGPT Search). Returns 404 on
 * preview/noindex deployments or whenever INDEXNOW_KEY is not configured.
 */
export function GET() {
  if (isNoIndexEnvironment()) {
    return new Response("Not Found", { status: 404 });
  }
  const key = process.env["INDEXNOW_KEY"]?.trim();
  if (!key || !/^[A-Za-z0-9-]{8,128}$/.test(key)) {
    return new Response("Not Found", { status: 404 });
  }
  return new Response(key, {
    status: 200,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=3600",
    },
  });
}
