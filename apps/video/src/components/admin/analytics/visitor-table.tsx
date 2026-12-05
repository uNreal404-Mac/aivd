"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

/** One visitor as the admin list shows it. Times are unix seconds. `suspected` is why it looks automated ("" when it looks real). */
export type VisitorRow = {
  id: string; lastSeen: number; firstSeen: number; channelLabel: string; source: string; medium: string; campaign: string;
  landing: string; exitPage: string; country: string; device: string; browser: string; os: string; language: string; siteLanguage: string;
  returning: boolean; visitDays: number; activeSeconds: number; stageLabel: string; actions: string[]; pageViews: number; distinctPaths: string[];
  suspected?: string;
};

/** The funnel steps in order, as VISITOR_STAGES names them; the pips show how far along a visitor got. */
const STAGES = ["只看了一页就走", "停留或多看了几页", "看了生成器或定价", "已注册", "已生成", "已付费"];
const time = (seconds: number) => new Date(seconds * 1000).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour12: false });
const shortTime = (seconds: number) => new Date(seconds * 1000).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour12: false, month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
const duration = (seconds: number) => seconds <= 0 ? "不到 15 秒" : seconds < 60 ? `${seconds} 秒` : seconds < 3600 ? `${Math.round(seconds / 60)} 分钟` : `${(seconds / 3600).toFixed(1)} 小时`;
/** Actions that mean money or trouble, shown first and coloured. */
const ACTION_TONE: Record<string, string> = { 点了套餐: "accent", 支付报错: "bad", 支付中途返回: "warn", 积分不足被拦: "warn", 弹出登录框: "warn", 下载了结果: "good", 分享了作品: "good", 保存了画布: "good" };

