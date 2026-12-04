"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Download, Link2, Loader2, Share2, Sparkles } from "lucide-react";

import { applyTemplate } from "@/components/gallery/use-template";
import { trackClientEvent } from "@/lib/analytics-client";

type Channel = "copy_link" | "native" | "x";

const COPY = {
  en: {
    remix: "Make one with this prompt",
    copy: "Copy link",
    copied: "Link copied",
    share: "Share",
    shareX: "Share on X",
    download: "Download",
    failed: "Could not open the studio. Please try again.",
  },
  zh: {
    remix: "用这个提示词做一个",
    copy: "复制链接",
    copied: "已复制链接",
    share: "分享",
    shareX: "分享到 X",
    download: "下载",
    failed: "没能打开创作页，请再试一次。",
  },
} as const;

export interface CreationShareActionsProps {
  uuid: string;
  title: string;
  /** Absolute page URL, already carrying the viewer's ?ref when signed in. */
  shareUrl: string;
  /** Same-origin download URL; absent for image creations. */
  downloadHref?: string;
  locale: string;
}

/** "Make one" + share + download for a public creation page. */
export function CreationShareActions({ uuid, title, shareUrl, downloadHref, locale }: CreationShareActionsProps) {
  const t = locale === "zh" ? COPY.zh : COPY.en;
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [canNativeShare, setCanNativeShare] = useState(false);

  useEffect(() => {
    setCanNativeShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
  }, []);

  const track = useCallback((channel: Channel) => {
    trackClientEvent("creation_shared", { path: window.location.pathname, source: channel });
  }, []);

  const handleRemix = useCallback(async () => {
    if (pending) return;
    setPending(true);
    setFailed(false);
    const ok = await applyTemplate(uuid, router, locale);
    setPending(false);
    if (!ok) setFailed(true);
  }, [locale, pending, router, uuid]);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
      track("copy_link");
    } catch {
      window.prompt(t.copy, shareUrl);
    }
  }, [shareUrl, t.copy, track]);

  const handleNativeShare = useCallback(async () => {
    try {
      await navigator.share({ title, url: shareUrl });
      track("native");
    } catch {
      /* The visitor closed the share sheet. */
    }
  }, [shareUrl, title, track]);

  const xHref = `https://x.com/intent/post?${new URLSearchParams({ text: title, url: shareUrl })}`;

  return (
    <div className="cv-actions">
      <button type="button" className="cv-btn cv-btn-primary" onClick={() => void handleRemix()} disabled={pending}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
        {t.remix}
      </button>
      <div className="cv-actions-row">
        <button type="button" className="cv-btn" onClick={() => void handleCopy()}>
          {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Link2 className="h-4 w-4" aria-hidden="true" />}
          {copied ? t.copied : t.copy}
        </button>
        {canNativeShare ? (
          <button type="button" className="cv-btn" onClick={() => void handleNativeShare()}>
            <Share2 className="h-4 w-4" aria-hidden="true" />
            {t.share}
          </button>
        ) : (
          <a className="cv-btn" href={xHref} target="_blank" rel="noopener noreferrer" onClick={() => track("x")}>
            <Share2 className="h-4 w-4" aria-hidden="true" />
            {t.shareX}
          </a>
        )}
        {downloadHref ? (
          // a[download] is already counted as result_downloaded by AnalyticsTracker.
          <a className="cv-btn" href={downloadHref} download rel="nofollow">
            <Download className="h-4 w-4" aria-hidden="true" />
            {t.download}
          </a>
        ) : null}
      </div>
      {failed ? <output className="cv-note">{t.failed}</output> : null}
    </div>
  );
}
