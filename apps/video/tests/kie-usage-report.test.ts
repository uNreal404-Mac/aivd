import { describe, expect, it } from "vitest";
import { buildUsageCard, estimateKieUsd, maskEmail, summarize, toUsageItem, userLabel, type UsageRow } from "@/lib/kie-usage-report";
import { beijingDate, plan } from "../scripts/kie-usage-report";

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
  it("prices legacy models from the provider list price", () => {
    expect(estimateKieUsd(row())).toBeCloseTo(0.8);
    expect(estimateKieUsd(row({ parameters: { duration: 8, quality: "high" } }))).toBeCloseTo(3.2);
    expect(estimateKieUsd(row({ model: "unknown-model" }))).toBeNull();
  });

  it("turns USD into KIE credits at the configured rate", () => {
    const item = toUsageItem(row(), { usdPerKieCredit: 0.005 });
    expect(item.kieCredits).toBeCloseTo(160);
    expect(item.siteCredits).toBe(75);
    expect(item.what).toContain("8秒");
    expect(toUsageItem(row({ prompt: "**粗体** _斜体_ <b>x</b>" })).prompt).toBe("粗体 斜体 b x /b");
  });

  it("sums per user and counts unpriced rows apart", () => {
    const items = [row(), row({ uuid: "vid_2" }), row({ uuid: "vid_3", userId: "b71d04aa", model: "unknown-model" })].map((r) => toUsageItem(r));
    const { totals, byUser } = summarize(items);
    expect(totals.count).toBe(3);
    expect(totals.unpriced).toBe(1);
    expect(totals.kieUsd).toBeCloseTo(1.6);
    expect(byUser[0].count).toBe(2);
  });

  it("builds a card without full emails", () => {
    const card = buildUsageCard({ kind: "hourly", from: 1_764_496_400, to: 1_764_500_000, items: [toUsageItem(row())], balance: { credits: 100 }, lowBalance: 500 });
    const text = JSON.stringify(card);
    expect(text).not.toContain("chen.demo@gmail.com");
    expect(text).not.toContain("***");
    expect(text).toContain("kie 消耗播报");
    expect(card.card.header.template).toBe("red");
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
