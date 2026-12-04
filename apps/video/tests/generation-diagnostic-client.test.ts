import { afterEach, describe, expect, it, vi } from "vitest";

import { flushGenerationFailures, reportGenerationFailure } from "@/lib/generation-diagnostic-client";

afterEach(() => vi.unstubAllGlobals());

describe("browser generation diagnostics", () => {
  it("keeps an offline report and sends it after the connection returns", async () => {
    const stored = new Map<string, string>();
    vi.stubGlobal("window", { addEventListener: vi.fn() });
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
    });
    const send = vi.fn().mockRejectedValueOnce(new TypeError("offline"))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", send);

    reportGenerationFailure({ accountId: "test-user", route: "media", stage: "submission", reason: "fetch_error" });
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    await vi.waitFor(() => expect(JSON.parse(stored.get("aivd:generation-diagnostics") ?? "[]")).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve, 0));
    await flushGenerationFailures();

    expect(send).toHaveBeenCalledTimes(2);
    expect(JSON.parse(stored.get("aivd:generation-diagnostics") ?? "[]")).toEqual([]);
  });
});
