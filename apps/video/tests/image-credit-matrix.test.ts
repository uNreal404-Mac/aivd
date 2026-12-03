import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { D1PreparedQuery } from "drizzle-orm/d1";

import { getMarketModel, imageResolution, marketCredits, marketModelsOf } from "@/ai/kie-market";
import { POST } from "@/app/api/v1/media/generate/route";
import { CREDIT_PACKAGES, NEW_USER_GIFT, SUBSCRIPTION_PRODUCTS } from "@/config/pricing-user";
import { CreditTransType, db, users, videos } from "@/db";
import { IMAGE_FEATURED_IDS } from "@/lib/kie-model-catalog";
import { NAV_IMAGE_MODELS } from "@/lib/nav-models";
import { Storage } from "@/lib/storage";
import { creditService } from "@/services/credit";
import { VideoService, videoService } from "@/services/video";
import { countTransactions, getBalance, getHoldRow, getVideoRow, giveCredits, uniqueOrderNo, uniqueUserId } from "./helpers";
import { completedRun, failedRun, jsonReply, lastRun, SANDBASE_RUN_URL, sandbaseFetch, type SandbaseRunState } from "./sandbase-fixtures";

const upload = vi.hoisted(() => vi.fn(async ({ key }: { key: string; sourceUrl: string }) => ({ key, fileSize: 12 })));
const deleteFile = vi.hoisted(() => vi.fn(async (_key: string) => {}));
vi.mock("@/lib/storage", async (original) => ({
  ...await original<typeof import("@/lib/storage")>(),
  getStorage: () => ({ downloadAndUpload: upload, deleteFile, getSignedUrl: (key: string) => "https://signed.test/" + key }),
  signMediaRef: (key: string | null) => key ? "https://signed.test/" + key : null,
}));
vi.mock("@/lib/video-events", () => ({ emitVideoEvent: vi.fn() }));
const actor = vi.hoisted(() => ({ id: "" }));
vi.mock("@/lib/api/auth", () => ({ requireAuth: async () => actor }));
vi.mock("@/lib/proxy-config", () => ({}));
vi.mock("@/lib/content-safety", async original => ({
  ...await original<typeof import("@/lib/content-safety")>(),
  moderateContent: async () => ({ decision: "allow" }),
}));

// Independent fixtures for SandBase's list prices. Empty size means the model
// takes no resolution choice. `editSizes` is the price once reference images
// are attached (SandBase's separate /edit model); `refUsd` is charged per
// reference image on top.
interface ImageCase {
  id: string;
  defaultSize: string;
  sizes: Record<string, number>;
  editSizes?: Record<string, number>;
  maxCount: number;
  maxRefs: number;
  refUsd: number;
  textModel: string;
  editModel: string;
  /** The resolution value on the wire for a size; undefined = none sent. */
  wireSize: (size: string) => string | undefined;
}

const GPT_MEDIUM = { "1K": .024, "2K": .04, "4K": .07 };
const GPT_MEDIUM_EDIT = { "1K": .039, "2K": .055, "4K": .085 };
const upper = (size: string) => size || undefined;
const lowerSize = (size: string) => size.toLowerCase() || undefined;

const cases: ImageCase[] = [
  { id: "seedream-5-5", defaultSize: "2K", sizes: { "1K": .02, "2K": .035 }, maxCount: 1, maxRefs: 10, refUsd: .008, textModel: "bytedance/seedream/5.5", editModel: "bytedance/seedream/5.5/edit", wireSize: upper },
  ...["sunburst", "flare"].map(variant => ({
    id: "gpt-image-2-6-" + variant, defaultSize: "1K", sizes: GPT_MEDIUM, editSizes: GPT_MEDIUM_EDIT,
    maxCount: 1, maxRefs: 16, refUsd: 0, textModel: `openai/gpt-image-2.6-${variant}`, editModel: `openai/gpt-image-2.6-${variant}/edit`, wireSize: lowerSize,
  })),
  { id: "gpt-image-2", defaultSize: "1K", sizes: { "1K": .06, "2K": .1, "4K": .18 }, editSizes: { "1K": .07, "2K": .11, "4K": .19 }, maxCount: 1, maxRefs: 16, refUsd: 0, textModel: "openai/gpt-image-2", editModel: "openai/gpt-image-2/edit", wireSize: lowerSize },
  { id: "nano-banana-2-1", defaultSize: "1K", sizes: { "1K": .04, "2K": .06, "4K": .135 }, maxCount: 1, maxRefs: 14, refUsd: .002, textModel: "google/nano-banana-2.1", editModel: "google/nano-banana-2.1/edit", wireSize: upper },
  { id: "nano-banana-pro", defaultSize: "1K", sizes: { "1K": .134, "2K": .134, "4K": .24 }, maxCount: 1, maxRefs: 8, refUsd: .0011, textModel: "google/nano-banana-pro", editModel: "google/nano-banana-pro/edit", wireSize: upper },
  { id: "kling-image-4", defaultSize: "2K", sizes: { "2K": .063, "4K": .094, "8K": .157 }, maxCount: 9, maxRefs: 10, refUsd: .003, textModel: "kwaivgi/kling-image/v4", editModel: "kwaivgi/kling-image/v4/edit", wireSize: upper },
  { id: "minimax-h3-image", defaultSize: "2K", sizes: { "1K": .03, "2K": .03, "4K": .09 }, maxCount: 1, maxRefs: 16, refUsd: .008, textModel: "minimax/h3-image", editModel: "minimax/h3-image/edit", wireSize: upper },
  { id: "flux3/klein-text-to-image", defaultSize: "1K", sizes: { "1K": .048, "2K": .1, "4K": .607 }, maxCount: 1, maxRefs: 10, refUsd: 0, textModel: "bfl/flux-3/text-to-image", editModel: "bfl/flux-3/edit", wireSize: lowerSize },
  { id: "grok-imagine-image-2-0/text-to-image", defaultSize: "", sizes: { "": .06 }, maxCount: 1, maxRefs: 5, refUsd: .01, textModel: "xai/grok-imagine-image/2.0/text-to-image", editModel: "xai/grok-imagine-image/2.0/edit", wireSize: () => "1k" },
];

