/**
 * Safe Cloudflare Workers edge caching rules for anonymous, public SEO/GEO HTML pages.
 * Never caches signed-in users, RSC/client-router navigations, query strings,
 * private paths, or responses that set cookies.
 */
const CACHEABLE_EXACT = new Set([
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

const AUTH_COOKIE_RE = /(?:^|;\s*)(?:__Secure-)?(?:better-auth|session|auth)/i;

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

export function isEdgeCacheableResponse(response: Response): boolean {
  if (response.status !== 200) return false;
  if (response.headers.has("set-cookie")) return false;
  const contentType = response.headers.get("content-type") || "";
  return contentType.toLowerCase().includes("text/html");
}

export const EDGE_CACHE_CONTROL = "public, s-maxage=1800, stale-while-revalidate=86400";
