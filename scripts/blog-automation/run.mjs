#!/usr/bin/env node
/**
 * aivd.ai blog publisher
 *
 * Default keyword queue:
 *   /Users/x/.orca/bots/claude/reports/blog-keywords-2026-12-05.csv
 *
 * Usage:
 *   node run.mjs --dry-run --limit=2
 *   node run.mjs --limit=5
 *   node run.mjs --from-drafts   # publish / write local from drafts/*.md
 *   node run.mjs --from-drafts --only=slug-a,slug-b   # just these drafts (file name = slug)
 *
 * Env:
 *   BLOG_PUBLISH_TOKEN   bearer token for POST /api/v1/blog/posts
 *   BLOG_API_BASE        default https://aivd.ai
 *   BLOG_LLM_PROVIDER    sandbase (default) | openai | compatible
 *   BLOG_LLM_MODEL       provider model / SandBase tool name
 *   BLOG_LLM_API_KEY or SANDBASE_API_KEY
 *   BLOG_MAX_PER_DAY     default 10
 *   BLOG_CONCURRENCY     default 2 (hard max 2)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "node:path";
import { spawnSync } from "node:child_process";
import { slugify } from "./lib/slug.mjs";
import { filterLiveLinks, qaArticle } from "./lib/qa.mjs";
import { generateArticleMarkdown, providerStatus } from "./lib/llm.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_CSV = fs.existsSync(
  "/Users/x/.orca/bots/claude/reports/blog-keywords-2026-12-05.csv",
)
  ? "/Users/x/.orca/bots/claude/reports/blog-keywords-2026-12-05.csv"
  : path.join(__dirname, "data/blog-keywords-2026-12-05.csv");
const FACTS_PATH = path.join(__dirname, "data/aivd-facts.json");
const OUT_DIR = path.join(__dirname, "out");
const DRAFTS_DIR = path.join(__dirname, "drafts");

/** Prefer env BLOG_PUBLISH_TOKEN; else macOS Keychain service aivd-blog-publish. Never log the value. */
function readPublishToken() {
  const fromEnv = process.env.BLOG_PUBLISH_TOKEN?.trim();
  if (fromEnv) return fromEnv;
  const r = spawnSync(
    "security",
    ["find-generic-password", "-s", "aivd-blog-publish", "-a", "aivd", "-w"],
    { encoding: "utf8" },
  );
  if (r.status !== 0) return "";
  return (r.stdout || "").trim();
}

function arg(name, fallback = null) {
  const hit = process.argv.find((a) => a.startsWith(`${name}=`));
  if (hit) return hit.slice(name.length + 1);
  if (process.argv.includes(name)) return true;
  return fallback;
}

function loadFacts() {
  if (!fs.existsSync(FACTS_PATH)) {
    throw new Error("Missing data/aivd-facts.json — run node generate-facts.mjs");
  }
  return JSON.parse(fs.readFileSync(FACTS_PATH, "utf8"));
}

function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/);
  const header = lines.shift()?.split(",") ?? [];
  return lines
    .map((line) => {
      // naive CSV: fields may not contain commas in this queue file
      const cols = line.split(",");
      const row = {};
      header.forEach((h, i) => {
        row[h.trim()] = (cols[i] ?? "").trim();
      });
      return row;
    })
    .filter((r) => r.keyword);
}

function isAdultRow(row) {
  return String(row.adult || "").toLowerCase() === "yes";
}

