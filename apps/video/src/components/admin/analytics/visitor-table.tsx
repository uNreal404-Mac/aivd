"use client";

import { useMemo, useState } from "react";

/** One visitor as the admin list shows it. Times are unix seconds. */
export type VisitorRow = {
  id: string; lastSeen: number; firstSeen: number; channelLabel: string; source: string; medium: string; campaign: string;
  landing: string; exitPage: string; country: string; device: string; browser: string; os: string; language: string; siteLanguage: string;
  returning: boolean; visitDays: number; activeSeconds: number; stageLabel: string; actions: string[]; pageViews: number; distinctPaths: string[];
};

const ALL = "";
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

function Filter({ label, value, onChange, items }: { label: string; value: string; onChange: (value: string) => void; items: Array<[string, number]> }) {
  return <label className="flex flex-col gap-1 text-xs text-muted-foreground">{label}
    <select value={value} onChange={event => onChange(event.target.value)} className="w-44 rounded-lg border border-border bg-background px-2 py-1.5 text-sm text-foreground">
      <option value={ALL}>全部</option>
      {items.map(([name, count]) => <option key={name} value={name}>{name}（{count}）</option>)}
    </select>
  </label>;
}

export function VisitorTable({ visitors, countryNames }: { visitors: VisitorRow[]; countryNames: Record<string, string> }) {
  const [channel, setChannel] = useState(ALL);
  const [source, setSource] = useState(ALL);
  const [stage, setStage] = useState(ALL);
  const [country, setCountry] = useState(ALL);
  const [kind, setKind] = useState(ALL);
  const countryOf = (row: VisitorRow) => countryNames[row.country] || "未知";
  const kindOf = (row: VisitorRow) => row.returning ? "回访" : "新访客";
  // The source list follows the chosen channel, so it only offers sources that channel has.
  const inChannel = useMemo(() => visitors.filter(row => !channel || row.channelLabel === channel), [visitors, channel]);
  const shown = inChannel.filter(row => (!source || row.source === source) && (!stage || row.stageLabel === stage)
    && (!country || countryOf(row) === country) && (!kind || kindOf(row) === kind));
  const pickChannel = (value: string) => { setChannel(value); setSource(ALL); };
  const filtered = Boolean(channel || source || stage || country || kind);
  const columns = ["最近活动（北京时间）", "渠道", "来源", "推广活动", "落地页", "离开时在", "国家或地区", "设备", "浏览器和系统", "语言", "新访客或回访", "停留", "走到哪一步", "做过什么", "浏览页数", "看过的页面"];

  return <div>
    <div className="mb-4 flex flex-wrap items-end gap-3">
      <Filter label="渠道" value={channel} onChange={pickChannel} items={options(visitors, row => row.channelLabel)} />
      <Filter label="来源" value={source} onChange={setSource} items={options(inChannel, row => row.source)} />
      <Filter label="走到哪一步" value={stage} onChange={setStage} items={options(visitors, row => row.stageLabel)} />
      <Filter label="国家或地区" value={country} onChange={setCountry} items={options(visitors, countryOf)} />
      <Filter label="新访客或回访" value={kind} onChange={setKind} items={options(visitors, kindOf)} />
      {filtered && <button type="button" onClick={() => { pickChannel(ALL); setStage(ALL); setCountry(ALL); setKind(ALL); }} className="rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-muted">清除筛选</button>}
      <span className="pb-1.5 text-sm text-muted-foreground">{filtered ? `筛出 ${shown.length} 个，共 ${visitors.length} 个` : `共 ${visitors.length} 个`}</span>
    </div>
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
