import { describe, expect, it, vi } from "vitest";
import { dispatchOpsReport, isDailyReportSlot, opsEventFor } from "@/lib/ops-signals";
import { sanitizeAnalyticsProperties } from "@/lib/analytics-events";

const body = (message: string, code?: string) => JSON.stringify({ success: false, error: { message, details: code ? { code } : undefined } });

describe("ops signals for the Feishu error sync", () => {
  it("records 5xx API responses with the endpoint and a scrubbed message", () => {
    const event = opsEventFor({ method: "GET", path: "/api/v1/video/list", status: 500, responseText: body("boom for a.b@c.com see https://x.y/z") });
    expect(event?.name).toBe("api_error");
    expect(event?.properties).toMatchObject({ endpoint: "/api/v1/video/list", status: "500" });
    expect(event?.properties.message).not.toContain("a.b@c.com");
    expect(event?.properties.message).not.toContain("https://");
  });

  it("records generations turned away, with a readable reason and the model", () => {
    const event = opsEventFor({
      method: "POST", path: "/api/v1/video/generate", status: 402,
      responseText: body("Insufficient credits", "INSUFFICIENT_CREDITS"), requestJson: { model: "veo-3.1", prompt: "secret" },
    });
    expect(event).toEqual({ name: "generation_blocked", properties: { endpoint: "/api/v1/video/generate", status: "402", model: "veo-3.1", feature: "video", reason: "积分不足" } });
    expect(JSON.stringify(event)).not.toContain("secret");
    expect(opsEventFor({ method: "POST", path: "/api/v1/media/generate", status: 401, responseText: "{}" })?.properties.reason).toBe("未登录");
  });

  it("ignores ordinary 4xx, callbacks, pages and the preview's switched-off generation", () => {
    expect(opsEventFor({ method: "GET", path: "/api/v1/video/abc", status: 404, responseText: "{}" })).toBeNull();
    expect(opsEventFor({ method: "POST", path: "/api/v1/video/callback/kie", status: 500, responseText: "{}" })).toBeNull();
    expect(opsEventFor({ method: "GET", path: "/zh/video", status: 500, responseText: "" })).toBeNull();
    expect(opsEventFor({ method: "POST", path: "/api/v1/video/generate", status: 503, responseText: body("soon", "GENERATION_DISABLED") })?.name).toBe("generation_blocked");
  });

  it("keeps error fields through the analytics sanitizer", () => {
    expect(sanitizeAnalyticsProperties({ path: "/zh/canvas", message: "x".repeat(400), prompt: "no" })).toEqual({ path: "/zh/canvas", message: "x".repeat(300) });
  });

  it("wakes the report once just after 09:00 Beijing and dispatches the workflow", async () => {
    expect(isDailyReportSlot(new Date("2026-12-02T01:03:00Z"))).toBe(true);
    expect(isDailyReportSlot(new Date("2026-12-02T01:13:00Z"))).toBe(false);
    const fetchImpl = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    expect(await dispatchOpsReport({ OPS_GITHUB_TOKEN: "t" }, fetchImpl)).toBe(204);
    expect(fetchImpl.mock.calls[0][0]).toBe("https://api.github.com/repos/uNreal404-Mac/aivd/actions/workflows/site-ops-report.yml/dispatches");
    expect(JSON.parse(fetchImpl.mock.calls[0][1].body)).toEqual({ ref: "main" });
  });
});
