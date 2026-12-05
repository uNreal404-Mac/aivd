import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

import registry from "../../../scripts/blog-automation/data/registry.json";
import { modelFactsBySlug } from "@/lib/model-facts";
import { freeCredits, missingVersion } from "../../../scripts/blog-automation/lib/compose.mjs";
import { dedupeProse, factErrors, linkChecker, openCorpus, repeatErrors, shapeErrors } from "../../../scripts/blog-automation/lib/gate.mjs";
import { openLedger, SpendCapError } from "../../../scripts/blog-automation/lib/ledger.mjs";
import { articleQueue, programmaticQueue } from "../../../scripts/blog-automation/lib/queue.mjs";
import { rampAllowance } from "../../../scripts/blog-automation/lib/ramp.mjs";
import { flushIndexNow, queueUrl } from "../../../scripts/blog-automation/indexnow.mjs";

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "blog-test-"));
type Model = (typeof registry.models)[number];
const model = (slug: string) => registry.models.find((m) => m.slug === slug) as Model;

describe("spend caps", () => {
  it("stops before the run cap and the day cap", () => {
    const file = path.join(tmp(), "spend.jsonl");
    const first = openLedger(file, { runCap: 3, dayCap: 10 });
    first.settle(first.reserve(2), 2);
    expect(() => first.reserve(1.5)).toThrow(SpendCapError);
    // Reservations in flight count too.
    first.reserve(0.9);
    expect(() => first.reserve(0.2)).toThrow(/run spend cap/);
    for (let i = 0; i < 3; i += 1) {
      const run = openLedger(file, { runCap: 3, dayCap: 10 });
      run.settle(run.reserve(Math.min(3, 10 - 2 - i * 3)), Math.min(3, 10 - 2 - i * 3));
    }
    expect(() => openLedger(file, { runCap: 3, dayCap: 10 }).reserve(0.01)).toThrow(/daily spend cap/);
  });
});

describe("ramp", () => {
  const stages = [{ days: 3, perDay: 100 }, { days: 4, perDay: 300 }, { perDay: 1000 }];
  const days = { "2026-12-01": { stage: 0, published: 100 }, "2026-12-02": { stage: 0, published: 100 }, "2026-12-03": { stage: 0, published: 100 } };
  const growing = [
    { date: "2026-12-02", indexedBlogPages: 20, manualAction: false, spamWarnings: false },
    { date: "2026-12-03", indexedBlogPages: 60, manualAction: false, spamWarnings: false },
  ];
  const at = (health: unknown[], count = 5000) => rampAllowance({ stages, state: { days }, health, today: "2026-12-04", count });

  it("advances only on a growing, clean and recent report", () => {
    expect(at(growing).allowed).toBe(300);
    expect(at([]).allowed).toBe(100);
    expect(at([growing[0], { ...growing[1], indexedBlogPages: 20 }]).allowed).toBe(100);
    expect(at(growing.map((r) => ({ ...r, date: r.date.replace("-12-", "-11-") }))).allowed).toBe(100);
    expect(at([growing[0], { ...growing[1], spamWarnings: true }]).allowed).toBe(0);
    expect(at(growing, 7).allowed).toBe(7);
  });
});

describe("quality gate", () => {
  const kling = [model("kling-4-0")];
  const grok = [model("grok-imagine-1-5")];

  it("rejects figures and claims the registry does not support", () => {
    const real = kling[0].options[0].credits;
    expect(factErrors(`Kling 4.0 starts at ${real} credits on aivd.ai.`, registry, kling)).toEqual([]);
    expect(factErrors("It costs 7 credits, or $19 a month.", registry, kling)).toHaveLength(2);
    expect(factErrors("Export in 360p with 40 reference images.", registry, [model("pixverse-v6")])).toHaveLength(2);
    expect(factErrors("Generate clips with synced sound.", registry, grok)).toContain("claims_sound_without_sound");
    expect(factErrors("It has no synced sound.", registry, grok)).toEqual([]);
    expect(factErrors("aivd.ai is unlimited.", registry)).toContain("forbidden_aivd_claim");
  });

  it("leaves free-credit statements and arithmetic to code", () => {
    expect(factErrors("Try Seedance 2.5 with your free credits.", registry, [model("seedance-2-5")])).toContain("free_credit_claim");
    expect(factErrors("Five takes is 5 x 160 = 800 credits.", registry, [model("seedance-2-5")])).toContain("arithmetic");
    expect(freeCredits(registry, [model("seedance-2-5")])).toContain("more than the free credits cover");
    expect(missingVersion(registry, "seedance 2.0 free")).toContain("does not offer Seedance 2.0");
    expect(missingVersion(registry, "seedance 2.5 price")).toBeNull();
  });

  it("rejects a draft that keeps saying the same thing", () => {
    const twice = "A run is 30 credits.\n\nBudget 30 credits.\n\n| 30 credits | 30 credits |\n\n> 30 credits";
    expect(repeatErrors(twice)).toEqual([]);
    expect(repeatErrors(`${twice}\n\nAgain, 30 credits.`)).toEqual(["repeated_fact:credits=30 appears 3 times"]);
    expect(repeatErrors("Use 720p. Then 720p again.\n\n- Resolution: 720p").join()).toContain("resolution=720p");
    expect(repeatErrors("The model has no sound option. ".repeat(3)).join()).toContain("repeated_sentence");
    const paragraph = "Start with a clear subject, add one camera move, then describe the light and the mood you want.";
    expect(repeatErrors(`${paragraph}\n\n${paragraph.replace("mood", "tone")}`)).toEqual(["near_duplicate_paragraphs"]);
    expect(repeatErrors(freeCredits(registry, registry.models.slice(0, 3)))).toEqual([]);
  });

  it("rewrites by dropping what was already said", () => {
    const prose = "## One\n\nIt costs 30 credits. Budget 30 credits.\n\n## FAQ\n\n### Again?\nIt costs 30 credits.\n\n### Sound?\n\nThere is no sound option here.";
    const out = dedupeProse(prose, "Starts at 30 credits.");
    expect(out).toBe("## One\n\nIt costs 30 credits.\n\n## FAQ\n\n### Sound?\n\nThere is no sound option here.");
    expect(repeatErrors(`Starts at 30 credits.\n\n${out}`)).toEqual([]);
  });

  it("rejects copies, repeats and reused titles", () => {
    const corpus = openCorpus(null);
    const text = "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen";
    corpus.add({ slug: "a", title: "A title", description: "First", markdown: text });
    expect(corpus.errors({ slug: "a", title: "A  Title!", description: "first", markdown: "" })).toEqual(["duplicate_slug", "duplicate_title", "duplicate_description"]);
    expect(corpus.errors({ slug: "b", title: "B", description: "Second", markdown: text }).join()).toMatch(/repeated_paragraph,too_similar:1.00/);
    expect(corpus.errors({ slug: "c", title: "C", description: "Third", markdown: "completely different words about another subject entirely here now" })).toEqual([]);
  });

  it("requires length, a data table and live links", async () => {
    expect(shapeErrors("article", "", "short")).toEqual(["below_min_words:1"]);
    expect(shapeErrors("data", "no table", "word ".repeat(300))).toEqual(["missing_data_table"]);
    const check = linkChecker(async (url: unknown) => new Response("", { status: String(url).includes("gone") ? 404 : 200 }));
    expect(await check("[a](https://x.test/ok) [b](https://x.test/gone)")).toEqual(["https://x.test/gone"]);
  });
});

