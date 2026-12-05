import type { Metadata } from "next";

import { BlogIndexView } from "@/components/blog/blog-pages";
import type { Locale } from "@/config/i18n-config";
import { BLOG_PAGE_ROBOTS } from "@/lib/blog-robots";
import { isNoIndexEnvironment } from "@/lib/indexing";
import { buildAlternates, defaultShareImages, openGraphLocale } from "@/lib/seo";
import { BLOG_PAGE_SIZE, listPublishedBlogPosts } from "@/services/blog";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ page?: string }>;
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale } = await params;
  const page = Math.max(1, Number.parseInt((await searchParams).page ?? "1", 10) || 1);
  // Each page of the list is its own canonical, so crawlers follow all of them.
  const alternates = buildAlternates(page > 1 ? `/blog?page=${page}` : "/blog", locale);
  const title = locale === "zh" ? "博客" : "Blog";
  const description =
    locale === "zh"
      ? "AI 视频模型、价格与工作流实用指南。"
      : "Practical guides on AI video models, pricing, and workflows.";
  return {
    title,
    description,
    alternates: { canonical: alternates.canonical, languages: alternates.languages },
    robots: isNoIndexEnvironment() ? { index: false, follow: false } : BLOG_PAGE_ROBOTS,
    openGraph: {
      type: "website",
      title,
      description,
      url: alternates.canonical,
      ...openGraphLocale(locale),
      images: defaultShareImages(title),
    },
  };
}

export default async function BlogIndexPage({ params, searchParams }: Props) {
  const { locale } = await params;
  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const lang = locale === "zh" ? "zh" : "en";
  let posts: Awaited<ReturnType<typeof listPublishedBlogPosts>> = {
    posts: [],
    total: 0,
    page,
    pageSize: BLOG_PAGE_SIZE,
  };
  try {
    posts = await listPublishedBlogPosts({ locale: "en", page, pageSize: BLOG_PAGE_SIZE });
  } catch (error) {
    console.error("[blog] list failed:", error);
  }
  return (
    <BlogIndexView
      posts={posts.posts}
      page={posts.page}
      pageSize={posts.pageSize}
      total={posts.total}
      lang={lang}
    />
  );
}
