import "@/components/admin/growth/growth.css";

/** Shown while the growth numbers are counted (first load and switching the time range). */
export default function GrowthLoading() {
  const block = (height: number, key?: string | number) => <div key={key} className="gc-skel" style={{ height }} />;
  return <div className="gc-page"><div className="gc-root" aria-busy="true" aria-label="正在统计增长数据">
    <div className="gc-head"><div className="flex flex-col gap-2"><div className="gc-skel" style={{ width: 180, height: 34 }} /><div className="gc-skel" style={{ width: 420, height: 16 }} /></div><div className="gc-skel" style={{ width: 320, height: 36 }} /></div>
    {block(44)}
    <div className="gc-diag">{block(240, "a")}{block(240, "b")}</div>
    <div className="gc-kpis">{Array.from({ length: 8 }, (_, i) => <div key={i} className="gc-kpi"><div className="gc-skel" style={{ width: "50%", height: 14 }} /><div className="gc-skel" style={{ width: "40%", height: 30 }} /><div className="gc-skel" style={{ height: 28 }} /></div>)}</div>
    {block(260)}
    <p className="gc-note text-center">正在统计…</p>
  </div></div>;
}