/** Options with how many visitors each has, most first. */
function options(rows: VisitorRow[], pick: (row: VisitorRow) => string) {
  const counts = new Map<string, number>();
  for (const row of rows) counts.set(pick(row), (counts.get(pick(row)) || 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

type Picked = Set<string>;
const NONE: Picked = new Set();
const keep = (picked: Picked, value: string) => picked.size === 0 || picked.has(value);

const Caret = () => <svg viewBox="0 0 16 16" fill="none" aria-hidden><path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>;

/** Closes every open dropdown in the toolbar on an outside click or Escape. */
function useCloseMenus(box: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const close = (event: Event) => {
      const menus = box.current?.querySelectorAll<HTMLDetailsElement>("details[open]");
      menus?.forEach(menu => {
        if (event instanceof KeyboardEvent ? event.key === "Escape" : !menu.contains(event.target as Node)) menu.open = false;
      });
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", close); };
  }, [box]);
}

/** A dropdown of checkboxes: nothing ticked means everyone. */
function Filter({ label, picked, onChange, items }: { label: string; picked: Picked; onChange: (next: Picked) => void; items: Array<[string, number]> }) {
  const toggle = (name: string) => { const next = new Set(picked); if (next.has(name)) next.delete(name); else next.add(name); onChange(next); };
  const summary = picked.size === 0 ? "全部" : picked.size === 1 ? [...picked][0] : `${picked.size} 项`;
  return <details className="gc-dd">
    <summary className="gc-ctl" data-active={picked.size > 0 ? "true" : undefined} aria-label={`${label}：${summary}`}>
      <span className="gc-ctl-key">{label}</span><span className="gc-ctl-val">{summary}</span><Caret />
    </summary>
    <div className="gc-dd-menu">
      <button type="button" onClick={() => onChange(NONE)} className="gc-opt-reset">全部（不筛选）</button>
      {items.map(([name, count]) => <label key={name} className="gc-opt">
        <input type="checkbox" checked={picked.has(name)} onChange={() => toggle(name)} />
        <span title={name}>{name}</span><em>{count}</em>
      </label>)}
    </div>
  </details>;
}

const DIRECT = "直接访问";
/** Main-table columns and widths (fixed layout, so long values truncate instead of stretching rows). Everything else is in the detail drawer. */
const COLUMNS: Array<[string, string]> = [["最近活动 · 类型", "128px"], ["渠道 · 来源", "auto"], ["落地页", "auto"], ["地区 · 设备", "132px"], ["停留", "88px"], ["走到哪一步", "184px"], ["关键动作", "auto"], ["", "28px"]];

/** Where the shown visitors came from, landed and got to, and whether they signed up. */
function Summary({ rows }: { rows: VisitorRow[] }) {
  if (rows.length === 0) return null;
  const top = (pick: (row: VisitorRow) => string) => options(rows, pick).slice(0, 3).map(([name, count]) => `${name} ${count}`).join("、");
  const deeper = rows.filter(row => row.pageViews > 1).length;
  const signed = rows.filter(row => ["已注册", "已生成", "已付费"].includes(row.stageLabel)).length;
  const cells: Array<[string, string]> = [
    ["主要来源", top(row => row.source)], ["主要落地页", top(row => row.landing)], ["走到哪一步", top(row => row.stageLabel)],
    ["看了不止一页", `${deeper} 人（${Math.round(deeper / rows.length * 100)}%），注册 ${signed} 人`],
  ];
  return <div className="gc-summary">{cells.map(([label, text]) => <div key={label}><span>{label}</span><p title={text}>{text}</p></div>)}</div>;
}

function Stage({ label }: { label: string }) {
  const at = STAGES.indexOf(label);
  return <span className="gc-stage" title={label}><span className="gc-pips" data-paid={at === 5 ? "" : undefined} aria-hidden>{STAGES.map((_, i) => <i key={i} data-on={i <= at ? "" : undefined} />)}</span><span>{label}</span></span>;
}

function ActionTags({ row, max = 1 }: { row: VisitorRow; max?: number }) {
  const sorted = [...row.actions].sort((a, b) => Number(Boolean(ACTION_TONE[b])) - Number(Boolean(ACTION_TONE[a])));
  const shown = sorted.slice(0, row.suspected ? 0 : max);
  const rest = sorted.length - shown.length;
  if (!row.suspected && sorted.length === 0) return <span className="text-[color:var(--ds-text-4)]">—</span>;
  return <span className="gc-tags" title={[row.suspected && `疑似自动：${row.suspected}`, ...sorted].filter(Boolean).join("、")}>
    {row.suspected && <span className="gc-tag" data-tone="warn"><span className="gc-tag-text">疑似自动</span></span>}
    {shown.map(action => <span key={action} className="gc-tag" data-tone={ACTION_TONE[action]}><span className="gc-tag-text">{action}</span></span>)}
    {rest > 0 && <span className="gc-tag gc-tag-more">+{rest}</span>}
  </span>;
}

function Detail({ row, countryOf, onClose, onStep, position }: { row: VisitorRow; countryOf: (row: VisitorRow) => string; onClose: () => void; onStep: (delta: number) => void; position: string }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { closeRef.current?.focus(); }, [row.id]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      else if (event.key === "ArrowDown" || event.key === "j") { event.preventDefault(); onStep(1); }
      else if (event.key === "ArrowUp" || event.key === "k") { event.preventDefault(); onStep(-1); }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, onStep]);
  const fields = (list: Array<[string, React.ReactNode]>) => <dl className="gc-dl">{list.map(([k, v]) => <div key={k} className="contents"><dt>{k}</dt><dd>{v || "—"}</dd></div>)}</dl>;
  return <>
    <div className="gc-scrim" onClick={onClose} aria-hidden />
    <dialog open className="gc-drawer" aria-modal="true" aria-label="访客详情">
      <div className="gc-drawer-head">
        <div className="min-w-0">
          <p className="gc-eyebrow">访客详情 · {position}</p>
          <p className="mt-1 truncate text-[length:var(--ds-fs-md)] font-semibold">{row.channelLabel} · {row.source}</p>
          <p className="mt-1 text-[length:var(--ds-fs-xs)] text-[color:var(--ds-text-4)]">最近活动 {time(row.lastSeen)}（北京时间）</p>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" className="gc-iconbtn" onClick={() => onStep(-1)} aria-label="上一个访客" title="上一个（↑ 或 k）"><svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M4 10l4-4 4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg></button>
          <button type="button" className="gc-iconbtn" onClick={() => onStep(1)} aria-label="下一个访客" title="下一个（↓ 或 j）"><svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg></button>
          <button ref={closeRef} type="button" className="gc-iconbtn" onClick={onClose} aria-label="关闭" title="关闭（Esc）"><svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg></button>
        </div>
      </div>
      <div className="gc-drawer-body">
        {row.suspected && <p className="gc-chip w-fit" data-tone="red"><b>疑似自动或秒退</b>{row.suspected}</p>}
        <div><p className="gc-sublabel mt-0">走到哪一步</p><Stage label={row.stageLabel} /></div>
        <div><p className="gc-sublabel mt-0">做过什么</p>{row.actions.length ? <div className="flex flex-wrap gap-1.5">{row.actions.map(action => <span key={action} className="gc-tag" data-tone={ACTION_TONE[action]}>{action}</span>)}</div> : <p className="text-[color:var(--ds-text-4)]">除了打开页面没有其他动作</p>}</div>
        <div><p className="gc-sublabel mt-0">这次访问</p>{fields([
          ["类型", row.returning ? `回访，来过 ${row.visitDays} 天` : "新访客"], ["首次来访", time(row.firstSeen)], ["停留", duration(row.activeSeconds)],
          ["浏览页数", `${row.pageViews} 次（${row.distinctPaths.length} 个不同页面）`], ["落地页", row.landing], ["离开时在", row.exitPage],
        ])}</div>
        <div><p className="gc-sublabel mt-0">来源</p>{fields([["渠道", row.channelLabel], ["来源", row.source], ["媒介", row.medium], ["推广活动", row.campaign]])}</div>
        <div><p className="gc-sublabel mt-0">环境</p>{fields([
          ["国家或地区", countryOf(row)], ["设备", row.device], ["浏览器和系统", [row.browser, row.os].filter(Boolean).join(" / ")],
          ["浏览器语言", row.language], ["看的语言版本", `${row.siteLanguage}页`],
        ])}</div>
        <div><p className="gc-sublabel mt-0">看过的页面（按先后，去重）</p><ol className="gc-timeline">{row.distinctPaths.map(path => <li key={path}>{path}</li>)}</ol></div>
      </div>
    </dialog>
  </>;
}

