import { expect, it, vi } from "vitest";
import { runCreativeAgent } from "@/lib/creative-space/agent";
import { callDeepSeekJson } from "@/lib/deepseek-client";

vi.mock("@/lib/deepseek-client", () => ({ callDeepSeekJson: vi.fn() }));

it("does not return a model answer or generation prompt for an unrelated request", async () => {
  vi.mocked(callDeepSeekJson).mockResolvedValue({
    scope: "off_topic",
    decision: "allow",
    categories: [],
    reason: "unrelated question",
    reply: "An unrelated answer that must not reach the user",
    generationPrompt: "an unrelated prompt",
    mentionedAssetLabels: ["A"],
    steps: [{ assetLabel: "A", title: "unrelated", instruction: "unrelated" }],
  });
  const result = await runCreativeAgent({
    instruction: "Earlier chat about a film. User: What is the capital of France?",
    currentRequest: "What is the capital of France?",
    locale: "en",
    assets: [{ id: "asset-a", label: "A", name: "reference.png", type: "image" }],
    images: [],
  });
  expect(result.reply).toContain("aivd.ai");
  expect(result.reply).not.toContain("unrelated answer");
  expect(result.generationPrompt).toBe("");
  expect(result.steps).toEqual([]);
  expect(result.mentionedAssetIds).toEqual([]);
});
