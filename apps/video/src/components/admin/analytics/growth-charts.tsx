"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

/** One colour per channel, the same in every chart on the page. */
export const CHANNEL_COLORS: Record<string, string> = {
  "搜索（SEO）": "#2563eb",
  "AI 搜索（GEO）": "#7c3aed",
  社媒: "#db2777",
  广告: "#d97706",
  外链和导航站: "#059669",
  直接访问: "#64748b",
};
const SERIES = { visitors: "#2563eb", newUsers: "#059669", generated: "#d97706", paid: "#db2777" };
const tick = { fill: "var(--muted-foreground)", fontSize: 12 };
const tooltip = { contentStyle: { background: "var(--background)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 } };
const short = (day: string) => day.slice(5);

function Frame({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <figure className="rounded-xl border border-border bg-background p-4">
      <figcaption className="mb-3"><p className="font-medium">{title}</p><p className="mt-1 text-xs text-muted-foreground">{note}</p></figcaption>
      {children}
    </figure>
  );
}
const Empty = ({ text }: { text: string }) => <p className="flex h-[220px] items-center justify-center text-sm text-muted-foreground">{text}</p>;

export type GrowthChartsProps = {
  /** Oldest day first. */
  trend: Array<{ day: string; visitors: number; newUsers: number; generated: number; paid: number }>;
  /** Oldest day first; one key per channel label. */
  channelTrend: Array<Record<string, number | string>>;
  channels: Array<{ label: string; visitors: number; registered: number }>;
  referrals: Array<{ source: string; channel: string; visitors: number; registered: number }>;
  funnel: Array<{ label: string; count: number }>;
};

export function GrowthCharts({ trend, channelTrend, channels, referrals, funnel }: GrowthChartsProps) {
  const anyVisitors = trend.some(row => row.visitors > 0);
  const channelLabels = Object.keys(CHANNEL_COLORS);
  const top = funnel[0]?.count ?? 0;
  const funnelRows = funnel.map(step => ({ ...step, share: top ? `${step.count} 人 · ${Math.round((step.count / top) * 100)}%` : "0 人" }));
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <Frame title="流量和用户增长" note="每天来了多少团队以外的访客，其中多少人注册、生成、付费。线往上走就是在涨。">
        {anyVisitors ? (
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={trend} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis dataKey="day" tickFormatter={short} tick={tick} />
              <YAxis allowDecimals={false} tick={tick} width={32} />
              <Tooltip {...tooltip} />
              <Legend itemSorter={null} />
              <Line type="monotone" dataKey="visitors" name="访客" stroke={SERIES.visitors} strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />
              <Line type="monotone" dataKey="newUsers" name="新注册" stroke={SERIES.newUsers} strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />
              <Line type="monotone" dataKey="generated" name="注册后生成" stroke={SERIES.generated} strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />
              <Line type="monotone" dataKey="paid" name="注册后付费" stroke={SERIES.paid} strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        ) : <Empty text="这段时间还没有团队以外的访客" />}
      </Frame>

      <Frame title="每天的新访客来自哪个渠道" note="按访客第一次来的那天和来源渠道堆叠。哪种颜色变厚，就是哪个渠道在起量。">
        {anyVisitors ? (
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={channelTrend} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis dataKey="day" tickFormatter={short} tick={tick} />
              <YAxis allowDecimals={false} tick={tick} width={32} />
              <Tooltip {...tooltip} />
              <Legend itemSorter={null} />
              {channelLabels.map(label => <Area key={label} type="monotone" dataKey={label} stackId="channels" stroke={CHANNEL_COLORS[label]} fill={CHANNEL_COLORS[label]} fillOpacity={0.7} isAnimationActive={false} />)}
            </AreaChart>
          </ResponsiveContainer>
        ) : <Empty text="这段时间还没有团队以外的访客" />}
      </Frame>

      <Frame title="各渠道带来的访客和注册" note="深色是访客，浅色是其中注册的人。条越长，这个渠道带来的人越多。">
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={channels} layout="vertical" margin={{ top: 0, right: 32, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} className="stroke-muted" />
            <XAxis type="number" allowDecimals={false} tick={tick} />
            <YAxis type="category" dataKey="label" tick={tick} width={124} />
            <Tooltip {...tooltip} />
            <Bar dataKey="visitors" name="访客" radius={[0, 4, 4, 0]} isAnimationActive={false}>
              {channels.map(row => <Cell key={row.label} fill={CHANNEL_COLORS[row.label] ?? "#64748b"} />)}
              <LabelList dataKey="visitors" position="right" style={tick} />
            </Bar>
            <Bar dataKey="registered" name="注册" radius={[0, 4, 4, 0]} isAnimationActive={false}>
              {channels.map(row => <Cell key={row.label} fill={CHANNEL_COLORS[row.label] ?? "#64748b"} fillOpacity={0.4} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </Frame>

      <Frame title="外链和站外来源带来的点击" note="每个站外来源（外链、导航站、帖子、搜索、AI）带来了几个访客。新加的外链有人点进来，就会出现在这里。">
        {referrals.length ? (
          <ResponsiveContainer width="100%" height={Math.max(260, referrals.length * 30)}>
            <BarChart data={referrals} layout="vertical" margin={{ top: 0, right: 32, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" horizontal={false} className="stroke-muted" />
              <XAxis type="number" allowDecimals={false} tick={tick} />
              <YAxis type="category" dataKey="source" tick={tick} width={132} />
              <Tooltip {...tooltip} />
              <Bar dataKey="visitors" name="访客" radius={[0, 4, 4, 0]} isAnimationActive={false}>
                {referrals.map(row => <Cell key={row.source} fill={CHANNEL_COLORS[row.channel] ?? "#059669"} />)}
                <LabelList dataKey="visitors" position="right" style={tick} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : <Empty text="还没有任何外链或站外来源带来访客。外链生效后，这里会按站点列出点击。" />}
      </Frame>

      <div className="xl:col-span-2">
        <Frame title="访客走到了哪一步" note="从来到网站到付费，每一步还剩多少人。条突然变短的地方，就是流失最多的一步。">
          {top ? (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={funnelRows} layout="vertical" margin={{ top: 0, right: 128, left: 0, bottom: 0 }}>
                <XAxis type="number" hide domain={[0, top]} />
                <YAxis type="category" dataKey="label" tick={tick} width={132} />
                <Tooltip {...tooltip} />
                <Bar dataKey="count" name="人数" fill="#2563eb" radius={[0, 4, 4, 0]} isAnimationActive={false}>
                  <LabelList dataKey="share" position="right" style={tick} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : <Empty text="这段时间还没有团队以外的访客" />}
        </Frame>
      </div>
    </div>
  );
}