export function VisitorTable({ visitors, countryNames }: { visitors: VisitorRow[]; countryNames: Record<string, string> }) {
  const [channel, setChannel] = useState<Picked>(NONE);
  const [source, setSource] = useState<Picked>(NONE);
  const [stage, setStage] = useState<Picked>(NONE);
  const [country, setCountry] = useState<Picked>(NONE);
  const [kind, setKind] = useState<Picked>(NONE);
  // Probable bots and instant bounces stay out of the default view (the same rule as the channel table); one click shows them.
  const [hideSuspected, setHideSuspected] = useState(true);
  const [openId, setOpenId] = useState<string | null>(null);
  const toolbar = useRef<HTMLDivElement>(null);
  useCloseMenus(toolbar);
  const countryOf = useCallback((row: VisitorRow) => countryNames[row.country] || "未知", [countryNames]);
  const kindOf = (row: VisitorRow) => row.returning ? "回访" : "新访客";
  const suspectedCount = useMemo(() => visitors.filter(row => row.suspected).length, [visitors]);
  const pool = useMemo(() => hideSuspected ? visitors.filter(row => !row.suspected) : visitors, [visitors, hideSuspected]);
  // The source list follows the chosen channels, so it only offers sources those channels have.
  const inChannel = useMemo(() => pool.filter(row => keep(channel, row.channelLabel)), [pool, channel]);
  const shown = inChannel.filter(row => keep(source, row.source) && keep(stage, row.stageLabel) && keep(country, countryOf(row)) && keep(kind, kindOf(row)));
  const pickChannel = (next: Picked) => { setChannel(next); setSource(NONE); };
  const channelItems = options(pool, row => row.channelLabel);
  const outsideNames = channelItems.map(([name]) => name).filter(name => name !== DIRECT);
  const outsideOn = channel.size > 0 && channel.size === outsideNames.length && outsideNames.every(name => channel.has(name));
  const toggleOutside = () => pickChannel(outsideOn ? NONE : new Set(outsideNames));
  const filtered = [channel, source, stage, country, kind].some(picked => picked.size > 0);
  const moreCount = source.size + kind.size;
  const clear = () => { pickChannel(NONE); setStage(NONE); setCountry(NONE); setKind(NONE); };

  const openIndex = shown.findIndex(row => row.id === openId);
  const openRow = openIndex >= 0 ? shown[openIndex] : null;
  const step = useCallback((delta: number) => {
    if (openIndex < 0) return;
    const next = shown[Math.min(shown.length - 1, Math.max(0, openIndex + delta))];
    if (next) { setOpenId(next.id); document.getElementById(`visitor-${next.id}`)?.scrollIntoView({ block: "nearest" }); }
  }, [openIndex, shown]);
  const close = useCallback(() => { const id = openId; setOpenId(null); if (id) document.getElementById(`visitor-${id}`)?.focus(); }, [openId]);

  return <div>
    <div ref={toolbar} className="gc-toolbar">
      <Filter label="渠道" picked={channel} onChange={pickChannel} items={channelItems} />
      <Filter label="走到哪一步" picked={stage} onChange={setStage} items={options(pool, row => row.stageLabel)} />
      <Filter label="国家或地区" picked={country} onChange={setCountry} items={options(pool, countryOf)} />
      <details className="gc-dd">
        <summary className="gc-ctl" data-active={moreCount ? "true" : undefined}><svg viewBox="0 0 16 16" fill="none" aria-hidden><path d="M2.5 4h11M4.5 8h7M6.5 12h3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>更多筛选{moreCount > 0 && <span className="gc-tab-count">{moreCount}</span>}</summary>
        <div className="gc-dd-menu flex flex-col gap-2 p-3" data-wide style={{ overflow: "visible", maxHeight: "none" }}>
          <p className="gc-menu-label px-0">这些筛选同样可以多选</p>
          <Filter label="来源" picked={source} onChange={setSource} items={options(inChannel, row => row.source)} />
          <Filter label="新访客或回访" picked={kind} onChange={setKind} items={options(pool, kindOf)} />
        </div>
      </details>
      <button type="button" className="gc-ctl" data-active={outsideOn ? "true" : undefined} aria-pressed={outsideOn} onClick={toggleOutside} title="一键去掉直接访问，只看从站外来的人">只看站外来的</button>
      <button type="button" className="gc-ctl" data-active={!hideSuspected ? "true" : undefined} aria-pressed={!hideSuspected} onClick={() => { setHideSuspected(value => !value); pickChannel(NONE); }}
        title="疑似自动程序或秒退（判定规则和渠道表相同）。默认不显示，点一下把他们也列出来。">{hideSuspected ? `显示疑似自动（${suspectedCount}）` : `已含疑似自动（${suspectedCount}）`}</button>
      {filtered && <button type="button" className="gc-linkbtn" onClick={clear}>清除筛选</button>}
      <span className="gc-toolbar-spacer" />
      <span className="gc-count" aria-live="polite">显示 <b>{shown.length}</b> / {visitors.length} 个访客</span>
    </div>
    <Summary rows={shown} />
    {shown.length === 0 ? <div className="gc-tablewrap"><div className="gc-empty"><span>{filtered ? "没有符合筛选条件的访客" : hideSuspected && visitors.length ? "这段时间只有疑似自动或秒退的访客" : "这段时间还没有访客记录"}</span>{filtered && <button type="button" className="gc-linkbtn" onClick={clear}>清除筛选</button>}</div></div>
      : <div className="gc-tablewrap" style={{ maxHeight: "min(720px, calc(100vh - 220px))" }}><table className="gc-table" data-fixed>
        <colgroup>{COLUMNS.map(([label, width]) => <col key={label} style={{ width }} />)}</colgroup>
        <thead><tr>{COLUMNS.map(([label]) => label ? <th key={label} scope="col" className={label === "停留" ? "gc-num" : undefined}>{label}</th> : <th key="detail" aria-label="详情" />)}</tr></thead>
        <tbody>{shown.map(row => <tr key={row.id} id={`visitor-${row.id}`} className="gc-vrow" tabIndex={0} data-selected={row.id === openId ? "" : undefined} aria-current={row.id === openId ? "true" : undefined}
          onClick={() => setOpenId(row.id)} onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setOpenId(row.id); } }}>
          <td title={`${time(row.lastSeen)}（北京时间）${row.returning ? `\n回访，来过 ${row.visitDays} 天，首次 ${time(row.firstSeen)}` : "\n新访客"}`}><span className="gc-two" data-keep><span className="text-[color:var(--ds-text-1)]">{shortTime(row.lastSeen)}</span><span className={row.returning ? "!text-[color:var(--du-accent-text)]" : undefined}>{row.returning ? `回访 · ${row.visitDays} 天` : "新访客"}</span></span></td>
          <td><span className="gc-two"><span className="truncate">{row.channelLabel}</span><span title={[row.source, row.medium, row.campaign].filter(Boolean).join(" / ")}>{row.source}{row.campaign ? ` · ${row.campaign}` : ""}</span></span></td>
          <td title={`落地：${row.landing}\n离开：${row.exitPage}`}>{row.landing}</td>
          <td><span className="gc-two" title={[countryOf(row), row.device, row.browser, row.os, row.language && `浏览器语言 ${row.language}`, `看的是${row.siteLanguage}页`].filter(Boolean).join(" / ")}><span>{countryOf(row)} · {row.device}</span><span>{[row.browser, row.os].filter(Boolean).join(" / ") || "—"}</span></span></td>
          <td className="gc-num">{duration(row.activeSeconds)}</td>
          <td><Stage label={row.stageLabel} /></td>
          <td><ActionTags row={row} /></td>
          <td className="!px-0 text-center text-[color:var(--ds-text-4)]" aria-hidden>›</td>
        </tr>)}</tbody>
      </table></div>}
    <p className="mt-2 text-[length:var(--ds-fs-xs)] text-[color:var(--ds-text-4)]">点一行看完整详情（看过的页面、做过什么、浏览器和语言）；详情里用 <span className="gc-kbd">↑</span> <span className="gc-kbd">↓</span> 切换访客，<span className="gc-kbd">Esc</span> 关闭。</p>
    {openRow && <Detail row={openRow} countryOf={countryOf} onClose={close} onStep={step} position={`${openIndex + 1} / ${shown.length}`} />}
  </div>;
}
