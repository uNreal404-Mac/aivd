import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { callDeepSeekJson } from "@/lib/deepseek-client";

function reply(content: string, finish_reason = "stop") {
  return new Response(
    JSON.stringify({ choices: [{ finish_reason, message: { content } }] }),
    { status: 200 },
  );
}

describe("callDeepSeekJson", () => {
  beforeEach(() => {
    process.env.DEEPSEEK_API_KEY = "test-key";
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  const call = () =>
    callDeepSeekJson({ system: "s", content: [{ type: "text", text: "t" }], maxTokens: 1600 });

  it("retries once with a larger budget when the reply is cut off", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(reply('{"decision":"allow","reply":"half', "length"))
      .mockResolvedValueOnce(reply('{"decision":"allow"}'));

    await expect(call()).resolves.toEqual({ decision: "allow" });
    const budgets = fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init?.body)).max_tokens);
    expect(budgets).toEqual([1600, 8000]);
  });

  it("retries when the reply is empty", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(reply("", "length"))
      .mockResolvedValueOnce(reply('{"ok":true}'));
    await expect(call()).resolves.toEqual({ ok: true });
  });

  it("stays closed when the retry is also unusable", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async () => reply("{", "length"));
    await expect(call()).rejects.toMatchObject({ status: 503 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not retry an upstream HTTP error", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("no", { status: 401 }));
    await expect(call()).rejects.toMatchObject({ status: 503 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
