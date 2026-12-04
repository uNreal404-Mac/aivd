"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, Calculator, Sparkles } from "lucide-react";

import { CONTENT_UPDATED } from "@/config/content-dates";
import { localizedHref } from "@/lib/du-home";
import {
  BENCHMARK_CSV_PATH,
  CALCULATOR_PRESETS,
  type BenchmarkRow,
  calculatorFaqs,
  estimateProductionCost,
  videoCalculatorUnits,
} from "@/lib/video-cost-calculator";
import "./video-cost-calculator.css";

const usd2 = (n: number) => `$${n.toFixed(2)}`;
const intFmt = (n: number) => n.toLocaleString("en-US");

export function VideoCostCalculator({
  lang,
  benchmarkRows,
}: {
  lang: string;
  benchmarkRows: BenchmarkRow[];
}) {
  const zh = lang.toLowerCase().startsWith("zh");
  const units = useMemo(() => videoCalculatorUnits(), []);
  const [modelId, setModelId] = useState<string>(units.find((u) => u.id === "veo-3.1")?.id ?? units[0]?.id ?? "veo-3.1");
  const [clips, setClips] = useState<number>(15);
  const [images, setImages] = useState<number>(30);
  const [includeRetakes, setIncludeRetakes] = useState<boolean>(true);
  const [presetId, setPresetId] = useState<string>("creator");

  const estimate = useMemo(
    () => estimateProductionCost({ modelId, clips, images, includeRetakes }),
    [modelId, clips, images, includeRetakes],
  );
  const faqs = useMemo(() => calculatorFaqs(zh), [zh]);
  const href = (path: string) => localizedHref(lang, path);

  const selectedRow = benchmarkRows.find((r) => r.id === estimate.model.id);

  return (
    <main className="vcc">
      <header className="vcc-hero">
        <span className="vcc-kicker">
          <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{zh ? "免费免登录 · 实时单条造价测算" : "FREE TOOL · LIVE PER-CLIP RATES"}</span>
        </span>
        <h1 className="vcc-title">
          {zh ? "AI 视频生成成本计算器" : "AI Video Generation Cost Calculator"}
        </h1>
        <p className="vcc-sub">
          {zh
            ? "输入你的月度出片量，实时对比 Veo 3.1、Kling 4.0、Seedance 2.5、Wan 2.6 与 Grok Imagine 的单条真实美元成本，算出免订阅积分包和订阅套餐哪个更省。"
            : "Estimate your exact monthly AI video budget across Veo 3.1, Kling 4.0, Seedance 2.5, Wan 2.6, and Grok Imagine. Compare no-subscription credit packs against monthly and yearly plans instantly."}
        </p>
      </header>

      <section className="vcc-grid" aria-label={zh ? "交互式成本测算" : "Interactive budget estimator"}>
        <div className="vcc-card">
          <span className="vcc-label">{zh ? "1. 选择创作场景（快速预设）" : "1. Pick a production preset"}</span>
          <div className="vcc-presets">
            {CALCULATOR_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="vcc-preset"
                data-active={presetId === preset.id || undefined}
                onClick={() => {
                  setPresetId(preset.id);
                  setClips(preset.clips);
                  setImages(preset.images);
                }}
              >
                <strong>{zh ? preset.label.zh : preset.label.en}</strong>
                <span>{zh ? preset.note.zh : preset.note.en}</span>
              </button>
            ))}
          </div>

          <span className="vcc-label">{zh ? "2. 选择目标视频模型" : "2. Choose your target video model"}</span>
          <div className="vcc-models" role="radiogroup" aria-label={zh ? "视频模型" : "Video model"}>
            {units.map((unit) => (
              <button
                key={unit.id}
                type="button"
                className="vcc-model-pill"
                data-active={estimate.model.id === unit.id || undefined}
                onClick={() => setModelId(unit.id)}
              >
                {unit.name} ({unit.credits} {zh ? "分" : "cr"})
              </button>
            ))}
          </div>

          <div className="vcc-slider-group">
            <div className="vcc-slider-head">
              <label htmlFor="vcc-clips">{zh ? "每月视频条数" : "Video clips per month"}</label>
              <strong>
                {intFmt(clips)} {zh ? "条" : "clips"}
              </strong>
            </div>
            <input
              id="vcc-clips"
              type="range"
              min={1}
              max={200}
              value={clips}
              className="vcc-range"
              onChange={(e) => {
                setPresetId("custom");
                setClips(Number(e.target.value));
              }}
            />
          </div>

          <div className="vcc-slider-group">
            <div className="vcc-slider-head">
              <label htmlFor="vcc-images">{zh ? "配套首帧 / 分镜图片张数" : "Reference / storyboard images"}</label>
              <strong>
                {intFmt(images)} {zh ? "张" : "images"}
              </strong>
            </div>
            <input
              id="vcc-images"
              type="range"
              min={0}
              max={300}
              step={5}
              value={images}
              className="vcc-range"
              onChange={(e) => {
                setPresetId("custom");
                setImages(Number(e.target.value));
              }}
            />
          </div>

          <label className="vcc-toggle">
            <input
              type="checkbox"
              checked={includeRetakes}
              onChange={(e) => setIncludeRetakes(e.target.checked)}
            />
            <span>
              {zh
                ? "包含 25% 抽卡 / 返工积分缓冲（更贴近真实花费）"
                : "Include 25% retake buffer (recommended for realistic budgets)"}
            </span>
          </label>
        </div>

        <aside className="vcc-card vcc-card-result" aria-live="polite">
          <span className="vcc-label">
            {zh ? `预估需求 · ${estimate.model.name}` : `Estimated budget · ${estimate.model.name}`}
          </span>
          <p className="vcc-stat-big">
            {intFmt(estimate.totalCredits)} {zh ? "积分" : "credits"}
          </p>
          <p className="vcc-stat-sub">
            {zh
              ? `基础消耗 ${intFmt(estimate.baseCredits)} 积分（${estimate.model.spec.zh}）${includeRetakes ? " + 25% 返工缓冲" : ""}`
              : `Base ${intFmt(estimate.baseCredits)} credits (${estimate.model.spec.en})${includeRetakes ? " + 25% retake buffer" : ""}`}
          </p>

          <div className="vcc-rec-list">
            <div className="vcc-rec">
              <span className="vcc-rec-kicker">
                {zh ? "免订阅推荐 · 1 年有效不续费" : "NO SUBSCRIPTION · VALID 1 YEAR"}
              </span>
              <div className="vcc-rec-main">
                <strong>
                  {estimate.recommendedPack.packsNeeded > 1
                    ? `${estimate.recommendedPack.packsNeeded} × ${estimate.recommendedPack.name}`
                    : estimate.recommendedPack.name}
                </strong>
                <strong>{usd2(estimate.recommendedPack.totalUsd)}</strong>
              </div>
              <p className="vcc-rec-meta">
                {zh
                  ? `折合每条 ${estimate.model.name} 约 ${usd2(estimate.recommendedPack.perClipUsd)} · 总含 ${intFmt(estimate.recommendedPack.credits * estimate.recommendedPack.packsNeeded)} 积分`
                  : `~${usd2(estimate.recommendedPack.perClipUsd)} per ${estimate.model.name} clip · ${intFmt(estimate.recommendedPack.credits * estimate.recommendedPack.packsNeeded)} credits total`}
              </p>
            </div>

            {estimate.recommendedPlan ? (
              <div className="vcc-rec">
                <span className="vcc-rec-kicker">
                  {zh ? "高频创作订阅 · 单条成本更低" : "SUBSCRIPTION · LOWER PER-CLIP RATE"}
                </span>
                <div className="vcc-rec-main">
                  <strong>{estimate.recommendedPlan.name}</strong>
                  <strong>
                    {usd2(estimate.recommendedPlan.yearlyPerMonthUsd)}
                    {zh ? "/月起" : "/mo"}
                  </strong>
                </div>
                <p className="vcc-rec-meta">
                  {zh
                    ? `月付 ${usd2(estimate.recommendedPlan.monthlyUsd)}（约 ${usd2(estimate.recommendedPlan.perClipMonthlyUsd)}/条）· 年付折合 ${usd2(estimate.recommendedPlan.perClipYearlyUsd)}/条`
                    : `Monthly ${usd2(estimate.recommendedPlan.monthlyUsd)} (~${usd2(estimate.recommendedPlan.perClipMonthlyUsd)}/clip) · Yearly ~${usd2(estimate.recommendedPlan.perClipYearlyUsd)}/clip`}
                </p>
              </div>
            ) : null}
          </div>

          <div className="vcc-actions">
            <Link href={href("/pricing#packs")} className="vcc-btn-primary">
              <span>{zh ? "前往定价页购买积分" : "View packs & buy credits"}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href={href(selectedRow?.modelHref ?? "/video")} className="vcc-btn-secondary">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>{zh ? `了解 ${estimate.model.name}` : `Explore ${estimate.model.name}`}</span>
            </Link>
          </div>
        </aside>
      </section>

      <section className="vcc-section" aria-labelledby="vcc-benchmark-title">
        <h2 id="vcc-benchmark-title" className="vcc-section-title">
          {zh ? "2026 主流 AI 视频模型真实单条成本对比表" : "2026 AI Video Model Cost-Per-Clip Benchmark"}
        </h2>
        <p className="vcc-section-sub">
          {zh
            ? "所有数字直接同步自 aivd.ai 线上实时计费配置，方便同屏对比各旗舰模型的单条美元花费。"
            : "Computed directly from live aivd.ai credit tables so you can compare real dollar cost per clip side by side."}
        </p>

        <div className="vcc-table-wrap">
          <table className="vcc-table">
            <thead>
              <tr>
                <th>{zh ? "视频模型" : "Video Model"}</th>
                <th>{zh ? "默认规格" : "Reference Spec"}</th>
                <th>{zh ? "积分 / 条" : "Credits / Clip"}</th>
                <th>{zh ? "免订阅积分包单价" : "Credit Pack / Clip"}</th>
                <th>{zh ? "Pro 月付折合" : "Pro Monthly / Clip"}</th>
                <th>{zh ? "Pro 年付折合" : "Pro Yearly / Clip"}</th>
                <th>{zh ? "模型详情" : "Details"}</th>
              </tr>
            </thead>
            <tbody>
              {benchmarkRows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <strong>{row.name}</strong>
                  </td>
                  <td>{zh ? row.spec.zh : row.spec.en}</td>
                  <td>{intFmt(row.credits)}</td>
                  <td>
                    {usd2(row.packLowUsd)} – {usd2(row.packHighUsd)}
                  </td>
                  <td>{usd2(row.monthlyUsd)}</td>
                  <td>{usd2(row.yearlyUsd)}</td>
                  <td>
                    {row.modelHref ? (
                      <Link href={href(row.modelHref)}>{zh ? "查看模型 →" : "Specs & samples →"}</Link>
                    ) : (
                      <Link href={href("/video")}>{zh ? "打开工作台 →" : "Open studio →"}</Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="vcc-methodology">
          {zh
            ? `统计口径：由本站实时计费配置自动生成，最近核对日期 ${CONTENT_UPDATED.models}；成片无水印可商用，技术失败自动 100% 退积分，无联盟推广佣金。`
            : `Methodology: Generated automatically from live aivd.ai billing tables (verified ${CONTENT_UPDATED.models}). Commercial rights included, failed runs auto-refunded 100%, zero affiliate links.`}{" "}
          <a href={BENCHMARK_CSV_PATH} download>
            {zh ? "下载这张表（CSV）" : "Download this table (CSV)"}
          </a>
        </p>
      </section>

      <section className="vcc-section" aria-labelledby="vcc-faq-title">
        <h2 id="vcc-faq-title" className="vcc-section-title">
          {zh ? "关于 AI 视频成本的常见问题" : "AI Video Cost FAQ"}
        </h2>
        <div className="vcc-faqs">
          {faqs.map((item, idx) => (
            <details key={item.q} className="vcc-faq" open={idx === 0 ? true : undefined}>
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>

        <div className="vcc-links">
          <Link href={href("/pricing")} className="vcc-link-chip">
            {zh ? "完整定价与积分包" : "Full pricing & credit packs"}
          </Link>
          <Link href={href("/compare/veo-3-1-vs-kling-4-0")} className="vcc-link-chip">
            Veo 3.1 vs Kling 4.0
          </Link>
          <Link href={href("/compare/seedance-2-5-vs-wan-3-0")} className="vcc-link-chip">
            Seedance 2.5 vs Wan 3.0
          </Link>
          <Link href={href("/alternatives/higgsfield")} className="vcc-link-chip">
            {zh ? "Higgsfield 免订阅替代" : "Higgsfield Alternative"}
          </Link>
          <Link href={href("/alternatives/runway")} className="vcc-link-chip">
            {zh ? "Runway 免订阅替代" : "Runway Alternative"}
          </Link>
        </div>
      </section>
    </main>
  );
}
