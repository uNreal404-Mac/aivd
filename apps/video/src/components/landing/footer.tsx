"use client";

import { useTranslations, useLocale } from "next-intl";

import { Globe } from "lucide-react";

import Link from "next/link";

import { LocaleLink, useLocalePathname } from "@/i18n/navigation";
import { localizedHref } from "@/lib/locale-path";
import { featuredBadgesFor } from "@/config/featured-on";
import { DIRECTORY_BADGE_FOOTER_HTML } from "@/config/directory-badge-embeds";
import "./footer.css";

export function LandingFooter() {
  const t = useTranslations("Footer");
  const locale = useLocale();
  const zh = locale === "zh";
  const currentYear = new Date().getFullYear();
  const pathname = useLocalePathname();
  const featuredBadges = featuredBadgesFor(pathname);
  // Directories that verify a badge on the home page look for their own embed
  // code, so the footer repeats it verbatim there (and only there).
  const showDirectoryEmbeds = pathname === "/" || pathname === "";

  // A site directory, laid out after the reference site's footer: every page a
  // visitor or a crawler should reach, grouped the same way as the nav.
  const columns: { title?: string; groups: { title?: string; links: { title: string; href: string }[] }[] }[] = [
    {
      groups: [
        {
          title: zh ? "创作" : "Create",
          links: [
            // "AI video generator" is the homepage's term, so /video is linked by
            // its own term. The studio (/ai/video) is left out: its canonical is
            // /text-to-video, which is listed next.
            { title: zh ? "AI 视频制作" : "AI Video Maker", href: "/video" },
            { title: zh ? "AI 文生视频" : "AI Text to Video", href: "/text-to-video" },
            { title: zh ? "AI 图生视频" : "AI Image to Video", href: "/image-to-video" },
            { title: zh ? "参考生视频" : "Reference to Video", href: "/reference-to-video" },
            { title: zh ? "AI 视频特效" : "AI Video Effects", href: "/effects" },
            { title: zh ? "AI 图像" : "AI Image", href: "/ai/image" },
            { title: zh ? "AI 图片生成器" : "AI Image Generator", href: "/image" },
            { title: zh ? "AI 配音与语音" : "AI Text to Speech", href: "/audio" },
          ],
        },
      ],
    },
    {
      groups: [
        {
          title: zh ? "视频模型" : "Video models",
          links: [
            { title: zh ? "全部模型总览" : "All AI models", href: "/models" },
            { title: "Veo 3.1", href: "/models/veo-3-1" },
            { title: "Seedance 2.5", href: "/models/seedance-2-5" },
            { title: zh ? "Kling AI / 可灵 4.0" : "Kling AI / Kling 4.0", href: "/models/kling-4-0" },
            { title: "Wan 3.0", href: "/models/wan-3-0" },
            { title: "Wan 2.6", href: "/models/wan-2-6" },
            { title: zh ? "Hailuo AI / 海螺 H3" : "Hailuo AI / MiniMax H3", href: "/models/minimax-h3" },
            { title: zh ? "Vidu AI / Vidu Q4" : "Vidu AI / Vidu Q4", href: "/models/vidu-q4" },
            { title: "Grok Imagine", href: "/models/grok-imagine" },
            { title: "Grok Imagine 1.5", href: "/models/grok-imagine-1-5" },
            { title: "Gemini Omni Flash", href: "/models/gemini-omni-flash-1-2" },
          ],
        },
        {
          title: zh ? "图像模型" : "Image models",
          links: [
            { title: "Nano Banana Pro", href: "/models/nano-banana-pro" },
            { title: "Seedream 5.5", href: "/models/seedream-5-5" },
            { title: "GPT Image 2.6", href: "/models/gpt-image-2-6-sunburst" },
            { title: "Kling Image 4.0", href: "/models/kling-image-4-0" },
            { title: "FLUX 3", href: "/models/flux-3-image" },
          ],
        },
      ],
    },
    {
      groups: [
        {
          title: zh ? "产品" : "Products",
          links: [
            { title: "AGENT", href: "/creative-space" },
            { title: zh ? "画布" : "Canvas", href: "/creative-space/canvas" },
            { title: zh ? "视频模板" : "Video templates", href: "/templates" },
            { title: zh ? "用途与场景" : "Use cases", href: "/use-cases" },
            { title: zh ? "AI 网红视频" : "AI influencer video", href: "/use-cases/ai-influencer" },
            { title: zh ? "创作指南" : "Creation guide", href: "/help/creation-guide" },
          ],
        },
        {
          title: zh ? "音频模型" : "Audio models",
          links: [
            { title: "Eleven v3", href: "/models/eleven-v3" },
            { title: "Eleven Multilingual v2", href: "/models/eleven-multilingual-v2" },
            { title: "Eleven Turbo 2.5", href: "/models/eleven-turbo-2-5" },
            { title: "Gemini 3.8 TTS", href: "/models/gemini-3-8-flash-tts" },
          ],
        },
      ],
    },
    {
      groups: [
        {
          title: zh ? "资源" : "Resources",
          links: [
            { title: zh ? "社区画廊" : "Community gallery", href: "/gallery" },
            { title: zh ? "定价" : "Pricing", href: "/pricing" },
            { title: zh ? "AI 视频成本计算器" : "AI Video Cost Calculator", href: "/video-cost-calculator" },
            { title: zh ? "AI 视频每秒价格" : "AI Video Cost per Second", href: "/pricing/ai-video-cost-per-second" },
            { title: zh ? "AI 视频价格索引" : "AI Video Pricing Index", href: "/ai-video-pricing" },
            { title: zh ? "帮助中心" : "Help center", href: "/help" },
            { title: zh ? "模型使用指南" : "Model guides", href: "/guides" },
          ],
        },
        {
          title: zh ? "对比与替代" : "Compare",
          links: [
            { title: zh ? "模型对比中心" : "All model comparisons", href: "/compare" },
            { title: "Veo 3.1 vs Kling 4.0", href: "/compare/veo-3-1-vs-kling-4-0" },
            { title: "Seedance 2.5 vs Wan 3.0", href: "/compare/seedance-2-5-vs-wan-3-0" },
            { title: "Higgsfield vs Runway", href: "/compare/higgsfield-vs-runway" },
            { title: zh ? "替代方案总览" : "All alternatives", href: "/alternatives" },
            { title: zh ? "Higgsfield 替代" : "Higgsfield Alternative", href: "/alternatives/higgsfield" },
            { title: zh ? "Pollo AI 替代" : "Pollo AI Alternative", href: "/alternatives/pollo-ai" },
            { title: zh ? "Kling AI 替代" : "Kling AI Alternative", href: "/alternatives/kling-ai" },
            { title: zh ? "Runway 替代" : "Runway Alternative", href: "/alternatives/runway" },
            { title: zh ? "Hailuo AI 替代" : "Hailuo AI Alternative", href: "/alternatives/hailuo-ai" },
          ],
        },
      ],
    },
    {
      groups: [
        {
          title: zh ? "关于" : "About",
          links: [
            { title: zh ? "关于 aivd.ai" : "About aivd.ai", href: "/about" },
            { title: zh ? "联系我们" : "Contact", href: "/contact" },
            { title: t("privacy"), href: "/privacy" },
            { title: t("terms"), href: "/terms" },
            { title: zh ? "退款政策" : "Refund Policy", href: "/refund-policy" },
          ],
        },
      ],
    },
  ];

  return (
    <footer className="ft">
      <div className="ft-main">
        <div className="ft-brand">
          <LocaleLink href="/" className="ft-logo">
            <img src="/logo.svg" alt="" className="ft-logo-img" loading="lazy" decoding="async" />
            aivd.ai
          </LocaleLink>
          <p className="ft-tagline">{zh ? <>AI 原生<br />创意工作室</> : <>An AI-native<br />creative studio</>}</p>
        </div>
        {columns.map((column, index) => (
          <div key={index} className="ft-col">
            {column.groups.map((group, groupIndex) => (
              <div key={group.title ?? groupIndex} className="ft-group">
                {group.title ? <p className="ft-group-title">{group.title}</p> : null}
                <ul>
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <LocaleLink href={link.href} className="ft-link">
                        {link.title}
                      </LocaleLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ))}
      </div>
      {featuredBadges.length > 0 && (
        <div className="ft-featured" aria-labelledby="ft-featured-title">
          <p id="ft-featured-title" className="ft-featured-title">Featured on</p>
          <div className="ft-featured-list">
            {featuredBadges.map((badge) => (
              <a key={badge.href} className="ft-featured-link" href={badge.href}>
                <img src={badge.imageSrc} alt={badge.alt} loading="lazy" decoding="async" fetchPriority="low" />
              </a>
            ))}
          </div>
        </div>
      )}
      {showDirectoryEmbeds && (
        <div className="ft-directories" dangerouslySetInnerHTML={{ __html: DIRECTORY_BADGE_FOOTER_HTML }} />
      )}
      <div className="ft-bottom">
        <p>{t("copyright", { year: currentYear })}</p>
        <div className="ft-bottom-links">
          <Link href={localizedHref(zh ? "en" : "zh", pathname)} className="ft-lang" hrefLang={zh ? "en" : "zh"}>
            <Globe aria-hidden="true" />
            {zh ? "English" : "简体中文"}
          </Link>
          <LocaleLink href="/contact">{zh ? "联系我们" : "Contact"}</LocaleLink>
          <LocaleLink href="/refund-policy">{zh ? "退款政策" : "Refunds"}</LocaleLink>
          <LocaleLink href="/terms">{t("terms")}</LocaleLink>
          <LocaleLink href="/privacy">{t("privacy")}</LocaleLink>
        </div>
      </div>
    </footer>
  );
}
