/** The checks a draft must pass before publishing. A failed check rejects it. */
import fs from "node:fs";
import path from "node:path";

export const MIN_ARTICLE_WORDS = 700;
export const MAX_SIMILARITY = 0.3;
export const MIN_TABLE_ROWS = 1;

export const words = (text) => String(text).replace(/[#*`>|[\]()_-]/g, " ").split(/\s+/).filter(Boolean);

// ---------------------------------------------------------------- facts

const NUMBER_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, sixteen: 16 };
const NEGATED = /\b(no|not|never|without|cannot|can't|doesn't|does not|isn't|don't|do not|silent|lacks?)\b/i;

/**
 * Every figure in the LLM's prose must exist in the registry for the models it
 * is about (all models when the text is about none in particular).
 */
export function factErrors(text, registry, models = []) {
  const errors = new Set();
  const scope = models.length ? models : registry.models;
  const credits = new Set([registry.gift.google, registry.gift.email, 100, ...registry.packs.map((p) => p.credits), ...registry.plans.map((p) => p.credits), ...scope.flatMap((m) => m.options.map((o) => o.credits))]);
  const prices = new Set([...registry.packs, ...registry.plans].map((p) => p.priceUsd));
  const resolutions = new Set(scope.flatMap((m) => m.resolutions.map((r) => r.toLowerCase())));
  const maxSeconds = Math.max(0, ...models.flatMap((m) => m.durations));
  const maxImages = Math.max(0, ...scope.map((m) => m.references));
  const number = (s) => Number(String(s).replace(/,/g, ""));

  for (const m of text.matchAll(/(\d[\d,]*(?:\.\d+)?)[\s-]*(?:free[\s-]+)?credits?\b/gi)) if (!credits.has(number(m[1]))) errors.add(`unknown_credit_figure:${m[1]}`);
  for (const m of text.matchAll(/(?:US)?\$\s?(\d[\d,]*(?:\.\d+)?)|(\d+(?:\.\d+)?)\s?(?:dollars|USD|cents)\b/g)) if (!m[1] || !prices.has(number(m[1]))) errors.add(`unknown_price:${m[0]}`);
  for (const m of text.matchAll(/\b(\d{3,4}p|[1248]k)\b/gi)) if (!resolutions.has(m[1].toLowerCase())) errors.add(`unsupported_resolution:${m[1]}`);
  if (maxSeconds) for (const m of text.matchAll(/\b(\d+)[\s-]*(?:seconds?|secs?)\b/gi)) if (Number(m[1]) > maxSeconds) errors.add(`unsupported_length:${m[1]}s`);
  for (const m of text.matchAll(/\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve|sixteen)\s+(?:reference|input)\s+(?:images?|photos?)/gi)) {
    if ((NUMBER_WORDS[m[1].toLowerCase()] ?? Number(m[1])) > maxImages) errors.add(`too_many_references:${m[1]}`);
  }
  if (/\b\d{1,3}(\.\d+)?\s?(%|percent)/i.test(text)) errors.add("percentage_claim");

  if (/\bfree\s+(\w+\s+)?(credits?|trial|sign[- ]?up)\b|\b(try|use|test|generate|create|make)\b[^.\n?]{0,60}\bfor free\b|complimentary|sign[- ]?up (gift|credits)/i.test(text.replace(/^#.*$/gm, ""))) errors.add("free_credit_claim");
  if (/\d\s*[x×*]\s*\d+\s*=|\d\s*[+×]\s*\d|=\s*\d+\s*credits/i.test(text)) errors.add("arithmetic");

  const silent = models.length > 0 && models.every((m) => m.kind === "video" && !m.sound);
  const imageOnly = models.length > 0 && models.every((m) => m.requiresImage);
  for (const sentence of text.split(/(?<=[.!?])\s+|\n+/)) {
    if (NEGATED.test(sentence) || sentence.trim().endsWith("?")) continue;
    if (silent && /\b(with|synced|synchroni[sz]ed|native|built-in|generates?|adds?)\s+(sound|audio)\b|\bsound on\b|lip[- ]?sync/i.test(sentence)) errors.add("claims_sound_without_sound");
    if (imageOnly && /\btext[- ]to[- ]video\b|\bfrom (a )?text( prompt)? (alone|only)\b/i.test(sentence)) errors.add("claims_text_to_video");
    if (/aivd/i.test(sentence)) {
      if (/unlimited|uncensored|no restrictions|watermark[- ]free|nsfw|explicit|adult content/i.test(sentence)) errors.add("forbidden_aivd_claim");
      for (const name of registry.notLive) if (sentence.toLowerCase().includes(name.toLowerCase())) errors.add(`not_live_model:${name}`);
    }
  }
  return [...errors];
}

// ---------------------------------------------------------------- repetition

export const MAX_REPEATS = 2;
export const MAX_PARAGRAPH_OVERLAP = 0.5;

/** Figures a reader would notice being told again. */
const FIGURES = [
  ["credits", /(\d[\d,]*(?:\.\d+)?)[\s-]*(?:free[\s-]+)?credits?\b/gi],
  ["usd", /\$\s?(\d[\d,]*(?:\.\d+)?)/g],
  ["resolution", /\b(\d{3,4}p|[1248]k)\b/gi],
  ["seconds", /\b(\d+)(?:[\s-]*(?:seconds?|secs?)|s)\b/gi],
  ["images", /\b(\d+)\s+(?:(?:reference|input|start)\s+)?(?:images?|photos?)\b/gi],
];

const plain = (text) => String(text).toLowerCase().replace(/[^a-z0-9$.]+/g, " ").replace(/\.(?!\d)/g, "").trim();

const trigrams = (text) => {
  const w = plain(text).split(" ");
  return new Set(w.slice(2).map((_, i) => w.slice(i, i + 3).join(" ")));
};

const alike = (a, b) => {
  const shared = [...a].filter((t) => b.has(t)).length;
  return shared / (a.size + b.size - shared) >= MAX_PARAGRAPH_OVERLAP;
};

/**
 * One page must not tell the reader the same thing over and over: no figure or
 * sentence more than twice, no two near-identical paragraphs. Tables, quoted
 * prompts, their settings lines, headings and link lists are data.
 */
export function repeatErrors(markdown) {
  const blocks = String(markdown)
    .split(/\n{2,}/)
    .map((block) => block.split("\n").filter((line) => !/^\s*(#|\||>|- \[|Settings on aivd\.ai)/.test(line)).join("\n").trim())
    .filter(Boolean);
  const errors = [];
  const text = blocks.join("\n");

  for (const [kind, pattern] of FIGURES) {
    const seen = new Map();
    for (const m of text.matchAll(pattern)) {
      const value = m[1].replace(/,/g, "").toLowerCase();
      seen.set(value, (seen.get(value) ?? 0) + 1);
    }
    for (const [value, n] of seen) if (n > MAX_REPEATS) errors.push(`repeated_fact:${kind}=${value} appears ${n} times`);
  }

  const sentences = new Map();
  for (const sentence of text.split(/(?<=[.!?])\s+|\n+/)) {
    const key = plain(sentence);
    if (key.split(" ").length >= 5) sentences.set(key, (sentences.get(key) ?? 0) + 1);
  }
  for (const [sentence, n] of sentences) if (n > MAX_REPEATS) errors.push(`repeated_sentence:"${sentence.slice(0, 60)}" appears ${n} times`);

  const paragraphs = blocks.filter((b) => plain(b).split(" ").length >= 12).map(trigrams);
  if (paragraphs.some((a, i) => paragraphs.slice(i + 1).some((b) => alike(a, b)))) errors.push("near_duplicate_paragraphs");
  return errors;
}

const figuresIn = (text) => FIGURES.flatMap(([kind, pattern]) => [...text.matchAll(pattern)].map((m) => `${kind}=${m[1].replace(/,/g, "").toLowerCase()}`));

/**
 * The rewrite half of the gate: drop the LLM's sentences that would tell a
 * figure a third time or say a sentence again, and paragraphs that restate an
 * earlier one. `template` is the text the page already states around the prose.
 */
export function dedupeProse(prose, template = "") {
  const figures = new Map();
  for (const f of figuresIn(template)) figures.set(f, (figures.get(f) ?? 0) + 1);
  const sentences = new Set();
  const paragraphs = [];
  const keepLine = (line) => {
    if (/^\s*#/.test(line)) return line;
    const marker = line.match(/^\s*(?:[-*]|\d+\.)\s+/)?.[0] ?? "";
    const kept = line.slice(marker.length).split(/(?<=[.!?])\s+/).filter((sentence) => {
      const key = plain(sentence);
      const long = key.split(" ").length >= 5;
      const found = figuresIn(sentence);
      const told = new Map(figures);
      for (const f of found) told.set(f, (told.get(f) ?? 0) + 1);
      if ((long && sentences.has(key)) || found.some((f) => told.get(f) > MAX_REPEATS)) return false;
      if (long) sentences.add(key);
      for (const f of found) figures.set(f, told.get(f));
      return true;
    });
    return kept.length ? marker + kept.join(" ") : "";
  };
  const blocks = String(prose)
    .replace(/^(#{2,}.*)\n(?!\n)/gm, "$1\n\n")
    .split(/\n{2,}/)
    .map((block) => block.split("\n").map(keepLine).filter(Boolean).join("\n").trim())
    .filter((block) => {
      if (!block) return false;
      if (block.startsWith("#") || plain(block).split(" ").length < 12) return true;
      const shingles = trigrams(block);
      if (paragraphs.some((other) => alike(shingles, other))) return false;
      paragraphs.push(shingles);
      return true;
    });
  // A heading whose text was all dropped goes too.
  const level = (block) => block?.match(/^#+(?=\s)/)?.[0].length ?? 0;
  for (let i = blocks.length - 1; i >= 0; i -= 1) {
    const own = level(blocks[i]);
    if (own && !blocks[i].includes("\n") && (i === blocks.length - 1 || (level(blocks[i + 1]) && level(blocks[i + 1]) <= own))) blocks.splice(i, 1);
  }
  return blocks.join("\n\n");
}

// ---------------------------------------------------------------- corpus

/** Paragraphs of written prose: tables, quoted prompts, headings and link lists are data. */
export function proseParagraphs(markdown) {
  return String(markdown)
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter((block) => block && !/^(#|\||>|- \[|Settings on aivd\.ai|These come from|Google sign-up gives|\*\*Short answer)/.test(block));
}

function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

const normalize = (text) => String(text).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export function fingerprint(paragraphs) {
  const shingles = new Set();
  for (const paragraph of paragraphs) {
    const w = normalize(paragraph).split(" ");
    for (let i = 0; i + 5 <= w.length; i += 1) shingles.add(hash(w.slice(i, i + 5).join(" ")));
  }
  const paras = paragraphs.map(normalize).filter((p) => p.split(" ").length >= 12).map(hash);
  return { shingles: [...shingles], paragraphs: paras };
}

/** Everything already published, for uniqueness checks. */
export function openCorpus(file) {
  const docs = [];
  const byShingle = new Map();
  const slugs = new Set();
  const titles = new Set();
  const descriptions = new Set();
  const paragraphs = new Set();

  const index = (doc) => {
    const id = docs.push(doc) - 1;
    slugs.add(doc.slug);
    titles.add(normalize(doc.title));
    descriptions.add(normalize(doc.description));
    for (const p of doc.paragraphs) paragraphs.add(p);
    for (const s of doc.shingles) {
      const list = byShingle.get(s);
      if (list) list.push(id);
      else byShingle.set(s, [id]);
    }
  };
  if (file && fs.existsSync(file)) for (const line of fs.readFileSync(file, "utf8").split("\n")) if (line) index(JSON.parse(line));

  return {
    has: (slug) => slugs.has(slug),
    size: () => docs.length,
    /** Highest share of the candidate's 5-word shingles found in one existing post. */
    similarity(shingles) {
      const hits = new Map();
      let best = 0;
      for (const s of shingles) {
        for (const id of byShingle.get(s) ?? []) {
          const n = (hits.get(id) ?? 0) + 1;
          hits.set(id, n);
          if (n > best) best = n;
        }
      }
      return shingles.length ? best / shingles.length : 0;
    },
    errors({ slug, title, description, markdown }) {
      const found = [];
      const print = fingerprint(proseParagraphs(markdown));
      if (slugs.has(slug)) found.push("duplicate_slug");
      if (titles.has(normalize(title))) found.push("duplicate_title");
      if (descriptions.has(normalize(description))) found.push("duplicate_description");
      if (print.paragraphs.some((p) => paragraphs.has(p)) || new Set(print.paragraphs).size !== print.paragraphs.length) found.push("repeated_paragraph");
      const similarity = this.similarity(print.shingles);
      if (similarity >= MAX_SIMILARITY) found.push(`too_similar:${similarity.toFixed(2)}`);
      return found;
    },
    /** Index for this run. Call save() once the post is really published. */
    add({ slug, title, description, markdown }) {
      const doc = { slug, title, description, ...fingerprint(proseParagraphs(markdown)) };
      index(doc);
      return doc;
    },
    save(doc) {
      if (file) {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.appendFileSync(file, `${JSON.stringify(doc)}\n`);
      }
    },
  };
}

// ---------------------------------------------------------------- links and shape

export function linkChecker(fetchImpl = fetch) {
  const cache = new Map();
  const check = async (url) => {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const res = await fetchImpl(url, { redirect: "follow", headers: { "user-agent": "aivd-blog-qa/1.0" }, signal: AbortSignal.timeout(20_000) });
        await res.body?.cancel();
        if (res.status === 200) return true;
      } catch {
        // retried once
      }
    }
    return false;
  };
  /** The links in `markdown` that do not answer 200. */
  return async (markdown) => {
    const urls = [...new Set([...markdown.matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)].map((m) => m[1].split("#")[0]))];
    const results = await Promise.all(
      urls.map((url) => {
        if (!cache.has(url)) cache.set(url, check(url));
        return cache.get(url);
      }),
    );
    return urls.filter((_, i) => !results[i]);
  };
}

export function shapeErrors(type, markdown, prose) {
  if (type === "article") {
    const count = words(prose).length;
    return count >= MIN_ARTICLE_WORDS ? [] : [`below_min_words:${count}`];
  }
  const rows = markdown.split("\n").filter((line) => /^\|.*\d.*\|$/.test(line)).length;
  const errors = rows >= MIN_TABLE_ROWS ? [] : ["missing_data_table"];
  if (words(prose).length < 250) errors.push("thin_commentary");
  return errors;
}
