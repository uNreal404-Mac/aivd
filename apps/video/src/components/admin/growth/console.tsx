/**
 * Presentational pieces of the 增长看板 (/admin/growth): panels, folds, KPI tiles, funnel bars,
 * tables. No data logic lives here; the page passes in the numbers getGrowthData already counted.
 */
import type { ReactNode } from "react";
import type { Insight } from "@/lib/admin/growth-insights";

export type Level = "red" | "yellow" | "green" | "info";
export const LEVEL_LABEL: Record<Level, string> = { red: "严重", yellow: "注意", green: "进展", info: "线索" };

export const Chevron = () => <svg className="gc-chev" viewBox="0 0 16 16" fill="none" aria-hidden><path d="M6 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>;

export function Severity({ level }: { level: Level }) {
  return <span className="gc-sev" data-level={level}>{LEVEL_LABEL[level]}</span>;
}

/** A primary section: always open, anchored by id. */
export function Panel({ id, title, note, aside, children }: { id: string; title: ReactNode; note?: ReactNode; aside?: ReactNode; children: ReactNode }) {
  return <section id={id} className="gc-section gc-panel" aria-labelledby={`${id}-title`}>
    <div className="gc-panel-head"><div className="min-w-0"><h2 id={`${id}-title`} className="gc-h2">{title}</h2>{note && <p className="gc-note">{note}</p>}</div>{aside}</div>
    <div className="gc-panel-body">{children}</div>
  </section>;
}

/** A secondary section, folded by default. The section nav opens it when its anchor is chosen. */
export function Fold({ id, title, hint, note, children }: { id: string; title: string; hint?: string; note?: ReactNode; children: ReactNode }) {
  return <details id={id} className="gc-section gc-fold" data-fold>
    <summary><Chevron /><span className="gc-fold-title">{title}</span>{hint && <span className="gc-fold-hint">{hint}</span>}</summary>
    <div className="gc-fold-body">{note && <p className="gc-note mb-4">{note}</p>}{children}</div>
  </details>;
}

/** One diagnosis: the headline stays scannable, the evidence and suggestion open on demand. */
export function IssueList({ items }: { items: Insight[] }) {
  return <div className="gc-issues">{items.map(item => <details key={item.text} className="gc-issue">
    <summary><Severity level={item.level} /><span className="gc-issue-title" title={item.text}>{item.text}</span><Chevron /></summary>
    <div className="gc-issue-body"><p><b>依据</b>　{item.basis}</p><p className="mt-1"><b>建议</b>　{item.action}</p></div>
  </details>)}</div>;
}

/** A small line of a series, oldest on the left. Single series, so no legend; the tile label names it. */
export function Sparkline({ values, label }: { values: number[]; label: string }) {
  if (values.length < 2 || values.every(v => v === 0)) return <div className="gc-spark" aria-hidden />;
  const max = Math.max(...values, 1);
  const w = 100;
  const h = 28;
  const step = w / (values.length - 1);
  const pts = values.map((v, i) => `${(i * step).toFixed(2)},${(h - 2 - (v / max) * (h - 4)).toFixed(2)}`);
  return <svg className="gc-spark" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" role="img" aria-label={`${label}每日走势：${values.join("、")}`}>
    <title>{`${label}每天：${values.join(" → ")}`}</title>
    <polygon points={`0,${h} ${pts.join(" ")} ${w},${h}`} fill="currentColor" opacity="0.08" />
    <polyline points={pts.join(" ")} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
  </svg>;
}

export type Kpi = { label: string; value: string | null; unit?: string; hint?: ReactNode; tone?: "red" | "yellow"; spark?: number[]; delta?: { text: string; dir: "up" | "down" | "flat" }; title?: string };

export function KpiGrid({ items }: { items: Kpi[] }) {
  return <div className="gc-kpis">{items.map(item => <div key={item.label} className="gc-kpi" data-tone={item.tone} title={item.title}>
    <div className="gc-kpi-label"><span>{item.label}</span>{item.tone ? <Severity level={item.tone} /> : item.delta && <span className="gc-delta" data-dir={item.delta.dir}>{item.delta.text}</span>}</div>
    {item.value === null ? <div className="gc-kpi-value" data-empty>—<small>暂无数据</small></div> : <div className="gc-kpi-value">{item.value}{item.unit && <small>{item.unit}</small>}</div>}
    {item.spark && <Sparkline values={item.spark} label={item.label} />}
    {item.hint && <div className="gc-kpi-hint">{item.hint}</div>}
  </div>)}</div>;
}

export type FunnelStep = { label: string; count: number; total: number; previous: number; lost: number };

