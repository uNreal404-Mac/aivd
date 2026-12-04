import { nanoid } from "nanoid";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getMarketModel, marketCredits } from "@/ai/kie-market";
import { getSandbaseBalance, getSandbaseSpend, getSandbaseTaskCost } from "@/ai/providers/sandbase";
import { db, videos, VideoStatus } from "@/db";
import { QUEUE_MAX_WAIT_MS, QUEUE_RETRY_MS, RECONCILE_QUIET_MS, videoService } from "@/services/video";
import { countHoldsForUser, getBalance, getVideoRow, giveCredits, uniqueUserId } from "./helpers";
import { SANDBASE_RUN_URL, jsonReply, submittedRuns } from "./sandbase-fixtures";

// SandBase answers 429 "organization concurrency limit exceeded" when too many
// runs are in flight. Nothing is created, so the run waits in our own queue
// and is submitted again by status polls or reconciliation.
vi.mock("@/lib/storage", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/storage")>()),
  getStorage: () => ({ getSignedUrl: (key: string) => `https://signed.test/${key}` }),
  isStorageConfigured: () => true,
}));
vi.mock("@/lib/video-events", () => ({ emitVideoEvent: vi.fn() }));
vi.mock("@/lib/content-safety", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/content-safety")>()),
  moderateContent: vi.fn(async () => ({ decision: "allow", reason: "fixture", categories: [], source: "rules" })),
}));

const model = "bytedance/seedance-2-5";
const prompt = "A paper boat drifts down a rainy street at dusk.";
const startingCredits = 10_000;
const quote = () => marketCredits(getMarketModel(model)!, { prompt, duration: 4, resolution: "480p" });
const http = vi.fn<typeof fetch>();
const busy = () => jsonReply({ error: { message: "organization concurrency limit exceeded" } }, 429);
const accepted = (id: string) => jsonReply({ id, status: "pending" }, 202);

async function queued() {
  const userId = uniqueUserId();
  await giveCredits(userId, startingCredits);
  http.mockResolvedValueOnce(busy());
  const result = await videoService.generate({ userId, model, prompt, duration: 4, quality: "480p", aspectRatio: "16:9" });
  return { userId, uuid: result.videoUuid, result };
}

/** Pretend the row was last touched (and created) this long ago. */
async function age(uuid: string, { updated = 0, created = updated }: { updated?: number; created?: number }) {
  const now = Date.now();
  await db.update(videos).set({ updatedAt: new Date(now - updated), createdAt: new Date(now - created) }).where(eq(videos.uuid, uuid));
}

