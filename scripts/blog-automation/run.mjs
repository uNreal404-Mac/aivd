#!/usr/bin/env node
/**
 * aivd.ai blog publisher.
 *
 *   node run.mjs --dry-run --count=5            write to out/, publish nothing
 *   node run.mjs --count=100                    publish, within today's ramp allowance
 *   node run.mjs --count=20 --type=data         only programmatic data pages
 *   node run.mjs --from-drafts --only=a,b       publish hand-edited drafts/<name>.md
 *
 * Options: --type=mix|article|data  --max-usd=3  --concurrency=4
 *          --csv=FILE  --scale-csv=FILE  --out=DIR  --retry-rejected
 * Env: BLOG_PUBLISH_TOKEN (or Keychain), BLOG_API_BASE, BLOG_LLM_MODEL, BLOG_STATE_DIR
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { flushIndexNow, queueUrl } from "./indexnow.mjs";
import * as compose from "./lib/compose.mjs";
import { dedupeProse, factErrors, linkChecker, openCorpus, proseParagraphs, repeatErrors, shapeErrors, words } from "./lib/gate.mjs";
import { DAY_CAP_USD, RUN_CAP_USD, SpendCapError, openLedger } from "./lib/ledger.mjs";
import { DEFAULT_MODEL, generate } from "./lib/llm.mjs";
import { assertFactsAndStats } from "./lib/qa.mjs";
import { openPublisher, syncCorpus } from "./lib/publish.mjs";
import { articleQueue, programmaticQueue } from "./lib/queue.mjs";
import { rampAllowance, recordPublished } from "./lib/ramp.mjs";
import { slugify } from "./lib/slug.mjs";
import { readJson, statePath, writeJson } from "./lib/state.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPORTS = "/Users/x/.orca/bots/claude/reports";
const ATTEMPTS = 2;

function arg(name, fallback) {
  const hit = process.argv.find((a) => a === `--${name}` || a.startsWith(`--${name}=`));
  if (!hit) return fallback;
  return hit.includes("=") ? hit.slice(hit.indexOf("=") + 1) : true;
}

/** Write one queue item and gate it; a rejected draft gets one rewrite. */
export async function draft(item, { registry, corpus, ledger, badLinks, write = generate }) {
  const named = item.type === "data" ? [item.model, item.other].filter(Boolean).map((s) => compose.modelBySlug(registry, s)) : compose.modelsInKeyword(registry, item.keyword);
  const title = compose.titleFor(registry, item);
  const description = compose.descriptionFor(registry, item).slice(0, 300);
  const early = corpus.errors({ slug: item.slug, title, description, markdown: "" });
  if (early.length) return { item, errors: early, cost: 0 };

  // Articles about no particular model still get a few real ones to cite.
  const sheet = named.length ? named.slice(0, 4) : registry.models.filter((m) => ["veo-3-1", "seedance-2-5", "kling-4-0", "wan-3-0"].includes(m.slug));
  const base = item.type === "data" ? compose.dataPrompt(registry, item) : compose.articlePrompt(registry, item, sheet);
  let errors = [];
  let cost = 0;
  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    const prompt = errors.length ? `${base}\n\nYour previous draft was rejected for: ${errors.join(", ")}. Fix that.` : base;
    const result = await write(prompt, { ledger });
    cost += result.cost;
    const prose = dedupeProse(compose.cleanProse(result.text), item.type === "data" ? compose.shortAnswer(registry, item) : "");
    const markdown = item.type === "data" ? compose.composeData(registry, item, prose) : compose.composeArticle(registry, item, prose, sheet);
    errors = [
      // The title and description quote the keyword, which may itself say "free".
      ...factErrors(prose, registry, named.length ? named : sheet),
      ...shapeErrors(item.type, markdown, prose),
      ...repeatErrors(markdown),
      ...corpus.errors({ slug: item.slug, title, description, markdown }),
    ];
    if (!errors.length) errors = (await badLinks(markdown)).map((url) => `dead_link:${url}`);
    // Checked again because another draft may have been accepted while links loaded.
    if (!errors.length) errors = corpus.errors({ slug: item.slug, title, description, markdown });
    if (!errors.length) {
      const doc = corpus.add({ slug: item.slug, title, description, markdown });
      const payload = { slug: item.slug, locale: "en", title, seoTitle: title, description, bodyMarkdown: markdown, tags: compose.tagsFor(item, named.length ? named : sheet), primaryKeyword: item.keyword, status: "published" };
      return { item, errors: [], cost, payload, doc, words: words(proseParagraphs(markdown).join(" ")).length };
    }
  }
  return { item, errors, cost };
}

