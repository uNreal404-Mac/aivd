"use client";

import { ChevronRight, ClipboardPaste, Copy, CopyPlus, Download, FolderOpen, Image as ImageIcon, Link2, Plus, Redo2, RefreshCw, Trash2, Undo2 } from "lucide-react";
import type { CSSProperties } from "react";
import type { CanvasData } from "@/lib/creative-space/canvas-graph";
import { useFixedOverlayWheel } from "./use-fixed-overlay-wheel";

type MenuAction = "add" | "asset" | "site-asset" | "paste" | "undo" | "redo" | "refresh" | "copy" | "duplicate" | "delete" | "refs" | "save-to" | "download";

export function GraphContextMenu({ style, zh, node, canUndo, canRedo, canPaste, canViewRefs, canSaveTo, canDownload, onAction, onHoverAdd, onHoverRefs, onHoverSave }: {
  style: CSSProperties;
  zh: boolean;
  node?: CanvasData;
  canUndo: boolean;
  canRedo: boolean;
  canPaste: boolean;
  canViewRefs?: boolean;
  canSaveTo?: boolean;
  canDownload?: boolean;
  onAction: (action: MenuAction) => void;
  onHoverAdd?: () => void;
  onHoverRefs?: () => void;
  onHoverSave?: () => void;
}) {
  const menuRef = useFixedOverlayWheel<HTMLDivElement>(true);
  const label = (cn: string, en: string) => zh ? cn : en;
  const item = (action: MenuAction, Icon: typeof Plus, name: string, hint?: string, disabled = false) => (
    <button key={action} type="button" role="menuitem" disabled={disabled}
      onMouseEnter={action === "add" ? onHoverAdd : action === "refs" ? onHoverRefs : action === "save-to" ? onHoverSave : undefined}
      onFocus={action === "add" ? onHoverAdd : action === "refs" ? onHoverRefs : action === "save-to" ? onHoverSave : undefined}
      onClick={() => onAction(action)}>
      <Icon size={15} aria-hidden="true" />{name}{hint ? <kbd>{hint}</kbd> : null}{["add", "refs", "save-to"].includes(action) ? <ChevronRight size={13} /> : null}
    </button>
  );
  return <div ref={menuRef} className="nc-menu nc-context-menu" style={style} role="menu" aria-label={node ? label("节点操作", "Node actions") : label("画布操作", "Canvas actions")}>
    {node ? <>
      {item("copy", Copy, label("复制", "Copy"), "⌘/Ctrl C")}
      {item("duplicate", CopyPlus, label("复制副本", "Duplicate"), "⌘/Ctrl D")}
      {item("paste", ClipboardPaste, label("粘贴", "Paste"), "⌘/Ctrl V", !canPaste)}
      <hr />
      {item("refs", Link2, label("查看引用节点", "View reference nodes"), undefined, !canViewRefs)}
      {item("save-to", FolderOpen, label("保存到其他画布", "Save to another canvas"), undefined, !canSaveTo)}
      {item("download", Download, label("下载", "Download"), undefined, !canDownload)}
      <hr />
      {item("redo", Redo2, label("重做", "Redo"), "⌘/Ctrl ⇧Z", !canRedo)}
      {item("undo", Undo2, label("撤销", "Undo"), "⌘/Ctrl Z", !canUndo)}
      <hr />
      {item("delete", Trash2, label("删除", "Delete"), "⌫")}
    </> : <>
      {item("add", Plus, label("添加节点", "Add node"), "Tab")}
      {item("asset", FolderOpen, label("添加本地资产", "Add local asset"))}
      {item("site-asset", ImageIcon, label("添加站内资产", "Add site asset"))}
      <hr />
      {item("paste", ClipboardPaste, label("粘贴", "Paste"), "⌘/Ctrl V", !canPaste)}
      {item("undo", Undo2, label("撤销", "Undo"), "⌘/Ctrl Z", !canUndo)}
      {item("redo", Redo2, label("重做", "Redo"), "⌘/Ctrl ⇧Z", !canRedo)}
    </>}
    {!node && <><hr />{item("refresh", RefreshCw, label("刷新画布", "Refresh canvas"))}</>}
  </div>;
}
