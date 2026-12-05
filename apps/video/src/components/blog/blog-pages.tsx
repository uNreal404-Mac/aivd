import Link from "next/link";

import type { BlogPost } from "@/db";
import { BLOG_CATEGORIES, type BlogCategory } from "@/lib/blog-categories";
import { renderBlogInline, renderBlogMarkdown, splitBlogArticle } from "@/lib/blog-markdown";
import { localizedHref } from "@/lib/locale-path";
import type { BlogPostSummary } from "@/services/blog";
import "@/styles/legal-tokens.css";
import "../help/help.css";
import "./blog.css";

/** First, last, the neighbours and every power-of-ten step, so any page is a few clicks away. */
export function pagerPages(page: number, totalPages: number): number[] {
  const wanted = [1, totalPages];
  for (let step = 1; step < totalPages; step *= 10) wanted.push(page - step, page + step);
  wanted.push(page, page - 2, page + 2);
  return [...new Set(wanted.filter((p) => p >= 1 && p <= totalPages))].sort((a, b) => a - b);
}

function CategoryLinks({ lang, current }: { lang: string; current?: string }) {
  const zh = lang === "zh";
  const groups = [
    { kind: "model", label: zh ? "按模型" : "By model" },
    { kind: "use-case", label: zh ? "按场景" : "By use case" },
  ] as const;
  return (
    <aside className="help-more">
      {groups.map((group) => (
        <div key={group.kind}>
          <h2>{group.label}</h2>
          <p className="blog-categories">
            {BLOG_CATEGORIES.filter((c) => c.kind === group.kind).map((c) => (
              <Link key={c.slug} href={localizedHref(lang, `/blog/category/${c.slug}`)} aria-current={c.slug === current ? "page" : undefined}>
                {zh ? c.name.zh : c.name.en}
              </Link>
            ))}
          </p>
        </div>
      ))}
    </aside>
  );
}

export function BlogIndexView({
  posts,
  page,
  pageSize,
  total,
  lang,
  category,
}: {
  posts: BlogPostSummary[];
  page: number;
  pageSize: number;
  total: number;
  lang: string;
  category?: BlogCategory;
}) {
  const zh = lang === "zh";
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const base = category ? `/blog/category/${category.slug}` : "/blog";
  const href = (p: number) => localizedHref(lang, p === 1 ? base : `${base}?page=${p}`);
  const name = category ? (zh ? category.name.zh : category.name.en) : null;
  return (
    <div className="help blog">
      <div className="help-inner">
        {category ? (
          <nav className="help-crumbs" aria-label={zh ? "面包屑" : "Breadcrumb"}>
            <Link href={localizedHref(lang, "/blog")}>{zh ? "博客" : "Blog"}</Link>
          </nav>
        ) : null}
        <h1 className="help-title">{name ? (zh ? `${name} 相关文章` : `${name} articles`) : zh ? "博客" : "Blog"}</h1>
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
            {page > 1 ? <Link href={href(page - 1)}>{zh ? "上一页" : "Previous"}</Link> : <span />}
            <span className="blog-pager-pages">
              {pagerPages(page, totalPages).map((p) =>
                p === page ? (
                  <span key={p} aria-current="page">{p}</span>
                ) : (
                  <Link key={p} href={href(p)}>{p}</Link>
                ),
              )}
            </span>
            {page < totalPages ? <Link href={href(page + 1)}>{zh ? "下一页" : "Next"}</Link> : <span />}
          </nav>
        ) : null}
        <CategoryLinks lang={lang} current={category?.slug} />
      </div>
    </div>
  );
}

export function BlogArticleView({
  post,
  lang,
  related = [],
}: {
  post: BlogPost;
  lang: string;
  related?: BlogPostSummary[];
}) {
  const zh = lang === "zh";
  const categories = BLOG_CATEGORIES.filter((c) => post.tags?.includes(c.tag));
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

        {related.length > 0 ? (
          <aside className="help-more">
            <h2>{zh ? "相关文章" : "Related articles"}</h2>
            <ul>
              {related.map((item) => (
                <li key={item.slug}>
                  <Link href={localizedHref(lang, `/blog/${item.slug}`)}>{item.title}</Link>
                </li>
              ))}
            </ul>
          </aside>
        ) : null}

        <aside className="help-more">
          <h2>{zh ? "相关页面" : "Related pages"}</h2>
          <ul>
            {categories.map((c) => (
              <li key={c.slug}>
                {c.kind === "model" ? (
                  <>
                    <Link href={localizedHref(lang, `/models/${c.key}`)}>{c.name.en}</Link>
                    {" · "}
                  </>
                ) : null}
                <Link href={localizedHref(lang, `/blog/category/${c.slug}`)}>
                  {zh ? `${c.name.zh} 相关文章` : `${c.name.en} articles`}
                </Link>
              </li>
            ))}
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
