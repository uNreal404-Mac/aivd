"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type NavItem = { id: string; label: string; count?: number };

const DENSITY_KEY = "aivd-admin-growth-density";

/** The nearest ancestor that scrolls (the admin layout scrolls <main>, not the window). */
function scroller(el: HTMLElement | null): HTMLElement | Window {
  for (let node = el?.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if ((overflowY === "auto" || overflowY === "scroll") && node.scrollHeight > node.clientHeight) return node;
  }
  return window;
}

/** Opens a folded section (or the fold a target sits in) and scrolls to it. */
function reveal(id: string, smooth: boolean) {
  const target = document.getElementById(id);
  if (!target) return false;
  for (let node: HTMLElement | null = target; node; node = node.parentElement) if (node instanceof HTMLDetailsElement && node.dataset.fold !== undefined) node.open = true;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({ block: "start", behavior: smooth && !reduce ? "smooth" : "auto" });
  return true;
}

/**
 * Sticky pill tabs for the main sections, a 更多 menu for the folded ones, and the density switch.
 * Anchors stay plain #ids, so /zh/admin/growth#pricing-funnel still lands on its section.
 */
export function SectionNav({ primary, more }: { primary: NavItem[]; more: NavItem[] }) {
  const ref = useRef<HTMLElement>(null);
  const menu = useRef<HTMLDetailsElement>(null);
  const [active, setActive] = useState(primary[0]?.id ?? "");
  const [density, setDensity] = useState<"comfortable" | "compact">("comfortable");

  useEffect(() => {
    try { if (localStorage.getItem(DENSITY_KEY) === "compact") setDensity("compact"); } catch { /* storage blocked: keep the default */ }
  }, []);
  useEffect(() => {
    const root = ref.current?.closest<HTMLElement>(".gc-root");
    if (root) root.dataset.density = density;
  }, [density]);
  const pickDensity = (next: "comfortable" | "compact") => {
    setDensity(next);
    try { localStorage.setItem(DENSITY_KEY, next); } catch { /* ignore */ }
  };

  // Which section the reader is in: the last one whose top has passed under the nav.
  useEffect(() => {
    const box = scroller(ref.current);
    const ids = [...primary, ...more].map(item => item.id);
    const onScroll = () => {
      const line = (ref.current?.getBoundingClientRect().bottom ?? 0) + 24;
      let current = ids[0];
      for (const id of ids) {
        const el = document.getElementById(id);
        if (!el || el.offsetParent === null) continue;
        if (el.getBoundingClientRect().top <= line) current = id;
      }
      setActive(current);
    };
    onScroll();
    box.addEventListener("scroll", onScroll, { passive: true });
    return () => box.removeEventListener("scroll", onScroll);
  }, [primary, more]);

  // A link straight to an anchor (also one inside a folded section) still lands there.
  useEffect(() => {
    const go = () => { const id = decodeURIComponent(location.hash.slice(1)); if (id) requestAnimationFrame(() => reveal(id, false)); };
    go();
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
  }, []);

  const jump = useCallback((event: React.MouseEvent, id: string) => {
    event.preventDefault();
    if (menu.current) menu.current.open = false;
    if (reveal(id, true)) { history.replaceState(null, "", `#${id}`); setActive(id); }
  }, []);

  const setAllFolds = (open: boolean) => {
    document.querySelectorAll<HTMLDetailsElement>("details[data-fold]").forEach(node => { node.open = open; });
    if (menu.current) menu.current.open = false;
  };

  // Close the 更多 menu on an outside click or Escape.
  useEffect(() => {
    const close = (event: Event) => {
      const box = menu.current;
      if (!box?.open) return;
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !box.contains(event.target as Node)) box.open = false;
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", close); };
  }, []);

  const moreActive = more.some(item => item.id === active);
  return <nav ref={ref} className="gc-nav" aria-label="看板区块">
    <div className="gc-tabs">{primary.map(item => <a key={item.id} href={`#${item.id}`} className="gc-tab" aria-current={active === item.id ? "true" : undefined} onClick={event => jump(event, item.id)}>
      {item.label}{item.count !== undefined && item.count > 0 && <span className="gc-tab-count">{item.count}</span>}
    </a>)}</div>
      <details ref={menu} className="gc-more gc-tabs">
        <summary className="gc-tab" aria-current={moreActive ? "true" : undefined}>{moreActive ? more.find(item => item.id === active)?.label : "更多数据"} ▾</summary>
        <div className="gc-menu" role="menu">
          <div className="gc-menu-label">更多数据（默认收起）</div>
          {more.map(item => <a key={item.id} href={`#${item.id}`} role="menuitem" onClick={event => jump(event, item.id)}>{item.label}</a>)}
          <div className="gc-dd-sep" />
          <button type="button" className="gc-menu-item" onClick={() => setAllFolds(true)}>全部展开</button>
          <button type="button" className="gc-menu-item" onClick={() => setAllFolds(false)}>全部收起</button>
        </div>
      </details>
    <div className="flex-1" />
    <fieldset className="gc-seg" aria-label="显示密度">
      <button type="button" aria-pressed={density === "comfortable"} onClick={() => pickDensity("comfortable")}>舒适</button>
      <button type="button" aria-pressed={density === "compact"} onClick={() => pickDensity("compact")}>紧凑</button>
    </fieldset>
  </nav>;
}
