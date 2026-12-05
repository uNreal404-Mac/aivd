import { describe, expect, it } from "vitest";
import { estimateCredits, STUDIO_MODELS } from "@/lib/ai-video-studio";
import { pricingIndexCsv, videoPricingIndex } from "@/lib/ai-video-pricing-index";
import { packOffers } from "@/lib/pricing-offers";

describe("AI video pricing index", () => {
  it("covers every live model's duration and resolution tier", () => {
    const index = videoPricingIndex();
    const live = STUDIO_MODELS.filter((model) => model.available);
    expect(index.rows.length).toBeGreaterThan(0);
    expect(new Set(index.rows.map((row) => row.model)).size).toBeGreaterThan(1);
    expect(index.rows.every((row) => row.credits > 0 && row.durationSeconds > 0)).toBe(true);
    expect(index.rows.every((row) => row.defaultPackUsd >= row.cheapestPackUsd)).toBe(true);
    for (const studio of live) {
      for (const resolution of studio.resolutions) {
        for (const duration of studio.durations) {
          const credits = estimateCredits({ modelId: studio.id, duration, resolution });
          if (!credits) continue;
          const row = index.rows.find(
            (item) => item.id === `${studio.id}:${duration}:${resolution}`,
          );
          expect(row, `${studio.id} ${duration}s ${resolution}`).toBeDefined();
          expect(row!.credits).toBe(credits);
        }
      }
    }
  });

  it("computes USD from the cheapest and default pack rates", () => {
    const packs = packOffers().filter((pack) => pack.credits > 0 && pack.priceUsd > 0);
    const defaultPack = packs[0];
    const cheapestPack = packs.reduce(
      (best, pack) => (pack.priceUsd / pack.credits < best.priceUsd / best.credits ? pack : best),
      defaultPack,
    );
    const index = videoPricingIndex();
    expect(index.defaultPack.credits).toBe(defaultPack.credits);
    expect(index.cheapestPack.credits).toBe(cheapestPack.credits);
    const row = index.rows[0];
    expect(row.cheapestPackUsd).toBeCloseTo(
      (row.credits * cheapestPack.priceUsd) / cheapestPack.credits,
      8,
    );
    expect(row.defaultPackUsd).toBeCloseTo(
      (row.credits * defaultPack.priceUsd) / defaultPack.credits,
      8,
    );
    expect(row.cheapestPackPerSecondUsd).toBeCloseTo(row.cheapestPackUsd / row.durationSeconds, 8);
    expect(row.defaultPackPerSecondUsd).toBeCloseTo(row.defaultPackUsd / row.durationSeconds, 8);
  });

  it("exports a citable CSV with model URLs and generated date", () => {
    const index = videoPricingIndex();
    const csv = pricingIndexCsv(index, "https://aivd.ai");
    expect(csv.split("\n")[0]).toContain("duration_seconds");
    expect(csv).toContain(index.generatedAt);
    expect(csv).toContain("https://aivd.ai/models/");
  });
});
