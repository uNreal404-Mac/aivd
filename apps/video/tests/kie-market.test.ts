import { describe, expect, it } from "vitest";

import { MARKET_MODELS, OFF_SALE_IDS, SANDBASE_UNAVAILABLE_IDS, getMarketModel, isMarketModelAvailable, marketCredits, marketModelsOf } from "@/ai/kie-market";
import { KieProvider } from "@/ai/providers/kie";
import { calculateModelCredits } from "@/config/credits";
import { CREDIT_BUDGET_USD, MAX_VIDEO_COST_PER_CREDIT_USD } from "@/config/kie-pricing";
import { NAV_AUDIO_MODELS, NAV_IMAGE_MODELS, NAV_VIDEO_MODELS } from "@/lib/nav-models";

const req = (overrides = {}) => ({ prompt: "a cat surfing at sunset", ...overrides });

const isListed = (model: { id: string; kind: string }) =>
  marketModelsOf(model.kind as "video" | "image" | "audio").some((item) => item.id === model.id);

describe("market model registry", () => {
  it("keeps ids unique", () => {
    expect(new Set(MARKET_MODELS.map((model) => model.id)).size).toBe(MARKET_MODELS.length);
  });

  it("prices every model above zero and never below its provider cost", () => {
    for (const model of MARKET_MODELS) {
      const options = model.options;
      const request = req({
        resolution: options.resolutions?.at(-1),
        duration: options.durations?.at(-1),
        count: options.maxCount,
        aspectRatio: options.aspects?.[0],
      });
      const credits = marketCredits(model, request);
      expect(credits, model.id).toBeGreaterThan(0);
      // One credit never stands for more provider cost than its ceiling, so the credits always cover the cost.
      const ceiling = model.kind === "video" ? MAX_VIDEO_COST_PER_CREDIT_USD : CREDIT_BUDGET_USD;
      expect(credits * ceiling, model.id).toBeGreaterThanOrEqual(model.costUsd(request));
    }
  });

  it("lists every nav model, except the two legacy video models, in the registry", () => {
    const ids = new Set(MARKET_MODELS.map((model) => model.id));
    for (const item of [...NAV_VIDEO_MODELS, ...NAV_IMAGE_MODELS, ...NAV_AUDIO_MODELS]) {
      if (item.id === "veo-3.1" || item.id === "wan2.6") continue;
      expect(ids.has(item.id), item.id).toBe(true);
    }
  });

  it("splits text and image modes into SandBase's separate model ids", () => {
    const minimax = getMarketModel("minimax-h3/text-to-video")!;
    expect(minimax.buildTask(req()).model).toBe("minimax/h3/text-to-video");
    const withImage = minimax.buildTask(req({ imageUrls: ["https://x/a.png"] }));
    expect(withImage.model).toBe("minimax/h3/image-to-video");
    expect(withImage.input.image).toBe("https://x/a.png");
    // MiniMax expects upper-case resolutions.
    expect(minimax.buildTask(req({ resolution: "2k" })).input.resolution).toBe("2K");
    expect(minimax.buildTask(req()).input.resolution).toBe("768P");

    const seedream = getMarketModel("seedream-5-5")!;
    expect(seedream.buildTask(req()).model).toBe("bytedance/seedream/5.5");
    expect(seedream.buildTask(req({ imageUrls: ["https://x/a.png"] })).model).toBe("bytedance/seedream/5.5/edit");
  });

  it("sends the field names and casing each SandBase model documents", () => {
    expect(getMarketModel("wan/3-0-video")!.buildTask(req({ resolution: "720p" })).input.resolution).toBe("720p");
    expect(getMarketModel("kling-image-4")!.buildTask(req({ resolution: "4K" })).input.resolution).toBe("4K");
    expect(getMarketModel("grok-imagine/text-to-video")!.buildTask(req({ duration: 10 })).input.duration).toBe(10);
    expect(getMarketModel("nano-banana-pro")!.buildTask(req()).input.output_format).toBe("png");
    const flash = getMarketModel("seedance-2-5-flash")!.buildTask(req({ imageUrls: ["https://x/a.png"] }));
    expect(flash).toMatchObject({ model: "bytedance/seedance/2.5/flash/image-to-video", input: { image: "https://x/a.png" } });
  });

  it("routes every listed model through SandBase and hides the ones it does not offer", () => {
    for (const kind of ["video", "image", "audio"] as const) {
      for (const model of marketModelsOf(kind)) expect(model.provider, model.id).toBe("sandbase");
    }
    for (const id of SANDBASE_UNAVAILABLE_IDS) {
      expect(isMarketModelAvailable(id), id).toBe(false);
      expect(MARKET_MODELS.filter(isListed).map((model) => model.id)).not.toContain(id);
    }
  });

  it("hides models that are off sale but keeps them priced for old creations", () => {
    for (const id of OFF_SALE_IDS) {
      expect(isMarketModelAvailable(id), id).toBe(false);
      expect(marketModelsOf("video").map((model) => model.id), id).not.toContain(id);
      expect(getMarketModel(id), id).toBeDefined();
    }
    expect(OFF_SALE_IDS.has("bytedance/seedance-2-5-draft")).toBe(true);
  });

  it.each([
    ["bytedance/seedance-2-5", 9, "bytedance/seedance/2.5"],
    ["seedance-2-5-flash", 10, "bytedance/seedance/2.5/flash"],
    ["bytedance/seedance-2-5-draft", 9, "bytedance/seedance/2.5"],
    ["bytedance/seedance-2", 9, "bytedance/seedance/2.0"],
    ["bytedance/seedance-2-fast", 9, "bytedance/seedance/2.0/fast"],
    ["bytedance/seedance-2-mini", 9, "bytedance/seedance/2.0/mini"],
  ] as const)("%s sends one image as a start frame and mentioned or several images as references", (id, limit, path) => {
    const model = getMarketModel(id)!;
    const images = Array.from({ length: limit }, (_, index) => `https://x/reference-${index + 1}.png`);
    expect(model.options.maxImages).toBe(limit);

    const single = model.buildTask(req({ imageUrls: images.slice(0, 1), aspectRatio: "9:16" }));
    expect(single.model).toBe(`${path}/image-to-video`);
    expect(single.input.image).toBe(images[0]);
    expect(single.input.images).toBeUndefined();
    expect(single.input.aspect_ratio).toBeUndefined();

    const mentioned = model.buildTask(req({ imageUrls: images.slice(0, 1), aspectRatio: "9:16", mode: "reference-to-video" }));
    expect(mentioned.model).toBe(`${path}/reference-to-video`);
    expect(mentioned.input.image).toBeUndefined();
    expect(mentioned.input.images).toEqual([images[0]]);
    expect(mentioned.input.aspect_ratio).toBe("9:16");

    const multiple = model.buildTask(req({ imageUrls: images, aspectRatio: "9:16" }));
    expect(multiple.model).toBe(`${path}/reference-to-video`);
    expect(multiple.input.images).toEqual(images);
    expect(multiple.input.aspect_ratio).toBe("9:16");
  });

  it("runs MAGI-2 on SandBase with text, first-frame or reference input and prices it per second", () => {
    const magi = getMarketModel("magi-2")!;
    expect(magi.provider).toBe("sandbase");
    const text = magi.buildTask(req({ duration: 12, aspectRatio: "21:9", audio: false }));
    expect(text).toEqual({ model: "sandai/magi-2", input: { prompt: req().prompt, duration: 12, resolution: "1080p", generate_audio: false, aspect_ratio: "21:9" } });
    const image = magi.buildTask(req({ imageUrls: ["https://x/a.png"], aspectRatio: "9:16" }));
    expect(image.model).toBe("sandai/magi-2");
    expect(image.input.image).toBe("https://x/a.png");
    expect(image.input.images).toBeUndefined();
    expect(image.input.aspect_ratio).toBeUndefined();
    const refs = magi.buildTask(req({ imageUrls: Array.from({ length: 12 }, (_, i) => `https://x/${i}.png`) }));
    expect(refs.model).toBe("sandai/magi-2");
    expect(refs.input.image).toBeUndefined();
    expect(refs.input.images).toHaveLength(10);
    expect(magi.costUsd(req({ duration: 10 }))).toBeCloseTo(0.88);
    expect(magi.costUsd(req({ duration: 10, audio: false }))).toBeCloseTo(0.88);
  });

  it("caps GPT Image 2.6 at the quality it is priced for", () => {
    for (const id of ["gpt-image-2-6-sunburst", "gpt-image-2-6-flare"]) {
      expect(getMarketModel(id)!.buildTask(req({ resolution: "4K" })).input.quality).toBe("medium");
    }
  });

  it("clamps durations into each model's documented range", () => {
    expect(getMarketModel("kling/v4-flash-reference-to-video")!.buildTask(req({ duration: 60 })).input.duration).toBe(20);
    expect(getMarketModel("gemini-omni-flash-1-2")!.buildTask(req({ duration: 1 })).input.duration).toBe(3);
  });

  it("charges more for longer and sharper video", () => {
    const seedance = getMarketModel("bytedance/seedance-2-5")!;
    expect(marketCredits(seedance, req({ duration: 10, resolution: "720p" }))).toBeGreaterThan(
      marketCredits(seedance, req({ duration: 5, resolution: "720p" })),
    );
    expect(marketCredits(seedance, req({ duration: 5, resolution: "1080p" }))).toBeGreaterThan(
      marketCredits(seedance, req({ duration: 5, resolution: "720p" })),
    );
  });

  it("charges multi-image requests per image", () => {
    const kling = getMarketModel("kling-image-4")!;
    expect(kling.costUsd(req({ count: 4, resolution: "2K" }))).toBeCloseTo(kling.costUsd(req({ count: 1, resolution: "2K" })) * 4);
  });

  it("prices market video models through calculateModelCredits for the studio", () => {
    expect(calculateModelCredits("bytedance/seedance-2-5", { duration: 5, quality: "720p" })).toBe(
      marketCredits(getMarketModel("bytedance/seedance-2-5")!, req({ duration: 5, resolution: "720p" })),
    );
  });

  it("offers models of every kind", () => {
    expect(marketModelsOf("video").length).toBeGreaterThan(5);
    expect(marketModelsOf("image").length).toBeGreaterThan(5);
    expect(marketModelsOf("audio").length).toBeGreaterThan(3);
  });
});