const unitUsd = (c: ImageCase, size: string, refs: number) => (refs ? c.editSizes ?? c.sizes : c.sizes)[size];
const caseUsd = (c: ImageCase, size: string, count: number, refs: number) => count * unitUsd(c, size, refs) + refs * c.refUsd;

function expectedCredits(usd: number) {
  return Math.max(2, Math.ceil((1.15 * usd + .002) / .004255892255892256 - 1e-9));
}
const defaultCredits = (c: ImageCase) => expectedCredits(caseUsd(c, c.defaultSize, 1, 0));

const urls = (count: number) => Array.from({ length: count }, (_, index) => `https://image.test/${index}.png`);

// Catalogue models connected later. Their SandBase inputs differ in shape, so
// each case names its own price and wire check.
interface ExtraCase {
  id: string;
  sizes: string[];
  maxRefs: number;
  usd: (size: string, aspect: string, refs: number) => number;
  textModel: string;
  editModel: string;
  wire: (input: Record<string, unknown>, size: string, aspect: string, refs: string[]) => void;
}

/** SandBase leaves "auto" to the model: no field is sent. */
const aspectField = (aspect: string) => (aspect && aspect !== "auto" ? { aspect_ratio: aspect } : {});
const withImages = (refs: string[]) => (refs.length ? { images: refs } : {});
const flat = (id: string, path: string, textUsd: number, editUsd: number, maxRefs: number, editSuffix = "/edit"): ExtraCase => ({
  id, sizes: [""], maxRefs, usd: (_size, _aspect, refs) => (refs ? editUsd : textUsd),
  textModel: path, editModel: path + editSuffix,
  wire: (input, _size, aspect, refs) => expect(input).toEqual({ prompt: "a cat", output_format: "png", ...aspectField(aspect), ...withImages(refs) }),
});
const extraCases: ExtraCase[] = [
  flat("flux2/pro-text-to-image", "bfl/flux-2/pro", .03, .06, 8),
  flat("flux2/flex-text-to-image", "bfl/flux-2/flex", .06, .12, 8),
  { ...flat("seedream/5-pro-text-to-image", "bytedance/seedream/5.0/pro", .09, .09, 10), usd: (_s, _a, refs) => .09 + Math.max(0, refs - 1) * .003 },
  flat("seedream/5-flash-text-to-image", "bytedance/seedream/5.0/flash", .018, .018, 10),
  flat("seedream/5-lite-text-to-image", "bytedance/seedream/5.0/lite", .035, .035, 14),
  flat("seedream/4-5-text-to-image", "bytedance/seedream/4.5", .04, .04, 14),
  flat("google/nano-banana-2-lite", "google/nano-banana-2-lite", .0336, .0336, 10),
  {
    id: "ideogram/v3-text-to-image", sizes: [""], maxRefs: 1, usd: () => .06,
    textModel: "ideogram-ai/ideogram-v3", editModel: "ideogram-ai/ideogram-v3",
    wire: (input, _size, aspect, refs) => expect(input).toEqual({ prompt: "a cat", rendering_speed: "BALANCED", ...aspectField(aspect), ...withImages(refs) }),
  },
  {
    id: "qwen3/text-to-image", sizes: ["1K", "2K"], maxRefs: 3,
    usd: (size, _aspect, refs) => (refs ? .04 + refs * .003 : size === "2K" ? .075 : .04),
    textModel: "alibaba/qwen-image-3/text-to-image", editModel: "alibaba/qwen-image-3/edit",
    wire: (input, size, aspect, refs) => expect(input).toEqual(refs.length
      ? { prompt: "a cat", images: refs, output_format: "png", ...aspectField(aspect) }
      : { prompt: "a cat", resolution: size, num_images: 1, output_format: "png" }),
  },
  {
    id: "z-image/z-image", sizes: [""], maxRefs: 0, usd: () => .015, textModel: "z-image/turbo", editModel: "z-image/turbo",
    wire: (input, _size, aspect) => expect(input).toEqual({ prompt: "a cat", output_format: "png", aspect_ratio: aspect }),
  },
  {
    id: "kling-4-0/long-image", sizes: ["1K", "2K"], maxRefs: 3,
    usd: (size, _aspect, refs) => (refs ? (size === "2K" ? .549 : .47) + refs * .003 : size === "2K" ? .596 : .549),
    textModel: "kwaivgi/kling-image/v4/long-image", editModel: "kwaivgi/kling-image/v4/long-image",
    wire: (input, size, _aspect, refs) => {
      expect(input).toMatchObject({ resolution: size, ...(refs.length ? { skill: "ecommerce", length: "medium", images: refs } : { skill: "webpage" }) });
      expect(String(input.prompt)).toContain("a cat");
    },
  },
  ...(["sunburst", "flare"] as const).map((tier): ExtraCase => ({
    id: `gpt/gpt-image-2-5-${tier}-text-to-image`, sizes: ["1K", "2K", "4K"], maxRefs: 16,
    usd: (size, _aspect, refs) => (refs ? GPT_MEDIUM_EDIT : GPT_MEDIUM)[size as "1K"],
    textModel: `openai/gpt-image-2.5-${tier}`, editModel: `openai/gpt-image-2.5-${tier}/edit`,
    wire: (input, size, aspect, refs) => expect(input).toEqual({ prompt: "a cat", quality: "medium", resolution: size.toLowerCase(), output_format: "png", ...aspectField(aspect), ...withImages(refs) }),
  })),
  {
    id: "gpt-image/1-5-text-to-image", sizes: [""], maxRefs: 16,
    usd: (_size, aspect, refs) => (aspect === "2:3" || aspect === "3:2" ? .051 : .034) + (refs ? 0 : .005),
    textModel: "openai/gpt-image-1.5", editModel: "openai/gpt-image-1.5/edit",
    wire: (input, _size, aspect, refs) => expect(input).toEqual({ prompt: "a cat", quality: "medium", aspect_ratio: aspect, output_format: "png", ...withImages(refs) }),
  },
  {
    id: "google/nanobanana2", sizes: ["1K", "2K", "4K"], maxRefs: 10,
    usd: size => ({ "1K": .067, "2K": .101, "4K": .151 })[size as "1K"],
    textModel: "google/nano-banana-2", editModel: "google/nano-banana-2/edit",
    wire: (input, size, aspect, refs) => expect(input).toEqual({ prompt: "a cat", resolution: size, output_format: "png", ...aspectField(aspect), ...withImages(refs) }),
  },
  ...([["wan/2-7-image", "alibaba/wan/2.7", .03], ["wan/2-7-image-pro", "alibaba/wan/2.7/pro", .075]] as const).map(([id, path, usd]): ExtraCase => ({
    id, sizes: [""], maxRefs: 9, usd: () => usd, textModel: `${path}/text-to-image`, editModel: `${path}/image-to-image`,
    wire: (input, _size, aspect, refs) => expect(input).toEqual({ prompt: "a cat", ...aspectField(aspect), ...withImages(refs) }),
  })),
  {
    id: "midjourney-v8-1", sizes: ["1K", "2K"], maxRefs: 0, usd: size => (size === "2K" ? .12 : .1),
    textModel: "midjourney/midjourney-v8.1", editModel: "midjourney/midjourney-v8.1",
    wire: (input, size, aspect) => {
      expect(input).toEqual({ prompt: `a cat --ar ${aspect}`, speed: "fast", quality: size === "2K" ? "hd" : "standard" });
    },
  },
];

