import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { upsertMock, pingMock } = vi.hoisted(() => ({
  upsertMock: vi.fn(),
  pingMock: vi.fn(),
}));

vi.mock("@/services/blog", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/services/blog")>();
  return {
    ...actual,
    upsertBlogPost: upsertMock,
  };
});

vi.mock("@/lib/blog-indexnow", () => ({
  pingBlogIndexNow: pingMock,
}));

vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext: () => ({
    env: { BLOG_PUBLISH_TOKEN: "test-blog-token-32chars-long!!" },
  }),
}));

import { POST } from "@/app/api/v1/blog/posts/route";
import { BLOG_GOOGLEBOT_NOINDEX, BLOG_PAGE_ROBOTS, isBlogPath } from "@/lib/blog-robots";
import {
  markdownWordCount,
  renderBlogInline,
  renderBlogMarkdown,
  sanitizeMarkdownSource,
  splitBlogArticle,
} from "@/lib/blog-markdown";
import { validateBlogPublishInput } from "@/services/blog";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";

const read = (path: string) =>
  readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), "utf8");

afterEach(() => {
  vi.unstubAllEnvs();
  upsertMock.mockReset();
  pingMock.mockReset();
});

describe("blog robots policy", () => {
  it("marks googlebot noindex while keeping general index,follow", () => {
    expect(BLOG_PAGE_ROBOTS).toMatchObject({
      index: true,
      follow: true,
      googleBot: { index: false, follow: true },
    });
    expect(BLOG_GOOGLEBOT_NOINDEX).toBe("googlebot: noindex, follow");
  });

  it("detects blog paths with and without locale prefix", () => {
    expect(isBlogPath("/blog")).toBe(true);
    expect(isBlogPath("/blog/sora-2-free")).toBe(true);
    expect(isBlogPath("/zh/blog/foo")).toBe(true);
    expect(isBlogPath("/pricing")).toBe(false);
    expect(isBlogPath("/blogging")).toBe(false);
  });

  it("sets X-Robots-Tag for blog in middleware", () => {
    expect(read("src/middleware.ts")).toContain("BLOG_GOOGLEBOT_NOINDEX");
    expect(read("src/middleware.ts")).toContain("isBlogPath");
  });

  it("keeps /blog crawlable in robots.txt and does not list blog-sitemap globally", () => {
    vi.stubEnv("NEXT_PUBLIC_NOINDEX", "false");
    const result = robots();
    const rules = Array.isArray(result.rules) ? result.rules : [result.rules];
    for (const rule of rules) {
      const disallow = rule?.disallow;
      const list = Array.isArray(disallow) ? disallow : disallow ? [disallow] : [];
      expect(list.some((p) => String(p).includes("/blog"))).toBe(false);
    }
    expect(result.sitemap).toEqual([
      "http://localhost:3000/sitemap.xml",
      "http://localhost:3000/sitemap-creations.xml",
    ]);
    expect(JSON.stringify(result.sitemap)).not.toContain("blog-sitemap");
  });

  it("does not put /blog into the main sitemap source", () => {
    expect(read("src/app/sitemap.ts")).not.toContain("/blog");
    expect(read("src/app/blog-sitemaps/[file]/route.ts")).toContain("listPublishedBlogUrls");
  });
});

describe("blog markdown sanitize", () => {
  it("strips raw HTML and scripts before render", () => {
    const dirty = `# Title\n\nHello <script>alert(1)</script> world\n\n<img src=x onerror=alert(1)>`;
    expect(sanitizeMarkdownSource(dirty)).not.toContain("<script");
    expect(sanitizeMarkdownSource(dirty)).not.toContain("<img");
    const html = renderBlogMarkdown(dirty);
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<img");
    expect(html).toContain("<h1>");
  });

  it("renders tables and blockquotes, escaping cell content", () => {
    const md = "| Model | Credits |\n| --- | ---: |\n| [Veo](https://aivd.ai/models/veo-3-1) | 175 |\n| <b>x</b> | 30 |\n\n> Note **this**";
    const html = renderBlogMarkdown(md);
    expect(html).toContain('<div class="blog-table"><table>');
    expect(html).toContain('<th style="text-align:right">Credits</th>');
    expect(html).toContain('<a href="https://aivd.ai/models/veo-3-1"');
    expect(html).not.toContain("<b>");
    expect(html).toContain("<blockquote><p>Note <strong>this</strong></p></blockquote>");
  });

  it("splits title, lead and FAQ out of the article body", () => {
    const md = "# Title\n\n**Short answer:** yes,\nreally.\n\n## Body\n\nText.\n\n## FAQ\n\n### Q one?\nA [link](/pricing).\n\n### Q two?\nB.\n\n## After\n\nMore.";
    const parts = splitBlogArticle(md);
    expect(parts.lead).toBe("**Short answer:** yes, really.");
    expect(parts.body.startsWith("## Body")).toBe(true);
    expect(parts.body).not.toContain("# Title");
    expect(parts.body).not.toContain("Q one");
    expect(parts.body).toContain("## After");
    expect(parts.faqs).toEqual([
      { q: "Q one?", a: "A [link](/pricing)." },
      { q: "Q two?", a: "B." },
    ]);
    expect(renderBlogInline(parts.lead)).toBe("<strong>Short answer:</strong> yes, really.");
  });

  it("counts words after stripping markup", () => {
    expect(markdownWordCount("one two three")).toBe(3);
  });
});

