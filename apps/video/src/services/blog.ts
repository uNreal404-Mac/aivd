import { and, asc, desc, eq, gt, like, lt, ne, sql } from "drizzle-orm";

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

export const BLOG_SITEMAP_PAGE_SIZE = 5_000;
export const BLOG_RELATED_COUNT = 5;

/** Tags are stored as a JSON array, so a quoted match is an exact tag. */
const hasTag = (tag: string) => like(blogPosts.tags, `%"${tag.replace(/["%_]/g, "")}"%`);

/** What a list needs: bodies are left in the database. */
const SUMMARY = {
  id: blogPosts.id,
  slug: blogPosts.slug,
  title: blogPosts.title,
  description: blogPosts.description,
};

export type BlogPostSummary = Pick<BlogPost, "id" | "slug" | "title" | "description">;

export async function listPublishedBlogPosts(opts: {
  locale?: string;
  page?: number;
  pageSize?: number;
  tag?: string;
}): Promise<{ posts: BlogPostSummary[]; total: number; page: number; pageSize: number }> {
  const locale = opts.locale ?? "en";
  const pageSize = Math.min(Math.max(opts.pageSize ?? BLOG_PAGE_SIZE, 1), 50);
  const page = Math.max(opts.page ?? 1, 1);
  const offset = (page - 1) * pageSize;

  const where = and(
    eq(blogPosts.status, "published"),
    eq(blogPosts.locale, locale),
    opts.tag ? hasTag(opts.tag) : undefined,
  );

  const countRows = await db
    .select({ count: sql<number>`count(*)` })
    .from(blogPosts)
    .where(where);
  const total = Number(countRows[0]?.count ?? 0);

  const posts = await db
    .select(SUMMARY)
    .from(blogPosts)
    .where(where)
    .orderBy(desc(blogPosts.publishedAt), desc(blogPosts.id))
    .limit(pageSize)
    .offset(offset);

  return { posts, total, page, pageSize };
}

/**
 * 3–5 related posts: neighbours by id within the post's first tags, so every
 * post is linked from the ones around it and not only the newest ones are.
 * Topped up with neighbours from the whole blog.
 */
export async function listRelatedBlogPosts(
  post: Pick<BlogPost, "id" | "tags" | "locale">,
): Promise<BlogPostSummary[]> {
  const found = new Map<number, BlogPostSummary>();
  const base = and(
    eq(blogPosts.status, "published"),
    eq(blogPosts.locale, post.locale),
    ne(blogPosts.id, post.id),
  );
  const tags = (post.tags ?? []).filter((t) => t.startsWith("model:") || t.startsWith("use-case:"));

  for (const tag of [...tags.slice(0, 2), null]) {
    if (found.size >= BLOG_RELATED_COUNT) break;
    const scope = and(base, tag ? hasTag(tag) : undefined);
    const older = await db
      .select(SUMMARY)
      .from(blogPosts)
      .where(and(scope, lt(blogPosts.id, post.id)))
      .orderBy(desc(blogPosts.id))
      .limit(3);
    const newer = await db
      .select(SUMMARY)
      .from(blogPosts)
      .where(and(scope, gt(blogPosts.id, post.id)))
      .orderBy(asc(blogPosts.id))
      .limit(BLOG_RELATED_COUNT);
    for (const row of [...newer.slice(0, 2), ...older, ...newer.slice(2)]) {
      if (found.size < BLOG_RELATED_COUNT) found.set(row.id, row);
    }
  }
  return [...found.values()];
}

export async function countPublishedBlogPosts(): Promise<number> {
  const rows = await db
    .select({ count: sql<number>`count(*)` })
    .from(blogPosts)
    .where(eq(blogPosts.status, "published"));
  return Number(rows[0]?.count ?? 0);
}

/** One sitemap file's worth, oldest first so earlier files stay stable. */
export async function listPublishedBlogUrls(
  page = 1,
): Promise<{ slug: string; locale: string; updatedAt: Date; publishedAt: Date | null }[]> {
  return db
    .select({
      slug: blogPosts.slug,
      locale: blogPosts.locale,
      updatedAt: blogPosts.updatedAt,
      publishedAt: blogPosts.publishedAt,
    })
    .from(blogPosts)
    .where(eq(blogPosts.status, "published"))
    .orderBy(asc(blogPosts.id))
    .limit(BLOG_SITEMAP_PAGE_SIZE)
    .offset((page - 1) * BLOG_SITEMAP_PAGE_SIZE);
}

export async function listExistingSlugs(): Promise<string[]> {
  const rows = await db.select({ slug: blogPosts.slug }).from(blogPosts);
  return rows.map((r) => r.slug);
}
