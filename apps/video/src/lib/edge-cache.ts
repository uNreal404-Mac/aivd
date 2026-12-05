/**
 * Safe Cloudflare Workers edge caching rules for anonymous, public SEO/GEO HTML pages.
 * Never caches signed-in users, RSC/client-router navigations, query strings,
 * private paths, or responses that set cookies.
 */
const CACHEABLE_EXACT = new Set([
  // The two pages most visitors land on. Signed-out visitors all get the same
  // HTML, and before this every one of them waited for a full server render.
  "/",
  "/pricing",
  "/video-cost-calculator",
  "/image-to-prompt",
  "/video-to-prompt",
  "/models",

  "/compare",
  "/alternatives",
  "/help",
  "/about",
  "/contact",
  "/privacy",
  "/terms",
  "/refund-policy",
]);

const CACHEABLE_PREFIXES = ["/models/", "/compare/", "/alternatives/", "/help/"];

// A signed-in visitor is never served from, or written to, the cache. The
// second pattern catches a session cookie under any prefix.
const AUTH_COOKIE_RE = /(?:^|;\s*)(?:__Secure-|__Host-)?(?:better-auth|session|auth)|session_token/i;

function stripLocalePrefix(pathname: string): string {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (clean === "/zh") return "/";
  if (clean.startsWith("/zh/")) return clean.slice(3);
  return clean;
}

export function isEdgeCacheablePath(pathname: string): boolean {
  const bare = stripLocalePrefix(pathname);
  if (CACHEABLE_EXACT.has(bare)) return true;
  return CACHEABLE_PREFIXES.some((prefix) => bare.startsWith(prefix));
}

export function isEdgeCacheableRequest(request: Request): boolean {
  if (request.method !== "GET") return false;
  let url: URL;
  try {
    url = new URL(request.url);
  } catch {
    return false;
  }
  if (url.search) return false;
  if (!isEdgeCacheablePath(url.pathname)) return false;

  // Never serve cached full HTML to Next.js App Router RSC/prefetch/action fetches.
  const headers = request.headers;
  if (
    headers.has("rsc") ||
    headers.has("next-router-state-tree") ||
    headers.has("next-router-prefetch") ||
    headers.has("next-action") ||
    headers.has("authorization")
  ) {
    return false;
  }
  const cookie = headers.get("cookie") || "";
  if (AUTH_COOKIE_RE.test(cookie)) return false;

  return true;
}

// The language cookie the i18n middleware adds to every response for a visitor
// who does not have it yet. It says nothing about the visitor (the language is
// in the address), so a page that sets only this cookie is still the same for
// everyone. Without this exception a first visit or a crawler, neither of
// which holds the cookie, could never put a page in the cache.
const LOCALE_COOKIE_RE = /^NEXT_LOCALE=[A-Za-z-]{2,10}(?:;|$)/;

function setCookies(headers: Headers): string[] {
  const all = (headers as Headers & { getSetCookie?: () => string[] }).getSetCookie?.();
  if (all) return all;
  const one = headers.get("set-cookie");
  return one ? [one] : [];
}

export function isEdgeCacheableResponse(response: Response): boolean {
  if (response.status !== 200) return false;
  const cookies = setCookies(response.headers);
  // One cookie only: a combined header that cannot be split is refused.
  if (cookies.length > 1 || (cookies.length === 1 && (cookies[0].includes(",") || !LOCALE_COOKIE_RE.test(cookies[0])))) return false;
  const contentType = response.headers.get("content-type") || "";
  return contentType.toLowerCase().includes("text/html");
}

/** Makes the stored copy shareable: cache lifetime on, the language cookie off. */
export function prepareForEdgeCache(response: Response): Response {
  response.headers.set("Cache-Control", EDGE_CACHE_CONTROL);
  response.headers.delete("set-cookie");
  return response;
}

export const EDGE_CACHE_CONTROL = "public, s-maxage=1800, stale-while-revalidate=86400";

/** The slice of the Workers static-assets binding this file needs. */
export type AssetFetcher = { fetch(request: Request): Promise<Response> };

const BUILD_ID_RE = /^[A-Za-z0-9_-]{6,64}$/;
let buildId: Promise<string | null> | undefined;

/**
 * The id of the build this Worker is serving, read once per isolate from the
 * BUILD_ID file OpenNext publishes with the static assets.
 */
export function currentBuildId(assets: AssetFetcher | undefined, origin: string): Promise<string | null> {
  if (!assets) return Promise.resolve(null);
  if (!buildId) {
    const pending = assets
      .fetch(new Request(new URL("/BUILD_ID", origin)))
      .then(async (response) => {
        if (!response.ok) return null;
        const id = (await response.text()).trim();
        return BUILD_ID_RE.test(id) ? id : null;
      })
      .catch(() => null);
    buildId = pending;
    // A failed read is not remembered, so the next request tries again.
    void pending.then((id) => {
      if (id === null && buildId === pending) buildId = undefined;
    });
  }
  return buildId;
}

/**
 * The cache key for a page: its address plus the build that rendered it.
 *
 * A cached page names that build's script and style files. Keyed by address
 * alone, a page cached before a deploy kept being served after it, pointing
 * at files the new deploy no longer has, and stayed broken until the entry
 * expired. With the build in the key every deploy starts from an empty cache.
 * When the build cannot be read nothing is cached: the page is rendered.
 */
export async function edgeCacheKey(request: Request, assets: AssetFetcher | undefined): Promise<Request | null> {
  let url: URL;
  try {
    url = new URL(request.url);
  } catch {
    return null;
  }
  const id = await currentBuildId(assets, url.origin);
  if (!id) return null;
  // isEdgeCacheableRequest admits no query string, so a visitor cannot set this.
  url.searchParams.set("__build", id);
  return new Request(url, { method: "GET" });
}

/** For tests: forget the build id read earlier. */
export function resetEdgeCacheBuildId(): void {
  buildId = undefined;
}
