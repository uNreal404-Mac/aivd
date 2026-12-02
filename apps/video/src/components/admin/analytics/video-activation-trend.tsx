"use client";

import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type CohortDay = { day: string; registered: number; firstVideo: number; firstVideoCompleted: number };

export function VideoActivationTrend({ cohorts }: { cohorts: CohortDay[] }) {
  const data = cohorts.map(row => ({
    day: row.day,
    firstVideoRate: row.registered ? Number((row.firstVideo / row.registered * 100).toFixed(1)) : 0,
    firstVideoSuccessRate: row.firstVideo ? Number((row.firstVideoCompleted / row.firstVideo * 100).toFixed(1)) : null,
  }));

  return <section className="rounded-2xl border border-border bg-card p-5">
    <h2 className="font-semibold">首视频转化趋势</h2>
    <p className="mt-1 text-xs text-muted-foreground">按注册日期分组；首视频转化率 = 提交过视频的注册用户 / 当日注册用户，首视频成功率 = 首条视频已完成的用户 / 提交过视频的注册用户。</p>
    <div className="mt-5 h-72">{data.length ? <ResponsiveContainer width="100%" height="100%"><LineChart data={data}><CartesianGrid stroke="#343943" strokeDasharray="3 3" /><XAxis dataKey="day" tick={{ fontSize: 11 }} /><YAxis domain={[0, 100]} unit="%" /><Tooltip formatter={(value) => value == null ? "—" : `${value}%`} /><Legend /><Line name="首视频转化率" dataKey="firstVideoRate" stroke="#a78bfa" strokeWidth={2} dot /><Line name="首视频成功率" dataKey="firstVideoSuccessRate" stroke="#34d399" strokeWidth={2} dot /></LineChart></ResponsiveContainer> : <div className="grid h-full place-items-center text-sm text-muted-foreground">所选时间范围暂无注册用户</div>}</div>
  </section>;
}
