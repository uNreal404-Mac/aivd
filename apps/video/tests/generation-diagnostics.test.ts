import { describe, expect, it, vi } from "vitest";
import { and, eq } from "drizzle-orm";

import { analyticsEvents, db } from "@/db";
import { POST } from "@/app/api/v1/generation/diagnostic/route";
import { uniqueUserId } from "./helpers";

const state = vi.hoisted(() => ({ userId: "" }));
vi.mock("@/lib/api/auth", () => ({ getAuthUser: async () => ({ id: state.userId }) }));

describe("generation diagnostics", () => {
  it("stores one browser failure per report ID without prompt or media", async () => {
    state.userId = uniqueUserId();
    const reportId = crypto.randomUUID();
    const requestKey = crypto.randomUUID();
    const body = JSON.stringify({
      accountId: state.userId, route: "media", stage: "submission", requestKey,
      model: "gpt-image-2-6-sunburst", reason: "fetch_error", reportId,
      clientAt: Date.now(),
    });
    const request = () => new Request("https://app.test/api/v1/generation/diagnostic", {
      method: "POST", headers: { origin: "https://app.test", "content-type": "application/json" }, body,
    });
    expect((await POST(request())).status).toBe(204);
    expect((await POST(request())).status).toBe(204);
    const rows = await db.select().from(analyticsEvents).where(and(
      eq(analyticsEvents.eventName, "generation_diagnostic"), eq(analyticsEvents.userId, state.userId),
    ));
    expect(rows).toHaveLength(1);
    expect(JSON.parse(rows[0].properties)).toMatchObject({ source: "browser", stage: "submission", requestKey, reason: "fetch_error" });
    expect(rows[0].properties).not.toContain("prompt");
  });

  it("rejects a report attributed to another account", async () => {
    state.userId = uniqueUserId();
    const response = await POST(new Request("https://app.test/api/v1/generation/diagnostic", {
      method: "POST", headers: { origin: "https://app.test" },
      body: JSON.stringify({ accountId: "someone-else", route: "media", stage: "submission", reportId: crypto.randomUUID() }),
    }));
    expect(response.status).toBe(409);
  });
});