describe("queue", () => {
  it("orders by file then volume, merges variants, and drops forbidden keywords", () => {
    const dir = tmp();
    const header = "keyword,volume_us,volume_global,kd,intent,adult,suggested_title,cluster\n";
    const row = (k: string, v: number, adult = "no", cluster = "x") => `${k},${v},0,0,informational,${adult},,${cluster}\n`;
    fs.writeFileSync(path.join(dir, "a.csv"), header + row("first keyword", 5) + row("ai deepfake maker", 900));
    fs.writeFileSync(path.join(dir, "b.csv"), header + row("long tail", 10) + row("big one", 50) + row("first keywords", 40) + row("too small", 0) + row("higgsfield pricing", 30));
    fs.writeFileSync(path.join(dir, "c.csv"), header + row("uncensored ai video generator", 90, "yes") + row("ai video generator no restrictions reddit", 80, "yes") + row("how to bypass grok moderation", 70, "yes"));
    const queue = articleQueue(path.join(dir, "a.csv"), path.join(dir, "b.csv"));
    expect(queue.map((q: { keyword: string }) => q.keyword)).toEqual(["first keyword", "big one", "higgsfield pricing", "long tail"]);
    expect(articleQueue(path.join(dir, "c.csv"), null).map((q: { keyword: string }) => q.keyword)).toEqual(["uncensored ai video generator"]);
    expect(queue[2].angle).toBe("alternative");
  });

  it("builds model x use case x intent pages with unique slugs", () => {
    const queue = programmaticQueue(registry);
    expect(queue.length).toBeGreaterThan(900);
    expect(new Set(queue.map((q: { slug: string }) => q.slug)).size).toBe(queue.length);
  });
});

describe("batch IndexNow", () => {
  it("sends in one request per 10,000 and keeps the queue when refused", async () => {
    const file = path.join(tmp(), "pending.txt");
    for (let i = 0; i < 10_001; i += 1) queueUrl(`https://aivd.ai/blog/p${i}`, file);
    const posted: number[] = [];
    const key = "k".repeat(32);
    const fetchImpl = (status: number) => async (_url: unknown, init?: RequestInit) => {
      if (init?.method !== "POST") return new Response(key);
      posted.push(JSON.parse(String(init.body)).urlList.length);
      return new Response("", { status });
    };
    expect((await flushIndexNow({ file, fetchImpl: fetchImpl(429), log: () => {} })).ok).toBe(false);
    expect(fs.existsSync(file)).toBe(true);
    posted.length = 0;
    expect(await flushIndexNow({ file, fetchImpl: fetchImpl(200), log: () => {} })).toEqual({ ok: true, sent: 10_001 });
    expect(posted).toEqual([10_000, 1]);
    expect(fs.existsSync(file)).toBe(false);
  });
});

describe("registry.json", () => {
  it("matches the live price table (run `pnpm blog:registry` after a change)", () => {
    for (const entry of registry.models.filter((m) => m.kind === "video")) {
      const facts = modelFactsBySlug(entry.slug)!;
      expect(entry.options.map((o) => [o.resolution, o.seconds, o.credits]), entry.slug).toEqual(facts.options.map((o) => [o.resolution, o.seconds, o.credits]));
      expect([entry.sound, entry.references, entry.requiresImage], entry.slug).toEqual([facts.sound, facts.references, facts.requiresImage]);
    }
  });
});