it("covers every selectable image model, featured model and public nav entry", () => {
  const ids = [...cases.map(c => c.id), ...extraCases.map(c => c.id)].sort();
  expect(marketModelsOf("image").map(m => m.id).sort()).toEqual(ids);
  for (const id of [...IMAGE_FEATURED_IDS, ...NAV_IMAGE_MODELS.map(m => m.id)]) expect(ids, id).toContain(id);
});

it("routes every image model through SandBase", () => {
  for (const model of marketModelsOf("image")) expect(model.provider, model.id).toBe("sandbase");
});

describe.each(extraCases)("$id", (c) => {
  it("quotes every size, reference count and aspect for the actual SandBase payload", () => {
    const model = getMarketModel(c.id)!;
    expect(model.options.resolutions).toEqual(c.sizes.filter(Boolean));
    expect(model.options).toMatchObject({ maxCount: 1, maxImages: c.maxRefs });
    for (const size of c.sizes) {
      for (let refs = 0; refs <= c.maxRefs; refs++) {
        const imageUrls = urls(refs);
        for (const aspectRatio of model.options.aspects?.length ? model.options.aspects : [""]) {
          const usd = c.usd(size, aspectRatio, refs);
          const request = { prompt: "a cat", aspectRatio, resolution: size || undefined, count: 1, imageUrls };
          const { model: providerId, input } = model.buildTask(request);
          expect(providerId).toBe(refs ? c.editModel : c.textModel);
          c.wire(input, size, aspectRatio, imageUrls);
          expect(model.costUsd(request)).toBeCloseTo(usd, 10);
          expect(marketCredits(model, request)).toBe(expectedCredits(usd));
        }
      }
    }
  });
});

