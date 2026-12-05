import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { pingBlogIndexNow } from "@/lib/blog-indexnow";

const KEY = "0123456789abcdef0123456789abcdef";
const URL_ = "https://aivd.ai/blog/a-post";

describe("pingBlogIndexNow", () => {
  let logs: string[];

  beforeEach(() => {
    logs = [];
    vi.stubEnv("INDEXNOW_KEY", KEY);
    vi.spyOn(console, "log").mockImplementation((line: string) => void logs.push(line));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("sends host, key and keyLocation", async () => {
    const fetchMock = vi.fn(async () => new Response("", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    expect((await pingBlogIndexNow(URL_)).ok).toBe(true);
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({
      host: "aivd.ai",
      key: KEY,
      keyLocation: "https://aivd.ai/indexnow-key.txt",
      urlList: [URL_],
    });
  });

  it("logs and returns every endpoint's status and body, without the key", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(new Response(`bad key ${KEY}`, { status: 403 }))
        .mockResolvedValueOnce(new Response("slow down", { status: 429 }))
        .mockRejectedValueOnce(new Error("network lost")),
    );
    const result = await pingBlogIndexNow(URL_);
    expect(result.ok).toBe(false);
    expect(result.detail).toContain("api.indexnow.org/indexnow HTTP 403 bad key <key>");
    expect(result.detail).toContain("bing.com/indexnow HTTP 429 slow down");
    expect(result.detail).toContain("yandex.com/indexnow fetch failed: network lost");
    expect(logs).toHaveLength(3);
    expect(logs.join(" ") + result.detail).not.toContain(KEY);
  });
});