describe("video model requests on SandBase", () => {
  const images = ["https://x/first.png", "https://x/last.png"];
  const aspect = "9:16";
  const input = { prompt: "a cat", duration: 10, resolution: "1080p", aspectRatio: aspect, audio: false };
  const p = input.prompt;

  it.each([
    {
      id: "bytedance/seedance-2-5-draft",
      text: { model: "bytedance/seedance/2.5/text-to-video", input: { prompt: p, draft: true, duration: 10, generate_audio: false, aspect_ratio: aspect } },
      edit: { model: "bytedance/seedance/2.5/reference-to-video", input: { prompt: p, draft: true, duration: 10, generate_audio: false, images, aspect_ratio: aspect } },
      usd: 1.8,
    },
    {
      id: "wan/2-7-text-to-video",
      text: { model: "alibaba/wan/2.7/text-to-video", input: { prompt: p, resolution: "1080p", duration: 10, aspect_ratio: aspect } },
      edit: { model: "alibaba/wan/2.7/image-to-video", input: { prompt: p, resolution: "1080p", duration: 10, image: images[0], end_image: images[1] } },
      usd: 1.5,
    },
    {
      id: "wan/2-5-text-to-video",
      text: { model: "alibaba/wan/2.5/text-to-video", input: { prompt: p, resolution: "1080p", duration: 10, aspect_ratio: aspect } },
      edit: { model: "alibaba/wan/2.5/image-to-video", input: { prompt: p, resolution: "1080p", duration: 10, image: images[0] } },
      usd: 1.5,
    },
    {
      id: "kling/text-to-video",
      text: { model: "kwaivgi/kling-video/v2.6/pro/text-to-video", input: { prompt: p, duration: 10, generate_audio: false, aspect_ratio: aspect } },
      edit: { model: "kwaivgi/kling-video/v2.6/pro/image-to-video", input: { prompt: p, duration: 10, generate_audio: false, image: images[0] } },
      usd: .7,
    },
    {
      id: "kling/v25-turbo-text-to-video-pro",
      text: { model: "kwaivgi/kling-video/v2.5-turbo/pro/text-to-video", input: { prompt: p, duration: 10, aspect_ratio: aspect } },
      edit: { model: "kwaivgi/kling-video/v2.5-turbo/pro/image-to-video", input: { prompt: p, duration: 10, image: images[0], end_image: images[1] } },
      usd: .7,
    },
    {
      id: "gemini-omni-video",
      text: { model: "google/gemini-omni-flash/text-to-video", input: { prompt: p, duration: 10, aspect_ratio: aspect } },
      edit: { model: "google/gemini-omni-flash/reference-to-video", input: { prompt: p, duration: 10, aspect_ratio: aspect, images } },
      usd: 1.3,
    },
  ])("$id sends the documented text and image payloads", ({ id, text, edit, usd }) => {
    const model = getMarketModel(id)!;
    expect(model.buildTask(input)).toEqual(text);
    expect(model.buildTask({ ...input, imageUrls: images })).toEqual(edit);
    for (const imageUrls of [[], images]) expect(model.costUsd({ ...input, imageUrls })).toBeCloseTo(usd);
  });

  it.each([
    ["kling/v4-reference-to-video", 10, "kwaivgi/kling-video/v4/reference-to-video"],
    ["kling/v4-flash-reference-to-video", 10, "kwaivgi/kling-video/v4/flash/reference-to-video"],
    ["gemini-omni-flash-1-2", 6, "google/gemini-omni-flash/1.2/reference-to-video"],
    ["google/gemini-omni-flash-1-1", 7, "google/gemini-omni-flash/1.1/reference-to-video"],
    ["minimax-h3/text-to-video", 9, "minimax/h3/reference-to-video"],
    ["happyhorse-1-1", 9, "alibaba/happy-horse/1.1/reference-to-video"],
    ["happyhorse/text-to-video", 9, "alibaba/happy-horse/reference-to-video"],
    ["wan/3-0-video", 10, "alibaba/wan/3.0/reference-to-video"],
    ["wan/3-0-video-prime", 10, "alibaba/wan/3.0/prime/reference-to-video"],
    ["wan/2-7-text-to-video", 5, "alibaba/wan/2.7/reference-to-video"],
  ] as const)("%s passes the provider's multi-image reference limit", (id, limit, taskId) => {
    const model = getMarketModel(id)!;
    const imageUrls = Array.from({ length: limit }, (_, i) => `https://x/${i + 1}.png`);
    expect(model.options.maxImages).toBe(limit);
    const task = model.buildTask(req({ imageUrls, aspectRatio: "9:16" }));
    expect(task.model).toBe(taskId);
    expect(task.input.images).toEqual(imageUrls);
  });

  it("offers PixVerse as image to video only, with the single image as the start frame", () => {
    const model = getMarketModel("pixverse/text-to-video")!;
    expect(model.options).toMatchObject({ requiresImage: true, maxImages: 1 });
    expect(model.buildTask(req({ imageUrls: [images[0]] }))).toMatchObject({ model: "pixverse/v6/image-to-video", input: { image: images[0] } });
  });

  it("uses Kling 3.0's two image slots as first and last frames", () => {
    const model = getMarketModel("kling/kling-3-0")!;
    expect(model.options.maxImages).toBe(2);
    const task = model.buildTask(req({ imageUrls: images }));
    expect(task.model).toBe("kwaivgi/kling-video/v3/standard/image-to-video");
    expect(task.input).toMatchObject({ image: images[0], end_image: images[1] });
    expect(model.buildTask(req({ imageUrls: images, resolution: "1080p" })).model).toBe("kwaivgi/kling-video/v3/pro/image-to-video");
  });

  it("uses Wan 2.7 reference mode for two images selected as references", () => {
    const task = getMarketModel("wan/2-7-text-to-video")!.buildTask(req({ imageUrls: images, mode: "reference-to-video" }));
    expect(task.model).toBe("alibaba/wan/2.7/reference-to-video");
    expect(task.input.images).toEqual(images);
    expect(task.input.image).toBeUndefined();
  });

  it("translates numbered image mentions into Wan 3.0's reference syntax", () => {
    const prompt = "让 image 2 跟随 image 1";
    expect(getMarketModel("wan/3-0-video")!.buildTask(req({ imageUrls: images, prompt })).input.prompt).toBe("让 Image2 跟随 Image1");
  });

  it.each([
    ["wan/2-6-flash-image-to-video", "alibaba/wan/2.6/flash/image-to-video", { prompt: p, image: images[0], resolution: "1080p", duration: 10 }, .75],
    ["hailuo/2-3-image-to-video-pro", "minimax/hailuo/2.3/pro/image-to-video", { prompt: p, image: images[0], prompt_optimizer: true }, .49],
    ["hailuo/2-3-image-to-video-standard", "minimax/hailuo/2.3/standard/image-to-video", { prompt: p, image: images[0], duration: 10, prompt_optimizer: true }, .56],
  ] as const)("%s requires a first frame and quotes the clip actually rendered", (id, taskId, fields, usd) => {
    const model = getMarketModel(id)!;
    const request = { ...input, imageUrls: images };
    expect(model.options.requiresImage).toBe(true);
    expect(model.buildTask(request)).toEqual({ model: taskId, input: fields });
    expect(model.costUsd(request)).toBeCloseTo(usd);
  });

  it("routes Kling Omni and Vidu by how many images are attached", () => {
    const omni = getMarketModel("kling/v3-omni-text-to-video")!;
    const vidu = getMarketModel("vidu-q4/image-to-video")!;
    const many = Array.from({ length: 20 }, (_, i) => `https://x/${i}.png`);
    const common = { prompt: p, duration: 10, generate_audio: false };
    expect(omni.buildTask(input)).toEqual({ model: "kwaivgi/kling-video/o3/pro/text-to-video", input: { ...common, aspect_ratio: aspect } });
    expect(omni.buildTask({ ...input, imageUrls: [images[0]] })).toEqual({ model: "kwaivgi/kling-video/o3/pro/image-to-video", input: { ...common, image: images[0] } });
    expect(omni.buildTask({ ...input, imageUrls: many })).toEqual({
      model: "kwaivgi/kling-video/o3/pro/reference-to-video", input: { ...common, image: many[0], images: many.slice(1, 7), aspect_ratio: aspect },
    });
    expect(vidu.options.requiresImage).toBe(true);
    const viduCommon = { prompt: p, duration: 10, resolution: "1080p" };
    expect(vidu.buildTask({ ...input, imageUrls: [images[0]] })).toEqual({ model: "vidu/q4/image-to-video", input: { ...viduCommon, image: images[0] } });
    expect(vidu.buildTask({ ...input, imageUrls: many })).toEqual({
      model: "vidu/q4/reference-to-video", input: { ...viduCommon, reference_image_urls: many.slice(0, 12), audio: false, aspect_ratio: aspect },
    });
    expect(vidu.costUsd({ ...input, imageUrls: many })).toBeCloseTo(1.2);
  });

  it.each([
    ["kling/v3-omni-text-to-video", "720p", .84, 1.12],
    ["kling/v3-omni-text-to-video", "1080p", 1.12, 1.4],
    ["kling/text-to-video", "", .7, 1.4],
    ["pixverse/text-to-video", "720p", .45, .6],
    ["pixverse/text-to-video", "1080p", .9, 1.15],
  ] as const)("%s bills native audio separately at %s", (id, resolution, silent, sound) => {
    const model = getMarketModel(id)!;
    for (const imageUrls of [[], images]) {
      const request = { ...input, resolution, imageUrls };
      expect(model.costUsd({ ...request, audio: false })).toBeCloseTo(silent);
      expect(model.costUsd({ ...request, audio: true })).toBeCloseTo(sound);
    }
  });

  it("uses the same duration tier on the wire and in per-clip prices", () => {
    const flash = getMarketModel("wan/2-6-flash-image-to-video")!;
    const gemini = getMarketModel("gemini-omni-video")!;
    for (const [duration, seconds, usd] of [[1, 5, .25], [6, 10, .5], [12, 15, .75]]) {
      const request = { ...input, duration, resolution: "720p", imageUrls: images };
      expect(flash.buildTask(request).input.duration).toBe(seconds);
      expect(flash.costUsd(request)).toBeCloseTo(usd);
    }
    for (const [duration, seconds, usd] of [[1, 4, .52], [5, 6, .78], [7, 8, 1.04], [11, 10, 1.3]]) {
      const request = { ...input, duration };
      expect(gemini.buildTask(request).input.duration).toBe(seconds);
      expect(gemini.costUsd(request)).toBeCloseTo(usd);
    }
  });
});