describe.each(cases)("$id", (c) => {
  it("quotes every size, count, reference count and aspect for the actual SandBase payload", () => {
    const model = getMarketModel(c.id)!;
    const base = { prompt: "a cat" };
    expect(model.options.resolutions).toEqual(Object.keys(c.sizes).filter(Boolean));
    expect(model.options).toMatchObject({ maxCount: c.maxCount, maxImages: c.maxRefs });
    expect(imageResolution(model) ?? "").toBe(c.defaultSize);
    expect(marketCredits(model, base)).toBe(defaultCredits(c));
    expect(marketCredits(model, { ...base, resolution: "retired" })).toBe(defaultCredits(c));
    expect(model.buildTask(base).input.resolution).toBe(c.wireSize(c.defaultSize));

    for (const size of Object.keys(c.sizes)) {
      for (let count = 1; count <= c.maxCount; count++) {
        for (let refs = 0; refs <= c.maxRefs; refs++) {
          const imageUrls = urls(refs);
          const usd = caseUsd(c, size, count, refs);
          for (const aspectRatio of model.options.aspects!) {
            const request = { ...base, aspectRatio, resolution: size || undefined, count, imageUrls };
            const { model: providerId, input } = model.buildTask(request);
            expect(providerId).toBe(refs ? c.editModel : c.textModel);
            expect(input.images).toEqual(refs ? imageUrls : undefined);
            // Kling sends "auto" itself; the rest leave it out.
            if (aspectRatio === "auto") expect([undefined, "auto"]).toContain(input.aspect_ratio);
            else expect(input.aspect_ratio).toBe(aspectRatio);
            expect(input.num_images ?? 1).toBe(count);
            expect(input.resolution).toBe(c.wireSize(size));
            if (c.id.startsWith("gpt-image-2")) expect(input.quality).toBe("medium");
            expect(model.costUsd(request)).toBeCloseTo(usd, 10);
            expect(marketCredits(model, request)).toBe(expectedCredits(usd));
          }
        }
      }
    }
  });
});
const upstream = vi.fn<typeof fetch>();
const reply = jsonReply;
const runs = new Map<string, SandbaseRunState>();
const sandbase = sandbaseFetch({ nextId: () => "test-task", runs });

