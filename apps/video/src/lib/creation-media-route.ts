import { isCreationId } from "@/lib/public-creation";
import { galleryService } from "@/services/gallery";

/**
 * Shared GET for /v/<uuid>/video and /v/<uuid>/poster: a public work's media
 * behind a stable URL. Redirects to a freshly signed storage URL; with
 * ?download=1 the video is streamed as an attachment instead. Anything that
 * is not public answers 404, exactly like a missing work.
 */
export async function creationMediaResponse(
  request: Request,
  id: string,
  kind: "video" | "poster",
): Promise<Response> {
  if (!isCreationId(id)) return new Response("Not found", { status: 404 });
  let url: string | null = null;
  try {
    url = await galleryService.getPublicMediaUrl(id, kind);
  } catch (error) {
    console.error("[creation-media] lookup failed", error);
    return new Response("Unavailable", { status: 503 });
  }
  if (!url) return new Response("Not found", { status: 404 });

  const download = kind === "video" && new URL(request.url).searchParams.get("download") === "1";
  if (!download) {
    // Shorter than the signed URL's lifetime, so a cached redirect never points at an expired URL.
    return new Response(null, { status: 302, headers: { location: url, "cache-control": "public, max-age=600" } });
  }

  const upstream = await fetch(url);
  if (!upstream.ok || !upstream.body) return new Response("Unavailable", { status: 502 });
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
  return new Response(upstream.body, {
    headers: {
      "content-type": upstream.headers.get("content-type") ?? "video/mp4",
      "content-disposition": `attachment; filename="aivd-${safeId}.mp4"`,
      "cache-control": "private, no-store",
    },
  });
}
