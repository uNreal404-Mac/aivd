import { describe, expect, it } from "vitest";

import { PUBLIC_ROUTES } from "@/config/indexing-paths";
import {
  FEATURED_ON_BADGES,
  FEATURED_ON_LIMIT,
  FEATURED_PAGE_PATH,
  type FeaturedBadge,
  featuredBadgesFor,
  featuredPageBadges,
} from "@/config/featured-on";

const badge = (n: number, imageSrc = `/featured-on/site-${n}.svg`): FeaturedBadge => ({
  imageSrc,
  href: `https://directory-${n}.example/aivd`,
  alt: `Featured on Site ${n}`,
});

describe("featured-on badges", () => {
  it("shows badges on the home page only", () => {
    const badges = [badge(1), badge(2)];
    expect(featuredBadgesFor("/", badges)).toHaveLength(2);
    expect(featuredBadgesFor("/pricing", badges)).toHaveLength(0);
    expect(featuredBadgesFor("/models/veo-3-1", badges)).toHaveLength(0);
  });

  it("caps the strip at the limit", () => {
    const badges = Array.from({ length: FEATURED_ON_LIMIT + 3 }, (_, i) => badge(i));
    expect(featuredBadgesFor("/", badges)).toHaveLength(FEATURED_ON_LIMIT);
  });

  it("skips badges whose image is not a local copy", () => {
    const badges = [badge(1, "https://directory.example/badge.svg"), badge(2, "//cdn.example/badge.svg"), badge(3)];
    expect(featuredBadgesFor("/", badges).map((b) => b.alt)).toEqual(["Featured on Site 3"]);
  });

  it("keeps every configured badge on a local image and an https listing link", () => {
    for (const entry of FEATURED_ON_BADGES) {
      expect(entry.imageSrc.startsWith("/")).toBe(true);
      expect(entry.href.startsWith("https://")).toBe(true);
      expect(entry.alt.length).toBeGreaterThan(0);
    }
  });

  it("lists every local-image badge on the /featured page, without the home-page cap", () => {
    const badges = [...Array.from({ length: FEATURED_ON_LIMIT + 2 }, (_, i) => badge(i)), badge(99, "https://remote.example/b.svg")];
    expect(featuredPageBadges(badges)).toHaveLength(FEATURED_ON_LIMIT + 2);
  });

  it("keeps the /featured page out of the sitemap routes", () => {
    expect(PUBLIC_ROUTES.some((route) => route.path === FEATURED_PAGE_PATH)).toBe(false);
  });
});
