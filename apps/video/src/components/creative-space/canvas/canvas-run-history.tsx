"use client";

import { Check, Download, Film, Image as ImageIcon, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import type { GenerateData, GenerationRecord } from "@/lib/creative-space/canvas-graph";
import { resolveMedia, type ResolvedResult } from "@/lib/creative-space/canvas-submit";
import { downloadCanvasMedia, generatedDownloadUrl, loadSaveLocation } from "@/lib/generated-download";
import { CanvasFloatingPanel } from "./canvas-floating-panel";
import "./canvas-run-history.css";

export function CanvasRunHistory({ data, zh, canvasFetch, onClose, onChoose }: {
  data: GenerateData;
  zh: boolean;
  canvasFetch: typeof fetch;
  onClose: () => void;
  onChoose: (record: GenerationRecord, index: number, urls: string[]) => void;
}) {
  const current = data.resultUuid ? { uuid: data.resultUuid, at: data.resultAt ?? 0, modelId: data.resultModelId ?? data.modelId } : null;
  const records = [...(current ? [current] : []), ...(data.history ?? [])];
  const ids = records.map((record) => record.uuid).join(",");
  const [results, setResults] = useState<Record<string, ResolvedResult>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  useEffect(loadSaveLocation, []);
  useEffect(() => {
    let live = true;
    void resolveMedia(ids ? ids.split(",") : [], [], canvasFetch).then((resolved) => {
      if (live) { setResults(resolved.results); setLoading(false); }
    });
    return () => { live = false; };
  }, [ids, canvasFetch]);

  const currentRun = records[0];
  const past = records.slice(current ? 1 : 0);
  const Icon = data.kind === "video" ? Film : ImageIcon;
  const download = async (record: GenerationRecord, index: number) => {
    if (saving) return;
    const url = generatedDownloadUrl(record.uuid, index);
    const name = `aivd-${record.uuid.replace(/[^a-zA-Z0-9_-]/g, "")}-${index}.${data.kind === "video" ? "mp4" : "png"}`;
    setDownloadError("");
    setSaving(true);
    try {
      await downloadCanvasMedia(url, name, canvasFetch);
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) setDownloadError(zh ? "下载失败，请重试" : "Download failed; please try again");
    } finally { setSaving(false); }
  };
  const card = (record: GenerationRecord, isCurrent: boolean) => {
    const result = results[record.uuid];
    const urls = result?.status === "COMPLETED" ? result.urls : [];
    const selected = isCurrent && data.status === "done" ? data.resultIndex ?? 0 : 0;
    const preview = urls[selected] ?? urls[0];
    const available = !isCurrent && data.status !== "running" && data.status !== "submitting" && urls.length > 0;
    const choose = (index = 0) => { if (available) onChoose(record, index, urls); };
    const date = record.at ? new Date(record.at).toLocaleString(zh ? "zh-CN" : "en-US", { dateStyle: "medium", timeStyle: "short" }) : "";
    return <article key={record.uuid} className={`ncrh-card${isCurrent ? " is-current" : ""}`} onDoubleClick={(event) => { event.preventDefault(); choose(selected); }}>
      <div className="ncrh-card-head"><span>{isCurrent ? zh ? "当前结果" : "Current result" : date || (zh ? "历史结果" : "Past result")}</span><small>{record.modelId || ""}</small></div>
      <div className="ncrh-preview" title={available ? zh ? "双击作为当前节点结果" : "Double-click to use this result" : undefined}>
        {preview ? data.kind === "video" ? result?.thumbnailUrl ? <img src={result.thumbnailUrl} alt="" loading="lazy" /> : <video src={preview} preload="auto" muted playsInline aria-label={zh ? "视频首帧预览" : "Video first frame preview"} onLoadedMetadata={(event) => { event.currentTarget.currentTime = Math.min(0.05, event.currentTarget.duration || 0); }} /> : <img src={preview} alt="" loading="lazy" />
          : loading ? <Loader2 className="nc-spin" aria-hidden="true" /> : <><Icon aria-hidden="true" /><span>{result?.status === "PENDING" || result?.status === "GENERATING" ? zh ? "生成中" : "Generating" : zh ? "结果暂不可用" : "Result unavailable"}</span></>}
      </div>
      <div className="ncrh-card-foot">
        {isCurrent ? <span><Check size={14} />{zh ? "当前连线使用中" : "Used by connected nodes"}</span>
          : <button type="button" disabled={!available} onClick={() => choose()}>{zh ? "用于当前节点" : "Use in node"}</button>}
        {urls.length > 1 && <div className="ncrh-variants" aria-label={zh ? "选择结果版本" : "Choose output"}>{urls.map((url, index) => <button key={`${record.uuid}-${index}`} type="button" disabled={!available} onClick={() => choose(index)} aria-label={`${zh ? "使用第" : "Use output "}${index + 1}${zh ? "个结果" : ""}`}>{index + 1}</button>)}</div>}
        {preview && <button type="button" className="ncrh-download" disabled={saving} onClick={(event) => { event.stopPropagation(); void download(record, selected); }} onDoubleClick={(event) => event.stopPropagation()} aria-label={zh ? "下载此结果" : "Download this result"} title={zh ? "下载此结果" : "Download this result"}><Download size={15} /></button>}
      </div>
    </article>;
  };

  return <CanvasFloatingPanel title={`${zh ? "历史记录" : "Generation history"} ${records.length}`} onClose={onClose} className="ncrh-panel" width={820}>
    <p className="ncrh-hint">{data.status === "running" || data.status === "submitting"
      ? zh ? "当前任务完成后可切换历史结果；现有连线保持不变。" : "You can switch results after the current job finishes. Existing wires stay connected."
      : zh ? "双击历史结果可替换当前节点输出；现有连线保持不变。" : "Double-click a past result to use it in this node. Existing wires stay connected."}</p>
    <div className="ncrh-scroll">
      {downloadError && <p className="ncrh-error" role="alert">{downloadError}</p>}
      {currentRun && <section><h3>{zh ? "当前" : "Current"}</h3><div className="ncrh-grid">{card(currentRun, true)}</div></section>}
      <section><h3>{zh ? "更早" : "Earlier"}</h3>{past.length ? <div className="ncrh-grid">{past.map((record) => card(record, false))}</div> : <p className="ncrh-empty">{zh ? "暂无更早的结果" : "No earlier results"}</p>}</section>
    </div>
  </CanvasFloatingPanel>;
}
