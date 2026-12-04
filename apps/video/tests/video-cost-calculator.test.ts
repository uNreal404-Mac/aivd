import { describe, expect, it } from "vitest";

import { PUBLIC_ROUTES } from "@/config/indexing-paths";
import { isEdgeCacheablePath } from "@/lib/edge-cache";
import { LIMITS, displayWidth } from "@/lib/site-check";
import { generateMetadata } from "@/app/[locale]/(marketing)/video-cost-calculator/page";
import {
  benchmarkCsv,
  benchmarkTableRows,
  calculatorFaqs,
  estimateProductionCost,
  videoCalculatorUnits,
} from "@/lib/video-cost-calculator";

describe("video cost calculator", () => {
  it("lists live video models with positive credit and USD benchmark figures", () => {
    const rows = benchmarkTableRows();
    expect(rows.length).toBeGreaterThanOrEqual(5);
    for (const row of rows) {
      expect(row.credits).toBeGreaterThan(0);
      expect(row.packLowUsd).toBeGreaterThan(0);
      expect(row.packHighUsd).toBeGreaterThanOrEqual(row.packLowUsd);
      expect(row.monthlyUsd).toBeGreaterThan(0);
      expect(row.yearlyUsd).toBeLessThanOrEqual(row.monthlyUsd);
    }
  });

  it("computes total credits with retake buffer and recommends a covering pack", () => {
    const unit = videoCalculatorUnits()[0];
    const est = estimateProductionCost({
      modelId: unit.id,
      clips: 10,
      images: 0,
      includeRetakes: true,
      plansOn: true,
    });
    expect(est.baseCredits).toBe(10 * unit.credits);
    expect(est.totalCredits).toBe(Math.ceil(10 * unit.credits * 1.25));
    expect(est.recommendedPack.credits * est.recommendedPack.packsNeeded).toBeGreaterThanOrEqual(est.totalCredits);
    expect(est.recommendedPlan).not.toBeNull();
  });

  it("provides bilingual FAQs and wires sitemap + edge cache", () => {
    expect(calculatorFaqs(false)).toHaveLength(4);
    expect(calculatorFaqs(true)).toHaveLength(4);
    expect(PUBLIC_ROUTES.some((r) => r.path === "/video-cost-calculator")).toBe(true);
    expect(isEdgeCacheablePath("/video-cost-calculator")).toBe(true);
    expect(isEdgeCacheablePath("/zh/video-cost-calculator")).toBe(true);
  });

  it("keeps the calculator title within the search snippet limit", async () => {
    for (const locale of ["en", "zh"] as const) {
      const metadata = await generateMetadata({ params: Promise.resolve({ locale }) });
      expect(typeof metadata.title).toBe("string");
      expect(displayWidth(String(metadata.title))).toBeLessThanOrEqual(LIMITS.title[1]);
    }
  });

  it("exports the benchmark table as CSV with one row per model", () => {
    const csv = benchmarkCsv("https://aivd.ai", "2026-12-02");
    const lines = csv.trimEnd().split("\n");
    const rows = benchmarkTableRows();
    expect(lines[0]).toBe(
      "model,spec,credits_per_clip,pack_cost_low_usd,pack_cost_high_usd,pro_monthly_usd,pro_yearly_usd,verified_date,model_url",
    );
    expect(lines).toHaveLength(rows.length + 1);
    expect(lines[1]).toContain(String(rows[0].credits));
    expect(lines[1]).toContain(rows[0].packLowUsd.toFixed(2));
    expect(lines[1]).toContain("2026-12-02");
    expect(csv).not.toContain("undefined");
  });
});