function buildPrompt(row, facts) {
  const google = facts.credits.googleSignupCredits;
  const days = facts.credits.giftValidDays;
  const packFloor = Math.min(...facts.creditPackages.map((p) => p.priceUsd));
  const adult = isAdultRow(row);

  if (adult) {
    return `Write an honest informational policy-explainer article in English markdown (>=900 words) for the keyword "${row.keyword}".
Title suggestion: ${row.suggested_title || row.keyword}.
Rules:
- Explain what major AI video/image platforms publicly allow or disallow, with links only to official policy pages.
- Never write explicit sexual content. Never imply aivd.ai generates NSFW.
- Skip minors, non-consent, and real-people deepfakes entirely.
- aivd facts only: Google sign-up ${google} credits for ${days} days; packs from US$${packFloor}.
- Include an ## FAQ section with ### questions.
- Answer-first opening paragraph.
- No invented statistics ("X% of users").
Return markdown only.`;
  }

  return `Write an SEO article in English markdown (>=900 words) for keyword "${row.keyword}".
Suggested title: ${row.suggested_title || row.keyword}.
Cluster: ${row.cluster || "general"}. Intent: ${row.intent || "informational"}.
aivd.ai facts (mandatory when mentioning aivd free credits / packs):
- Google sign-up gift: ${google} credits for ${days} days
- Credit packs start at US$${packFloor}
- Site: https://aivd.ai ; generator: /text-to-video and /image-to-video ; models: /models ; pricing: /pricing
Rules:
- Answer first, then detail. Include ## FAQ with ### items.
- No invented statistics. No raw HTML.
- Do not claim aivd is uncensored/NSFW.
Return markdown only.`;
}

function parseFrontMatter(raw) {
  if (!raw.startsWith("---")) {
    return { meta: {}, body: raw };
  }
  const end = raw.indexOf("\n---", 3);
  if (end < 0) return { meta: {}, body: raw };
  const fm = raw.slice(3, end).trim();
  const body = raw.slice(end + 4).replace(/^\s+/, "");
  const meta = {};
  for (const line of fm.split("\n")) {
    const i = line.indexOf(":");
    if (i < 0) continue;
    const key = line.slice(0, i).trim();
    let val = line.slice(i + 1).trim();
    if (val.startsWith('"') || val.startsWith("[")) {
      try {
        val = JSON.parse(val);
      } catch {
        /* keep string */
      }
    }
    meta[key] = val;
  }
  return { meta, body };
}

async function publish(payload, { dryRun }) {
  if (dryRun) {
    const file = path.join(OUT_DIR, `${payload.slug}.md`);
    fs.mkdirSync(OUT_DIR, { recursive: true });
    fs.writeFileSync(
      file,
      `---\nslug: ${payload.slug}\ntitle: ${JSON.stringify(payload.title)}\ndescription: ${JSON.stringify(payload.description)}\nstatus: ${payload.status}\n---\n\n${payload.bodyMarkdown}\n`,
    );
    return { dryRun: true, file };
  }
  const token = readPublishToken();
  if (!token) throw new Error("BLOG_PUBLISH_TOKEN missing (env or Keychain aivd-blog-publish)");
  const base = (process.env.BLOG_API_BASE || "https://aivd.ai").replace(/\/$/, "");
  const res = await fetch(`${base}/api/v1/blog/posts`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`publish_${res.status}:${text.slice(0, 200)}`);
  return JSON.parse(text);
}

async function mapPool(items, concurrency, worker) {
  const results = [];
  let i = 0;
  async function next() {
    while (i < items.length) {
      const idx = i;
      i += 1;
      results[idx] = await worker(items[idx], idx);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, () => next()));
  return results;
}

async function processRow(row, { facts, existing, dryRun, status }) {
  const adult = isAdultRow(row);
  const title = row.suggested_title || `${row.keyword} (2026)`;
  const slug = slugify(row.keyword);
  if (existing.has(slug)) {
    return { slug, skipped: "duplicate_slug" };
  }

  let body;
  try {
    body = await generateArticleMarkdown(buildPrompt(row, facts));
  } catch (error) {
    return { slug, error: String(error?.message || error), provider: status };
  }

  const linked = await filterLiveLinks(body);
  body = linked.markdown;

  const description =
    row.suggested_title?.slice(0, 150) ||
    `Guide to ${row.keyword}: pricing, free credits, and practical workflow on aivd.ai.`;

  const qa = qaArticle({
    title,
    description,
    bodyMarkdown: body,
    slug,
    existingSlugs: existing,
    facts,
  });
  if (!qa.ok) {
    return { slug, error: `qa_failed:${qa.errors.join(",")}`, words: qa.words };
  }

  existing.add(slug);
  const payload = {
    slug,
    locale: "en",
    title,
    seoTitle: title,
    description,
    bodyMarkdown: body,
    tags: [row.cluster, adult ? "policy" : "guide"].filter(Boolean),
    primaryKeyword: row.keyword,
    status: dryRun ? "draft" : "published",
  };

  const result = await publish(payload, { dryRun });
  return { slug, ok: true, adult, removedLinks: linked.removed, result };
}

