import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BlogArticleView } from "@/components/blog/blog-pages";
import type { Locale } from "@/config/i18n-config";
import { BLOG_PAGE_ROBOTS } from "@/lib/blog-robots";
import { isNoIndexEnvironment } from "@/lib/indexing";
import { buildAlternates, defaultShareImages, openGraphLocale } from "@/lib/seo";
import { getPublishedBlogPost, listRelatedBlogPosts } from "@/services/blog";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: Locale; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  let post = null;
  try {
    post = await getPublishedBlogPost(slug, "en");
  } catch {
    post = null;
  }
  if (!post) return { robots: { index: false, follow: false } };

  const alternates = buildAlternates(`/blog/${slug}`, locale);
  const title = post.seoTitle || post.title;
  return {
    title,
    description: post.description,
    alternates: { canonical: alternates.canonical, languages: alternates.languages },
    robots: isNoIndexEnvironment() ? { index: false, follow: false } : BLOG_PAGE_ROBOTS,
    openGraph: {
      type: "article",
      title,
      description: post.description,
      url: alternates.canonical,
      modifiedTime: post.updatedAt.toISOString(),
      publishedTime: post.publishedAt?.toISOString(),
      ...openGraphLocale(locale),
      images: defaultShareImages(title),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: post.description,
      images: defaultShareImages(title),
    },
  };
}

export default async function BlogArticlePage({ params }: Props) {
  const { locale, slug } = await params;
  const lang = locale === "zh" ? "zh" : "en";
  let post = null;
  try {
    post = await getPublishedBlogPost(slug, "en");
  } catch (error) {
    console.error("[blog] get failed:", error);
  }
  if (!post) notFound();
  let related: Awaited<ReturnType<typeof listRelatedBlogPosts>> = [];
  try {
    related = await listRelatedBlogPosts(post);
  } catch (error) {
    console.error("[blog] related failed:", error);
  }
  return <BlogArticleView post={post} lang={lang} related={related} />;
}