/** Index of the step that loses the largest share of the step before it (needs at least one person before). */
export function worstStep(steps: FunnelStep[]) {
  let worst = -1;
  steps.forEach((step, index) => {
    if (index === 0 || step.previous <= 0) return;
    if (worst < 0 || step.lost / step.previous > steps[worst].lost / steps[worst].previous) worst = index;
  });
  return worst;
}

export const pctText = (part: number, whole: number) => whole ? `${Math.round((part / whole) * 1000) / 10}%` : "—";

export function FunnelBars({ steps }: { steps: FunnelStep[] }) {
  const top = Math.max(steps[0]?.count ?? 0, 1);
  const worst = worstStep(steps);
  return <ol className="gc-funnel" style={{ ["--gc-steps" as string]: steps.length }}>{steps.map((step, index) => {
    const lossPct = index && step.previous ? Math.round((step.lost / step.previous) * 100) : 0;
    const tip = `${step.label}：${step.count} 人，占全部访客 ${pctText(step.count, step.total)}${index ? `；比上一步少 ${step.lost} 人（${lossPct}%）` : ""}`;
    return <li key={step.label} className="gc-step" data-hot={index === worst && step.lost > 0 ? "" : undefined} title={tip}>
      <div className="gc-step-bar"><span style={{ height: `${Math.max(1.5, (step.count / top) * 100)}%` }} /></div>
      <div className="gc-step-name">{index + 1}. {step.label}</div>
      <div className="gc-step-num">{step.count.toLocaleString()}<small>{pctText(step.count, step.total)}</small></div>
      <div className="gc-step-loss">{index ? (step.lost ? `−${step.lost} 人 · 流失 ${lossPct}%` : "没有流失") : "起点"}</div>
    </li>;
  })}</ol>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="gc-empty"><span className="gc-empty-icon" aria-hidden><svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M2.5 8h11M8 2.5v11" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity=".5" /></svg></span>{children}</div>;
}

type Cell = string | number | { text: ReactNode; title?: string; className?: string };
export type Column = { label: string; num?: boolean; wrap?: boolean };

/** Sticky header, one-line rows that truncate (full text on hover); numbers right-aligned. */
export function DataTable({ columns, rows, empty = "暂无记录", scroll, rowProps, widths }: {
  columns: Array<string | Column>; rows: Cell[][]; empty?: ReactNode; scroll?: boolean;
  rowProps?: (index: number) => { "data-muted"?: string; "data-total"?: string } | undefined;
  /** Fixed column widths (CSS lengths, one per column; leave "" to share the rest). Keeps wide tables from scrolling sideways. */
  widths?: string[];
}) {
  const cols = columns.map(c => typeof c === "string" ? { label: c } : c);
  if (rows.length === 0) return <div className="gc-tablewrap"><Empty>{empty}</Empty></div>;
  return <div className="gc-tablewrap" data-scroll={scroll ? "" : undefined}><table className="gc-table" data-fit={widths ? "" : undefined}>
    {widths && <colgroup>{cols.map((col, index) => <col key={col.label} style={{ width: widths[index] || undefined }} />)}</colgroup>}
    <thead><tr>{cols.map(col => <th key={col.label} className={col.num ? "gc-num" : undefined} scope="col">{col.label}</th>)}</tr></thead>
    <tbody>{rows.map((row, index) => <tr key={index} {...rowProps?.(index)}>{row.map((cell, i) => {
      const col = cols[i] ?? { label: "" };
      const obj = typeof cell === "object" ? cell : null;
      const text = obj ? obj.text : typeof cell === "number" ? cell.toLocaleString() : String(cell);
      const title = obj ? obj.title : typeof cell === "string" && cell.length > 24 ? cell : undefined;
      return <td key={i} title={title} className={[col.num && "gc-num", col.wrap && "gc-wrap", i === 0 && "gc-strong", obj?.className].filter(Boolean).join(" ") || undefined}>{text}</td>;
    })}</tr>)}</tbody>
  </table></div>;
}

/** A number with a thin bar showing its size against the column's largest value. */
export function CellBar({ value, max }: { value: number; max: number }) {
  return <span className="gc-cellbar"><span>{value.toLocaleString()}</span><span className="gc-cellbar-track"><i style={{ width: `${max && value ? Math.max(3, (value / max) * 100) : 0}%` }} /></span></span>;
}

export function Tiles({ items }: { items: Array<{ label: string; value: ReactNode; hint?: ReactNode }> }) {
  return <div className="gc-tiles">{items.map(item => <div key={item.label} className="gc-tile"><span>{item.label}</span><strong>{item.value}</strong>{item.hint && <em>{item.hint}</em>}</div>)}</div>;
}
