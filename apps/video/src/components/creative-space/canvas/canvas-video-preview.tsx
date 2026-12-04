"use client";

import { UnifiedVideoPlayer } from "@/components/hf/unified-video-player";

/** The picture receives canvas drag/click events; only the controls intercept them. */
export function CanvasVideoPreview({ url, zh, hoverPlay = false }: { url: string; zh: boolean; hoverPlay?: boolean }) {
  return <UnifiedVideoPlayer url={url} zh={zh} startMuted hoverPlay={hoverPlay} className="nc-canvas-video" />;
}
