import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BlogIndexView } from "@/components/blog/blog-pages";
import type { Locale } from "@/config/i18n-config";
import { findBlogCategory } from "@/lib/blog-categories";
import { BLOG_PAGE_ROBOTS } from "@/lib/blog-robots";
import { isNoIndexEnvironment } from "@/lib/indexing";
import { buildAlternates } from "@/lib/seo";
import { BLOG_PAGE_SIZE, listPublishedBlogPosts } from "@/services/blog";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ locale: Locale; category: string }>;
  searchParams: Promise<{ page?: string }>;
};

const pageNumber = (value?: string) => Math.max(1, Number.parseInt(value ?? "1", 10) || 1);

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale, category: slug } = await params;
  const category = findBlogCategory(slug);
  if (!category) return { robots: { index: false, follow: false } };
  const page = pageNumber((await searchParams).page);
  const base = `/blog/category/${category.slug}`;
  const alternates = buildAlternates(page > 1 ? `${base}?page=${page}` : base, locale);
  const suffix = page > 1 ? (locale === "zh" ? `（第 ${page} 页）` : ` (page ${page})`) : "";
  return {
    title: `${locale === "zh" ? `${category.name.zh} 相关文章` : `${category.name.en} articles`}${suffix}`,
    description:
      locale === "zh"
        ? `关于 ${category.name.zh} 的指南、价格与提示词${suffix}。`
        : `Guides, prices and prompts about ${category.name.en}${suffix}.`,
    alternates: { canonical: alternates.canonical, languages: alternates.languages },
    robots: isNoIndexEnvironment() ? { index: false, follow: false } : BLOG_PAGE_ROBOTS,
  };
}

export default async function BlogCategoryPage({ params, searchParams }: Props) {
  const { locale, category: slug } = await params;
  const category = findBlogCategory(slug);
  if (!category) notFound();
  const page = pageNumber((await searchParams).page);
  let result: Awaited<ReturnType<typeof listPublishedBlogPosts>> = { posts: [], total: 0, page, pageSize: BLOG_PAGE_SIZE };
  try {
    result = await listPublishedBlogPosts({ locale: "en", page, tag: category.tag });
  } catch (error) {
    console.error("[blog] category failed:", error);
  }
  return <BlogIndexView {...result} lang={locale === "zh" ? "zh" : "en"} category={category} />;
}
