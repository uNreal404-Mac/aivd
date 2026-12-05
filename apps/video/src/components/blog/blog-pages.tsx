import Link from "next/link";

import type { BlogPost } from "@/db";
import { renderBlogMarkdown } from "@/lib/blog-markdown";
import { localizedHref } from "@/lib/locale-path";
import "@/styles/legal-tokens.css";
import "../help/help.css";
import "./blog.css";

function extractFaqs(markdown: string): { q: string; a: string }[] {
  const faqs: { q: string; a: string }[] = [];
  const faqSection = /##\s+FAQ\s*\n([\s\S]*?)(?=\n##\s+|$)/i.exec(markdown);
  if (!faqSection) return faqs;
  const block = faqSection[1] ?? "";
  const parts = block.split(/\n###\s+/).slice(1);
  for (const part of parts) {
    const lines = part.trim().split("\n");
    const q = lines[0]?.trim();
    const a = lines.slice(1).join("\n").trim();
    if (q && a) faqs.push({ q, a });
  }
  return faqs;
}

function leadParagraph(markdown: string): string {
  const lines = markdown.split("\n").map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    if (line.startsWith("#")) continue;
    if (line.startsWith("```")) continue;
    return line.replace(/^>\s*/, "").slice(0, 400);
  }
  return "";
}

export function BlogIndexView({
  posts,
  page,
  pageSize,
  total,
  lang,
}: {
  posts: BlogPost[];
  page: number;
  pageSize: number;
  total: number;
  lang: string;
}) {
  const zh = lang === "zh";
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="help blog">
      <div className="help-inner">
        <h1 className="help-title">{zh ? "博客" : "Blog"}</h1>
        <p className="help-updated">
          {zh
            ? "实用指南：模型、价格与 AI 视频工作流。"
            : "Practical guides on AI video models, pricing, and workflows."}
        </p>
        {posts.length === 0 ? (
          <p className="help-answer">
            {zh ? "暂无文章。" : "No published articles yet."}
          </p>
        ) : (
          <ul className="help-list">
            {posts.map((post) => (
              <li key={post.slug}>
                <Link href={localizedHref(lang, `/blog/${post.slug}`)}>{post.title}</Link>
                <p>{post.description}</p>
              </li>
            ))}
          </ul>
        )}
        {totalPages > 1 ? (
          <nav className="blog-pager" aria-label={zh ? "分页" : "Pagination"}>
            {page > 1 ? (
              <Link href={localizedHref(lang, page === 2 ? "/blog" : `/blog?page=${page - 1}`)}>
                {zh ? "上一页" : "Previous"}
              </Link>
            ) : (
              <span />
            )}
            <span>
              {page} / {totalPages}
            </span>
            {page < totalPages ? (
              <Link href={localizedHref(lang, `/blog?page=${page + 1}`)}>
                {zh ? "下一页" : "Next"}
              </Link>
            ) : (
              <span />
            )}
          </nav>
        ) : null}
      </div>
    </div>
  );
}

export function BlogArticleView({ post, lang }: { post: BlogPost; lang: string }) {
  const zh = lang === "zh";
  const lead = leadParagraph(post.bodyMarkdown);
  const faqs = extractFaqs(post.bodyMarkdown);
  const html = renderBlogMarkdown(post.bodyMarkdown);
  const updated = (post.publishedAt ?? post.updatedAt).toISOString().slice(0, 10);

  return (
    <div className="help blog">
      <article className="help-inner">
        <nav className="help-crumbs" aria-label={zh ? "面包屑" : "Breadcrumb"}>
          <Link href={localizedHref(lang, "/")}>{zh ? "首页" : "Home"}</Link>
          <span aria-hidden="true">/</span>
          <Link href={localizedHref(lang, "/blog")}>{zh ? "博客" : "Blog"}</Link>
        </nav>
        <h1 className="help-title">{post.title}</h1>
        <p className="help-updated">
          {zh ? "发布于：" : "Published: "}
          <time dateTime={updated}>{updated}</time>
        </p>
        {lead ? <p className="help-answer">{lead}</p> : null}

        <div
          className="blog-body"
          // Sanitized markdown only — raw HTML stripped in renderBlogMarkdown.
          dangerouslySetInnerHTML={{ __html: html }}
        />

        {faqs.length > 0 ? (
          <section className="help-section blog-faq">
            <h2>{zh ? "常见问题" : "FAQ"}</h2>
            {faqs.map((faq) => (
              <div key={faq.q} className="blog-faq-item">
                <h3>{faq.q}</h3>
                <p>{faq.a}</p>
              </div>
            ))}
          </section>
        ) : null}

        <aside className="help-more">
          <h2>{zh ? "相关页面" : "Related pages"}</h2>
          <ul>
            <li>
              <Link href={localizedHref(lang, "/models")}>
                {zh ? "全部模型" : "All models"}
              </Link>
            </li>
            <li>
              <Link href={localizedHref(lang, "/pricing")}>
                {zh ? "价格" : "Pricing"}
              </Link>
            </li>
            <li>
              <Link href={localizedHref(lang, "/text-to-video")}>
                {zh ? "文字生成视频" : "Text to video"}
              </Link>
            </li>
            <li>
              <Link href={localizedHref(lang, "/image-to-video")}>
                {zh ? "图生视频" : "Image to video"}
              </Link>
            </li>
          </ul>
          <p className="blog-cta">
            <Link href={localizedHref(lang, "/text-to-video")} className="blog-cta-link">
              {zh ? "打开 AI 视频生成器" : "Open the AI video generator"}
            </Link>
          </p>
        </aside>
      </article>
    </div>
  );
}
