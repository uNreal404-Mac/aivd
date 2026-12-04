import { describe, expect, it } from "vitest";

import { CREDIT_PACKAGES } from "@/config/pricing-user";
import { MIN_PACK_MARGIN } from "@/config/upstreams";
import { marginOn, marginRows, thinnestPack } from "@/lib/pricing-margins";

const percent = (value: number) => `${Math.round(value * 100)}%`;

describe("margin on the upstream each model runs on", () => {
  const rows = marginRows();
  const pack = thinnestPack();

  it("covers every model on sale", () => {
    expect(rows.length).toBeGreaterThan(100);
    for (const row of rows) expect(row.costs[row.upstream], `${row.modelId} ${row.spec} has no ${row.upstream} cost`).toBeGreaterThan(0);
  });

  it(`keeps at least ${percent(MIN_PACK_MARGIN)} on every credit pack, whatever the credits are spent on`, () => {
    const thin = rows
      .map((row) => ({ row, margin: marginOn(pack, row.costs[row.upstream] ?? 0, row.credits) }))
      .filter(({ margin }) => margin < MIN_PACK_MARGIN)
      .map(
        ({ row, margin }) =>
          `${row.modelId} (${row.spec}) on ${row.upstream}: ${row.credits} credits for US$${row.costs[row.upstream]?.toFixed(3)} keeps ${percent(margin)} of the ${pack.name}`,
      );
    expect(
      thin,
      `These models keep less than ${percent(MIN_PACK_MARGIN)}. For each one: raise its price basis (and update the price book), ` +
        `move it to the other upstream in src/config/upstreams.ts, or take it off sale.\n${thin.join("\n")}`,
    ).toEqual([]);
  });

  it("sells bigger packs at a lower price per credit", () => {
    const packs = CREDIT_PACKAGES.filter((item) => item.enabled !== false);
    for (let index = 1; index < packs.length; index += 1) {
      expect(packs[index].priceUsd / packs[index].credits, packs[index].name).toBeLessThan(packs[index - 1].priceUsd / packs[index - 1].credits);
    }
  });
});

describe("what each upstream would keep", () => {
  it("is reported with PRICING_REPORT=1, without failing", () => {
    const pack = thinnestPack();
    const lines = marginRows()
      .filter((row) => Object.keys(row.costs).length > 1)
      .map(
        (row) =>
          `${row.modelId} ${row.spec}: ${Object.entries(row.costs)
            .map(([upstream, cost]) => `${upstream} ${percent(marginOn(pack, cost, row.credits))}`)
            .join(", ")}`,
      );
    if (process.env.PRICING_REPORT) console.log(lines.join("\n"));
    expect(lines.length).toBeGreaterThan(0);
  });
});
