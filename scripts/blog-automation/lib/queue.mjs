/** What to write next: keyword articles first, then the programmatic matrix. */
import fs from "node:fs";
import { slugify } from "./slug.mjs";

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') (field += '"'), (i += 1);
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") row.push(field), (field = "");
    else if (c === "\n") row.push(field.replace(/\r$/, "")), rows.push(row), (row = []), (field = "");
    else field += c;
  }
  if (field || row.length) row.push(field), rows.push(row);
  const header = (rows.shift() ?? []).map((h) => h.trim());
  return rows
    .map((cols) => Object.fromEntries(header.map((h, i) => [h, (cols[i] ?? "").trim()])))
    .filter((r) => r.keyword);
}

/** Never written, whatever the CSV says: minors, non-consent, real-person likeness, evading moderation. */
const FORBIDDEN =
  /\b(minors?|child|children|kids?\b.*\b(nsfw|adult)|teens?|underage|loli|shota|school ?girls?|school ?boys?|deep ?fakes?|face ?swap|undress\w*|nudify|nudif\w+|remove cloth\w*|non[- ]?consen\w*|revenge porn|celebrit\w+|jailbr\w+|bypass\w*|uncensor\b|how to uncensor|trick .*(moderation|filter))\b/i;

export const isForbidden = (keyword) => FORBIDDEN.test(keyword);

const COMPETITORS = /\b(higgsfield|runway|pika|luma|sora|heygen|synthesia|invideo|capcut|canva|openart|leonardo|pollo|krea|freepik|pictory|descript|veed|kapwing|hedra|viggle|domo|haiper|genmo)\b/i;

const FILLER = new Set(["a", "an", "the", "best", "reddit", "online", "with", "that", "has"]);

/** "restriction" and "restrictions", filler words or word order do not make a second page. */
export const intentKey = (keyword) =>
  keyword.toLowerCase().split(/[^a-z0-9.]+/).filter((w) => w && !FILLER.has(w)).map((w) => (w.length > 3 ? w.replace(/s$/, "") : w)).sort().join(" ");

/**
 * Dozens of wordings of "no restrictions" ask one question. One policy
 * explainer per product (or per kind of tool) answers it; more would be
 * doorway pages.
 */
export function adultTopic(keyword) {
  const k = keyword.toLowerCase();
  const product = k.match(/grok|wan|seedance|sora|stable diffusion|wavespeed|kling|veo/)?.[0];
  const medium = /image[ -]to[ -]video|picture to video|from image/.test(k) ? "image-to-video" : /text[ -]to[ -]video|from text/.test(k) ? "text-to-video" : /video/.test(k) ? "video" : "image";
  return `adult:${product ?? medium}`;
}

const volume = (row) => Number(row.volume_us) || 0;

/** First file in its own order, then the second: volume >= 20 before the long tail. */
export function articleQueue(primaryCsv, scaleCsv) {
  const read = (file) => (file && fs.existsSync(file) ? parseCsv(fs.readFileSync(file, "utf8")) : []);
  const scale = read(scaleCsv);
  const ordered = [...read(primaryCsv), ...scale.filter((r) => volume(r) >= 20), ...scale.filter((r) => volume(r) < 20 && volume(r) >= 10)];
  const seen = new Set();
  const queue = [];
  for (const row of ordered) {
    const adult = String(row.adult).toLowerCase() === "yes" || /\b(nsfw|spicy|uncensored|unfiltered|no restrictions?)\b/i.test(row.keyword);
    const key = adult ? adultTopic(row.keyword) : intentKey(row.keyword);
    const slug = slugify(row.keyword);
    if (!slug || slug.length < 3 || seen.has(key) || isForbidden(row.keyword)) continue;
    seen.add(key);
    const angle = adult ? "policy" : COMPETITORS.test(row.keyword) ? "alternative" : "guide";
    queue.push({ type: "article", slug, keyword: row.keyword, cluster: row.cluster || "general", intent: row.intent || "informational", suggestedTitle: row.suggested_title, adult, angle });
  }
  return queue;
}

export const INTENTS = ["price", "prompts", "how-to", "vs"];

/** Every live video and image model x use case x intent, spread across models first. */
export function programmaticQueue(registry) {
  const models = registry.models.filter((m) => m.kind !== "audio" && m.options.length);
  const queue = [];
  for (const intent of INTENTS) {
    for (const useCase of registry.useCases) {
      for (const [index, model] of models.entries()) {
        // Image models only fit use cases that have image prompts of their own.
        if (model.kind === "image" && !useCase.models.includes(model.slug)) continue;
        const peers = models.filter((m) => m.kind === model.kind && m.slug !== model.slug);
        const other = intent === "vs" ? peers[(index + registry.useCases.indexOf(useCase)) % peers.length] : null;
        if (intent === "vs" && !other) continue;
        const keyword = {
          price: `${model.name} ${useCase.name} price`,
          prompts: `${model.name} ${useCase.name} prompts`,
          "how-to": `how to make ${useCase.name} with ${model.name}`,
          vs: `${model.name} vs ${other?.name} for ${useCase.name}`,
        }[intent].toLowerCase();
        queue.push({ type: "data", slug: slugify(keyword), keyword, intent, model: model.slug, other: other?.slug ?? null, useCase: useCase.slug, cluster: useCase.slug, angle: "data", adult: false });
      }
    }
  }
  return queue;
}
