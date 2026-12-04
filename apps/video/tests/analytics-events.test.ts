import { describe, expect, it, vi } from "vitest";
import { getAdminAnalytics } from "@/lib/admin/analytics";
import { recordAnalyticsEvent, sanitizeAnalyticsProperties } from "@/lib/analytics-events";

vi.mock("@/lib/api/auth", () => ({ getAuthUser: vi.fn().mockResolvedValue(null) }));
import { POST } from "@/app/api/v1/analytics/event/route";

const anon = "fb8b0f0d-2cb1-46ba-96b5-e2974f496005";
const endpoint = "https://aivd.test/api/v1/analytics/event";
const request = (name: string, origin = "https://aivd.test") => new Request(endpoint, {
  method: "POST", headers: { Origin: origin, "Content-Type": "application/json" },
  body: JSON.stringify({ name, anonymousId: anon, properties: { path: "/zh/video", prompt: "private prompt" } }),
});

describe("first-party analytics", () => {
  it("accepts only approved client events, strips private data and deduplicates", async () => {
    expect((await POST(request("page_view", "https://other.test"))).status).toBe(403);
    expect((await POST(request("arbitrary_event"))).status).toBe(400);
    expect((await POST(request("page_view"))).status).toBe(200);
    expect(sanitizeAnalyticsProperties({ path: "/zh/video", prompt: "private prompt" })).toEqual({ path: "/zh/video" });
    await recordAnalyticsEvent({ name: "result_downloaded", anonymousId: anon, eventKey: "download:test:1" });
    await recordAnalyticsEvent({ name: "result_downloaded", anonymousId: anon, eventKey: "download:test:1" });
    const stats = await getAdminAnalytics(0);
    expect(stats.pageViews).toBe(1);
    expect(stats.visitors).toBe(1);
    expect(stats.downloads).toBe(1);
  });
});

describe("team link", () => {
  const mark = (key?: string) => new Request(endpoint, {
    method: "POST", headers: { Origin: "https://aivd.test", "Content-Type": "application/json" },
    body: JSON.stringify({ name: "team_marked", anonymousId: anon, properties: key ? { key } : {} }),
  });
  it("marks a browser only with the configured key, and never stores the key", async () => {
    vi.stubEnv("TEAM_MARK_KEY", "team-key-0123456789");
    expect((await POST(mark())).status).toBe(401);
    expect((await POST(mark("wrong-key-0123456789"))).status).toBe(401);
    expect((await POST(mark("team-key-0123456789"))).status).toBe(200);
    vi.stubEnv("TEAM_MARK_KEY", "short");
    expect((await POST(mark("short"))).status).toBe(401);
    vi.unstubAllEnvs();
    const row = await globalThis.__D1_TEST_ANALYTICS_DB__!.prepare("SELECT properties FROM analytics_events WHERE event_name='team_marked'").first() as { properties: string } | null;
    expect(row?.properties).not.toContain("team-key");
  });
});
