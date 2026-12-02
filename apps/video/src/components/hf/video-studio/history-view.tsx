"use client";

import { FastForward, Paintbrush, RotateCcw } from "lucide-react";
import { VIDEO_CATALOG } from "@/lib/kie-model-catalog";
import type { StudioResult } from "@/lib/ai-video-studio";
import { generationDetails } from "@/lib/generation-details";
import type { HistoryView } from "./history-tools";
import { CopyPromptButton, DownloadLink, PendingCard, markReady, readyRef, type ViewerItem } from "@/components/hf/studio-results";
import { CanvasImportAction } from "@/components/creative-space/canvas-import-action";

/** Generated clips, newest first: playing on hover, open full screen on click,
 * with copy, download, reuse and "open in the canvas" on each. Laid out as
 * the View menu says: a grid or masonry, four card sizes, filled or fitted. */
export function ResultsGrid({
  zh,
  results,
  gallery,
  view,
  onView,
  onReuse,
  onCanvas,
  onExtend,
  userId,
}: {
  zh: boolean;
  results: StudioResult[];
  gallery: ViewerItem[];
  view: HistoryView;
  onView: (position: number) => void;
  onReuse: (prompt: string | null | undefined) => void;
  onCanvas: (result: StudioResult) => void;
  onExtend: (result: StudioResult) => void;
  userId?: string;
}) {
  return (
    <div className="vst-results du-fade-swap" data-layout={view.layout} data-size={view.size} data-fit={view.fill ? undefined : true}>
      {results.map((result) => {
        if (result.status === "completed" && result.videoUrl) {
          const position = gallery.findIndex((item) => item.key === result.id);
          const model = VIDEO_CATALOG.find(item => item.id === result.model)?.name ?? result.model;
          const details = generationDetails("video", model, result.parameters, zh);
          return (
            <figure key={result.id} className="sr-card vst-result"
              onMouseEnter={(event) => {
                const card = event.currentTarget;
                const player = card.querySelector("video");
                if (!player) return;
                player.volume = 0.3;
                player.muted = false;
                void player.play().catch(() => {
                  if (!card.matches(":hover")) return;
                  player.muted = true;
                  void player.play().catch(() => undefined);
                });
              }}
              onMouseLeave={(event) => {
                const player = event.currentTarget.querySelector("video");
                if (!player) return;
                player.pause();
                player.currentTime = 0;
              }}>
              <video
                ref={readyRef}
                onLoadedMetadata={markReady}
                onError={markReady}
                src={result.videoUrl}
                loop
                playsInline
                preload="metadata"
              />
              <button type="button" className="sr-card-open" aria-label={zh ? "全屏播放" : "Play full screen"} onClick={() => onView(position)} />
              <span className="sr-card-shade" aria-hidden="true" />
              {view.layout === "list" ? (
                <figcaption className="vst-list-description">
                  <span className="vst-list-meta">
                    {model}
                    {result.createdAt ? <time dateTime={new Date(result.createdAt).toISOString()}>{new Date(result.createdAt).toLocaleDateString(zh ? "zh-CN" : "en-US")}</time> : null}
                  </span>
                  <span>{result.prompt}</span>
                  <span className="vst-list-settings">{details.map(({ label, value }) => `${label}: ${value}`).join(" · ")}</span>
                </figcaption>
              ) : null}
              <span className="sr-card-top">
                {result.videoUuid && <CanvasImportAction source={{ type: "generation", uuid: result.videoUuid, index: 0 }} locale={zh ? "zh" : "en"} userId={userId} />}
                {result.prompt ? <CopyPromptButton prompt={result.prompt} zh={zh} /> : null}
                <DownloadLink url={result.videoUrl} zh={zh} sourceUuid={result.videoUuid ?? undefined} />
              </span>
              <span className="sr-card-bottom">
                <span className="sr-card-text">
                  <span className="sr-card-prompt">{result.prompt}</span>
                  <span className="sr-card-settings" title={details.map(({ label, value }) => `${label}: ${value}`).join(" · ")}>
                    {details.map(({ value }) => value).join(" · ")}
                  </span>
                </span>
                <button type="button" className="sr-icon" title={zh ? "复用提示词" : "Reuse prompt"} aria-label={zh ? "复用提示词" : "Reuse prompt"} onClick={() => onReuse(result.prompt)}>
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                </button>
                <button type="button" className="sr-icon" title={zh ? "延长视频" : "Extend video"} aria-label={zh ? "延长视频" : "Extend video"} onClick={() => onExtend(result)}>
                  <FastForward className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="sr-icon"
                  title={zh ? "在无限画布中截帧 / 配音 / 编排" : "Open in Infinite Canvas"}
                  aria-label={zh ? "在无限画布中打开" : "Open in Infinite Canvas"}
                  onClick={() => onCanvas(result)}
                >
                  <Paintbrush className="h-4 w-4" aria-hidden="true" />
                </button>
              </span>
            </figure>
          );
        }
        return (
          <PendingCard
            key={result.id}
            className="vst-result ds-shimmer"
            status={result.status === "completed" ? "failed" : result.status}
            since={result.createdAt}
            prompt={result.prompt}
            message={result.status === "completed" ? (zh ? "没有返回视频" : "No clip came back") : result.message}
            zh={zh}
            onReuse={result.prompt ? () => onReuse(result.prompt) : undefined}
          />
        );
      })}
    </div>
  );
}
