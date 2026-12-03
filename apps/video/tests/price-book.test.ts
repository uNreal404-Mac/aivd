import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { marginRows } from "@/lib/pricing-margins";

/**
 * The price book: what users pay, in credits, for every generation on sale.
 * It is written down so that it only changes on purpose. Changing upstream or
 * an upstream's cost must not move it; a deliberate price change is recorded
 * by running `UPDATE_PRICE_BOOK=1 pnpm vitest run tests/price-book.test.ts`
 * and committing the file.
 */
const file = fileURLToPath(new URL("./fixtures/price-book.json", import.meta.url));
const current = () => Object.fromEntries(marginRows().map((row) => [`${row.modelId} | ${row.spec}`, row.credits]));

describe("price book", () => {
  it("has not changed what users pay", () => {
    const now = current();
    if (process.env.UPDATE_PRICE_BOOK || !existsSync(file)) writeFileSync(file, `${JSON.stringify(now, null, 2)}\n`);
    const book = JSON.parse(readFileSync(file, "utf8")) as Record<string, number>;
    const moved = Object.keys({ ...book, ...now })
      .filter((key) => book[key] !== now[key])
      .map((key) => `${key}: ${book[key] ?? "not on sale"} -> ${now[key] ?? "not on sale"} credits`);
    expect(
      moved,
      "User prices moved. If an upstream or its cost changed, keep the old price by giving the model a priceBasisUsd " +
        `(see routeToUpstream in src/ai/kie-market.ts). If the price change is meant, update the book with UPDATE_PRICE_BOOK=1.\n${moved.join("\n")}`,
    ).toEqual([]);
  });
});
