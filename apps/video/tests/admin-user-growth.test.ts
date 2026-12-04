import { describe, expect, it } from "vitest";
import { summarizeUserGrowth } from "@/lib/admin/growth";

const DAY = 86400;
// 2026-12-04 12:00 Beijing time.
const now = Date.UTC(2026, 11, 4, 4, 0, 0) / 1000;
const at = (daysAgo: number, hourBeijing = 12) => Date.UTC(2026, 11, 4 - daysAgo, hourBeijing - 8, 0, 0) / 1000;

describe("admin user growth", () => {
  const result = summarizeUserGrowth({
    users: [
      { id: "a", createdAt: at(0, 1) }, // today 01:00 Beijing = yesterday in UTC
      { id: "b", createdAt: at(1) },
      { id: "c", createdAt: at(1, 23) },
      { id: "d", createdAt: at(8) },
    ],
    generations: [
      { userId: "b", firstAt: at(1), lastAt: at(0) },
      { userId: "c", firstAt: at(1, 23), lastAt: at(1, 23) },
      { userId: "team", firstAt: at(1), lastAt: at(0) },
    ],
    payers: ["b", "team"],
    visitorsByDay: new Map([["2026-12-03", 10]]),
    now,
    days: 7,
  });

  it("counts sign-ups by Beijing day", () => {
    expect(result.today).toBe(1);
    expect(result.yesterday).toBe(2);
    expect(result.last7).toBe(3);
    expect(result.previous7).toBe(1);
    expect(result.total).toBe(4);
    expect(result.daily[0]).toMatchObject({ day: "2026-12-04", newUsers: 1, totalUsers: 4, visitors: 0 });
    expect(result.daily[1]).toMatchObject({ day: "2026-12-03", newUsers: 2, totalUsers: 3, visitors: 10, generated: 2, paid: 1 });
    expect(result.daily).toHaveLength(7);
  });

  it("ignores generations and payments of accounts that are not in the user list", () => {
    expect(result.everGenerated).toBe(2);
    expect(result.everPaid).toBe(1);
    expect(result.returned).toBe(1);
  });
});
