import { and, desc, eq, sql } from "drizzle-orm";

import { blogPosts, db, type BlogPost } from "@/db";
import { sanitizeMarkdownSource } from "@/lib/blog-markdown";

export const BLOG_BODY_MAX_CHARS = 200_000;
export const BLOG_PAGE_SIZE = 20;

export type BlogStatus = "draft" | "published";

export interface BlogPublishInput {
  slug: string;
  locale?: string;
  title: string;
  seoTitle?: string | null;
  description: string;
  bodyMarkdown: string;
  tags?: string[];
  primaryKeyword?: string | null;
  status?: BlogStatus;
}

function normalizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

function normalizeTags(tags: unknown): string[] {
  if (!Array.isArray(tags)) return [];
  return tags
    .filter((t): t is string => typeof t === "string")
    .map((t) => t.trim().slice(0, 64))
    .filter(Boolean)
    .slice(0, 20);
}

export function validateBlogPublishInput(body: unknown):
  | { ok: true; value: BlogPublishInput }
  | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "invalid_json" };
  const raw = body as Record<string, unknown>;

  const slugSource = typeof raw.slug === "string" ? raw.slug : "";
  const slug = normalizeSlug(slugSource);
  if (!slug || slug.length < 3) return { ok: false, error: "invalid_slug" };

  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  if (!title || title.length > 200) return { ok: false, error: "invalid_title" };

  const description = typeof raw.description === "string" ? raw.description.trim() : "";
  if (!description || description.length > 500) return { ok: false, error: "invalid_description" };

  const bodyMarkdown = typeof raw.bodyMarkdown === "string" ? raw.bodyMarkdown : "";
  if (!bodyMarkdown.trim()) return { ok: false, error: "invalid_body" };
  if (bodyMarkdown.length > BLOG_BODY_MAX_CHARS) return { ok: false, error: "body_too_large" };

  const locale =
    typeof raw.locale === "string" && /^[a-z]{2}(-[A-Z]{2})?$/.test(raw.locale.trim())
      ? raw.locale.trim()
      : "en";

  const status: BlogStatus =
    raw.status === "draft" || raw.status === "published" ? raw.status : "published";

  const seoTitle =
    typeof raw.seoTitle === "string" ? raw.seoTitle.trim().slice(0, 200) || null : null;
  const primaryKeyword =
    typeof raw.primaryKeyword === "string"
      ? raw.primaryKeyword.trim().slice(0, 120) || null
      : null;

  return {
    ok: true,
    value: {
      slug,
      locale,
      title,
      seoTitle,
      description,
      bodyMarkdown: sanitizeMarkdownSource(bodyMarkdown),
      tags: normalizeTags(raw.tags),
      primaryKeyword,
      status,
    },
  };
}

export async function upsertBlogPost(input: BlogPublishInput): Promise<{
  post: BlogPost;
  created: boolean;
}> {
  const existing = await db
    .select()
    .from(blogPosts)
    .where(eq(blogPosts.slug, input.slug))
    .limit(1);

  const now = new Date();
  const publishedAt =
    input.status === "published"
      ? existing[0]?.publishedAt ?? now
      : existing[0]?.status === "published" && input.status === "draft"
        ? null
        : existing[0]?.publishedAt ?? null;

  if (existing[0]) {
    const updated = await db
      .update(blogPosts)
      .set({
        locale: input.locale ?? "en",
        title: input.title,
        seoTitle: input.seoTitle ?? null,
        description: input.description,
        bodyMarkdown: input.bodyMarkdown,
        tags: input.tags ?? [],
        primaryKeyword: input.primaryKeyword ?? null,
        status: input.status ?? "published",
        publishedAt,
        updatedAt: now,
      })
      .where(eq(blogPosts.slug, input.slug))
      .returning();
    return { post: updated[0]!, created: false };
  }

  const inserted = await db
    .insert(blogPosts)
    .values({
      slug: input.slug,
      locale: input.locale ?? "en",
      title: input.title,
      seoTitle: input.seoTitle ?? null,
      description: input.description,
      bodyMarkdown: input.bodyMarkdown,
      tags: input.tags ?? [],
      primaryKeyword: input.primaryKeyword ?? null,
      status: input.status ?? "published",
      publishedAt: input.status === "draft" ? null : now,
      updatedAt: now,
      createdAt: now,
    })
    .returning();
  return { post: inserted[0]!, created: true };
}

export async function getPublishedBlogPost(slug: string, locale = "en"): Promise<BlogPost | null> {
  const rows = await db
    .select()
    .from(blogPosts)
    .where(
      and(
        eq(blogPosts.slug, slug),
        eq(blogPosts.status, "published"),
        eq(blogPosts.locale, locale),
      ),
    )
    .limit(1);
  return rows[0] ?? null;
}

export async function listPublishedBlogPosts(opts: {
  locale?: string;
  page?: number;
  pageSize?: number;
}): Promise<{ posts: BlogPost[]; total: number; page: number; pageSize: number }> {
  const locale = opts.locale ?? "en";
  const pageSize = Math.min(Math.max(opts.pageSize ?? BLOG_PAGE_SIZE, 1), 50);
  const page = Math.max(opts.page ?? 1, 1);
  const offset = (page - 1) * pageSize;

  const where = and(eq(blogPosts.status, "published"), eq(blogPosts.locale, locale));

  const countRows = await db
    .select({ count: sql<number>`count(*)` })
    .from(blogPosts)
    .where(where);
  const total = Number(countRows[0]?.count ?? 0);

  const posts = await db
    .select()
    .from(blogPosts)
    .where(where)
    .orderBy(desc(blogPosts.publishedAt), desc(blogPosts.updatedAt))
    .limit(pageSize)
    .offset(offset);

  return { posts, total, page, pageSize };
}

export async function listPublishedBlogUrls(): Promise<
  { slug: string; locale: string; updatedAt: Date; publishedAt: Date | null }[]
> {
  return db
    .select({
      slug: blogPosts.slug,
      locale: blogPosts.locale,
      updatedAt: blogPosts.updatedAt,
      publishedAt: blogPosts.publishedAt,
    })
    .from(blogPosts)
    .where(eq(blogPosts.status, "published"))
    .orderBy(desc(blogPosts.publishedAt));
}

export async function listExistingSlugs(): Promise<string[]> {
  const rows = await db.select({ slug: blogPosts.slug }).from(blogPosts);
  return rows.map((r) => r.slug);
}
