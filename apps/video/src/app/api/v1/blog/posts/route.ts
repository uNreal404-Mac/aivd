import { timingSafeEqual } from "node:crypto";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { type NextRequest, NextResponse } from "next/server";

import { siteConfig } from "@/config/site";
import { pingBlogIndexNow } from "@/lib/blog-indexnow";
import { createRateLimiter } from "@/lib/rate-limit";
import { upsertBlogPost, validateBlogPublishInput } from "@/services/blog";

export const dynamic = "force-dynamic";

const limiter = createRateLimiter({ limit: 30, windowMs: 60_000 });
const MAX_BYTES = 220_000;

function runtimeEnv(): Record<string, string | undefined> {
  try {
    const cfEnv = getCloudflareContext().env as unknown as Record<string, string | undefined>;
    return { ...process.env, ...cfEnv };
  } catch {
    return { ...process.env };
  }
}

function authorized(request: NextRequest, secret: string | undefined): boolean {
  const trimmed = secret?.trim();
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
  if (!trimmed || !token) return false;
  const expected = Buffer.from(trimmed);
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

function clientKey(request: NextRequest): string {
  return (
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

/**
 * POST /api/v1/blog/posts
 * Create or update a blog post by slug (idempotent). Auth: Bearer BLOG_PUBLISH_TOKEN.
 */
export async function POST(request: NextRequest) {
  const env = runtimeEnv();
  if (!env.BLOG_PUBLISH_TOKEN?.trim()) {
    return NextResponse.json({ error: "not_configured" }, { status: 503 });
  }
  if (!authorized(request, env.BLOG_PUBLISH_TOKEN)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const rate = limiter.check(clientKey(request));
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "rate_limited" },
      { status: 429, headers: { "retry-after": String(rate.retryAfterSeconds) } },
    );
  }

  const contentLength = Number(request.headers.get("content-length") || "0");
  if (contentLength > MAX_BYTES) {
    return NextResponse.json({ error: "body_too_large" }, { status: 413 });
  }

  let json: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_BYTES) {
      return NextResponse.json({ error: "body_too_large" }, { status: 413 });
    }
    json = JSON.parse(text) as unknown;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const parsed = validateBlogPublishInput(json);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const { post, created } = await upsertBlogPost(parsed.value);
    let indexNow: { ok: boolean; detail: string } | null = null;
    // Bulk publishers send `indexNow: false` and submit in batches themselves.
    const wantsPing = (json as { indexNow?: unknown }).indexNow !== false;
    if (post.status === "published" && wantsPing) {
      const url = `${siteConfig.url}/blog/${post.slug}`;
      indexNow = await pingBlogIndexNow(url);
      if (!indexNow.ok) {
        console.warn("[blog/posts] IndexNow ping skipped/failed:", indexNow.detail);
      }
    }
    return NextResponse.json({
      success: true,
      created,
      post: {
        slug: post.slug,
        locale: post.locale,
        title: post.title,
        status: post.status,
        publishedAt: post.publishedAt?.toISOString() ?? null,
        updatedAt: post.updatedAt.toISOString(),
      },
      indexNow,
    });
  } catch (error) {
    console.error("[blog/posts] upsert failed:", error);
    return NextResponse.json({ error: "publish_failed" }, { status: 500 });
  }
}