describe("KIE result parsing", () => {
  const provider = new KieProvider("test-key");

  it("keeps every URL of an image set", () => {
    const result = provider.parseCallback({
      code: 200,
      data: { taskId: "t1", state: "success", resultJson: JSON.stringify({ resultUrls: ["https://a/1.png", "https://a/2.png"] }) },
    });
    expect(result.status).toBe("completed");
    expect(result.resultUrls).toEqual(["https://a/1.png", "https://a/2.png"]);
    expect(result.videoUrl).toBe("https://a/1.png");
  });

  it("reads Suno callbacks and waits for the complete stage", () => {
    const first = provider.parseCallback({ code: 200, data: { callbackType: "first", task_id: "s1", data: [{ audio_url: "" }] } });
    expect(first.status).toBe("processing");
    const complete = provider.parseCallback({
      code: 200,
      data: { callbackType: "complete", task_id: "s1", data: [{ audio_url: "https://a/1.mp3" }, { audio_url: "https://a/2.mp3" }] },
    });
    expect(complete.taskId).toBe("s1");
    expect(complete.status).toBe("completed");
    expect(complete.resultUrls).toEqual(["https://a/1.mp3", "https://a/2.mp3"]);
  });

  it("marks a failed Suno callback as failed", () => {
    const failed = provider.parseCallback({ code: 501, msg: "boom", data: { callbackType: "complete", task_id: "s1", data: [] } });
    expect(failed.status).toBe("failed");
    expect(failed.error?.message).toBe("boom");
  });
});
