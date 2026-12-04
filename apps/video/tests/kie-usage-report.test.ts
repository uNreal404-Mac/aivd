import { describe, expect, it } from "vitest";
import { buildUsageCard, estimateUsd, maskEmail, summarize, toUsageItem, userLabel, type UsageRow } from "@/lib/kie-usage-report";
import { beijingDate, parseSandbaseBalance, parseSandbaseCost, plan, previousBalances } from "../scripts/kie-usage-report";

const row = (over: Partial<UsageRow> = {}): UsageRow => ({
  uuid: "vid_1",
  userId: "3fa9c2e1-aaaa",
  email: "chen.demo@gmail.com",
  model: "veo-3.1",
  mediaType: "video",
  parameters: JSON.stringify({ duration: 8, quality: "standard" }),
  duration: 8,
  resolution: null,
  creditsUsed: 75,
  prompt: "海边日落",
  completedAt: 1_764_500_000,
  provider: "sandbase",
  ...over,
});

describe("kie usage report", () => {
  it("never shows a whole email", () => {
    expect(maskEmail("chen.demo@gmail.com")).toBe("ch•••@gmail.com");
    expect(maskEmail("a@b.com")).toBe("a•••@b.com");
    expect(maskEmail(null)).toBe("");
    expect(userLabel("3fa9c2e1-aaaa", "chen.demo@gmail.com")).toBe("ch•••@gmail.com（#3fa9c2）");
    expect(userLabel("3fa9c2e1-aaaa", "chen.demo@gmail.com", "id")).toBe("#3fa9c2");
  });

  // Legacy models now run on SandBase: Veo 3.1 Fast $0.80, Quality $3.20.
  it("prices SandBase runs from the list price and kie runs only where a kie price exists", () => {
    expect(estimateUsd(row())).toBeCloseTo(0.8);
    expect(estimateUsd(row({ parameters: { duration: 8, quality: "high" } }))).toBeCloseTo(3.2);
    expect(estimateUsd(row({ model: "unknown-model" }))).toBeNull();
    expect(estimateUsd(row({ provider: "kie" }))).toBeNull();
  });

  it("uses the settled cost when given and kie credits only for kie runs", () => {
    const item = toUsageItem(row(), { actualUsd: 0.75 });
    expect(item.usd).toBeCloseTo(0.75);
    expect(item.actual).toBe(true);
    expect(item.kieCredits).toBeNull();
    expect(item.siteCredits).toBe(75);
    expect(item.what).toContain("8秒");
    expect(toUsageItem(row({ provider: "kie" }), { actualUsd: 0.8 }).kieCredits).toBeCloseTo(160);
    expect(toUsageItem(row({ prompt: "**粗体** _斜体_ <b>x</b>" })).prompt).toBe("粗体 斜体 b x /b");
  });

  it("sums per user and per upstream, counting unpriced rows apart", () => {
    const items = [row(), row({ uuid: "vid_2" }), row({ uuid: "vid_3", userId: "b71d04aa", model: "unknown-model", provider: "kie" })].map((r) => toUsageItem(r));
    const { totals, byUser, byUpstream } = summarize(items);
    expect(totals.count).toBe(3);
    expect(totals.unpriced).toBe(1);
    expect(totals.usd).toBeCloseTo(1.6);
    expect(byUpstream.get("sandbase")?.count).toBe(2);
    expect(byUpstream.get("kie")?.count).toBe(1);
    expect(byUser[0].count).toBe(2);
  });

  it("builds a SandBase card without kie wording or full emails", () => {
    const card = buildUsageCard({ kind: "hourly", from: 1_764_496_400, to: 1_764_500_000, items: [toUsageItem(row())], balances: { sandbase: { amount: 3, unit: "usd" } }, lowBalance: { sandbase: 5 } });
    const text = JSON.stringify(card);
    expect(text).not.toContain("chen.demo@gmail.com");
    expect(text).not.toContain("***");
    expect(text).not.toContain("kie");
    expect(text).toContain("上游消耗播报");
    expect(text).toContain("SandBase 余额");
    expect(card.card.header.template).toBe("red");
  });

  it("lists kie apart when kie runs remain", () => {
    const items = [toUsageItem(row()), toUsageItem(row({ uuid: "vid_k", provider: "kie" }))];
    const text = JSON.stringify(buildUsageCard({ kind: "daily", from: 0, to: 86_400, items }));
    expect(text).toContain("SandBase：");
    expect(text).toContain("kie：");
  });

  it("reads SandBase replies defensively", () => {
    expect(parseSandbaseBalance({ balance: "12.5" })).toBe(12.5);
    expect(parseSandbaseBalance({ data: { available_balance: 7 } })).toBe(7);
    expect(parseSandbaseBalance({})).toBeNull();
    expect(parseSandbaseCost({ settled: true, cost: 0.8 })).toBe(0.8);
    expect(parseSandbaseCost({ settled: false, cost: 0.8, estimated_cost: 0.8 })).toBeUndefined();
    expect(previousBalances({ lastDailyBalance: 217 })).toEqual({ kie: 217 });
    expect(previousBalances({ lastDailyBalance: { sandbase: 10 } })).toEqual({ sandbase: 10 });
  });

  it("plans the hourly window and one daily report after 09:00 Beijing", () => {
    // 2026-11-30 01:30 UTC = 09:30 Beijing
    const now = Date.UTC(2026, 10, 30, 1, 30) / 1000;
    const due = plan(now, {});
    expect(due.hourly).toEqual({ from: now - 1800 - 3600, to: now - 1800 });
    expect(due.daily?.date).toBe("2026-11-29");
    expect(plan(now, { lastDailyDate: "2026-11-29", lastHourlyTo: now - 1800 }).daily).toBeNull();
    expect(plan(now, { lastHourlyTo: now - 1800 }).hourly).toBeNull();
    // 08:30 Beijing: no daily yet
    expect(plan(now - 3600, {}).daily).toBeNull();
    expect(beijingDate(now)).toBe("2026-11-30");
  });
});
