import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Lock } from "lucide-react";

import { CreationShareActions } from "@/components/creation/creation-share-actions";
import "@/components/creation/creation-page.css";
import { i18n, type Locale } from "@/config/i18n-config";
import { siteConfig } from "@/config/site";
import { ApiError } from "@/lib/api/error";
import { getCurrentUser } from "@/lib/auth";
import type { GalleryItem } from "@/lib/gallery";
import { isNoIndexEnvironment } from "@/lib/indexing";
import { localizedHref } from "@/lib/locale-path";
import { ensureReferralCode } from "@/lib/growth/referral";
import {
  creationDescription,
  creationMediaPath,
  creationPath,
  creationRobots,
  creationTitle,
  creationVideoObject,
  isCreationId,
  withShareRef,
} from "@/lib/public-creation";
import { getLocaleUrl, openGraphLocale } from "@/lib/seo";
import { breadcrumbList, jsonLd } from "@/lib/structured-data";
import { galleryService } from "@/services/gallery";

type Props = { params: Promise<{ locale: Locale; id: string }> };

/**
 * One public work, or null. Only works their author published to the gallery
 * are found (getPublic filters on visibility), so private creations 404.
 */
const loadCreation = cache(async (id: string): Promise<GalleryItem | null> => {
  if (!isCreationId(id)) return null;
  try {
    return await galleryService.getPublic(id);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
});

/** UGC is in one language, so every locale's page points at the default-locale URL. */
function canonicalUrl(id: string): string {
  return getLocaleUrl(creationPath(id), i18n.defaultLocale);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id } = await params;
  const item = await loadCreation(id);
  if (!item) return { robots: { index: false, follow: false } };
  const zh = locale === "zh";
  const title = creationTitle(item);
  const description = creationDescription(item, zh);
  const canonical = canonicalUrl(id);
  const poster = `${siteConfig.url}${creationMediaPath(id, "poster")}`;
  const isVideo = item.mediaType !== "image";
  return {
    title,
    description,
    robots: creationRobots(Boolean(item.featured), isNoIndexEnvironment()),
    alternates: { canonical },
    openGraph: {
      ...openGraphLocale(locale),
      type: isVideo ? "video.other" : "website",
      title,
      description,
      url: canonical,
      siteName: siteConfig.name,
      images: [{ url: poster, alt: item.title }],
      ...(isVideo ? { videos: [{ url: `${siteConfig.url}${creationMediaPath(id, "video")}`, type: "video/mp4" }] } : {}),
    },
    twitter: { card: "summary_large_image", title, description, images: [poster] },
  };
}

export default async function CreationPage({ params }: Props) {
  const { locale, id } = await params;
  const item = await loadCreation(id);
  if (!item) notFound();

  const zh = locale === "zh";
  const isVideo = item.mediaType !== "image";
  const path = creationPath(id);
  const user = await getCurrentUser().catch(() => null);
  // Persist the share ref as referral_code so invitees who land with ?ref= can be attributed.
  const ref = user ? await ensureReferralCode(user.id).catch(() => null) : null;
  const shareUrl = withShareRef(getLocaleUrl(path, locale), ref);

  const crumbs = [
    { name: zh ? "首页" : "Home", path: "/" },
    { name: zh ? "作品广场" : "Gallery", path: "/gallery" },
    { name: item.title, path },
  ];
  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      ...(isVideo ? [creationVideoObject({ item, pageUrl: canonicalUrl(id), zh })] : []),
      breadcrumbList(crumbs, locale),
    ].map(({ "@context": _context, ...node }) => node),
  };

  const facts = [
    item.modelLabel,
    item.duration ? `${item.duration}s` : null,
    item.aspectRatio,
    item.resolution,
  ].filter((fact): fact is string => Boolean(fact));

  return (
    <div className="cv-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(graph) }} />
      <nav className="cv-crumbs" aria-label={zh ? "面包屑" : "Breadcrumb"}>
        <Link href={localizedHref(locale, "/")}>{crumbs[0].name}</Link>
        <span aria-hidden="true">/</span>
        <Link href={localizedHref(locale, "/gallery")}>{crumbs[1].name}</Link>
      </nav>

      <div className="cv-grid">
        <div className="cv-media">
          {isVideo ? (
            <video
              src={creationMediaPath(id, "video")}
              poster={item.thumbnailUrl ? creationMediaPath(id, "poster") : undefined}
              controls
              playsInline
              preload="metadata"
              aria-label={item.title}
            />
          ) : (
            <img src={creationMediaPath(id, "poster")} alt={item.title} />
          )}
        </div>

        <aside className="cv-side">
          <header>
            <h1 className="cv-title">{item.title}</h1>
            <div className="cv-meta">
              <span className="cv-chip">{zh ? "作者" : "By"} {item.authorName}</span>
              {facts.map((fact) => <span key={fact} className="cv-chip">{fact}</span>)}
            </div>
          </header>

          <section className="cv-block" aria-labelledby="cv-prompt-label">
            <p id="cv-prompt-label" className="cv-label">{zh ? "提示词" : "Prompt"}</p>
            {item.publicPrompt ? (
              <p className="cv-prompt">{item.publicPrompt}</p>
            ) : (
              <p className="cv-prompt inline-flex items-center gap-2">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                {zh ? "作者没有公开这条提示词。" : "The author kept this prompt private."}
              </p>
            )}
          </section>

          {item.description ? (
            <section className="cv-block">
              <p className="cv-label">{zh ? "说明" : "About"}</p>
              <p className="cv-prompt">{item.description}</p>
            </section>
          ) : null}

          <CreationShareActions
            uuid={id}
            title={item.title}
            shareUrl={shareUrl}
            downloadHref={isVideo ? `${creationMediaPath(id, "video")}?download=1` : undefined}
            locale={locale}
          />

          <p className="cv-more">
            {zh ? "更多作品见" : "See more in the"}{" "}
            <Link href={localizedHref(locale, "/gallery")}>{zh ? "作品广场" : "community gallery"}</Link>
            {zh ? "，或者看看" : ", or compare"}{" "}
            <Link href={localizedHref(locale, "/pricing")}>{zh ? "价格" : "pricing"}</Link>
            {zh ? "。" : "."}
          </p>
        </aside>
      </div>
    </div>
  );
}