/** Alternate articles and data pages; the keyword queue leads. */
export function mixQueue(articles, data, type = "mix") {
  if (type === "article") return articles;
  if (type === "data") return data;
  const mixed = [];
  for (let i = 0; i < Math.max(articles.length, data.length); i += 1) {
    if (articles[i]) mixed.push(articles[i]);
    if (data[i]) mixed.push(data[i]);
  }
  return mixed;
}

const writeDraft = (dir, payload) => {
  fs.mkdirSync(dir, { recursive: true });
  const front = ["slug", "title", "description", "primaryKeyword"].map((k) => `${k}: ${JSON.stringify(payload[k])}`);
  fs.writeFileSync(path.join(dir, `${payload.slug}.md`), `---\n${front.join("\n")}\ntags: ${JSON.stringify(payload.tags)}\n---\n\n${payload.bodyMarkdown}\n`);
};

async function fromDrafts(only, publish, dryRun) {
  const dir = path.join(HERE, "drafts");
  const badLinks = linkChecker();
  const facts = readJson(path.join(HERE, "data/aivd-facts.json"), null);
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".md") && (!only || only.includes(f.slice(0, -3)))).sort()) {
    const raw = fs.readFileSync(path.join(dir, file), "utf8");
    const [, front = "", body = raw] = raw.match(/^---\n([\s\S]*?)\n---\n+([\s\S]*)$/) ?? [];
    const meta = Object.fromEntries(
      front.split("\n").filter((l) => l.includes(":")).map((l) => {
        const value = l.slice(l.indexOf(":") + 1).trim();
        try {
          return [l.slice(0, l.indexOf(":")), JSON.parse(value)];
        } catch {
          return [l.slice(0, l.indexOf(":")), value];
        }
      }),
    );
    const slug = slugify(meta.slug || file.slice(0, -3));
    const dead = await badLinks(body);
    if (dead.length || !meta.title || !meta.description) {
      console.log(`REJECT ${slug}: ${dead.length ? `dead links ${dead.join(" ")}` : "missing title or description"}`);
      continue;
    }
    const factual = [...assertFactsAndStats(body, facts), ...repeatErrors(body)];
    if (factual.length) {
      console.log(`REJECT ${slug}: ${factual.join(", ")}`);
      continue;
    }
    if (meta.status !== "published") {
      console.log(`SKIP ${slug}: status is not published`);
      continue;
    }
    if (!dryRun) {
      await publish({ slug, locale: "en", title: meta.title, description: meta.description, bodyMarkdown: body, tags: Array.isArray(meta.tags) ? meta.tags : ["blog"], primaryKeyword: meta.primaryKeyword || slug, status: "published" });
      queueUrl(`https://aivd.ai/blog/${slug}`);
    }
    console.log(`${dryRun ? "OK (dry run)" : "PUBLISHED"} ${slug}`);
  }
}

