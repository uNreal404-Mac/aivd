import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

// A made-up announced model, plus a slug that is already live: the second one
// stands for a model that has launched but whose registry entry is still there.
vi.mock("@/lib/upcoming-models", () => {
  const entries = [
    {
      slug: "zeta-video-1",
      name: "Zeta Video 1",
      kind: "video",
      vendor: "Zeta Labs",
      announced: "2026-12-01",
      expected: { zh: "本月晚些时候", en: "Later this month" },
      summary: { zh: "Zeta Labs 发布的视频模型。", en: "A video model announced by Zeta Labs." },
      known: [{ fact: { zh: "支持 10 秒片段", en: "Supports 10-second clips" }, source: { label: "Zeta Labs blog", url: "https://example.com/zeta-video-1" } }],
    },
    {
      slug: "veo-3-1",
      name: "Veo 3.1",
      kind: "video",
      announced: "2026-01-01",
      summary: { zh: "已上线。", en: "Already live." },
      known: [],
    },
  ];
  return { UPCOMING_MODELS: entries, getUpcomingModel: (slug: string) => entries.find((entry) => entry.slug === slug) };
});
vi.mock("@/lib/api/auth", () => ({ getAuthUser: vi.fn().mockResolvedValue(null) }));

import { POST } from "@/app/api/v1/model-notify/route";
import { generateMetadata } from "@/app/[locale]/(marketing)/models/[slug]/page";
import sitemap from "@/app/sitemap";
import { ModelPreindex } from "@/components/model-landing/model-preindex";
import { analyticsDb } from "@/lib/analytics-events";
import { INDEXED_LANDING_SLUGS, LANDING_MODELS, getLandingModel, landingDescription, landingFaqs, landingTitle, relatedModels } from "@/lib/model-landing";
import { normalizeNotifyEmail } from "@/lib/model-notify";

afterEach(() => vi.unstubAllEnvs());

const zeta = () => getLandingModel("zeta-video-1")!;

describe("pre-launch model state", () => {
  it("marks an announced model preindex: not live, but indexable and in the sitemap", () => {
    vi.stubEnv("NEXT_PUBLIC_NOINDEX", "false");
    expect(zeta().state).toBe("preindex");
    expect(zeta().live).toBe(false);
    expect(INDEXED_LANDING_SLUGS).toContain("zeta-video-1");
    const urls = sitemap().map((entry) => entry.url);
    expect(urls.some((url) => url.endsWith("/models/zeta-video-1"))).toBe(true);
  });

  it("keeps older hidden pages noindex", () => {
    const soon = LANDING_MODELS.filter((model) => model.state === "soon");
    expect(soon.length).toBeGreaterThan(0);
    for (const model of soon) expect(INDEXED_LANDING_SLUGS).not.toContain(model.slug);
  });

  it("becomes the normal page at the same URL once the model is live", () => {
    const matches = LANDING_MODELS.filter((model) => model.slug === "veo-3-1");
    expect(matches).toHaveLength(1);
    expect(matches[0].state).toBe("live");
    expect(matches[0].live).toBe(true);
    expect(INDEXED_LANDING_SLUGS.filter((slug) => slug === "veo-3-1")).toHaveLength(1);
  });

  it("is not offered as a related model on live pages", () => {
    const veo = getLandingModel("veo-3-1")!;
    expect(relatedModels(veo, 50).some((model) => model.slug === "zeta-video-1")).toBe(false);
  });

  it("serves indexable metadata that says it is not live", async () => {
    vi.stubEnv("NEXT_PUBLIC_NOINDEX", "false");
    const metadata = await generateMetadata({ params: Promise.resolve({ locale: "en", slug: "zeta-video-1" }) });
    expect(metadata.robots).toBeUndefined();
    expect(metadata.alternates?.canonical).toContain("/models/zeta-video-1");
    expect(metadata.description).toMatch(/cannot generate/);
    expect(landingTitle(zeta(), false)).toContain("Launch Alert");
    expect(landingDescription(zeta(), true)).toContain("还不能");
  });

  it("stays noindex on the preview site", async () => {
    vi.stubEnv("NEXT_PUBLIC_NOINDEX", "true");
    const metadata = await generateMetadata({ params: Promise.resolve({ locale: "en", slug: "zeta-video-1" }) });
    expect(metadata.robots).toMatchObject({ index: false });
  });

  it("never claims the model can generate, and has no SoftwareApplication or offer markup", () => {
    const html = renderToStaticMarkup(ModelPreindex({ model: zeta(), lang: "en" }));
    expect(html).toContain("can&#x27;t generate on aivd.ai yet");
    expect(html).toContain("Notify me at launch");
    expect(html).toContain("Supports 10-second clips");
    expect(html).toContain('href="https://example.com/zeta-video-1"');
    expect(html).toContain("Zeta Labs blog");
    expect(html).toContain("Later this month");
    expect(html).not.toContain("SoftwareApplication");
    expect(html).not.toContain("Generate</button>");
    for (const faq of landingFaqs(zeta(), false)) expect(faq.a).not.toMatch(/credits (are|is) taken/i);
  });

  it("renders the Chinese page", () => {
    const html = renderToStaticMarkup(ModelPreindex({ model: zeta(), lang: "zh" }));
    expect(html).toContain("上线通知我");
    expect(html).toContain("支持 10 秒片段");
  });
});

