// Blog categories: one per live model and one per use case. A post belongs to a
// category through its tags ("model:veo-3-1", "use-case:product-ads"). The
// publishing scripts read the same list through scripts/blog-registry-export.ts.
import { LANDING_MODELS } from "@/lib/model-landing";
import { USE_CASE_PAGES } from "@/lib/use-case-pages";

export type BlogCategory = {
  /** URL segment under /blog/category/. */
  slug: string;
  tag: string;
  kind: "model" | "use-case";
  /** Slug of the model or use case itself. */
  key: string;
  name: { en: string; zh: string };
};

/** Use cases searched for that have no /use-cases page yet (keyword CSV clusters). */
const EXTRA_USE_CASES: [string, string, string][] = [
  ["image-to-video", "Image to video", "图生视频"],
  ["text-to-video", "Text to video", "文生视频"],
  ["social-video", "Social video", "社媒视频"],
  ["business-video", "Business video", "商业视频"],
  ["music-video", "Music video", "音乐视频"],
  ["faceless-video", "Faceless video", "不露脸视频"],
  ["wedding-video", "Wedding video", "婚礼视频"],
  ["real-estate-video", "Real estate video", "房产视频"],
  ["education-video", "Education video", "教育视频"],
];

const category = (kind: BlogCategory["kind"], key: string, en: string, zh: string): BlogCategory => ({
  slug: `${kind}-${key}`,
  tag: `${kind}:${key}`,
  kind,
  key,
  name: { en, zh },
});

export const BLOG_CATEGORIES: BlogCategory[] = [
  ...LANDING_MODELS.filter((model) => model.live).map((model) => category("model", model.slug, model.name, model.name)),
  ...USE_CASE_PAGES.map((page) => category("use-case", page.slug, page.h1.en, page.h1.zh)),
  ...EXTRA_USE_CASES.map(([key, en, zh]) => category("use-case", key, en, zh)),
];

export const findBlogCategory = (slug: string): BlogCategory | undefined =>
  BLOG_CATEGORIES.find((item) => item.slug === slug);
