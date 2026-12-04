import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { observeGenerationResponse, parseSignupCookie, sendGa4Event, sendGa4EventOnce } from "@/lib/ga4";

function fakeWindow(withGtag: boolean) {
  const store = new Map<string, string>();
  const gtag = vi.fn();
  vi.stubGlobal("window", {
    location: { href: "https://aivd.ai/video" },
    localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) },
    ...(withGtag ? { gtag } : {}),
    setTimeout,
  });
  return gtag;
}

const json = (data: unknown) => new Response(JSON.stringify({ success: true, data }), { status: 200 });

describe("GA4 forwarding", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is a no-op when gtag is not loaded", () => {
    fakeWindow(false);
    expect(sendGa4Event("auth_failed", { reason: "x" })).toBe(false);
    expect(sendGa4EventOnce("purchase_completed", "p1", { value: 4.9 })).toBe(false);
  });

  describe("with gtag", () => {
    let gtag: ReturnType<typeof vi.fn>;
    beforeEach(() => { gtag = fakeWindow(true); });

    it("sends once per key and drops empty params", () => {
      expect(sendGa4EventOnce("purchase_completed", "purchase_completed:cs_1", { value: 4.9, currency: "USD", missing: undefined })).toBe(true);
      expect(sendGa4EventOnce("purchase_completed", "purchase_completed:cs_1", { value: 4.9, currency: "USD" })).toBe(false);
      expect(gtag).toHaveBeenCalledTimes(1);
      expect(gtag).toHaveBeenCalledWith("event", "purchase_completed", { value: 4.9, currency: "USD" });
    });

    it("reports a generate request once and a completed status once", async () => {
      const init = { method: "POST", body: JSON.stringify({ model: "veo-3.1" }) };
      await observeGenerationResponse("/api/v1/video/generate", init, json({ videoUuid: "u1" }));
      await observeGenerationResponse("/api/v1/video/generate", init, json({ videoUuid: "u1" }));
      await observeGenerationResponse("/api/v1/video/u1/status", undefined, json({ status: "GENERATING" }));
      await observeGenerationResponse("/api/v1/video/u1/status", undefined, json({ status: "COMPLETED", model: "veo-3.1" }));
      await observeGenerationResponse("/api/v1/video/u1/status", undefined, json({ status: "COMPLETED", model: "veo-3.1" }));
      expect(gtag.mock.calls.map((call) => call[1])).toEqual(["generation_started", "generation_succeeded"]);
      expect(gtag.mock.calls[0][2]).toEqual({ model: "veo-3.1", media_type: "video" });
    });

    it("ignores failed and unrelated requests", async () => {
      await observeGenerationResponse("/api/v1/video/generate", { method: "POST" }, new Response("{}", { status: 402 }));
      await observeGenerationResponse("/api/v1/credit/history", undefined, json({ status: "COMPLETED" }));
      expect(gtag).not.toHaveBeenCalled();
    });
  });

  it("reads the sign-up cookie", () => {
    expect(parseSignupCookie("a=1; aivd_signup=google.30; b=2")).toEqual({ method: "google", credits: 30 });
    expect(parseSignupCookie("a=1")).toBeNull();
    expect(parseSignupCookie("aivd_signup=<x>.1")).toBeNull();
  });
});