async function fromDrafts({ facts, dryRun, limit, only = null }) {
  const files = fs
    .readdirSync(DRAFTS_DIR)
    .filter((f) => f.endsWith(".md"))
    .filter((f) => !only || only.includes(parse(f).name))
    .sort()
    .slice(0, limit);
  const existing = new Set();
  const out = [];
  for (const file of files) {
    const raw = fs.readFileSync(path.join(DRAFTS_DIR, file), "utf8");
    const { meta, body } = parseFrontMatter(raw);
    const linked = await filterLiveLinks(body);
    const title = meta.title || parse(file).name;
    const description = meta.description || title;
    const slug = slugify(meta.slug || title);
    const qa = qaArticle({
      title,
      description,
      bodyMarkdown: linked.markdown,
      slug,
      existingSlugs: existing,
      facts,
    });
    if (!qa.ok) {
      out.push({ file, slug, error: qa.errors.join(",") });
      continue;
    }
    existing.add(slug);
    const payload = {
      slug,
      locale: "en",
      title,
      description,
      bodyMarkdown: linked.markdown,
      tags: Array.isArray(meta.tags) ? meta.tags : ["blog"],
      primaryKeyword: meta.primaryKeyword || slug,
      status: dryRun ? "draft" : meta.status === "published" ? "published" : "draft",
    };
    const result = await publish(payload, { dryRun });
    out.push({ file, slug, ok: true, result });
  }
  return out;
}

async function pullSandbaseKeywords() {
  // Optional: sandbase CLI DataForSEO ideas. Never print keys.
  const { spawnSync } = await import("node:child_process");
  const r = spawnSync(
    "bash",
    [
      "-lc",
      "NODE_USE_ENV_PROXY=1 npx -y @sandbaseai/cli@latest discover -q 'dataforseo keyword ideas' -t api -l 5",
    ],
    { encoding: "utf8", timeout: 60_000 },
  );
  return {
    ok: r.status === 0,
    stdout: (r.stdout || "").slice(0, 2000),
    stderr: (r.stderr || "").slice(0, 500),
  };
}

async function main() {
  const dryRun = Boolean(arg("--dry-run", false));
  const limit = Number(arg("--limit", "10")) || 10;
  const csvPath = arg("--csv", DEFAULT_CSV);
  const maxPerDay = Math.min(Number(process.env.BLOG_MAX_PER_DAY || 10), 10);
  const concurrency = Math.min(Number(process.env.BLOG_CONCURRENCY || 2), 2);
  const facts = loadFacts();
  const status = providerStatus();

  console.log(
    JSON.stringify({
      dryRun,
      limit: Math.min(limit, maxPerDay),
      concurrency,
      csvPath,
      provider: status.provider,
      hasKey: status.hasKey,
    }),
  );

  if (arg("--sandbase-keywords", false)) {
    console.log(JSON.stringify(await pullSandbaseKeywords()));
  }

  if (arg("--from-drafts", false)) {
    const onlyArg = arg("--only", null);
    const results = await fromDrafts({
      facts,
      dryRun,
      limit: Math.min(limit, maxPerDay),
      only: typeof onlyArg === "string" ? onlyArg.split(",").map((s) => s.trim()).filter(Boolean) : null,
    });
    console.log(JSON.stringify(results, null, 2));
    return;
  }

  const rows = parseCsv(fs.readFileSync(csvPath, "utf8")).slice(
    0,
    Math.min(limit, maxPerDay),
  );
  const existing = new Set();
  // Prefer local drafts for dry-run samples when LLM is unavailable
  if (dryRun && !status.hasKey) {
    console.log("No LLM key; writing from template via --from-drafts behavior for dry-run");
    const results = await fromDrafts({ facts, dryRun: true, limit: Math.min(limit, maxPerDay) });
    console.log(JSON.stringify(results, null, 2));
    return;
  }

  const results = await mapPool(rows, concurrency, (row) =>
    processRow(row, { facts, existing, dryRun, status }),
  );
  console.log(JSON.stringify(results, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