describe("blog publish API auth and idempotency", () => {
  beforeEach(() => {
    upsertMock.mockResolvedValue({
      created: true,
      post: {
        slug: "sora-2-free",
        locale: "en",
        title: "Sora 2 Free",
        status: "published",
        publishedAt: new Date("2026-12-05T00:00:00Z"),
        updatedAt: new Date("2026-12-05T00:00:00Z"),
      },
    });
    pingMock.mockResolvedValue({ ok: true, detail: "ok" });
  });

  it("rejects missing or wrong bearer tokens", async () => {
    const noAuth = await POST(
      new Request("http://localhost/api/v1/blog/posts", {
        method: "POST",
        body: JSON.stringify({ slug: "x", title: "t", description: "d", bodyMarkdown: "body" }),
      }) as never,
    );
    expect(noAuth.status).toBe(401);

    const bad = await POST(
      new Request("http://localhost/api/v1/blog/posts", {
        method: "POST",
        headers: { authorization: "Bearer wrong-token" },
        body: JSON.stringify({
          slug: "sora-2-free",
          title: "Sora 2 Free",
          description: "desc",
          bodyMarkdown: "body text here",
        }),
      }) as never,
    );
    expect(bad.status).toBe(401);
  });

  it("accepts a valid token and upserts by slug (idempotent)", async () => {
    const payload = {
      slug: "Sora 2 Free!",
      title: "Sora 2 Free",
      description: "What free access really means after Sora 2 left.",
      bodyMarkdown: "# Sora 2 Free\n\nAnswer first paragraph.\n\n## More\n\nDetails.",
      tags: ["sora"],
      primaryKeyword: "sora 2 free",
      status: "published",
    };

    const first = await POST(
      new Request("http://localhost/api/v1/blog/posts", {
        method: "POST",
        headers: {
          authorization: "Bearer test-blog-token-32chars-long!!",
          "content-type": "application/json",
        },
        body: JSON.stringify(payload),
      }) as never,
    );
    expect(first.status).toBe(200);
    const firstJson = (await first.json()) as { created: boolean; post: { slug: string } };
    expect(firstJson.post.slug).toBe("sora-2-free");
    expect(upsertMock).toHaveBeenCalledTimes(1);
    expect(pingMock).toHaveBeenCalled();

    upsertMock.mockResolvedValueOnce({
      created: false,
      post: {
        slug: "sora-2-free",
        locale: "en",
        title: "Sora 2 Free",
        status: "published",
        publishedAt: new Date("2026-12-05T00:00:00Z"),
        updatedAt: new Date("2026-12-05T01:00:00Z"),
      },
    });

    const second = await POST(
      new Request("http://localhost/api/v1/blog/posts", {
        method: "POST",
        headers: {
          authorization: "Bearer test-blog-token-32chars-long!!",
          "content-type": "application/json",
        },
        body: JSON.stringify(payload),
      }) as never,
    );
    expect(second.status).toBe(200);
    const secondJson = (await second.json()) as { created: boolean };
    expect(secondJson.created).toBe(false);
    expect(upsertMock).toHaveBeenCalledTimes(2);
  });

  it("validates required fields", () => {
    expect(validateBlogPublishInput({}).ok).toBe(false);
    expect(
      validateBlogPublishInput({
        slug: "ok-slug",
        title: "Title",
        description: "Desc",
        bodyMarkdown: "Hello",
      }).ok,
    ).toBe(true);
  });
});

describe("main sitemap stays free of blog routes", () => {
  it("returns no /blog entries from sitemap()", () => {
    vi.stubEnv("NEXT_PUBLIC_NOINDEX", "false");
    const entries = sitemap();
    expect(entries.every((e) => !String(e.url).includes("/blog"))).toBe(true);
  });
});
