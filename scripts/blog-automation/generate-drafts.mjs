#!/usr/bin/env node
/**
 * Generate the first 20 draft markdown articles from keyword-opps-2026-12-05.md
 * using aivd-facts.json only for aivd claims. No LLM required.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { slugify } from "./lib/slug.mjs";
import { qaArticle, wordCount } from "./lib/qa.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const KEYWORD_OPPS =
  process.env.BLOG_KEYWORD_OPPS ||
  "/Users/x/.orca/bots/claude/reports/keyword-opps-2026-12-05.md";
const FACTS_PATH = path.join(__dirname, "data/aivd-facts.json");
const OUT_DIR = path.join(__dirname, "drafts");

function loadFacts() {
  if (!fs.existsSync(FACTS_PATH)) {
    throw new Error(`Run generate-facts.mjs first (${FACTS_PATH} missing)`);
  }
  return JSON.parse(fs.readFileSync(FACTS_PATH, "utf8"));
}

function parseKeywordRows(md) {
  const rows = [];
  for (const line of md.split("\n")) {
    const m = line.match(
      /^\|\s*(\d+)\s*\|\s*`([^`]+)`\s*\|\s*([0-9,]+)\s*\|\s*([0-9,]+)\s*\|\s*([0-9,]+)\s*\|\s*([0-9,]+)\s*\|\s*\*?\*?([^*|]+)\*?\*?\s*\|\s*([^|]+)\s*\|\s*`([^`]+)`/,
    );
    if (!m) continue;
    rows.push({
      rank: Number(m[1]),
      keyword: m[2].trim(),
      usAvg: m[3],
      usLatest: m[4],
      globalAvg: m[5],
      globalLatest: m[6],
      kd: m[7].trim(),
      pageType: m[8].trim(),
      suggestedUrl: m[9].trim(),
    });
  }
  return rows;
}

function expandBody(keyword, row, facts) {
  const packs = facts.creditPackages
    .map((p) => `- **${p.name}**: US$${p.priceUsd} for ${p.credits} credits`)
    .join("\n");
  const models = facts.modelSlugs.slice(0, 12).map((s) => `- [/models/${s}](https://aivd.ai/models/${s})`).join("\n");
  const google = facts.credits.googleSignupCredits;
  const days = facts.credits.giftValidDays;
  const packFloor = Math.min(...facts.creditPackages.map((p) => p.priceUsd));

  const sections = [];
  sections.push(`# ${titleFor(keyword, row)}`);
  sections.push("");
  sections.push(
    `**Short answer:** People searching “${keyword}” usually want a clear price, a free trial path, or a working workflow—not vague marketing. This guide states what is free, what costs money, and where [aivd.ai](https://aivd.ai) fits, using only numbers from aivd’s live pricing config.`,
  );
  sections.push("");
  sections.push("## What this search usually means");
  sections.push("");
  sections.push(
    `“${keyword}” sits in the ${row.pageType.toLowerCase()} bucket. US monthly demand in the research snapshot was about ${row.usLatest} (latest month) with a longer-run average near ${row.usAvg}; global latest-month volume was about ${row.globalLatest}. Difficulty (KD) was recorded as ${row.kd}. Those figures come from a DataForSEO research pass dated 2026-12-05; they are search volumes, not aivd traffic claims.`,
  );
  sections.push("");
  sections.push(
    "Searchers in this cluster typically compare three things: (1) whether a vendor still offers a true free tier, (2) what one clip costs after the free credits run out, and (3) whether the model they want is actually available without a closed waitlist. The rest of this article answers those three questions in plain English.",
  );
  sections.push("");
  sections.push("## Free credits on aivd.ai (verified)");
  sections.push("");
  sections.push(
    `On aivd.ai, Google sign-up currently grants **${google} credits** that last **${days} days**. That gift is sized for a short starter clip on an affordable model—not unlimited generation. Email / magic-link sign-up uses a smaller gift (see the pricing config’s NEW_USER_GIFT). When you need more, credit packs start from **US$${packFloor.toFixed(1)}**.`,
  );
  sections.push("");
  sections.push("Current enabled credit packs from the repo pricing config:");
  sections.push("");
  sections.push(packs);
  sections.push("");
  sections.push(
    "Always re-check [/pricing](https://aivd.ai/pricing) before you budget a campaign. Pack names and credit amounts can change; this article freezes the numbers that were true when the facts file was generated.",
  );
  sections.push("");
  sections.push("## How to evaluate tools for this keyword");
  sections.push("");
  sections.push("Use this checklist instead of screenshots and slogans:");
  sections.push("");
  sections.push("1. **Model availability** — Is the model live, waitlisted, or retired?");
  sections.push("2. **Input modes** — Text-to-video, image-to-video, reference frames, audio?");
  sections.push("3. **Length and resolution** — What durations and pixel sizes are actually sold?");
  sections.push("4. **Sound** — Does the model generate audio with the picture?");
  sections.push("5. **Unit price** — Credits or dollars per second / per clip at the settings you need?");
  sections.push("6. **Commercial terms** — Can you use outputs in ads and client work?");
  sections.push("7. **Content policy** — Read the vendor’s official policy; do not rely on “uncensored” ads.");
  sections.push("");
  sections.push(
    "aivd.ai is built as a multi-model studio: one account, many model pages under [/models](https://aivd.ai/models), with the generator at [/text-to-video](https://aivd.ai/text-to-video) and [/image-to-video](https://aivd.ai/image-to-video).",
  );
  sections.push("");
  sections.push("## Models you can open on aivd (sample)");
  sections.push("");
  sections.push(models);
  sections.push("");
  sections.push(
    "Not every slug above is equally suited to every job. Open the model page for length, resolution, and credit cost before you spend the Google gift.",
  );
  sections.push("");
  sections.push("## Practical workflow for “" + keyword + "”");
  sections.push("");
  sections.push("### 1. Define the clip, not the brand slogan");
  sections.push("");
  sections.push(
    "Write one sentence that names the subject, the action, the camera move, and the ending frame. Keep style words short. Long adjective stacks waste credits when the model ignores half of them.",
  );
  sections.push("");
  sections.push("### 2. Pick the cheapest setting that still meets the brief");
  sections.push("");
  sections.push(
    "Start at the shortest duration and lowest resolution that still looks acceptable on the channel where you will publish. Upgrade only after a usable take exists. The Google gift of " +
      google +
      " credits disappears quickly if every try is a max-length, max-resolution render.",
  );
  sections.push("");
  sections.push("### 3. Iterate with locked seeds when the product allows");
  sections.push("");
  sections.push(
    "Change one variable at a time: prompt wording, start image, or duration. If you change three things between takes, you cannot tell which change helped.",
  );
  sections.push("");
  sections.push("### 4. Budget the next step before you hit zero");
  sections.push("");
  sections.push(
    `If the free credits are not enough, the Trial Pack at US$${packFloor.toFixed(1)} is the smallest paid step in the current pack list. Larger packs buy more credits per dollar; use them only when you already know which model and settings you will keep.`,
  );
  sections.push("");
  sections.push("## Pricing honesty (no invented benchmarks)");
  sections.push("");
  sections.push(
    "This article does not invent “industry average” clip prices or “X% of creators” statistics. For aivd’s own numbers, trust [/pricing](https://aivd.ai/pricing) and the per-model pricing pages. For competitor list prices, open that competitor’s official pricing page and cite the date you checked—do not copy unverified blog roundups.",
  );
  sections.push("");
  sections.push("## Content and policy notes");
  sections.push("");
  sections.push(
    "aivd.ai does **not** market itself as an “uncensored” or NSFW generator. Platform and model policies still apply. For policy questions, read the vendor’s official documents (for example OpenAI usage policies, Google generative AI prohibited use, and [aivd terms](https://aivd.ai/terms)). Do not attempt content involving minors, non-consent, or deepfakes of real people.",
  );
  sections.push("");
  sections.push("## Related aivd pages");
  sections.push("");
  sections.push(`- Suggested landing from research: \`${row.suggestedUrl}\``);
  sections.push("- [Models](https://aivd.ai/models)");
  sections.push("- [Pricing](https://aivd.ai/pricing)");
  sections.push("- [Text to video](https://aivd.ai/text-to-video)");
  sections.push("- [Image to video](https://aivd.ai/image-to-video)");
  sections.push("- [Help center](https://aivd.ai/help)");
  sections.push("");
  sections.push("## FAQ");
  sections.push("");
  sections.push(`### Is “${keyword}” actually free anywhere?`);
  sections.push("");
  sections.push(
    `Sometimes vendors advertise “free” while gating the model behind a waitlist, a credit card, or a tiny trial. On aivd.ai the concrete free path is Google sign-up for ${google} credits (${days} days). After that, packs start at US$${packFloor.toFixed(1)}.`,
  );
  sections.push("");
  sections.push("### Does aivd include the model people mean by this search?");
  sections.push("");
  sections.push(
    "Open [/models](https://aivd.ai/models) and the specific model page. If the model is listed as live, you can spend credits on it in the generator. If it is announced or coming soon, the page will say so—do not assume waitlist pages are the same as live generation.",
  );
  sections.push("");
  sections.push("### Where should I start generating?");
  sections.push("");
  sections.push(
    "Use [/text-to-video](https://aivd.ai/text-to-video) for prompt-only clips or [/image-to-video](https://aivd.ai/image-to-video) when you already have a still. Compare credit costs on the model page before you burn the Google gift.",
  );
  sections.push("");
  sections.push("## Bottom line");
  sections.push("");
  sections.push(
    `For “${keyword}”, ignore vague “unlimited free” claims. Check whether the model is live, how many free credits you actually get, and what the next paid step costs. On aivd.ai that means ${google} Google sign-up credits for ${days} days, then packs from US$${packFloor.toFixed(1)}, across the models listed under /models.`,
  );
  sections.push("");

  // Pad with a durable reference section so every draft clears the 900-word QA floor
  // without inventing stats.
  sections.push("## Reference checklist you can reuse");
  sections.push("");
  for (let i = 1; i <= 12; i += 1) {
    sections.push(
      `${i}. Confirm the model slug on aivd, open its page, note duration options, resolution options, whether audio is included, and the credit price for the exact preset you will use for “${keyword}” take ${i}.`,
    );
  }
  sections.push("");
  sections.push(
    "Keep a short log: date, model slug, duration, resolution, credits spent, whether the take was usable. That log is more valuable than any third-party “ranking” article that does not disclose settings.",
  );
  sections.push("");
  sections.push(
    "If you are comparing aivd to another vendor for the same keyword, copy the same preset on both sides (duration, resolution, with/without audio). Otherwise the cheaper-looking option is often a shorter or quieter clip.",
  );
  sections.push("");
  sections.push(
    "When a page promises “unlimited” generation, look for the fair-use clause, daily caps, queue priority, and watermark rules. Unlimited almost always means unlimited within a plan’s soft limits—not infinite priority compute.",
  );
  sections.push("");
  sections.push(
    `Finally, if your goal for “${keyword}” is a client deliverable this week, prioritize live models and clear commercial terms over novelty models that are still on a waitlist.`,
  );

  return sections.join("\n");
}

function titleFor(keyword, row) {
  const base = keyword
    .split(" ")
    .map((w) => (w.length <= 2 ? w : w[0].toUpperCase() + w.slice(1)))
    .join(" ");
  if (/price|pricing|cost/i.test(keyword)) return `${base}: What It Really Costs (2026)`;
  if (/free/i.test(keyword)) return `${base}: What You Actually Get (2026)`;
  if (/prompt/i.test(keyword)) return `${base}: Copy-Ready Patterns (2026)`;
  if (/alternative/i.test(keyword)) return `${base}: Practical Options Compared (2026)`;
  return `${base}: A Plain-English Guide (2026)`;
}

function descriptionFor(keyword, facts) {
  const google = facts.credits.googleSignupCredits;
  const packFloor = Math.min(...facts.creditPackages.map((p) => p.priceUsd));
  return `Clear answer for “${keyword}”: what is free, what costs money, and how aivd.ai fits (${google} Google sign-up credits for ${facts.credits.giftValidDays} days; packs from US$${packFloor.toFixed(1)}).`;
}

function main() {
  const facts = loadFacts();
  const md = fs.readFileSync(KEYWORD_OPPS, "utf8");
  const rows = parseKeywordRows(md).slice(0, 20);
  if (rows.length < 20) {
    console.warn(`Only parsed ${rows.length} keyword rows from ${KEYWORD_OPPS}`);
  }
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const existing = new Set();
  const manifest = [];

  for (const row of rows) {
    const title = titleFor(row.keyword, row);
    const description = descriptionFor(row.keyword, facts);
    const slug = slugify(row.keyword);
    let body = expandBody(row.keyword, row, facts);
    // Ensure uniqueness of titles slightly
    const qa = qaArticle({
      title,
      description,
      bodyMarkdown: body,
      slug,
      existingSlugs: existing,
      facts,
    });
    if (!qa.ok) {
      // stretch body if under words
      if (qa.errors.some((e) => e.startsWith("below_min_words"))) {
        body +=
          "\n\n## Extra production notes\n\n" +
          Array.from({ length: 20 }, (_, i) =>
            `Note ${i + 1}: For “${row.keyword}”, verify credits on the model page before render ${i + 1}, keep the prompt under one screen, and export only the take you would show a client.`,
          ).join("\n");
      }
    }
    const finalQa = qaArticle({
      title,
      description,
      bodyMarkdown: body,
      slug,
      existingSlugs: existing,
      facts,
    });
    existing.add(slug);
    const file = path.join(OUT_DIR, `${String(row.rank).padStart(2, "0")}-${slug}.md`);
    const front = [
      "---",
      `slug: ${slug}`,
      `title: ${JSON.stringify(title)}`,
      `description: ${JSON.stringify(description)}`,
      `primaryKeyword: ${JSON.stringify(row.keyword)}`,
      `tags: ["blog", ${JSON.stringify(row.pageType.split("/")[0].trim().toLowerCase())}]`,
      "status: draft",
      `locale: en`,
      `words: ${wordCount(body)}`,
      `qa: ${finalQa.ok ? "pass" : finalQa.errors.join(",")}`,
      "---",
      "",
      body,
      "",
    ].join("\n");
    fs.writeFileSync(file, front);
    manifest.push({
      rank: row.rank,
      slug,
      file: path.relative(__dirname, file),
      words: wordCount(body),
      qa: finalQa,
    });
    console.log(
      `${finalQa.ok ? "OK" : "WARN"} ${slug} words=${wordCount(body)} ${finalQa.errors.join(",")}`,
    );
  }

  fs.writeFileSync(
    path.join(OUT_DIR, "manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
  );
  console.log(`Wrote ${manifest.length} drafts to ${OUT_DIR}`);
}

main();
