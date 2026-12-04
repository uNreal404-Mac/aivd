import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { isMarketModelAvailable } from "@/ai/kie-market";
import { GET as getIndexNowKey } from "@/app/indexnow-key.txt/route";
import { GET as llms } from "@/app/llms.txt/route";
import sitemap from "@/app/sitemap";
import { CONTENT_UPDATED } from "@/config/content-dates";
import { NAMED_CRAWLERS } from "@/config/indexing-paths";
import { ALTERNATIVE_SLUGS, alternativePage } from "@/lib/alternative-pages";
import { pickReferrerAttribution } from "@/lib/attribution";
import { identifyCrawler, isTrackableCrawlRequest, recordCrawlerHit } from "@/lib/crawler-telemetry";
import { edgeCacheKey, prepareForEdgeCache, isEdgeCacheableRequest, isEdgeCacheableResponse, resetEdgeCacheBuildId } from "@/lib/edge-cache";
import { alternativesHubDoc, compareHubDoc, modelsHubDoc } from "@/lib/hub-pages";
import { MODEL_EDITORIAL } from "@/lib/model-editorial";
import { getLandingModel, landingPromptTips } from "@/lib/model-landing";
import { LIMITS, displayWidth } from "@/lib/site-check";
import { homeAppGraph } from "@/lib/structured-data";

const read = (path: string) => readFileSync(resolve(__dirname, "..", path), "utf8");

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("homepage GEO table and SoftwareApplication schema", () => {
  it("builds valid SoftwareApplication JSON-LD with live offers", () => {
    for (const locale of ["en", "zh"] as const) {
      const graph = homeAppGraph(locale);
      expect(graph["@type"]).toBe("SoftwareApplication");
      expect(Array.isArray(graph.offers)).toBe(true);
      expect((graph.offers as unknown[]).length).toBeGreaterThan(3);
      expect(graph.dateModified).toBe(CONTENT_UPDATED.models);
      expect(JSON.stringify(graph)).not.toMatch(/undefined|NaN/);
    }
  });

  it("renders a server-side <table> on the homepage without client JS", () => {
    const tableFile = read("src/components/hf/home-models-table.tsx");
    const homePage = read("src/app/[locale]/(marketing)/page.tsx");
    expect(tableFile).not.toContain("use client");
    expect(tableFile).toContain("<table");
    expect(tableFile).toContain("homeAppGraph(");
    expect(homePage).toContain("<HomeModelsTable");
  });
});

