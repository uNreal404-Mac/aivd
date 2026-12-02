import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { NextRequest } from "next/server";
const kie = vi.hoisted(() => vi.fn());
const auth = vi.hoisted(() => vi.fn());
const approve = vi.hoisted(() => vi.fn());
vi.mock("@/ai/kie-market", async (base) => ({
  ...(await base<typeof import("@/ai/kie-market")>()),
  createMarketTask: kie,
}));
// Edit and motion control run on SandBase.
const sandbase = vi.hoisted(() => vi.fn());
vi.mock("@/ai/providers/sandbase", async (base) => ({
  ...(await base<typeof import("@/ai/providers/sandbase")>()),
  createSandbaseRun: sandbase,
}));
vi.mock("@/lib/api/auth", () => ({ requireAuth: auth }));
vi.mock("@/lib/content-safety", () => ({
  moderateContent: approve,
  isSafetyApproved: (v: { allowed: boolean }) => v.allowed,
  safetyMessage: () => "blocked",
}));
vi.mock("@/lib/video-events", () => ({ emitVideoEvent: vi.fn() }));
const objects = new Map<string, Buffer>();
vi.mock("@/lib/storage", () => ({
  getStorage: () => ({
    getSignedUrl: (key: string) => `https://test-files.invalid/${key}`,
    getObjectSize: async (key: string) => objects.get(key)?.length,
  }),
  isStorageKey: (v: string) => Boolean(v) && !v.startsWith("https:"),
  isStorageConfigured: () => true,
}));
import { db, mediaAssets, videos } from "@/db";
import { getMarketModel, marketCredits, marketModelsOf } from "@/ai/kie-market";
import { readMovieBox, readVideoTrack } from "@/lib/video-track";
import { VIDEO_EDIT_MODEL, VIDEO_MOTION_MODEL } from "@/lib/video-tool";
// Quotes at SandBase's list price for the 5 s test clip.
const EDIT_CREDITS = marketCredits(getMarketModel(VIDEO_EDIT_MODEL)!, { prompt: "", duration: 5, resolution: "720p" });
const MOTION_1080_CREDITS = marketCredits(getMarketModel(VIDEO_MOTION_MODEL)!, { prompt: "", duration: 5, resolution: "1080p" });
import { POST as submit } from "@/app/api/v1/video/generate/route";
import { POST as inspect } from "@/app/api/v1/video/tool-source/route";
import { getBalance, giveCredits, uniqueUserId } from "./helpers";

function box(type: string, ...parts: Buffer[]) {
  const contents = Buffer.concat(parts),
    header = Buffer.alloc(8);
  header.writeUInt32BE(contents.length + 8);
  header.write(type, 4, "ascii");
  return Buffer.concat([header, contents]);
}
function mp4(seconds = 5, width = 1280, height = 720, fps = 30) {
  const md = Buffer.alloc(24),
    movie = Buffer.alloc(24),
    tk = Buffer.alloc(84),
    hd = Buffer.alloc(24),
    st = Buffer.alloc(16);
  md.writeUInt32BE(fps * 1000, 12);
  md.writeUInt32BE(seconds * fps * 1000, 16);
  movie.writeUInt32BE(1000, 12);
  movie.writeUInt32BE(seconds * 1000, 16);
  tk.writeUInt32BE(width * 65536, 76);
  tk.writeUInt32BE(height * 65536, 80);
  hd.write("vide", 8);
  st.writeUInt32BE(1, 4);
  st.writeUInt32BE(seconds * fps, 8);
  st.writeUInt32BE(1000, 12);
  return box(
    "moov",
    box("mvhd", movie),
    box(
      "trak",
      box("tkhd", tk),
      box(
        "mdia",
        box("hdlr", hd),
        box("mdhd", md),
        box("minf", box("stbl", box("stts", st))),
      ),
    ),
  );
}
function png(width = 640, height = 480) {
  const b = Buffer.alloc(24);
  Buffer.from("89504e470d0a1a0a", "hex").copy(b);
  b.write("IHDR", 12);
  b.writeUInt32BE(width, 16);
  b.writeUInt32BE(height, 20);
  return b;
}
async function upload(owner: string, bytes: Buffer, mime: string) {
  const key = `uploads/${owner}/${nanoid()}.${mime === "image/png" ? "png" : "mp4"}`;
  objects.set(key, bytes);
  await db.insert(mediaAssets).values({
    userId: owner,
    id: nanoid(),
    key,
    name: "test",
    mimeType: mime,
    size: bytes.length,
  });
  return key;
}
function req(body: unknown, user: string, key?: string) {
  return new NextRequest("https://example.test/api/v1/video/generate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Media-Account": user,
      ...(key ? { "Idempotency-Key": key } : {}),
    },
    body: JSON.stringify(body),
  });
}
let owner = "",
  input = "";
