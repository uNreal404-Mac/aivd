"use client";

import { useEffect, useRef } from "react";

import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { HOVER_INTENT_MS, bindHoverPlay, syncViewportPlayback, watchPagePreviews } from "@/lib/hover-play";
import { prefersReducedMotion } from "@/lib/reduced-motion";

/**
 * A muted looping showcase clip.
 *
 * Viewport previews pause offscreen and in background tabs. When a poster is
 * available it is enough to paint the frame before playback starts.
 *
 * For visitors who asked for reduced motion nothing starts by itself: the
 * clip shows a still and plays when they ask for it. Resting the pointer on
 * its card (the nearest `[data-video-scope]`, else its parent) or moving
 * keyboard focus there plays it. A card may also offer `VideoPlayToggle`.
 */
export function InViewVideo({
  src,
  poster,
  className,
  threshold = 0.35,
  hoverPlay = true,
  playback = "viewport",
  documentGallery = false,
  label,
  deferAutoplay = false,
}: {
  src: string;
  poster?: string;
  className?: string;
  /** Share of the clip that must be visible before it plays. */
  threshold?: number;
  /** With reduced motion, whether resting the pointer on the card plays the clip. */
  hoverPlay?: boolean;
  playback?: "viewport" | "hover";
  /** These cards scroll in the document, with no inner clipping container. */
  documentGallery?: boolean;
  /** What the clip shows, read out by screen readers and indexed with the page. */
  label?: string;
  /**
   * For a clip on the first screen: show the poster first and start the clip
   * only after the page has loaded, so the video does not compete with the
   * page for bandwidth. On phones and data-saver connections it does not start
   * by itself at all; the visitor plays it from the play button.
   */
  deferAutoplay?: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  // Only here to re-run the effect when the visitor switches the system
  // setting; the effect reads the setting itself when it runs.
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const video = ref.current;
    if (!video) return;

    // Read the setting now rather than trust the first render, which assumes
    // it is off and would start the clip for a moment.
    const reduced = prefersReducedMotion();
    const scope = video.closest<HTMLElement>("[data-video-scope]") ?? video.parentElement;
    if (!scope) return;
    if (playback === "hover") {
      return bindHoverPlay(scope, video, { delay: reduced ? HOVER_INTENT_MS : 0 });
    }
    if (reduced) video.pause();
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    const manualOnly =
      deferAutoplay &&
      (window.matchMedia?.("(max-width: 767px)").matches || connection?.saveData === true || /(^|-)(2g|3g)$/.test(connection?.effectiveType ?? ""));
    // No clip starts before the page has finished loading: a clip on the first
    // screen would otherwise download megabytes alongside the page's own files
    // and slow everything on a weak connection. Clips reached by scrolling are
    // not affected, the page has loaded by then.
    const pageLoaded = document.readyState === "complete";
    let ready = !deferAutoplay && pageLoaded;
    const unbind = reduced && hoverPlay ? bindHoverPlay(scope, video, { delay: HOVER_INTENT_MS }) : undefined;
    let inView = typeof IntersectionObserver === "undefined";
    const sync = () => syncViewportPlayback(scope, video, inView && !document.hidden, !reduced && !manualOnly && ready);
    let idleTimer: ReturnType<typeof setTimeout> | undefined;
    const startWhenLoaded = () => {
      idleTimer = setTimeout(() => {
        ready = true;
        sync();
      }, deferAutoplay ? 1200 : 300);
    };
    if (!ready && !manualOnly) {
      if (document.readyState === "complete") startWhenLoaded();
      else window.addEventListener("load", startWhenLoaded, { once: true });
    }
    const checkPosition = () => {
      const r = video.getBoundingClientRect();
      const width = Math.max(0, Math.min(innerWidth, r.right) - Math.max(0, r.left));
      const height = Math.max(0, Math.min(innerHeight, r.bottom) - Math.max(0, r.top));
      inView = width * height > 0 && width * height >= r.width * r.height * threshold;
      sync();
    };
    const observer = typeof IntersectionObserver === "undefined" ? undefined : new IntersectionObserver(([entry]) => {
      if (documentGallery) { checkPosition(); return; }
      inView = entry.isIntersecting && entry.intersectionRatio >= threshold;
      sync();
    }, { threshold });
    const unwatch = documentGallery ? watchPagePreviews(checkPosition) : undefined;
    observer?.observe(video);
    document.addEventListener("visibilitychange", sync);
    sync();
    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", sync);
      unwatch?.();
      unbind?.();
      window.removeEventListener("load", startWhenLoaded);
      clearTimeout(idleTimer);
      video.pause();
    };
  }, [threshold, hoverPlay, reducedMotion, playback, src, documentGallery, deferAutoplay]);

  return (
    <video
      ref={ref}
      className={className}
      aria-label={label}
      title={label}
      src={poster || playback === "hover" ? src : `${src}#t=0.1`}
      poster={poster}
      muted
      loop
      playsInline
      preload={poster || playback === "hover" ? "none" : "metadata"}
    />
  );
}