describe("SandBase concurrency limit queue", () => {
  beforeEach(() => {
    vi.stubEnv("SANDBASE_API_KEY", "local-queue-test");
    http.mockReset();
    vi.stubGlobal("fetch", http);
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it("keeps a busy submission pending with its credits held instead of an unknown outcome", async () => {
    const { userId, uuid, result } = await queued();

    expect(result).toMatchObject({ status: VideoStatus.PENDING, taskId: "", provider: "sandbase", creditsUsed: quote() });
    const row = await getVideoRow(uuid);
    expect(row?.status).toBe(VideoStatus.PENDING);
    expect(row?.externalTaskId).toBeNull();
    expect(row?.errorMessage).toBe("QUEUED: organization concurrency limit exceeded");
    expect(row?.parameters?.queuedRun).toEqual(submittedRuns(http)[0] && { model: submittedRuns(http)[0].model, input: submittedRuns(http)[0].input });
    expect(await countHoldsForUser(userId)).toBe(1);
    expect((await getBalance(userId)).availableCredits).toBe(startingCredits - quote());
  });

  it("submits the same run again from a status poll once a slot frees up", async () => {
    const { userId, uuid } = await queued();
    const first = submittedRuns(http)[0];

    // Polled straight away: too soon to try again.
    expect(await videoService.refreshStatus(uuid, userId)).toEqual({ status: VideoStatus.PENDING });
    expect(submittedRuns(http)).toHaveLength(1);

    await age(uuid, { updated: QUEUE_RETRY_MS + 1000 });
    http.mockResolvedValueOnce(accepted("run-after-queue"));
    expect(await videoService.refreshStatus(uuid, userId)).toEqual({ status: VideoStatus.GENERATING });

    const runs = submittedRuns(http);
    expect(runs).toHaveLength(2);
    expect({ model: runs[1].model, input: runs[1].input }).toEqual({ model: first.model, input: first.input });
    expect(runs[1].webhookUrl).toBe(first.webhookUrl);
    const row = await getVideoRow(uuid);
    expect(row?.externalTaskId).toBe("run-after-queue");
    expect(row?.errorMessage).toBeNull();
    expect(row?.parameters).not.toHaveProperty("queuedRun");
    expect(await countHoldsForUser(userId)).toBe(1);
  });

  it("stays queued while SandBase is still busy, and only one of two parallel polls submits", async () => {
    const { userId, uuid } = await queued();
    await age(uuid, { updated: QUEUE_RETRY_MS + 1000 });
    http.mockResolvedValue(busy());

    const polls = await Promise.all([videoService.refreshStatus(uuid, userId), videoService.refreshStatus(uuid, userId)]);
    expect(polls).toEqual([{ status: VideoStatus.PENDING }, { status: VideoStatus.PENDING }]);
    expect(submittedRuns(http)).toHaveLength(2);
    expect((await getVideoRow(uuid))?.errorMessage).toMatch(/^QUEUED: /);
  });

  it("fails and refunds a run that never got a slot", async () => {
    const { userId, uuid } = await queued();
    await age(uuid, { updated: QUEUE_RETRY_MS + 1000, created: QUEUE_MAX_WAIT_MS + 1000 });

    const result = await videoService.refreshStatus(uuid, userId);
    expect(result.status).toBe(VideoStatus.FAILED);
    expect(result.error).toMatch(/SandBase stayed busy/);
    expect(submittedRuns(http)).toHaveLength(1);
    expect((await getBalance(userId)).availableCredits).toBe(startingCredits);
  });

  it("is submitted by reconciliation when nobody is polling", async () => {
    const { uuid } = await queued();
    await age(uuid, { updated: RECONCILE_QUIET_MS + 1000 });
    http.mockImplementation(async (input) => String(input) === SANDBASE_RUN_URL ? accepted(`run-${nanoid()}`) : busy());

    const results = await videoService.reconcileStuckGenerations({ limit: 100 });
    expect(results).toContainEqual({ uuid, action: "synced", status: VideoStatus.GENERATING });
    expect((await getVideoRow(uuid))?.externalTaskId).toMatch(/^run-/);
  });

  it("treats another SandBase rejection on resubmission as a definite failure", async () => {
    const { userId, uuid } = await queued();
    await age(uuid, { updated: QUEUE_RETRY_MS + 1000 });
    http.mockResolvedValueOnce(jsonReply({ error: { message: "insufficient balance" } }, 402));

    const result = await videoService.refreshStatus(uuid, userId);
    expect(result.status).toBe(VideoStatus.FAILED);
    expect((await getBalance(userId)).availableCredits).toBe(startingCredits);
  });
});


describe("SandBase account money", () => {
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  afterEach(() => vi.unstubAllGlobals());

  it("reads the balance and a task's cost, estimate until settled", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => url.endsWith("/v1/account/balance")
      ? json({ org_id: "o", balance: "170.250000", credit_limit: null, alert_threshold: "10" })
      : url.includes("/a/cost") ? json({ id: "a", settled: true, cost: "0.420000", estimated_cost: "0.420000" })
      : json({ id: "b", settled: false, cost: "0.000000", estimated_cost: "0.300000" })));
    expect(await getSandbaseBalance("k")).toEqual({ balance: 170.25, creditLimit: null, alertThreshold: 10 });
    expect(await getSandbaseTaskCost("a", "k")).toEqual({ cost: 0.42, settled: true });
    expect(await getSandbaseTaskCost("b", "k")).toEqual({ cost: 0.3, settled: false });
  });

  it("adds up spend across history pages and says when it stopped early", async () => {
    const items = (n: number, each: string) => Array.from({ length: n }, () => ({ user_cost: each }));
    vi.stubGlobal("fetch", vi.fn(async (url: string) => json(url.includes("page=1&") ? { items: items(100, "0.010000"), total: 130 } : { items: items(30, "0.100000"), total: 130 })));
    const spend = await getSandbaseSpend("k", "7d");
    expect(spend?.runs).toBe(130);
    expect(spend?.complete).toBe(true);
    expect(spend?.total).toBeCloseTo(4, 6);
    expect((await getSandbaseSpend("k", "7d", 1))?.complete).toBe(false);
  });

  it("returns null instead of throwing when SandBase is unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("down"); }));
    expect(await getSandbaseBalance("k")).toBeNull();
    expect(await getSandbaseTaskCost("x", "k")).toBeNull();
    expect(await getSandbaseSpend("k", "24h")).toBeNull();
  });
});
