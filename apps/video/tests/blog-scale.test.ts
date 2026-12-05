import { describe, expect, it, vi } from "vitest";

import { GET as sitemapFile } from "@/app/blog-sitemaps/[file]/route";
import { GET as sitemapIndex } from "@/app/blog-sitemap.xml/route";
import { pagerPages } from "@/components/blog/blog-pages";
import { BLOG_CATEGORIES, findBlogCategory } from "@/lib/blog-categories";
import { listPublishedBlogPosts, listRelatedBlogPosts, upsertBlogPost, getPublishedBlogPost } from "@/services/blog";

const publish = (n: number, tags: string[]) =>
  upsertBlogPost({ slug: `scale-post-${n}`, title: `Post ${n}`, description: `About ${n}`, bodyMarkdown: "body", tags, status: "published" });

const file = (name: string) => sitemapFile(new Request("https://aivd.ai"), { params: Promise.resolve({ file: name }) });

describe("blog at scale", () => {
  it("filters categories by exact tag and links 3-5 related posts", async () => {
    vi.stubEnv("NEXT_PUBLIC_NOINDEX", "false");
    for (let n = 1; n <= 8; n += 1) await publish(n, n % 2 ? ["model:kling-4-0"] : ["model:kling-4-0-flash"]);

    const kling = await listPublishedBlogPosts({ tag: "model:kling-4-0" });
    expect(kling.total).toBe(4);
    expect(kling.posts.every((p) => Number(p.slug.split("-").pop()) % 2 === 1)).toBe(true);

    // Oldest, middle and newest all get a full set that never includes themselves.
    for (const n of [1, 4, 8]) {
      const post = (await getPublishedBlogPost(`scale-post-${n}`))!;
      const related = await listRelatedBlogPosts(post);
      expect(related.length).toBe(5);
      expect(new Set(related.map((r) => r.slug)).size).toBe(5);
      expect(related.some((r) => r.slug === post.slug)).toBe(false);
    }

    const index = await (await sitemapIndex()).text();
    expect(index).toContain("<sitemapindex");
    expect(index).toContain("/blog-sitemaps/1.xml</loc>");
    expect(index).not.toContain("/blog-sitemaps/2.xml");
    expect(await (await file("1.xml")).text()).toContain("/blog/scale-post-8</loc>");
    expect((await file("2.xml")).status).toBe(404);
    expect((await file("0.xml")).status).toBe(404);
    vi.unstubAllEnvs();
  });

  it("has one category per live model and use case", () => {
    expect(new Set(BLOG_CATEGORIES.map((c) => c.slug)).size).toBe(BLOG_CATEGORIES.length);
    expect(findBlogCategory("model-veo-3-1")?.tag).toBe("model:veo-3-1");
    expect(findBlogCategory("use-case-product-ads")?.tag).toBe("use-case:product-ads");
  });

  it("keeps every list page within a few clicks", () => {
    expect(pagerPages(1, 500)).toEqual(expect.arrayContaining([1, 2, 11, 101, 500]));
    expect(pagerPages(1, 1)).toEqual([1]);
  });
});
