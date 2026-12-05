import Link from "next/link";

import type { BlogPost } from "@/db";
import { renderBlogInline, renderBlogMarkdown, splitBlogArticle } from "@/lib/blog-markdown";
import { localizedHref } from "@/lib/locale-path";
import "@/styles/legal-tokens.css";
import "../help/help.css";
import "./blog.css";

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
  const { lead, body, faqs } = splitBlogArticle(post.bodyMarkdown);
  const html = renderBlogMarkdown(body);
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
        {lead ? (
          // Sanitized inline markdown only.
          <p className="help-answer" dangerouslySetInnerHTML={{ __html: renderBlogInline(lead) }} />
        ) : null}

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
                <div dangerouslySetInnerHTML={{ __html: renderBlogMarkdown(faq.a) }} />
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