beforeEach(async () => {
  owner = uniqueUserId();
  await giveCredits(owner, 1000);
  input = await upload(owner, mp4(), "video/mp4");
  vi.stubEnv("KIE_API_KEY", "test");
  vi.stubEnv("SANDBASE_API_KEY", "test");
  vi.stubEnv("VIDEO_GENERATION_ENABLED", "true");
  vi.stubEnv("NEXT_PUBLIC_IS_PREVIEW", "false");
  auth.mockReset().mockResolvedValue({ id: owner, isAdmin: false });
  approve.mockReset().mockResolvedValue({ allowed: true });
  kie.mockReset().mockResolvedValue("provider-123");
  sandbase.mockReset().mockResolvedValue("provider-123");
  const realFetch = globalThis.fetch.bind(globalThis);
  vi.stubGlobal("fetch", async (url: RequestInfo | URL, init?: RequestInit) => {
    if (!String(url).startsWith("https://test-files.invalid/"))
      return realFetch(url, init);
    const bytes = objects.get(new URL(String(url)).pathname.slice(1));
    return new Response(bytes ? new Uint8Array(bytes) : null, {
      status: bytes ? 200 : 404,
      headers: { "content-length": String(bytes?.length ?? 0) },
    });
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  objects.clear();
});
function inputBody(model = VIDEO_EDIT_MODEL) {
  return {
    model,
    prompt: "Make the room look like evening",
    sourceVideoKey: input,
    duration: 5,
    quality: "720p",
    expectedCredits: EDIT_CREDITS,
  };
}
describe("video edit and motion end-to-end request contract", () => {
  it("quotes the measured time and validates on generate; lost responses reuse one charge", async () => {
    const quote = await inspect(
      req({ model: VIDEO_EDIT_MODEL, sourceVideoKey: input }, owner),
    );
    expect(await quote.json()).toMatchObject({
      success: true,
      data: { seconds: 5 },
    });
    const key = crypto.randomUUID(),
      body = inputBody();
    const resp = await submit(req(body, owner, key)),
      result = await resp.json();
    expect(result).toMatchObject({ success: true, data: { creditsUsed: EDIT_CREDITS } });
    const repeated = await submit(req(body, owner, key));
    expect((await repeated.json()).data.videoUuid).toBe(result.data.videoUuid);
    expect(sandbase.mock.calls[0][0]).toEqual({
      model: "kwaivgi/kling-video/3.0/omni/pro/video-to-video/edit",
      input: {
        prompt: body.prompt,
        video: `https://test-files.invalid/${input}`,
        keep_audio: false,
      },
    });
    expect(sandbase).toHaveBeenCalledTimes(1);
    expect((await getBalance(owner)).availableCredits).toBe(1000 - EDIT_CREDITS);
    const [row] = await db
      .select()
      .from(videos)
      .where(eq(videos.uuid, result.data.videoUuid));
    expect(row.parameters).toMatchObject({
      sourceVideoKey: input,
      duration: 5,
    });
    expect(JSON.stringify(row.parameters)).not.toContain("https:");
  });
  it("runs real motion control input mapping with an optional prompt and character orientation", async () => {
    const characterKey = await upload(owner, png(), "image/png");
    const body = {
      ...inputBody(VIDEO_MOTION_MODEL),
      prompt: "",
      quality: "1080p",
      expectedCredits: MOTION_1080_CREDITS,
      orientation: "image",
      characterKey,
    };
    expect(
      await (await submit(req(body, owner, crypto.randomUUID()))).json(),
    ).toMatchObject({ success: true, data: { creditsUsed: MOTION_1080_CREDITS } });
    // An empty prompt is left out.
    expect(sandbase.mock.calls[0][0]).toEqual({
      model: "kwaivgi/kling-video/v3/pro/motion-control",
      input: {
        image: `https://test-files.invalid/${characterKey}`,
        video: `https://test-files.invalid/${input}`,
        character_orientation: "image",
      },
    });
    expect(approve).toHaveBeenCalledWith(
      expect.objectContaining({
        images: [
          {
            label: "character",
            url: `https://test-files.invalid/${characterKey}`,
          },
        ],
      }),
    );
  });
  it("rejects a lower duration/price, foreign assets, invalid dimensions and blocked characters before reserving credits", async () => {
    const body = inputBody(),
      foreign = await upload(uniqueUserId(), mp4(), "video/mp4");
    const small = await upload(owner, png(200, 200), "image/png");
    const characterKey = await upload(owner, png(), "image/png");
    for (const [overrides, status] of [
      [{ duration: 1 }, 409],
      [{ expectedCredits: 1 }, 409],
      [{ sourceVideoKey: foreign }, 400],
      [{ model: VIDEO_MOTION_MODEL, characterKey: small }, 400],
    ] as const) {
      expect(
        (
          await submit(
            req({ ...body, ...overrides }, owner, crypto.randomUUID()),
          )
        ).status,
      ).toBe(status);
    }
    approve.mockResolvedValue({ allowed: false });
    expect(
      (
        await submit(
          req(
            { ...body, model: VIDEO_MOTION_MODEL, characterKey },
            owner,
            crypto.randomUUID(),
          ),
        )
      ).status,
    ).toBe(422);
    expect(sandbase).not.toHaveBeenCalled();
    expect((await getBalance(owner)).availableCredits).toBe(1000);
  });
  it("validates completed creation ownership and reads the stored timeline rather than the database duration", async () => {
    const uuid = `vid_${nanoid()}`,
      key = `videos/${uuid}/clip.mp4`;
    objects.set(key, mp4(6));
    await db.insert(videos).values({
      uuid,
      userId: owner,
      prompt: "clip",
      model: "example",
      mediaType: "video",
      status: "COMPLETED",
      videoUrl: key,
      duration: 3,
    });
    expect(
      await (
        await inspect(
          req({ model: VIDEO_EDIT_MODEL, sourceVideoUuid: uuid }, owner),
        )
      ).json(),
    ).toMatchObject({ success: true, data: { seconds: 6 } });
    auth.mockResolvedValue({ id: "other" });
    expect(
      (
        await inspect(
          req({ model: VIDEO_EDIT_MODEL, sourceVideoUuid: uuid }, "other"),
        )
      ).status,
    ).toBe(400);
  });
  // SandBase has no PixVerse extend, so extend is refused for now.
  it("refuses extend while it is unavailable, without charging", async () => {
    const body = {
      model: "pixverse-v6/extend",
      prompt: "Continue the action",
      sourceVideoKey: input,
      quality: "720p",
      duration: 5,
      generateAudio: false,
    };
    const response = await submit(req(body, owner, crypto.randomUUID()));
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { details: { code: "MODEL_UNAVAILABLE" } } });
    expect(kie).not.toHaveBeenCalled();
    expect(sandbase).not.toHaveBeenCalled();
    expect((await getBalance(owner)).availableCredits).toBe(1000);
  });
  it("releases the reservation on a definitive upstream rejection, and allows corrected inputs", async () => {
    const { ProviderRejectedError } = await import("@/ai");
    sandbase.mockRejectedValueOnce(
      new ProviderRejectedError("Unsupported source", 422),
    );
    const first = await submit(req(inputBody(), owner, crypto.randomUUID()));
    expect(first.status).toBe(422);
    expect(await first.json()).toMatchObject({
      error: { details: { code: "TOOL_PROVIDER_REJECTED" } },
    });
    expect((await getBalance(owner)).availableCredits).toBe(1000);
    expect(
      (
        await submit(
          req(
            { ...inputBody(), prompt: "Change the sky" },
            owner,
            crypto.randomUUID(),
          ),
        )
      ).status,
    ).toBe(200);
    expect((await getBalance(owner)).availableCredits).toBe(1000 - EDIT_CREDITS);
  });
  it("reports a replayed insufficient-credits failure as FAILED with its error message instead of starting a task", async () => {
    const broke = uniqueUserId();
    await giveCredits(broke, 10);
    const clip = await upload(broke, mp4(5), "video/mp4");
    auth.mockResolvedValue({ id: broke });
    const body = { ...inputBody(), sourceVideoKey: clip };
    const key = crypto.randomUUID();
    const first = await submit(req(body, broke, key));
    expect(first.status).toBe(402);
    const replay = await submit(req(body, broke, key));
    expect(replay.status).toBe(200);
    expect(await replay.json()).toMatchObject({
      success: true,
      data: { status: "FAILED", errorMessage: expect.stringContaining(`Insufficient credits. Required: ${EDIT_CREDITS}`) },
    });
    expect(sandbase).not.toHaveBeenCalled();
  });
  it("finds a tail movie atom without downloading megabytes of media samples", async () => {
    const movie = mp4();
    const media = box("mdat", Buffer.alloc(2 * 1024 * 1024));
    const file = Buffer.concat([media, movie]);
    const ranges: number[] = [];
    const bytes = await readMovieBox(file.length, async (start, end) => {
      ranges.push(end - start + 1);
      return file.subarray(start, end + 1);
    });
    expect(readVideoTrack(bytes).seconds).toBe(5);
    expect(ranges.reduce((sum, n) => sum + n, 0)).toBeLessThan(70000);
  });
  it("keeps the tools outside the creation catalog and prices all resolution options", () => {
    // SandBase: edit $0.168/s at any size; motion $0.126/s (720p) or $0.168/s (1080p).
    for (const [id, usd720] of [[VIDEO_EDIT_MODEL, 0.84], [VIDEO_MOTION_MODEL, 0.63]] as const) {
      const m = getMarketModel(id)!;
      expect(marketModelsOf("video")).not.toContain(m);
      expect(m.costUsd({ prompt: "", duration: 5, resolution: "720p" })).toBeCloseTo(usd720);
      expect(m.costUsd({ prompt: "", duration: 5, resolution: "1080p" })).toBeCloseTo(0.84);
      expect(marketCredits(m, { prompt: "", duration: 5, resolution: "1080p" })).toBe(MOTION_1080_CREDITS);
    }
    expect(readVideoTrack(mp4(5))).toEqual({
      seconds: 5,
      width: 1280,
      height: 720,
      fps: 30,
    });
    expect(() => readVideoTrack(mp4().subarray(0, 32))).toThrow();
  });
});
