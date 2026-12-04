export type FeaturedBadge = {
  imageSrc: string;
  href: string;
  alt: string;
};

// Add one entry per approved directory badge. Use the directory's official
// image and listing URL from its embed code; leave this empty until supplied.
export const FEATURED_ON_BADGES: readonly FeaturedBadge[] = [
  // { imageSrc: "https://directory.example/badge.svg", href: "https://directory.example/aivd", alt: "Featured on Example" },
];