beforeEach(() => {
  vi.stubEnv("SANDBASE_API_KEY", "test-key");
  vi.stubEnv("NEXT_PUBLIC_IS_PREVIEW", "false");
  vi.stubEnv("VIDEO_MOCK_PROVIDER", "false");
  vi.stubEnv("VIDEO_GENERATION_ENABLED", "true");
  vi.stubGlobal("fetch", upstream);
  runs.clear();
  upstream.mockReset().mockImplementation(sandbase);
  upload.mockClear();
  deleteFile.mockClear();
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

it("rejects an image-only video before freezing any credits or submitting to SandBase", async () => {
  const userId = uniqueUserId();
  await giveCredits(userId, 100);
  const freeze = vi.spyOn(creditService, "freeze");
  try {
    await expect(videoService.generateMedia({ userId, model: "vidu-q4/image-to-video", prompt: "a cat" }))
      .rejects.toMatchObject({ status: 400, details: { code: "MISSING_INPUT_MEDIA" } });
    expect(freeze).not.toHaveBeenCalled();
    expect(upstream).not.toHaveBeenCalled();
    expect(await getBalance(userId)).toMatchObject({ availableCredits: 100, frozenCredits: 0 });
  } finally {
    freeze.mockRestore();
  }
});

it("bills, sends and saves a fixed-length video at the length the model makes", async () => {
  const userId = uniqueUserId();
  await giveCredits(userId, 1000);
  const model = getMarketModel("wan/2-5-text-to-video")!;
  const result = await videoService.generateMedia({ userId, model: model.id, prompt: "a cat", duration: 6, resolution: "720p" });
  expect(lastRun(upstream).input.duration).toBe(5);
  expect(result.creditsUsed).toBe(marketCredits(model, { prompt: "a cat", duration: 5, resolution: "720p" }));
  expect(await getVideoRow(result.videoUuid)).toMatchObject({ duration: 5 });
});

it("saves no ratio for a one-image Vidu Q4 clip, which keeps the image's ratio", async () => {
  const userId = uniqueUserId();
  await giveCredits(userId, 1000);
  const one = await videoService.generateMedia({ userId, model: "vidu-q4/image-to-video", prompt: "a cat", aspectRatio: "16:9", imageUrls: [`uploads/${userId}/a.png`] });
  expect(lastRun(upstream).input.aspect_ratio).toBeUndefined();
  expect(await getVideoRow(one.videoUuid)).toMatchObject({ aspectRatio: null });
  const other = uniqueUserId();
  await giveCredits(other, 1000);
  const two = await videoService.generateMedia({ userId: other, model: "vidu-q4/image-to-video", prompt: "a cat", aspectRatio: "9:16", imageUrls: [`uploads/${other}/a.png`, `uploads/${other}/b.png`] });
  expect(lastRun(upstream).input.aspect_ratio).toBe("9:16");
  expect(await getVideoRow(two.videoUuid)).toMatchObject({ aspectRatio: "9:16" });
});

function finish(uuid: string, state: "fail" | "success", images: string[] = []) {
  const run = state === "success" ? completedRun("test-task", images) : failedRun("test-task");
  runs.set("test-task", run);
  return videoService.handleCallback("sandbase", run, uuid);
}

describe.each(cases)("$id public generation API", c => {
  it.each(Object.keys(c.sizes))("freezes the quoted %s batch across text and edit requests", async size => {
    actor.id = uniqueUserId();
    await giveCredits(actor.id, 1000);
    for (let count = 1; count <= c.maxCount; count++) {
      for (const refs of [0, 1, c.maxRefs]) {
        const imageUrls = Array.from({ length: refs }, (_, index) => `uploads/${actor.id}/${index}.png`);
        const body = { model: c.id, prompt: "a cat", resolution: size || undefined, aspectRatio: "1:1", count, imageUrls };
        const response = await POST(new NextRequest("https://studio.test/api/v1/media/generate", {
          method: "POST", headers: { "Content-Type": "application/json", "X-Media-Account": actor.id }, body: JSON.stringify(body),
        }));
        expect(response.status).toBe(200);
        const { data } = await response.json();
        const expected = expectedCredits(caseUsd(c, size, count, refs));
        expect(marketCredits(getMarketModel(c.id)!, body)).toBe(expected);
        expect(data.creditsUsed).toBe(expected);
        expect(await getHoldRow(data.videoUuid)).toMatchObject({ credits: expected, status: "HOLDING" });
        const wire = lastRun(upstream);
        expect(wire.model).toBe(refs ? c.editModel : c.textModel);
        expect(wire.input.images).toEqual(refs ? imageUrls.map(key => "https://signed.test/" + key) : undefined);
        expect(wire.input.num_images ?? 1).toBe(count);
        expect(wire.input.resolution).toBe(c.wireSize(size));
        await finish(data.videoUuid, "fail");
      }
    }
    expect(await getBalance(actor.id)).toMatchObject({ availableCredits: 1000, frozenCredits: 0 });
  });
});

const grants = [
  { name: "Free", credits: NEW_USER_GIFT.credits, type: CreditTransType.NEW_USER },
  ...SUBSCRIPTION_PRODUCTS.filter(p => p.enabled).map(p => ({ ...p, type: CreditTransType.SUBSCRIPTION })),
  ...CREDIT_PACKAGES.filter(p => p.enabled).map(p => ({ ...p, type: CreditTransType.ORDER_PAY })),
];
it.each(grants)("$name reserves the default quote and releases it on failure for every model", async grant => {
  const userId = uniqueUserId();
  await creditService.recharge({ userId, credits: grant.credits, transType: grant.type, orderNo: uniqueOrderNo(), remark: "Stripe payment: " + grant.name });
  // The launch sign-up gift is small (it covers the cheaper image models, not
  // all of them); every paid grant must cover every model.
  const affordable = cases.filter(c => defaultCredits(c) <= grant.credits);
  if (grant.type !== CreditTransType.NEW_USER) expect(affordable).toHaveLength(cases.length);
  expect(affordable.length).toBeGreaterThan(0);
  for (const c of affordable) {
    const job = await videoService.generateMedia({ userId, model: c.id, prompt: "a cat" });
    expect(job.creditsUsed).toBe(defaultCredits(c));
    expect(await getHoldRow(job.videoUuid)).toMatchObject({ credits: defaultCredits(c), status: "HOLDING" });
    const task = lastRun(upstream);
    expect(task.model).toBe(c.textModel);
    expect(task.input.resolution).toBe(c.wireSize(c.defaultSize));
    await finish(job.videoUuid, "fail");
    await finish(job.videoUuid, "fail");
    expect(await getVideoRow(job.videoUuid)).toMatchObject({ status: "FAILED", creditsUsed: 0 });
    expect(await getHoldRow(job.videoUuid)).toMatchObject({ status: "RELEASED" });
    expect(await getBalance(userId)).toMatchObject({ availableCredits: grant.credits, frozenCredits: 0 });
  }
});

it.each(cases)("$id settles the submitted batch once and delivers all outputs in order", async c => {
  const userId = uniqueUserId();
  await giveCredits(userId, 1000);
  const resolution = Object.keys(c.sizes).at(-1)!;
  const request = { userId, model: c.id, prompt: "an edit", resolution: resolution || undefined, count: c.maxCount, imageUrls: urls(c.maxRefs), idempotencyKey: "image-retry" };
  const expected = expectedCredits(caseUsd(c, resolution, c.maxCount, c.maxRefs));
  const job = await videoService.generateMedia(request);
  expect(job.creditsUsed).toBe(expected);
  expect((await videoService.generateMedia(request)).videoUuid).toBe(job.videoUuid);
  expect(upstream).toHaveBeenCalledTimes(1);
  const body = lastRun(upstream);
  expect(body.model).toBe(c.editModel);
  expect(body.input.images).toEqual(request.imageUrls);
  expect(body.input.num_images ?? 1).toBe(c.maxCount);
  expect(await getBalance(userId)).toMatchObject({ availableCredits: 1000 - expected, frozenCredits: expected });

  await finish(job.videoUuid, "success", urls(c.maxCount));
  await finish(job.videoUuid, "success", urls(c.maxCount));
  await finish(job.videoUuid, "fail");
  const status = await videoService.refreshStatus(job.videoUuid, userId);
  expect(status.status).toBe("COMPLETED");
  expect(upload.mock.calls.map(([value]) => value.sourceUrl)).toEqual(urls(c.maxCount));
  expect(status.mediaUrls).toEqual(upload.mock.calls.map(([value]) => "https://signed.test/" + value.key));
  expect(await getHoldRow(job.videoUuid)).toMatchObject({ status: "SETTLED", credits: expected });
  expect(await countTransactions(job.videoUuid, CreditTransType.VIDEO_CONSUME)).toBe(1);
  expect(await getBalance(userId)).toMatchObject({ availableCredits: 1000 - expected, frozenCredits: 0, usedCredits: expected });
});

// Kling Image 4.0 is the multi-output image model on SandBase.
const batch = { model: "kling-image-4", prompt: "a cat", resolution: "2K", count: 4 };
const batchCredits = marketCredits(getMarketModel(batch.model)!, batch);

describe("image batch storage integrity", () => {
  it.each(["complete", "null body", "zero bytes", "download rejected", "zero-byte receipt"] as const)(
    "only settles a batch with four non-empty stored images (%s)",
    async scenario => {
      const userId = uniqueUserId();
      await giveCredits(userId, 100);
      const job = await videoService.generateMedia({ ...batch, userId });
      expect(await getHoldRow(job.videoUuid)).toMatchObject({ status: "HOLDING", credits: job.creditsUsed });

      const sources = urls(batch.count);
      const storage = new Storage({
        endpoint: "https://storage.test", region: "auto", bucket: "fixtures",
        accessKeyId: "test-key", secretAccessKey: "test-secret",
      });
      const put = vi.spyOn(storage, "uploadFile").mockImplementation(async ({ key }) => ({ key }));
      upstream.mockImplementation(async (source, init) => {
        if (String(source).startsWith(SANDBASE_RUN_URL)) return sandbase(source, init);
        if (String(source) === sources[1]) {
          if (scenario === "null body") return new Response(null);
          if (scenario === "zero bytes") return new Response(new Uint8Array(0), { headers: { "content-length": "15" } });
          if (scenario === "download rejected") return new Response(null, { status: 503 });
        }
        return new Response(Uint8Array.of(1, 2, 3), { headers: { "content-type": "image/png" } });
      });
      for (let index = 0; index < sources.length; index++) {
        upload.mockImplementationOnce(async params => {
          const stored = await storage.downloadAndUpload(params);
          return scenario === "zero-byte receipt" && index === 1 ? { ...stored, fileSize: 0 } : stored;
        });
      }

      await finish(job.videoUuid, "success", sources);
      await finish(job.videoUuid, "success", sources);
      const keys = upload.mock.calls.map(([params]) => params.key);
      expect(keys).toHaveLength(batch.count);
      if (scenario === "complete") {
        expect(put).toHaveBeenCalledTimes(batch.count);
        expect(deleteFile).not.toHaveBeenCalled();
        expect(await getVideoRow(job.videoUuid)).toMatchObject({
          status: "COMPLETED", videoUrl: keys[0], parameters: { extraKeys: keys.slice(1) },
        });
        expect(await countTransactions(job.videoUuid, CreditTransType.VIDEO_CONSUME)).toBe(1);
        expect(await getBalance(userId)).toMatchObject({ availableCredits: 100 - job.creditsUsed, frozenCredits: 0 });
        return;
      }

      const storedKeys = scenario === "zero-byte receipt" ? keys : keys.filter((_, index) => index !== 1);
      expect(put.mock.calls.map(([params]) => params.key).sort()).toEqual([...storedKeys].sort());
      expect(deleteFile.mock.calls.map(([key]) => key).sort()).toEqual([...storedKeys].sort());
      const row = await getVideoRow(job.videoUuid);
      expect(row).toMatchObject({ status: "FAILED", videoUrl: null, creditsUsed: 0 });
      expect(row?.parameters?.extraKeys).toBeUndefined();
      expect(await getHoldRow(job.videoUuid)).toMatchObject({ status: "RELEASED", credits: job.creditsUsed });
      expect(await countTransactions(job.videoUuid, CreditTransType.REFUND)).toBe(1);
      expect(await countTransactions(job.videoUuid, CreditTransType.VIDEO_CONSUME)).toBe(0);
      expect(await getBalance(userId)).toMatchObject({ availableCredits: 100, frozenCredits: 0, usedCredits: 0 });
    },
  );
});

it("preserves an upload claimed after the failure callback read GENERATING", async () => {
  const userId = uniqueUserId();
  await giveCredits(userId, 100);
  const { videoUuid, creditsUsed } = await videoService.generateMedia({ ...batch, userId });
  const uploading = Promise.withResolvers<void>();
  const resumeUpload = Promise.withResolvers<void>();
  upload.mockImplementationOnce(async ({ key }) => {
    uploading.resolve();
    await resumeUpload.promise;
    return { key, fileSize: 12 };
  });

  // Run the real success callback immediately before D1 executes the competing
  // FAILED update. Keep the uploader in progress until the failure callback returns.
  let success: Promise<void> | undefined;
  const all = D1PreparedQuery.prototype.all;
  const write = vi.spyOn(D1PreparedQuery.prototype, "all").mockImplementation(async function (this: D1PreparedQuery, bindings) {
    const { params } = this.getQuery();
    if (params[0] === "FAILED" && params.includes(videoUuid)) {
      success = finish(videoUuid, "success", urls(batch.count));
      await Promise.race([uploading.promise, success]);
    }
    return all.call(this, bindings);
  });
  try {
    await finish(videoUuid, "fail");
    expect(await getVideoRow(videoUuid)).toMatchObject({ status: "UPLOADING", creditsUsed });
    expect(await getHoldRow(videoUuid)).toMatchObject({ status: "HOLDING", credits: creditsUsed });
  } finally {
    write.mockRestore();
    resumeUpload.resolve();
    await success;
  }
  expect(await getVideoRow(videoUuid)).toMatchObject({ status: "COMPLETED", creditsUsed });
  expect(await getHoldRow(videoUuid)).toMatchObject({ status: "SETTLED" });
  expect(await countTransactions(videoUuid, CreditTransType.VIDEO_CONSUME)).toBe(1);
  expect(await countTransactions(videoUuid, CreditTransType.REFUND)).toBe(0);
  expect(await getBalance(userId)).toMatchObject({ availableCredits: 100 - creditsUsed, frozenCredits: 0, usedCredits: creditsUsed });
});

it.each(["failure callback", "incomplete success callback", "status poll"])(
  "recovers an interrupted refund on %s retries", async retry => {
    const userId = uniqueUserId();
    await giveCredits(userId, 100);
    const request = { ...batch, userId, idempotencyKey: "refund-retry" };
    const { videoUuid, creditsUsed } = await videoService.generateMedia(request);
    const callback = () => retry === "incomplete success callback"
      ? finish(videoUuid, "success", urls(batch.count - 1))
      : finish(videoUuid, "fail");
    const release = vi.spyOn(creditService, "release").mockRejectedValueOnce(new Error("refund interrupted"));
    try {
      await expect(callback()).rejects.toThrow("refund interrupted");
    } finally {
      release.mockRestore();
    }
    expect(await getVideoRow(videoUuid)).toMatchObject({ status: "FAILED", creditsUsed: 0 });
    expect(await getHoldRow(videoUuid)).toMatchObject({ status: "HOLDING", credits: creditsUsed });

    const replay = () => retry === "status poll" ? videoService.refreshStatus(videoUuid, userId) : callback();
    await Promise.all([replay(), replay()]);
    await finish(videoUuid, "success", urls(batch.count));
    expect(upload).not.toHaveBeenCalled();
    expect(await getVideoRow(videoUuid)).toMatchObject({ status: "FAILED", creditsUsed: 0, videoUrl: null });
    expect(await getHoldRow(videoUuid)).toMatchObject({ status: "RELEASED" });
    expect(await countTransactions(videoUuid, CreditTransType.REFUND)).toBe(1);
    expect(await countTransactions(videoUuid, CreditTransType.VIDEO_CONSUME)).toBe(0);
    expect(await getBalance(userId)).toMatchObject({ availableCredits: 100, frozenCredits: 0, usedCredits: 0 });
  }
);

it("reconciles a legacy failed image with its quote and hold still present", async () => {
  const userId = uniqueUserId();
  await giveCredits(userId, 100);
  const request = { ...batch, userId, idempotencyKey: "legacy-failure" };
  const { videoUuid } = await videoService.generateMedia(request);
  await db.update(videos).set({ status: "FAILED" }).where(eq(videos.uuid, videoUuid));

  await finish(videoUuid, "fail");
  expect(await videoService.generateMedia(request)).toMatchObject({ videoUuid, status: "FAILED", creditsUsed: 0 });
  expect(await getVideoRow(videoUuid)).toMatchObject({ status: "FAILED", creditsUsed: 0 });
  expect(await getHoldRow(videoUuid)).toMatchObject({ status: "RELEASED" });
  expect(await countTransactions(videoUuid, CreditTransType.REFUND)).toBe(1);
  expect(await getBalance(userId)).toMatchObject({ availableCredits: 100, frozenCredits: 0 });
});

it("does not hold image credits when the callback cannot be signed before dispatch", async () => {
  vi.stubEnv("AI_CALLBACK_URL", "https://studio.test/callback");
  vi.stubEnv("CALLBACK_HMAC_SECRET", "");
  const userId = uniqueUserId();
  await giveCredits(userId, 100);
  const service = new VideoService();
  await expect(service.generateMedia({ ...batch, userId })).rejects.toThrow("CALLBACK_HMAC_SECRET");
  expect(upstream).not.toHaveBeenCalled();
  expect(await getBalance(userId)).toMatchObject({ availableCredits: 100, frozenCredits: 0 });
});

// A completed SandBase run with no outputs yet keeps polling, so "empty" is
// not a failure there.
it.each(["short", "duplicate", "upload failure"])("releases the entire undelivered batch on %s", async reason => {
  const userId = uniqueUserId();
  await giveCredits(userId, 100);
  const job = await videoService.generateMedia({ ...batch, userId });
  const sources = reason === "empty" ? [] : reason === "short" ? urls(3) : reason === "duplicate" ? [...urls(3), urls(1)[0]] : urls(4);
  if (reason === "upload failure") upload.mockRejectedValueOnce(new Error("failed transfer"));
  runs.set(job.taskId, completedRun(job.taskId, sources));
  expect((await videoService.refreshStatus(job.videoUuid, userId)).status).toBe("FAILED");
  if (reason === "upload failure") {
    expect(deleteFile.mock.calls.map(([key]) => key)).toEqual(upload.mock.calls.slice(1).map(([item]) => item.key));
  } else {
    expect(upload).not.toHaveBeenCalled();
  }
  await finish(job.videoUuid, "success", urls(4));
  expect(await getHoldRow(job.videoUuid)).toMatchObject({ status: "RELEASED" });
  expect(await getVideoRow(job.videoUuid)).toMatchObject({ status: "FAILED", creditsUsed: 0, videoUrl: null });
  expect(await countTransactions(job.videoUuid, CreditTransType.REFUND)).toBe(1);
  expect(await countTransactions(job.videoUuid, CreditTransType.VIDEO_CONSUME)).toBe(0);
  expect(await getBalance(userId)).toMatchObject({ availableCredits: 100, frozenCredits: 0 });
});

it("rejects insufficient balance before SandBase and releases a definite provider rejection", async () => {
  const userId = uniqueUserId();
  const request = { ...batch, userId, idempotencyKey: "insufficient" };
  await expect(videoService.generateMedia(request)).rejects.toMatchObject({ status: 402, details: { requiredCredits: batchCredits } });
  expect(upstream).not.toHaveBeenCalled();
  expect(await videoService.generateMedia(request)).toMatchObject({ status: "FAILED", creditsUsed: 0 });
  await giveCredits(userId, 100);
  upstream.mockResolvedValueOnce(reply({ error: { message: "rejected" } }, 422));
  const retry = { ...request, idempotencyKey: "rejected" };
  await expect(videoService.generateMedia(retry)).rejects.toThrow("rejected");
  const replay = await videoService.generateMedia(retry);
  expect(replay).toMatchObject({ status: "FAILED", creditsUsed: 0 });
  expect(await getHoldRow(replay.videoUuid)).toMatchObject({ status: "RELEASED", credits: batchCredits });
  expect(await getBalance(userId)).toMatchObject({ availableCredits: 100, frozenCredits: 0 });
});

it("retains exactly one hold on an ambiguous submission and releases it on a definitive callback", async () => {
  const userId = uniqueUserId();
  await giveCredits(userId, 100);
  upstream.mockRejectedValueOnce(new Error("timeout"));
  const request = { ...batch, userId, idempotencyKey: "timeout" };
  await expect(videoService.generateMedia(request)).rejects.toMatchObject({ status: 202, details: { code: "SUBMIT_RESULT_UNKNOWN" } });
  const replay = await videoService.generateMedia(request);
  expect(upstream).toHaveBeenCalledTimes(1);
  expect(await getHoldRow(replay.videoUuid)).toMatchObject({ status: "HOLDING", credits: batchCredits });
  await finish(replay.videoUuid, "fail");
  expect(await getBalance(userId)).toMatchObject({ availableCredits: 100, frozenCredits: 0 });
});

it("preserves a failed image callback arriving before the submit response", async () => {
  const userId = uniqueUserId();
  await giveCredits(userId, 100);
  upstream.mockImplementationOnce(async () => {
    const { videos } = await videoService.listVideos(userId, { mediaType: "image" });
    await finish(videos[0].uuid, "fail");
    return reply({ id: "test-task" });
  });
  expect(await videoService.generateMedia({ ...batch, userId })).toMatchObject({ status: "FAILED", creditsUsed: 0 });
  expect(await getBalance(userId)).toMatchObject({ availableCredits: 100, frozenCredits: 0 });
});

it("waives an image batch for a verified preview super-admin", async () => {
  vi.stubEnv("NEXT_PUBLIC_IS_PREVIEW", "true");
  const id = uniqueUserId();
  await db.insert(users).values({ id, name: id, email: id + "@example.test", isAdmin: true, isSuperAccount: true });
  const job = await videoService.generateMedia({ userId: id, ...batch });
  expect(job.creditsUsed).toBe(0);
  await finish(job.videoUuid, "success", urls(batch.count));
  await finish(job.videoUuid, "fail");
  expect(await getVideoRow(job.videoUuid)).toMatchObject({ status: "COMPLETED", creditsUsed: 0 });
  expect(await getHoldRow(job.videoUuid)).toBeNull();
  const failed = await videoService.generateMedia({ userId: id, ...batch });
  await finish(failed.videoUuid, "fail");
  await finish(failed.videoUuid, "fail");
  expect(await getVideoRow(failed.videoUuid)).toMatchObject({ status: "FAILED", creditsUsed: 0 });
  expect(await getHoldRow(failed.videoUuid)).toBeNull();
  expect(await countTransactions(failed.videoUuid, CreditTransType.REFUND)).toBe(0);
});

it("waives an image batch for a regular super account without a credit balance", async () => {
  vi.stubEnv("NEXT_PUBLIC_IS_PREVIEW", "false");
  const id = uniqueUserId();
  await db.insert(users).values({ id, name: id, email: id + "@example.test", isAdmin: false, isSuperAccount: true });
  const job = await videoService.generateMedia({ userId: id, ...batch });
  expect(job.creditsUsed).toBe(0);
  expect(await getHoldRow(job.videoUuid)).toBeNull();
  await finish(job.videoUuid, "success", urls(batch.count));
  expect(await getVideoRow(job.videoUuid)).toMatchObject({ status: "COMPLETED", creditsUsed: 0 });
  expect(await getHoldRow(job.videoUuid)).toBeNull();
});
