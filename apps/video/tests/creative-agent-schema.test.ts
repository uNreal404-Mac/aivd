import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { runCreativeAgent } from "@/lib/creative-space/agent";
import { promptStudioPath, resolvePromptKind } from "@/lib/creative-space/prompt-target";

function modelSays(body: unknown) {
  vi.spyOn(globalThis, "fetch").mockResolvedValue(
    new Response(
      JSON.stringify({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify(body) } }] }),
      { status: 200 },
    ),
  );
}

const input = {
  instruction: "15 second skydive film using @A",
  locale: "zh",
  assets: [{ id: "n1", label: "A", name: "ref", type: "image" as const }],
  images: [],
};

describe("runCreativeAgent reply schema", () => {
  beforeEach(() => {
    process.env.DEEPSEEK_API_KEY = "test-key";
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it("trims over-long fields and drops malformed steps instead of failing", async () => {
    modelSays({
      scope: "creative_or_site",
      decision: "allow",
      reason: "",
      reply: "r".repeat(6000),
      generationPrompt: "p".repeat(7000),
      mentionedAssetLabels: ["@A", 3],
      steps: [
        ...Array.from({ length: 14 }, (_, i) => ({ assetLabel: "@A", title: `t${i}`.padEnd(300, "x"), instruction: "i".repeat(900) })),
        { assetLabel: "A" },
      ],
    });
    const result = await runCreativeAgent(input);
    expect(result.safety.decision).toBe("allow");
    expect(result.reply).toHaveLength(4000);
    expect(result.generationPrompt).toHaveLength(5000);
    expect(result.steps).toHaveLength(12);
    expect(result.steps[0].title).toHaveLength(160);
    expect(result.mentionedAssetIds).toEqual(["n1"]);
  });

  it("still fails closed when the safety decision is missing", async () => {
    modelSays({ scope: "creative_or_site", reply: "ok" });
    await expect(runCreativeAgent(input)).rejects.toMatchObject({ status: 502 });
  });

  it("keeps a block decision", async () => {
    modelSays({ scope: "creative_or_site", decision: "block", reason: "x", reply: "no" });
    const result = await runCreativeAgent(input);
    expect(result.safety.decision).toBe("block");
  });

  it("routes a requested image or video prompt to its studio", () => {
    expect(promptStudioPath(resolvePromptKind(undefined, "帮我写一条图片生成提示词"))).toBe("/ai/image");
    expect(promptStudioPath(resolvePromptKind(undefined, "Turn this photo into a video clip"))).toBe("/ai/video");
  });
});