async function main() {
  const dryRun = Boolean(arg("dry-run", false));
  const base = (process.env.BLOG_API_BASE || "https://aivd.ai").replace(/\/$/, "");
  const count = Number(arg("count", arg("limit", 10)));
  if (!Number.isInteger(count) || count < 1) throw new Error("--count must be a positive whole number");

  if (arg("from-drafts", false)) {
    const only = arg("only", null);
    await fromDrafts(typeof only === "string" ? only.split(",") : null, dryRun ? null : openPublisher({ base }), dryRun);
    if (!dryRun) await flushIndexNow({ origin: base });
    return;
  }

  const registry = readJson(path.join(HERE, "data/registry.json"), null);
  const today = new Date().toISOString().slice(0, 10);
  const rampFile = statePath("ramp-state.json");
  const ramp = rampAllowance({ stages: readJson(path.join(HERE, "ramp.json"), null).stages, state: readJson(rampFile, { days: {} }), health: readJson(statePath("bing-health.json"), []), today, count });
  const target = dryRun ? count : ramp.allowed;
  console.log(`ramp: stage ${ramp.stage + 1}, ${ramp.published}/${ramp.perDay} published today, health: ${ramp.health.reason}; this run: ${target}${dryRun ? " (dry run)" : ""}`);
  if (!target) return;

  const corpusFile = statePath("corpus.jsonl");
  fs.mkdirSync(path.dirname(corpusFile), { recursive: true });
  const corpus = openCorpus(corpusFile);
  console.log(`existing posts read from the site: ${await syncCorpus(corpus, base)}`);

  const runCap = Math.min(Number(arg("max-usd", RUN_CAP_USD)), DAY_CAP_USD);
  const ledger = openLedger(statePath("spend.jsonl"), { runCap });
  const publish = dryRun ? null : openPublisher({ base });
  const badLinks = linkChecker();
  const csv = arg("csv", fs.existsSync(`${REPORTS}/blog-keywords-2026-12-05.csv`) ? `${REPORTS}/blog-keywords-2026-12-05.csv` : path.join(HERE, "data/blog-keywords-2026-12-05.csv"));
  const queue = mixQueue(articleQueue(csv, arg("scale-csv", `${REPORTS}/blog-keywords-scale.csv`)), programmaticQueue(registry), arg("type", "mix")).filter((item) => !corpus.has(item.slug));
  // Rejected drafts are not paid for again unless asked.
  const rejectedFile = statePath("rejected.txt");
  const rejected = new Set(!arg("retry-rejected", false) && fs.existsSync(rejectedFile) ? fs.readFileSync(rejectedFile, "utf8").split("\n") : []);
  const pending = queue.filter((item) => !rejected.has(item.slug));
  const outDir = path.resolve(arg("out", path.join(HERE, "out")));

  const stats = { accepted: 0, rejected: 0, failed: 0, cost: 0 };
  let next = 0;
  let inFlight = 0;
  let stopped = "";
  let failuresInARow = 0;
  const worker = async () => {
    while (!stopped && next < pending.length && stats.accepted + inFlight < target) {
      const item = pending[next++];
      inFlight += 1;
      try {
        const result = await draft(item, { registry, corpus, ledger, badLinks });
        if (!result.payload) {
          stats.rejected += 1;
          console.log(`REJECT ${item.slug}: ${result.errors.join(", ")}`);
          if (!dryRun) fs.appendFileSync(rejectedFile, `${item.slug}\n`);
        } else {
          if (publish) {
            await publish(result.payload);
            corpus.save(result.doc);
            queueUrl(`${base}/blog/${item.slug}`);
            writeJson(rampFile, recordPublished(readJson(rampFile, { days: {} }), today, ramp.stage));
          }
          writeDraft(outDir, result.payload);
          stats.accepted += 1;
          console.log(`${publish ? "PUBLISHED" : "DRAFT"} ${item.slug} (${item.type}, ${result.words} prose words, US$${result.cost.toFixed(5)})`);
        }
        failuresInARow = 0;
      } catch (error) {
        if (error instanceof SpendCapError) stopped = error.message;
        else {
          stats.failed += 1;
          failuresInARow += 1;
          console.log(`ERROR ${item.slug}: ${error.message}`);
          if (failuresInARow >= 5) stopped = "five failures in a row";
        }
      } finally {
        inFlight -= 1;
      }
    }
  };
  const concurrency = Math.max(1, Math.min(Number(arg("concurrency", 4)), 8));
  await Promise.all(Array.from({ length: concurrency }, worker));
  stats.cost = ledger.spent().run;

  console.log(`${stopped ? `stopped: ${stopped}\n` : ""}model ${process.env.BLOG_LLM_MODEL || DEFAULT_MODEL}: ${stats.accepted} accepted, ${stats.rejected} rejected, ${stats.failed} errors, US$${stats.cost.toFixed(4)} this run (${stats.accepted ? `US$${(stats.cost / stats.accepted).toFixed(5)} per accepted post` : "none accepted"}), US$${ledger.spent().day.toFixed(4)} today`);
  if (publish) await flushIndexNow({ origin: base });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}
