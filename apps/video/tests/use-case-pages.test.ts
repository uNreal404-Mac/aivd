import { describe, expect, it } from "vitest";

import { caseFaqs } from "@/components/use-cases/use-case-page";
import { PUBLIC_ROUTES } from "@/config/indexing-paths";
import { compareSlugs } from "@/lib/compare-pages";
import { getLandingModel } from "@/lib/model-landing";
import { ALL_NAV_IMAGE_MODELS, ALL_NAV_VIDEO_MODELS } from "@/lib/nav-models";
import { PROMPT_TOPICS } from "@/lib/prompt-library";
import { displayWidth, LIMITS } from "@/lib/site-check";
import { USE_CASE_PAGES, USE_CASE_SLUGS, studioPromptHref, type StudioPrompt } from "@/lib/use-case-pages";

const SUFFIX = " | aivd.ai";
const allPrompts: StudioPrompt[] = [...USE_CASE_PAGES.flatMap((page) => page.prompts), ...PROMPT_TOPICS.flatMap((topic) => topic.prompts)];

describe("use-case pages", () => {
  it("are listed for indexing, one route per page plus the two hubs", () => {
    const paths = PUBLIC_ROUTES.map((route) => route.path);
    for (const slug of USE_CASE_SLUGS) expect(paths).toContain(`/use-cases/${slug}`);
    expect(paths.filter((path) => path.startsWith("/use-cases/"))).toHaveLength(USE_CASE_SLUGS.length);
    expect(paths).toContain("/use-cases");
    expect(paths).toContain("/prompts");
  });

  it("leave out likeness-risk topics", () => {
    const text = JSON.stringify(USE_CASE_PAGES).toLowerCase() + JSON.stringify(PROMPT_TOPICS).toLowerCase();
    for (const banned of ["migos", "quavo", "takeoff", "hotel lobby"]) expect(text).not.toContain(banned);
  });

  it("have 3–5 prompts, a FAQ and titles and descriptions within search limits", () => {
    for (const page of USE_CASE_PAGES) {
      expect(page.prompts.length, page.slug).toBeGreaterThanOrEqual(3);
      expect(page.prompts.length, page.slug).toBeLessThanOrEqual(5);
      expect(page.faqs.length, page.slug).toBeGreaterThanOrEqual(3);
      for (const lang of ["en", "zh"] as const) {
        expect(displayWidth(page.title[lang] + SUFFIX), `${page.slug} ${lang} title`).toBeLessThanOrEqual(LIMITS.title[1]);
        const width = displayWidth(page.description[lang]);
        expect(width, `${page.slug} ${lang} description`).toBeGreaterThanOrEqual(LIMITS.description[0]);
        expect(width, `${page.slug} ${lang} description`).toBeLessThanOrEqual(LIMITS.description[1]);
      }
    }
  });

  it("do not share copy between pages", () => {
    for (const field of ["title", "description", "h1", "answer"] as const) {
      const values = USE_CASE_PAGES.map((page) => page[field].en);
      expect(new Set(values).size, field).toBe(values.length);
    }
    const questions = USE_CASE_PAGES.flatMap((page) => page.faqs.map((faq) => faq.q.en));
    expect(new Set(questions).size).toBe(questions.length);
    const prompts = allPrompts.map((item) => item.prompt);
    expect(new Set(prompts).size).toBe(prompts.length);
  });

  it("link only to model and compare pages that exist", () => {
    const live = new Set(compareSlugs());
    for (const page of USE_CASE_PAGES) {
      for (const { slug } of page.models) expect(getLandingModel(slug), `${page.slug} -> ${slug}`).toBeDefined();
      for (const slug of page.compare) expect(live.has(slug), `${page.slug} -> ${slug}`).toBe(true);
    }
    for (const topic of PROMPT_TOPICS) for (const slug of topic.models) expect(getLandingModel(slug), slug).toBeDefined();
  });

  it("add a cost answer from the live price", () => {
    const faqs = caseFaqs(USE_CASE_PAGES[0], false);
    expect(faqs.length).toBe(USE_CASE_PAGES[0].faqs.length + 1);
    expect(faqs.at(-1)?.a).toMatch(/credits/);
  });
});

describe("studio prompt links", () => {
  it("open a listed model with the prompt filled in", () => {
    for (const item of allPrompts) {
      const list = item.kind === "video" ? ALL_NAV_VIDEO_MODELS : ALL_NAV_IMAGE_MODELS;
      expect(list.some((model) => model.id === item.modelId), item.modelId).toBe(true);
      const url = new URL(studioPromptHref(item), "https://aivd.ai");
      expect(url.pathname).toBe(`/ai/${item.kind}`);
      expect(url.searchParams.get("model")).toBe(item.modelId);
      expect(url.searchParams.get("prompt")).toBe(item.prompt);
      if (item.aspect) expect(url.searchParams.get("aspect")).toBe(item.aspect);
    }
  });

  it("keep prompts within the studio's prompt limit", () => {
    for (const item of allPrompts) expect(item.prompt.length).toBeLessThanOrEqual(2000);
  });
});
