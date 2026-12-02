"use client";

import {
  ArrowLeft,
  Check,
  ChevronDown,
  CircleAlert,
  CloudCheck,
  Clock3,
  Coins,
  Ellipsis,
  History,
  Layers,
  LayoutGrid,
  Link2,
  LoaderCircle,
  Map as MapIcon,
  Mail,
  Pencil,
  Plus,
  Redo2,
  Search,
  Trash2,
  Undo2,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { PreviewBadge } from "@/components/layout/preview-badge";
import { useFixedOverlayWheel } from "./use-fixed-overlay-wheel";

interface Props {
  zh: boolean;
  title: string;
  onTitle: (value: string) => void;
  back: string;
  creditsHref: string;
  contactHref: string;
  save: string;
  saveState: string;
  account: boolean;
  balance: number | null;
  signIn: () => void;
  canvases: { id: string; name: string }[];
  canvasId: string | null;
  onChoose: (id: string) => void;
  onNew: () => void;
  onDeleteCanvas: (id: string) => void;
  onDeleteCanvases: (ids: string[]) => Promise<boolean>;
  onHome: () => void;
  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;
  arrange: () => void;
  edgesOn: boolean;
  toggleEdges: () => void;
  mapOn: boolean;
  toggleMap: () => void;
  historyOpen: boolean;
  historyBusy: boolean;
  onHistory: () => void;
}
export function CanvasHeader(p: Props) {
  const l = (cn: string, en: string) => (p.zh ? cn : en);
  const [open, setOpen] = useState<"list" | "more" | null>(null);
  const [filter, setFilter] = useState("");
  const [managing, setManaging] = useState(false);
  const [selectedCanvases, setSelectedCanvases] = useState<Set<string>>(() => new Set());
  const [deleting, setDeleting] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const root = useRef<HTMLElement>(null);
  const projectWheel = useFixedOverlayWheel<HTMLDivElement>(true);
  const name = useRef<HTMLInputElement>(null);
  const filterInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (renaming) {
      name.current?.focus();
      name.current?.select();
    }
  }, [renaming]);
  useEffect(() => { if (open === "list") filterInput.current?.focus(); }, [open]);
  useEffect(() => {
    setSelectedCanvases((current) => {
      const ids = new Set(p.canvases.map((canvas) => canvas.id));
      const next = new Set([...current].filter((id) => ids.has(id)));
      return next.size === current.size ? current : next;
    });
  }, [p.canvases]);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(null);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", key);
    };
  }, [open]);
  const act = (fn: () => void) => {
    setOpen(null);
    setManaging(false);
    setSelectedCanvases(new Set());
    fn();
  };
  const toggleSelected = (id: string) => setSelectedCanvases((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });
  const visibleCanvases = p.canvases.filter((x) => x.name.toLowerCase().includes(filter.toLowerCase()));
  const Status = p.saveState === "error" ? CircleAlert : p.saveState === "saving" ? LoaderCircle : CloudCheck;
  return (
    <header ref={root} className="nc-glass-header">
      <button type="button" className="nc-home-brand" onClick={p.onHome} title={l("保存并返回首页", "Save and return home")}>
        <img src="/logo.svg" alt="" width={28} height={28} />
        <strong>aivd.ai</strong>
        <PreviewBadge lang={p.zh ? "zh" : "en"} />
      </button>
      <div ref={projectWheel} className="nc-project-chip">
        <span className="nc-project-mark" aria-hidden="true">
          <Layers size={18} />
        </span>
        {renaming ? (
          <input
            ref={name}
            aria-label={l("画布名称", "Canvas name")}
            value={p.title}
            maxLength={100}
            onChange={(e) => p.onTitle(e.target.value)}
            onBlur={() => setRenaming(false)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === "Escape") setRenaming(false);
            }}
          />
        ) : (
          <button
            className="nc-project-name"
            type="button"
            aria-expanded={open === "list"}
            onClick={() => {
              setFilter("");
              setManaging(false);
              setSelectedCanvases(new Set());
              setOpen(open === "list" ? null : "list");
            }}
          >
            <span>{p.title || l("未命名画布", "Untitled canvas")}</span>
            <ChevronDown size={14} />
          </button>
        )}
        <button type="button" className="nc-rename-canvas" onClick={() => { setOpen(null); setRenaming(true); }} aria-label={l("重命名画布", "Rename canvas")} title={l("重命名画布", "Rename canvas")}><Pencil size={14} /></button>
        <button type="button" className="nc-delete-canvas" disabled={!p.canvasId || deleting} onClick={() => {
          if (!p.canvasId) return;
          setOpen(null);
          p.onDeleteCanvas(p.canvasId);
        }} aria-label={l("删除当前画布", "Delete current canvas")} title={l("删除当前画布", "Delete current canvas")}><Trash2 size={14} /></button>
        <output className="nc-status-icon" aria-label={p.save} title={p.save}>
          <Status size={15} />
        </output>
        <button type="button" className="nc-project-history" data-busy={p.historyBusy} aria-label={p.historyBusy ? l("正在生成 · 查看生成历史", "Generating · View history") : l("生成历史", "Generation history")} title={p.historyBusy ? l("正在生成 · 查看生成历史", "Generating · View history") : l("生成历史", "Generation history")}
          aria-expanded={p.historyOpen} onClick={() => { setOpen(null); p.onHistory(); }}>{p.historyBusy ? <Clock3 size={18} /> : <History size={18} />}</button>
        {open === "list" && (
          <section className="nc-chip-pop nc-project-list">
            <label>
              <Search size={15} />
              <input
                ref={filterInput}
                aria-label={l("搜索画布", "Search canvases")}
                placeholder={l("搜索画布", "Search canvases")}
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
            </label>
            {visibleCanvases.map((c) => managing ? (
              <label className="nc-canvas-manage-row" key={c.id} title={c.name}>
                <input type="checkbox" checked={selectedCanvases.has(c.id)} disabled={deleting} onChange={() => toggleSelected(c.id)} />
                <Layers size={15} /><span>{c.name}</span>
              </label>
            ) : (
                <button type="button" className="nc-canvas-list-row" key={c.id} onClick={() => act(() => p.onChoose(c.id))}>
                  <Layers size={15} /><span title={c.name}>{c.name}</span>{p.canvasId === c.id && <Check size={14} />}
                </button>
              ))}
            {managing ? <>
              <div className="nc-canvas-manage-actions">
                <button type="button" disabled={!visibleCanvases.length || deleting} onClick={() => setSelectedCanvases((current) => {
                  const next = new Set(current);
                  const allVisible = visibleCanvases.every((item) => next.has(item.id));
                  for (const item of visibleCanvases) allVisible ? next.delete(item.id) : next.add(item.id);
                  return next;
                })}>{l("全选", "Select all")}</button>
                <button type="button" disabled={deleting} onClick={() => { setManaging(false); setSelectedCanvases(new Set()); }}>{l("完成", "Done")}</button>
              </div>
              <button type="button" className="nc-canvas-delete-selected" disabled={!selectedCanvases.size || deleting} onClick={async () => {
                setDeleting(true);
                try {
                  if (await p.onDeleteCanvases([...selectedCanvases])) {
                    setOpen(null); setManaging(false); setSelectedCanvases(new Set());
                  }
                } finally { setDeleting(false); }
              }}><Trash2 size={15}/>{l(`删除选中（${selectedCanvases.size}）`, `Delete selected (${selectedCanvases.size})`)}</button>
            </> : <>
              <button type="button" onClick={() => act(p.account ? p.onNew : p.signIn)}>
                <Plus size={15} />
                {l("新建画布", "New canvas")}
              </button>
              <button type="button" disabled={!p.canvases.length} onClick={() => { setManaging(true); setSelectedCanvases(new Set()); }}>
                <Trash2 size={15} />
                {l("管理画布", "Manage canvases")}
              </button>
            </>}
          </section>
        )}
      </div>
      <div className="nc-session-tools">
        <button
          className="nc-round"
          type="button"
          aria-expanded={open === "more"}
          aria-label={l("更多操作", "More actions")}
          title={l("更多操作", "More actions")}
          onClick={() => setOpen(open === "more" ? null : "more")}
        >
          <Ellipsis size={18} />
        </button>
        {p.account ? (
          <Link className="nc-account-chip" href={p.creditsHref} title={l("可用积分", "Available credits")}>
            <Coins size={15} />
            {p.balance ?? "…"}
          </Link>
        ) : (
          <button type="button" className="nc-account-chip" onClick={p.signIn}>
            {l("登录", "Sign in")}
          </button>
        )}
        {open === "more" && (
          <section className="nc-chip-pop nc-more-list">
            <button type="button" disabled={!p.canUndo} onClick={() => act(p.undo)}>
              <Undo2 size={16} />
              {l("撤销", "Undo")}
            </button>
            <button type="button" disabled={!p.canRedo} onClick={() => act(p.redo)}>
              <Redo2 size={16} />
              {l("重做", "Redo")}
            </button>
            <button type="button" onClick={() => act(p.arrange)}>
              <LayoutGrid size={16} />
              {l("自动整理", "Auto-arrange")}
            </button>
            <button type="button" aria-pressed={p.edgesOn} onClick={p.toggleEdges}>
              <Link2 size={16} />
              {l("显示连线", "Show wires")}
              {p.edgesOn && <Check size={14} />}
            </button>
            <button type="button" aria-pressed={p.mapOn} onClick={p.toggleMap}>
              <MapIcon size={16} />
              {l("小地图", "Minimap")}
              {p.mapOn && <Check size={14} />}
            </button>
            {p.account && (
              <Link href={p.creditsHref}>
                <Coins size={16} />
                {l("积分记录", "Credit history")}
              </Link>
            )}
            <Link href={p.contactHref}>
              <Mail size={16} />
              {l("联系我们", "Contact us")}
            </Link>
            <Link href={p.back}>
              <ArrowLeft size={16} />
              {l("返回创作空间", "Back to Creative Space")}
            </Link>
          </section>
        )}
      </div>
    </header>
  );
}