describe("crawler access, sitemap freshness, and IndexNow", () => {
  it("explicitly allows ChatGPT-User alongside other AI and search crawlers", () => {
    expect(NAMED_CRAWLERS).toContain("ChatGPT-User");
    expect(NAMED_CRAWLERS).toContain("OAI-SearchBot");
    expect(NAMED_CRAWLERS).toContain("PerplexityBot");
    expect(NAMED_CRAWLERS).toContain("ClaudeBot");
    expect(NAMED_CRAWLERS).toContain("GPTBot");
    expect(NAMED_CRAWLERS).toContain("Claude-SearchBot");
    expect(NAMED_CRAWLERS).toContain("Claude-User");
    expect(NAMED_CRAWLERS).toContain("Perplexity-User");
  });

  it("sets honest lastModified dates on sitemap entries", () => {
    vi.stubEnv("NEXT_PUBLIC_NOINDEX", "false");
    const entries = sitemap();
    expect(entries.length).toBeGreaterThan(0);
    for (const entry of entries) {
      expect(entry.lastModified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    const pricing = entries.find((entry) => entry.url.endsWith("/pricing"));
    expect(pricing?.lastModified).toBe(CONTENT_UPDATED.pricing);
  });

  it("serves /indexnow-key.txt only in indexable environments with a valid key", async () => {
    vi.stubEnv("NEXT_PUBLIC_NOINDEX", "true");
    vi.stubEnv("INDEXNOW_KEY", "aivd-indexnow-key-1234");
    expect(getIndexNowKey().status).toBe(404);

    vi.stubEnv("NEXT_PUBLIC_NOINDEX", "false");
    vi.stubEnv("INDEXNOW_KEY", "");
    expect(getIndexNowKey().status).toBe(404);

    vi.stubEnv("INDEXNOW_KEY", "aivd-indexnow-key-1234");
    const res = getIndexNowKey();
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("aivd-indexnow-key-1234");
  });
});

describe("AI search, organic, social, and referral attribution", () => {
  it("classifies AI assistants, organic search, social, and directory referrers", () => {
    expect(pickReferrerAttribution("https://chatgpt.com/c/abc", "aivd.ai")).toEqual({
      utm_source: "chatgpt",
      utm_medium: "ai",
    });
    expect(pickReferrerAttribution("https://www.perplexity.ai/search/123", "aivd.ai")).toEqual({
      utm_source: "perplexity",
      utm_medium: "ai",
    });
    expect(pickReferrerAttribution("https://claude.ai/", "aivd.ai")).toEqual({
      utm_source: "claude",
      utm_medium: "ai",
    });
    expect(pickReferrerAttribution("https://www.google.com/", "aivd.ai")).toEqual({
      utm_source: "google",
      utm_medium: "organic",
    });
    expect(pickReferrerAttribution("https://www.bing.com/search?q=veo+3.1", "aivd.ai")).toEqual({
      utm_source: "bing",
      utm_medium: "organic",
    });
    expect(pickReferrerAttribution("https://www.reddit.com/r/aivideo/", "aivd.ai")).toEqual({
      utm_source: "reddit",
      utm_medium: "social",
    });
    expect(pickReferrerAttribution("https://www.saashub.com/aivd-ai", "aivd.ai")).toEqual({
      utm_source: "saashub.com",
      utm_medium: "referral",
    });
  });

  it("ignores empty, invalid, and same-host referrers", () => {
    expect(pickReferrerAttribution("", "aivd.ai")).toBeNull();
    expect(pickReferrerAttribution("not-a-url", "aivd.ai")).toBeNull();
    expect(pickReferrerAttribution("https://aivd.ai/pricing", "aivd.ai")).toBeNull();
    expect(pickReferrerAttribution("https://www.aivd.ai/models/veo-3-1", "aivd.ai")).toBeNull();
  });
});

describe("crawler telemetry", () => {
  it("identifies major search and AI crawlers", () => {
    expect(identifyCrawler("Mozilla/5.0 AppleWebKit/537.36 (compatible; OAI-SearchBot/1.0)")).toBe("OAI-SearchBot");
    expect(identifyCrawler("ChatGPT-User/1.0")).toBe("ChatGPT-User");
    expect(identifyCrawler("GPTBot/1.0")).toBe("GPTBot");
    expect(identifyCrawler("ClaudeBot/1.0")).toBe("ClaudeBot");
    expect(identifyCrawler("PerplexityBot/1.0")).toBe("PerplexityBot");
    expect(identifyCrawler("Mozilla/5.0 (compatible; Claude-SearchBot/1.0)")).toBe("Claude-SearchBot");
    expect(identifyCrawler("Mozilla/5.0 (compatible; Claude-User/1.0)")).toBe("Claude-User");
    expect(identifyCrawler("Mozilla/5.0 (compatible; Perplexity-User/1.0)")).toBe("Perplexity-User");
    expect(identifyCrawler("Googlebot/2.1")).toBe("Googlebot");
    expect(identifyCrawler("bingbot/2.0")).toBe("Bingbot");
    expect(identifyCrawler("Mozilla/5.0 Chrome/130.0.0.0")).toBeNull();
  });

  it("tracks HTML routes and discovery files while ignoring API and static assets", () => {
    expect(isTrackableCrawlRequest("GET", "/")).toBe(true);
    expect(isTrackableCrawlRequest("GET", "/models/veo-3-1")).toBe(true);
    expect(isTrackableCrawlRequest("GET", "/llms.txt")).toBe(true);
    expect(isTrackableCrawlRequest("GET", "/sitemap.xml")).toBe(true);
    expect(isTrackableCrawlRequest("POST", "/")).toBe(false);
    expect(isTrackableCrawlRequest("GET", "/api/v1/health")).toBe(false);
    expect(isTrackableCrawlRequest("GET", "/_next/static/chunk.js")).toBe(false);
    expect(isTrackableCrawlRequest("GET", "/og.png")).toBe(false);
  });

  it("writes bot_crawl events safely and swallows DB errors", async () => {
    const run = vi.fn().mockResolvedValue({});
    const bind = vi.fn().mockReturnValue({ run });
    const prepare = vi.fn().mockReturnValue({ bind });
    await recordCrawlerHit({ prepare }, "PerplexityBot", "/compare/veo-3-1-vs-kling-4-0");
    expect(prepare).toHaveBeenCalledOnce();
    expect(bind).toHaveBeenCalledWith(
      "bot_crawl",
      "PerplexityBot",
      JSON.stringify({ bot: "PerplexityBot", path: "/compare/veo-3-1-vs-kling-4-0", trust: "unverified" }),
    );

    const failingDb = {
      prepare: () => ({
        bind: () => ({
          run: () => Promise.reject(new Error("D1 unavailable")),
        }),
      }),
    };
    await expect(recordCrawlerHit(failingDb, "GPTBot", "/")).resolves.toBeUndefined();
  });
});

describe("competitor alternative pages", () => {
  const SUFFIX = " | aivd.ai";

  it("covers all priority alternatives with valid titles, descriptions, tables and honest copy", async () => {
    expect(ALTERNATIVE_SLUGS).toEqual([
      "higgsfield",
      "pollo-ai",
      "kling-ai",
      "runway",
      "hailuo-ai",
      "pika",
      "luma-dream-machine",
    ]);
    const llmsText = await llms().text();
    for (const slug of ALTERNATIVE_SLUGS) {
      expect(llmsText).toContain(`/alternatives/${slug}`);
      for (const zh of [false, true]) {
        const page = alternativePage(slug, zh);
        if (!page) throw new Error(slug);
        expect(displayWidth(page.title + SUFFIX), `${slug}:${zh}`).toBeLessThanOrEqual(LIMITS.title[1]);
        expect(displayWidth(page.description), `${slug}:${zh}`).toBeGreaterThanOrEqual(LIMITS.description[0]);
        expect(displayWidth(page.description), `${slug}:${zh}`).toBeLessThanOrEqual(LIMITS.description[1]);
        expect(page.rows.length).toBeGreaterThanOrEqual(5);
        expect(page.featuredModels.length).toBeGreaterThanOrEqual(4);
        expect(page.faqs.length).toBe(5);
        expect(page.facts.map((facts) => facts.model.slug)).toEqual(["veo-3-1", "seedance-2-5", "kling-4-0"]);
        expect(JSON.stringify(page)).not.toMatch(/undefined|NaN/);
        // A competitor's own price list is quoted as published (Runway's says
        // "unlimited Seedance 2.5"); everything we write ourselves must not promise it.
        const ours = JSON.stringify({ ...page, competitorPrices: null });
        expect(ours).not.toMatch(/unlimited|无限|no sign[- ]?up|免登录|\bSora\b/i);
      }
    }
    expect(alternativePage("higgsfield", false)?.competitorPrices?.source.href).toBe("https://higgsfield.ai/pricing");
    expect(alternativePage("pollo-ai", false)?.competitorPrices).toBeNull();
    expect(alternativePage("unknown-tool", false)).toBeNull();
    expect(read("src/components/alternatives/alternative-page.tsx")).not.toContain("use client");
    expect(read("src/components/alternatives/alternative-page.tsx")).toContain("<table");
  });
});

describe("deep model editorial & topic cluster hubs", () => {
  const SUFFIX = " | aivd.ai";

  it("gives every top-demand model honest, valid EN/ZH editorial copy and prompt tips", () => {
    const slugs = Object.keys(MODEL_EDITORIAL);
    expect(slugs.length).toBeGreaterThanOrEqual(10);
    for (const slug of slugs) {
      const model = getLandingModel(slug);
      // Models hidden while SandBase lacks them (Suno) keep their copy but are not open.
      expect(model?.live, slug).toBe(isMarketModelAvailable(model?.id ?? ""));
      const entry = MODEL_EDITORIAL[slug];
      for (const locale of ["en", "zh"] as const) {
        expect(displayWidth(entry.title[locale] + SUFFIX), `${slug}:${locale}:title`).toBeLessThanOrEqual(LIMITS.title[1]);
        expect(displayWidth(entry.description[locale]), `${slug}:${locale}:desc`).toBeGreaterThanOrEqual(LIMITS.description[0]);
        expect(displayWidth(entry.description[locale]), `${slug}:${locale}:desc`).toBeLessThanOrEqual(LIMITS.description[1]);
        expect(entry.useCases[locale].length).toBe(3);
        expect(entry.promptTips[locale].length).toBe(3);
        expect(entry.faqs[locale].length).toBeGreaterThanOrEqual(5);
      }
      if (model) {
        expect(landingPromptTips(model, false)).toHaveLength(3);
        expect(landingPromptTips(model, true)).toHaveLength(3);
      }
      const serialized = JSON.stringify(entry);
      expect(serialized).not.toContain("undefined");
      expect(serialized).not.toContain("NaN");
      expect(serialized).not.toMatch(/unlimited|无限|no sign[- ]?up|免登录|\bSora\b/i);
    }
  });

  it("builds valid /models, /compare and /alternatives hub docs listed in llms.txt", async () => {
    const llmsText = await llms().text();
    for (const build of [modelsHubDoc, compareHubDoc, alternativesHubDoc]) {
      for (const zh of [false, true]) {
        const doc = build(zh);
        expect(llmsText).toContain(doc.path);
        expect(displayWidth(doc.title + SUFFIX), `${doc.path}:${zh}:title`).toBeLessThanOrEqual(LIMITS.title[1]);
        expect(displayWidth(doc.description), `${doc.path}:${zh}:desc`).toBeGreaterThanOrEqual(LIMITS.description[0]);
        expect(displayWidth(doc.description), `${doc.path}:${zh}:desc`).toBeLessThanOrEqual(LIMITS.description[1]);
        expect(doc.tables.length).toBeGreaterThanOrEqual(1);
        expect(doc.faqs.length).toBeGreaterThanOrEqual(4);
        const serialized = JSON.stringify(doc);
        expect(serialized).not.toContain("undefined");
        expect(serialized).not.toContain("NaN");
        if (!isMarketModelAvailable("suno-music")) {
          expect(serialized, `${doc.path}:${zh} should not promise unavailable Suno`).not.toMatch(/suno/i);
        }
      }
    }
  });

  it("never links footer or live editorial pages to hidden/unavailable models", () => {
    const footer = read("src/components/landing/footer.tsx");
    const modelLinks = [...footer.matchAll(/href:\s*"\/models\/([a-z0-9-]+)"/g)].map((m) => m[1]);
    expect(modelLinks.length).toBeGreaterThanOrEqual(15);
    for (const slug of modelLinks) {
      const model = getLandingModel(slug);
      expect(model?.live, `footer links to non-live model /models/${slug}`).toBe(true);
    }
    if (!isMarketModelAvailable("suno-music")) {
      expect(read("src/app/[locale]/(marketing)/creative-space/page.tsx")).not.toMatch(/suno/i);
      expect(read("src/lib/alternative-pages.ts")).not.toMatch(/suno/i);
    }
  });

  it("caches only anonymous public SEO HTML requests at the Cloudflare edge", () => {
    expect(isEdgeCacheableRequest(new Request("https://aivd.ai/models/veo-3-1"))).toBe(true);
    expect(isEdgeCacheableRequest(new Request("https://aivd.ai/zh/alternatives/hailuo-ai"))).toBe(true);
    expect(isEdgeCacheableRequest(new Request("https://aivd.ai/compare/veo-3-1-vs-minimax-h3"))).toBe(true);
    expect(isEdgeCacheableRequest(new Request("https://aivd.ai/models/veo-3-1?ref=x"))).toBe(false);
    expect(isEdgeCacheableRequest(new Request("https://aivd.ai/models/veo-3-1", { headers: { cookie: "better-auth.session_token=abc" } }))).toBe(false);
    expect(isEdgeCacheableRequest(new Request("https://aivd.ai/models/veo-3-1", { headers: { rsc: "1" } }))).toBe(false);
    expect(isEdgeCacheableRequest(new Request("https://aivd.ai/my-creations"))).toBe(false);
    // Home and pricing: cached for signed-out visitors, never for a signed-in one.
    for (const path of ["/", "/zh", "/pricing", "/zh/pricing"]) {
      expect(isEdgeCacheableRequest(new Request(`https://aivd.ai${path}`))).toBe(true);
      expect(isEdgeCacheableRequest(new Request(`https://aivd.ai${path}?utm_source=x`))).toBe(false);
      expect(isEdgeCacheableRequest(new Request(`https://aivd.ai${path}`, { headers: { cookie: "__Secure-better-auth.session_token=abc" } }))).toBe(false);
      expect(isEdgeCacheableRequest(new Request(`https://aivd.ai${path}`, { headers: { cookie: "theme=dark; aivd.session_token=abc" } }))).toBe(false);
      expect(isEdgeCacheableRequest(new Request(`https://aivd.ai${path}`, { headers: { "next-router-prefetch": "1" } }))).toBe(false);
    }
    expect(isEdgeCacheableRequest(new Request("https://aivd.ai/pricing", { method: "POST" }))).toBe(false);
    expect(isEdgeCacheableRequest(new Request("https://aivd.ai/credits"))).toBe(false);
    expect(isEdgeCacheableResponse(new Response("<html></html>", { status: 200, headers: { "content-type": "text/html; charset=utf-8" } }))).toBe(true);
    expect(isEdgeCacheableResponse(new Response("<html></html>", { status: 200, headers: { "content-type": "text/html", "set-cookie": "a=1" } }))).toBe(false);
    expect(isEdgeCacheableResponse(new Response("{}", { status: 200, headers: { "content-type": "application/json" } }))).toBe(false);
  });

  it("caches a page whose only cookie is the language cookie, and stores it without the cookie", () => {
    const html = (...cookies: string[]) => {
      const headers = new Headers({ "content-type": "text/html; charset=utf-8" });
      for (const cookie of cookies) headers.append("set-cookie", cookie);
      return new Response("<html></html>", { status: 200, headers });
    };
    expect(isEdgeCacheableResponse(html("NEXT_LOCALE=en; Path=/; SameSite=lax"))).toBe(true);
    expect(isEdgeCacheableResponse(html("NEXT_LOCALE=zh; Path=/; SameSite=lax"))).toBe(true);
    // Anything else, alone or next to the language cookie, keeps the page out.
    expect(isEdgeCacheableResponse(html("better-auth.session_token=abc; Path=/; HttpOnly"))).toBe(false);
    expect(isEdgeCacheableResponse(html("NEXT_LOCALE=en; Path=/", "better-auth.session_token=abc; Path=/"))).toBe(false);
    expect(isEdgeCacheableResponse(html("NEXT_LOCALE=en; Path=/, better-auth.session_token=abc; Path=/"))).toBe(false);
    expect(isEdgeCacheableResponse(html("NEXT_LOCALE_X=en"))).toBe(false);

    const stored = prepareForEdgeCache(html("NEXT_LOCALE=en; Path=/; SameSite=lax"));
    expect(stored.headers.has("set-cookie")).toBe(false);
    expect(stored.headers.get("cache-control")).toContain("s-maxage");
  });

  it("keys cached pages by build, and caches nothing when the build is unknown", async () => {
    const assetsFor = (body: string, status = 200) => ({ fetch: vi.fn(async () => new Response(body, { status })) });
    const page = new Request("https://aivd.ai/pricing");

    resetEdgeCacheBuildId();
    const first = assetsFor("buildAAA111\n");
    expect((await edgeCacheKey(page, first))?.url).toBe("https://aivd.ai/pricing?__build=buildAAA111");
    // Read once per isolate, not once per request.
    await edgeCacheKey(new Request("https://aivd.ai/"), first);
    expect(first.fetch).toHaveBeenCalledTimes(1);

    // A new deploy is a new isolate with a new id: none of the old entries match.
    resetEdgeCacheBuildId();
    expect((await edgeCacheKey(page, assetsFor("buildBBB222")))?.url).toBe("https://aivd.ai/pricing?__build=buildBBB222");

    // No binding, a missing file or a strange value: no key, so no caching.
    resetEdgeCacheBuildId();
    expect(await edgeCacheKey(page, undefined)).toBeNull();
    expect(await edgeCacheKey(page, assetsFor("not found", 404))).toBeNull();
    expect(await edgeCacheKey(page, assetsFor("<html>oops</html>"))).toBeNull();
    expect(await edgeCacheKey(page, { fetch: async () => { throw new Error("down"); } })).toBeNull();
    // A failure is not remembered.
    expect((await edgeCacheKey(page, assetsFor("buildCCC333")))?.url).toContain("__build=buildCCC333");
    resetEdgeCacheBuildId();
  });
});
