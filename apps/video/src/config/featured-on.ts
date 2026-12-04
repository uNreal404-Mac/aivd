export type FeaturedBadge = {
  /** Path of a copy of the badge kept in this site's /public, e.g. "/featured-on/example.svg". */
  imageSrc: string;
  href: string;
  alt: string;
};

/**
 * The most badges shown at once. Each one is a followed link out of the
 * site, so the strip stays short and only the first few entries render.
 */
export const FEATURED_ON_LIMIT = 5;

// Add one entry per approved directory badge. Save the directory's official
// badge image under public/featured-on/ and point imageSrc at that copy, so
// the page does not depend on the directory's server; href is the listing
// URL from its embed code. Leave this empty until supplied.
export const FEATURED_ON_BADGES: readonly FeaturedBadge[] = [
  // { imageSrc: "/featured-on/example.svg", href: "https://directory.example/aivd", alt: "Featured on Example" },
];

/**
 * The badges to show on a page. Directories that ask for a badge check the
 * home page, so the strip appears there only: on every page it would be a
 * site-wide block of outbound links. `pathname` is the path without locale.
 */
export function featuredBadgesFor(
  pathname: string,
  badges: readonly FeaturedBadge[] = FEATURED_ON_BADGES,
): readonly FeaturedBadge[] {
  const home = pathname === "/" || pathname === "";
  if (!home) return [];
  return badges.filter((badge) => badge.imageSrc.startsWith("/") && !badge.imageSrc.startsWith("//")).slice(0, FEATURED_ON_LIMIT);
}

/** Address of the page that lists every directory badge. Not linked from the navigation. */
export const FEATURED_PAGE_PATH = "/featured";

/**
 * The badges for the /featured page: every configured badge that uses a
 * local image. Directories that accept a badge on any page of the site can
 * be given this page's address instead of the home page.
 */
export function featuredPageBadges(badges: readonly FeaturedBadge[] = FEATURED_ON_BADGES): readonly FeaturedBadge[] {
  return badges.filter((badge) => badge.imageSrc.startsWith("/") && !badge.imageSrc.startsWith("//"));
}
