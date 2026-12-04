import { describe, expect, it } from "vitest";

import { PUBLIC_ROUTES } from "@/config/indexing-paths";
import { isEdgeCacheablePath } from "@/lib/edge-cache";
import {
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
});
