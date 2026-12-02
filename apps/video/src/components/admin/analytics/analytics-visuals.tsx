"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Day = { day: string; visitors: number; signups: number; jobs: number; completed: number };
type Model = { label: string; total: number; completed?: number; failed?: number };

export function AnalyticsVisuals({ daily, models }: { daily: Day[]; models: Model[] }) {
  return <div className="grid gap-5 xl:grid-cols-2">
    <section className="rounded-2xl border border-border bg-card p-5"><h2 className="mb-1 font-semibold">每日趋势</h2><p className="mb-5 text-xs text-muted-foreground">访客、注册、生成请求与成功任务</p><div className="h-72">{daily.length ? <ResponsiveContainer width="100%" height="100%"><AreaChart data={daily}><CartesianGrid stroke="#343943" strokeDasharray="3 3" /><XAxis dataKey="day" tick={{ fontSize: 11 }} /><YAxis allowDecimals={false} /><Tooltip /><Legend /><Area name="访客" dataKey="visitors" stroke="#13d7e8" fill="#13d7e822" /><Area name="注册" dataKey="signups" stroke="#a78bfa" fill="#a78bfa22" /><Area name="生成请求" dataKey="jobs" stroke="#fbbf24" fill="#fbbf2422" /><Area name="成功" dataKey="completed" stroke="#34d399" fill="#34d39922" /></AreaChart></ResponsiveContainer> : <div className="grid h-full place-items-center text-sm text-muted-foreground">暂无趋势数据</div>}</div></section>
    <section className="rounded-2xl border border-border bg-card p-5"><h2 className="mb-1 font-semibold">模型表现</h2><p className="mb-5 text-xs text-muted-foreground">成功与失败任务</p><div className="h-72">{models.length ? <ResponsiveContainer width="100%" height="100%"><BarChart data={models} layout="vertical"><CartesianGrid stroke="#343943" strokeDasharray="3 3" /><XAxis type="number" allowDecimals={false} /><YAxis type="category" dataKey="label" width={125} tick={{ fontSize: 10 }} /><Tooltip /><Legend /><Bar name="成功" dataKey="completed" fill="#34d399" stackId="status" /><Bar name="失败" dataKey="failed" fill="#fb7185" stackId="status" /></BarChart></ResponsiveContainer> : <div className="grid h-full place-items-center text-sm text-muted-foreground">暂无模型数据</div>}</div></section>
  </div>;
}
