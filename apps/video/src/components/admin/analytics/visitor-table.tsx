"use client";

import { useMemo, useState } from "react";

/** One visitor as the admin list shows it. Times are unix seconds. */
export type VisitorRow = {
  id: string; lastSeen: number; firstSeen: number; channelLabel: string; source: string; medium: string; campaign: string;
  landing: string; exitPage: string; country: string; device: string; browser: string; os: string; language: string; siteLanguage: string;
  returning: boolean; visitDays: number; activeSeconds: number; stageLabel: string; actions: string[]; pageViews: number; distinctPaths: string[];
};

/** Columns that may wrap: pages, actions and the path list. The rest stay on one line. */
const WRAP = new Set([4, 5, 10, 13, 15]);
const time = (seconds: number) => new Date(seconds * 1000).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour12: false });
const duration = (seconds: number) => seconds <= 0 ? "不到 15 秒" : seconds < 60 ? `${seconds} 秒` : seconds < 3600 ? `${Math.round(seconds / 60)} 分钟` : `${(seconds / 3600).toFixed(1)} 小时`;

/** Options with how many visitors each has, most first. */
function options(rows: VisitorRow[], pick: (row: VisitorRow) => string) {
  const counts = new Map<string, number>();
  for (const row of rows) counts.set(pick(row), (counts.get(pick(row)) || 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

type Picked = Set<string>;
const NONE: Picked = new Set();
const keep = (picked: Picked, value: string) => picked.size === 0 || picked.has(value);

/** A dropdown of checkboxes: nothing ticked means everyone. */
function Filter({ label, picked, onChange, items }: { label: string; picked: Picked; onChange: (next: Picked) => void; items: Array<[string, number]> }) {
  const toggle = (name: string) => { const next = new Set(picked); if (next.has(name)) next.delete(name); else next.add(name); onChange(next); };
  const summary = picked.size === 0 ? "全部" : picked.size === 1 ? [...picked][0] : `已选 ${picked.size} 项`;
  return <div className="flex flex-col gap-1 text-xs text-muted-foreground">{label}
    <details className="relative">
      <summary className="flex w-44 cursor-pointer list-none items-center justify-between rounded-lg border border-border bg-background px-2 py-1.5 text-sm text-foreground"><span className="truncate">{summary}</span><span aria-hidden>▾</span></summary>
      <div className="absolute z-20 mt-1 max-h-72 w-64 overflow-y-auto rounded-lg border border-border bg-popover p-1 text-sm text-foreground shadow-lg">
        <button type="button" onClick={() => onChange(NONE)} className="w-full rounded px-2 py-1.5 text-left hover:bg-muted">全部（不筛选）</button>
        {items.map(([name, count]) => <label key={name} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 hover:bg-muted">
          <input type="checkbox" checked={picked.has(name)} onChange={() => toggle(name)} />
          <span className="truncate">{name}</span><span className="ml-auto text-muted-foreground">{count}</span>
        </label>)}
      </div>
    </details>
  </div>;
}

const DIRECT = "直接访问";

/** Where the shown visitors landed, how far they got and whether they signed up. */
function Summary({ rows }: { rows: VisitorRow[] }) {
  if (rows.length === 0) return null;
  const top = (pick: (row: VisitorRow) => string) => options(rows, pick).slice(0, 3).map(([name, count]) => `${name} ${count}`).join("、");
  const deeper = rows.filter(row => row.pageViews > 1).length;
  const signed = rows.filter(row => ["已注册", "已生成", "已付费"].includes(row.stageLabel)).length;
  return <div className="mb-4 grid gap-2 rounded-xl border border-border bg-background p-3 text-sm sm:grid-cols-2">
    <p><span className="text-muted-foreground">主要来源：</span>{top(row => row.source)}</p>
    <p><span className="text-muted-foreground">主要落地页：</span>{top(row => row.landing)}</p>
    <p><span className="text-muted-foreground">走到哪一步：</span>{top(row => row.stageLabel)}</p>
    <p><span className="text-muted-foreground">看了不止一页：</span>{deeper} 人（{Math.round(deeper / rows.length * 100)}%），注册 {signed} 人</p>
  </div>;
}

export function VisitorTable({ visitors, countryNames }: { visitors: VisitorRow[]; countryNames: Record<string, string> }) {
  const [channel, setChannel] = useState<Picked>(NONE);
  const [source, setSource] = useState<Picked>(NONE);
  const [stage, setStage] = useState<Picked>(NONE);
  const [country, setCountry] = useState<Picked>(NONE);
  const [kind, setKind] = useState<Picked>(NONE);
  const countryOf = (row: VisitorRow) => countryNames[row.country] || "未知";
  const kindOf = (row: VisitorRow) => row.returning ? "回访" : "新访客";
  // The source list follows the chosen channels, so it only offers sources those channels have.
  const inChannel = useMemo(() => visitors.filter(row => keep(channel, row.channelLabel)), [visitors, channel]);
  const shown = inChannel.filter(row => keep(source, row.source) && keep(stage, row.stageLabel) && keep(country, countryOf(row)) && keep(kind, kindOf(row)));
  const pickChannel = (next: Picked) => { setChannel(next); setSource(NONE); };
  const channelItems = options(visitors, row => row.channelLabel);
  const outsideOnly = () => pickChannel(new Set(channelItems.map(([name]) => name).filter(name => name !== DIRECT)));
  const filtered = [channel, source, stage, country, kind].some(picked => picked.size > 0);
  const columns = ["最近活动（北京时间）", "渠道", "来源", "推广活动", "落地页", "离开时在", "国家或地区", "设备", "浏览器和系统", "语言", "新访客或回访", "停留", "走到哪一步", "做过什么", "浏览页数", "看过的页面"];

  return <div>
    <div className="mb-4 flex flex-wrap items-end gap-3">
      <Filter label="渠道" picked={channel} onChange={pickChannel} items={channelItems} />
      <Filter label="来源" picked={source} onChange={setSource} items={options(inChannel, row => row.source)} />
      <Filter label="走到哪一步" picked={stage} onChange={setStage} items={options(visitors, row => row.stageLabel)} />
      <Filter label="国家或地区" picked={country} onChange={setCountry} items={options(visitors, countryOf)} />
      <Filter label="新访客或回访" picked={kind} onChange={setKind} items={options(visitors, kindOf)} />
      <button type="button" onClick={outsideOnly} className="rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-muted">只看站外来的（去掉直接访问）</button>
      {filtered && <button type="button" onClick={() => { pickChannel(NONE); setStage(NONE); setCountry(NONE); setKind(NONE); }} className="rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-muted">清除筛选</button>}
      <span className="pb-1.5 text-sm text-muted-foreground">{filtered ? `筛出 ${shown.length} 个，共 ${visitors.length} 个` : `共 ${visitors.length} 个`}</span>
    </div>
    <Summary rows={shown} />
    <div className="overflow-x-auto"><table className="w-full text-left text-sm">
      <thead className="text-muted-foreground"><tr>{columns.map(column => <th key={column} className="whitespace-nowrap border-b border-border px-3 py-3 font-medium">{column}</th>)}</tr></thead>
      <tbody>{shown.map(row => <tr key={row.id} className="border-b border-border/70">{[
        time(row.lastSeen), row.channelLabel, row.source, [row.medium, row.campaign].filter(Boolean).join(" / ") || "—", row.landing, row.exitPage,
        countryOf(row), row.device, [row.browser, row.os].filter(Boolean).join(" / ") || "—",
        [row.language, `${row.siteLanguage}页`].filter(Boolean).join(" · "),
        row.returning ? `回访，来过 ${row.visitDays} 天（首次 ${time(row.firstSeen)}）` : "新访客", duration(row.activeSeconds),
        row.stageLabel, row.actions.join("、") || "—", row.pageViews, row.distinctPaths.slice(0, 10).join(" → "),
      ].map((cell, index) => <td key={index} className={`max-w-[30rem] px-3 py-3 align-top ${WRAP.has(index) ? "min-w-40 break-words" : "whitespace-nowrap"}`}>{cell}</td>)}</tr>)}</tbody>
    </table>{shown.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">{filtered ? "没有符合筛选条件的访客" : "暂无记录"}</p>}</div>
  </div>;
}