describe("launch sign-up", () => {
  const anon = "fb8b0f0d-2cb1-46ba-96b5-e2974f496005";
  let ip = 0;
  const call = (body: unknown, origin = "https://aivd.test") =>
    POST(
      new Request("https://aivd.test/api/v1/model-notify", {
        method: "POST",
        headers: { Origin: origin, "Content-Type": "application/json", "cf-connecting-ip": `10.0.0.${++ip}` },
        body: JSON.stringify(body),
      }),
    );
  const rows = async (email: string) =>
    (await analyticsDb().prepare("SELECT email, model_slug, locale, anonymous_id FROM model_launch_signups WHERE email = ?").bind(email).all()).results;
  const events = async () =>
    (await analyticsDb().prepare("SELECT properties, anonymous_id FROM analytics_events WHERE event_name = 'notify_signup'").all()).results as { properties: string; anonymous_id: string | null }[];

  it("normalizes emails", () => {
    expect(normalizeNotifyEmail("  Ada@Example.COM ")).toBe("ada@example.com");
    for (const bad of ["", "nope", "a@b", "a b@c.com", "a@@c.com", 5, null]) expect(normalizeNotifyEmail(bad)).toBeNull();
  });

  it("rejects other origins, bad emails, unknown and live models", async () => {
    expect((await call({ email: "a@example.com", slug: "zeta-video-1" }, "https://evil.test")).status).toBe(403);
    expect((await call({ email: "nope", slug: "zeta-video-1" })).status).toBe(400);
    expect((await call({ email: "a@example.com", slug: "zeta-video-1", extra: 1 })).status).toBe(400);
    expect((await call({ email: "a@example.com", slug: "no-such-model" })).status).toBe(404);
    expect((await call({ email: "a@example.com", slug: "veo-3-1" })).status).toBe(404);
    expect(await rows("a@example.com")).toHaveLength(0);
  });

  it("stores one row per email and model, and records notify_signup once, without the email", async () => {
    const before = (await events()).length;
    const first = await call({ email: "Grace@Example.com", slug: "zeta-video-1", locale: "zh", anonymousId: anon });
    const again = await call({ email: "grace@example.com ", slug: "zeta-video-1", locale: "en" });
    expect(first.status).toBe(200);
    expect(again.status).toBe(200);
    expect(await again.json()).toEqual({ ok: true });
    expect(await rows("grace@example.com")).toEqual([{ email: "grace@example.com", model_slug: "zeta-video-1", locale: "zh", anonymous_id: anon }]);
    const added = (await events()).slice(before);
    expect(added).toHaveLength(1);
    expect(added[0].anonymous_id).toBe(anon);
    expect(JSON.parse(added[0].properties)).toMatchObject({ model: "zeta-video-1", source: "model_preindex", lang: "zh" });
    expect(added[0].properties).not.toContain("grace");
  });

  it("answers a filled honeypot like a sign-up but stores nothing", async () => {
    const response = await call({ email: "bot@example.com", slug: "zeta-video-1", website: "http://spam.test" });
    expect(response.status).toBe(200);
    expect(await rows("bot@example.com")).toHaveLength(0);
  });
});
