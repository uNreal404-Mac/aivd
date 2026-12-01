"use client";

import { UnifiedVideoPlayer } from "@/components/hf/unified-video-player";

/** The picture receives canvas drag/click events; only the controls intercept them. */
export function CanvasVideoPreview({ url, zh }: { url: string; zh: boolean }) {
  return <UnifiedVideoPlayer url={url} zh={zh} startMuted className="nc-canvas-video" />;
}
