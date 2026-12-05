/**
 * Prompts for the LLM and the data blocks written from registry.json. The LLM
 * only writes prose; every table, limit and example prompt comes from the
 * registry.
 */
const year = () => new Date().getFullYear();
const titleCase = (text) =>
  text.replace(/\b[a-z]/g, (c) => c.toUpperCase()).replace(/\bAi\b/g, "AI").replace(/\bVs\b/g, "vs").replace(/\b(For|With|To|A|An|Of|And)\b/g, (w) => w.toLowerCase()).replace(/^./, (c) => c.toUpperCase());

export const modelBySlug = (registry, slug) => registry.models.find((m) => m.slug === slug);

/** Live models the keyword names ("kling 3.0 price" -> the Kling family). */
export function modelsInKeyword(registry, keyword) {
  const words = ` ${keyword.toLowerCase()} `;
  return registry.models.filter((m) => {
    const family = m.name.toLowerCase().split(/[ .]/)[0];
    return m.kind !== "audio" && family.length > 2 && new RegExp(`\\b${family.replace(/[^a-z0-9-]/g, "")}\\b`).test(words);
  });
}

const cheapest = (model) => model.options.reduce((a, b) => (b.credits < a.credits ? b : a));
const spec = (o) => [o.seconds ? `${o.seconds}s` : "", o.resolution !== "default" ? o.resolution : ""].filter(Boolean).join(" · ") || "per run";

/** A readable slice of the price table: every resolution at a few lengths. */
export function sampleOptions(model) {
  const lengths = model.durations.length
    ? [...new Set([model.durations[0], 5, 8, 10, 15, model.durations.at(-1)])].filter((d) => model.durations.includes(d))
    : [0];
  return model.options.filter((o) => !model.durations.length || lengths.includes(o.seconds));
}

export function priceTable(model) {
  const rows = sampleOptions(model).map((o) => `| ${spec(o)} | ${o.credits} | ${o.usd} |`);
  return `| ${model.name} setting | Credits | Cost in US$ |\n| --- | ---: | ---: |\n${rows.join("\n")}`;
}

export function limits(model) {
  const lines = [];
  if (model.durations.length) {
    const d = model.durations;
    const range = d.length > 1 && d.at(-1) - d[0] === d.length - 1 ? `${d[0]} to ${d.at(-1)} seconds` : `${d.join(", ")} seconds`;
    lines.push(`Clip length: ${range}`);
  }
  if (model.resolutions.length) lines.push(`Resolution: ${model.resolutions.join(", ")}`);
  if (model.kind === "video") {
    lines.push(`Sound: ${model.sound ? "yes" : "no sound option"}`);
    lines.push(`Start image: ${model.requiresImage ? "required" : "optional"}`);
  }
  if (model.references) lines.push(`Images per run: up to ${model.references}`);
  return lines;
}

export function limitsTable(models) {
  const rows = models.map((m) => new Map(limits(m).map((line) => line.split(": "))));
  const labels = [...new Set(rows.flatMap((row) => [...row.keys()]))];
  const line = (cells) => `| ${cells.join(" | ")} |`;
  return [line(["Limit", ...models.map((m) => m.name)]), line(["---", ...models.map(() => "---")]), ...labels.map((label) => line([label, ...rows.map((row) => row.get(label) ?? "not offered")]))].join("\n");
}

/** 5 to 10 real prompts, the closest matches first. */
export function examplePrompts(registry, { model, useCase }) {
  const kind = modelBySlug(registry, model)?.kind ?? "video";
  const score = (p) => (p.useCase === useCase ? 4 : 0) + (p.model === model ? 2 : 0);
  const pool = registry.prompts.filter((p) => p.kind === kind);
  const ranked = [...pool].sort((a, b) => score(b) - score(a));
  const matched = ranked.filter((p) => score(p) > 0);
  return (matched.length >= 5 ? matched : ranked).slice(0, Math.max(5, Math.min(8, matched.length)));
}

function promptBlocks(registry, prompts) {
  return prompts
    .map((p, i) => {
      const settings = [modelBySlug(registry, p.model)?.name, p.aspect, p.audio === true ? "sound on" : p.audio === false ? "sound off" : ""].filter(Boolean).join(" · ");
      return `### ${i + 1}. ${p.title}\n\n> ${p.prompt}\n\nSettings on aivd.ai: ${settings}${p.note ? `. ${p.note}` : ""} ([source](${registry.site}${p.source}))`;
    })
    .join("\n\n");
}

/**
 * What the sign-up credits really pay for. Written here, never by the LLM,
 * which tends to promise a free try of models the gift cannot cover.
 */
export function freeCredits(registry, models) {
  const { google, email, validDays } = registry.gift;
  // Names only: the figures are in the tables, and saying them again repeats them.
  const verdicts = models.map((m) =>
    cheapest(m).credits <= google
      ? `The Google gift covers one ${m.name} run at its cheapest setting.`
      : `Even the cheapest ${m.name} run costs more than the free credits cover.`,
  );
  return `## What the free credits cover\n\nGoogle sign-up gives ${google} credits and email sign-up ${email}, valid ${validDays} days. ${verdicts.join(" ")}`;
}

/** "Seedance 2.0" when we only sell other Seedance versions. */
export function missingVersion(registry, keyword) {
  for (const model of modelsInKeyword(registry, keyword)) {
    const family = model.name.split(/[ .]/)[0];
    const version = keyword.toLowerCase().match(new RegExp(`\\b${family.toLowerCase()}[ -]?(?:image |video )?v?(\\d+\\.\\d+)`))?.[1];
    if (!version) continue;
    const offered = modelsInKeyword(registry, family).map((m) => m.name);
    if (!offered.some((name) => name.includes(version))) return `aivd.ai does not offer ${family} ${version}. The ${family} models here are ${offered.join(", ")}.`;
  }
  return null;
}

/** What the LLM is told. No figures: it repeats whatever it is given, and the tables carry them. */
function factSheet(registry, models) {
  return models
    .map((m) => {
      const traits = m.kind === "video" ? [m.sound ? "can generate sound" : "no sound option", m.requiresImage ? "needs a start image" : "start image optional"] : [m.references ? "accepts input images" : "text prompt only"];
      return `- ${m.name} (${m.kind}): ${traits.join("; ")}`;
    })
    .join("\n") + "\n- Paid use is by credits; one-off credit packs are sold. The page shows prices, clip lengths and resolutions in a table.";
}

/** Limits plus the cheapest run, straight from the registry. */
function modelTable(models) {
  const cheapestRow = `| Cheapest run | ${models.map((m) => `${cheapest(m).credits} credits (${spec(cheapest(m))}), ${cheapest(m).usd}`).join(" | ")} |`;
  return `## Models on aivd.ai at a glance\n\n${limitsTable(models)}\n${cheapestRow}`;
}

const RULES = `Rules (an automatic checker rejects the draft if one is broken):
- Write no figures at all: no prices, credit amounts, resolutions, clip lengths or image counts. Say "see the table" instead.
- Use only the facts listed above for sound and start images. If a fact is not listed, do not state it.
- Do not mention free credits, free trials, sign-up gifts or trying anything for free: the page has its own section about that, written from the price list.
- Say each point once. Never restate a sentence or a paragraph, including in the FAQ.
- Do not say what a start image, a prompt or an edit does to the credit cost.
- Do no arithmetic: no totals, multiplications or examples that add up credits.
- State no statistics, rankings, dates, benchmarks or user counts. State no other company's prices or limits.
- Do not claim aivd.ai is unlimited, uncensored or watermark-free.
- No links, no URLs, no HTML, no tables, no top-level # title.
- Write specifically about this exact topic with concrete, varied examples. No filler, no generic opening such as "In today's digital world".`;

export function articlePrompt(registry, item, models) {
  const angle = {
    policy: "This is a content-policy explainer. Explain in plain terms what AI video and image platforms generally allow and refuse, why, how a reader can check a platform's own policy, and what lawful creative alternatives exist. Nothing sexually explicit. Never suggest aivd.ai makes adult content. Do not state any specific company's rules as fact; tell the reader to read the official policy.",
    alternative: "The keyword names another company's product. Write an honest comparison and alternatives article: what a reader should compare, when that product may still be the better choice, and where aivd.ai fits. Do not invent anything about the other product.",
    guide: "Write a practical guide that answers what the searcher wants first, then goes into detail.",
  }[item.angle];
  const missing = missingVersion(registry, item.keyword);
  return `Write an English markdown article for the search "${item.keyword}" (intent: ${item.intent}). ${angle}${missing ? ` Important: ${missing} Say so in the first paragraph.` : ""}

Facts about aivd.ai (a multi-model AI video and image studio):
${factSheet(registry, models)}

Structure: one short paragraph that answers the search directly, then 4 to 6 "## " sections, then "## FAQ" with 3 or 4 "### " questions. Length: 1000 to 1300 words.
${RULES}`;
}

export function dataPrompt(registry, item) {
  const model = modelBySlug(registry, item.model);
  const other = item.other ? modelBySlug(registry, item.other) : null;
  const useCase = registry.useCases.find((u) => u.slug === item.useCase);
  const task = {
    price: "how to budget this kind of project with the model: which setting to draft with and which to finish with, and how takes add up",
    prompts: "how to write prompts for this kind of project on this model, with advice on subject, motion, camera and light that fits the job",
    "how-to": "a step by step method for making this kind of project with this model, including what to prepare",
    vs: `which of the two models suits which part of this kind of project, based only on the listed facts`,
  }[item.intent];
  return `You are writing the text around a data table on a page about "${item.keyword}". Cover ${task}.

Facts:
${factSheet(registry, other ? [model, other] : [model])}
Use case: ${useCase.name}.

Structure: one short introduction paragraph, then 2 "## " sections, then "## FAQ" with 3 "### " questions specific to ${useCase.name}. Length: 350 to 500 words. Do not repeat the price list; it is shown in a table on the page.
${RULES}`;
}

/** Strip anything the LLM was told not to add. */
export function cleanProse(text) {
  return String(text)
    .replace(/^```(markdown)?\s*|```\s*$/g, "")
    .replace(/^# .*\n/gm, "")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/<[^>]+>/g, "")
    .trim();
}

function splitProse(prose) {
  const faqAt = prose.search(/^## +(FAQ|Frequently).*$/im);
  const main = faqAt < 0 ? prose : prose.slice(0, faqAt).trim();
  const faq = faqAt < 0 ? "" : prose.slice(faqAt).replace(/^## +.*$/m, "## FAQ").trim();
  const first = main.search(/^## /m);
  return { intro: first < 0 ? main : main.slice(0, first).trim(), sections: first < 0 ? "" : main.slice(first).trim(), faq };
}

export function titleFor(registry, item) {
  const name = (slug) => modelBySlug(registry, slug).name;
  if (item.type === "data") {
    const job = titleCase(registry.useCases.find((u) => u.slug === item.useCase).name.toLowerCase());
    return {
      price: `${name(item.model)} for ${job}: Credit Cost by Setting (${year()})`,
      prompts: `${name(item.model)} ${job} Prompts With Real Settings`,
      "how-to": `${job}: How to Make It With ${name(item.model)}`,
      vs: item.other && `${name(item.model)} vs ${name(item.other)} for ${job}`,
    }[item.intent];
  }
  const keyword = titleCase(item.keyword);
  if (item.angle === "policy") return `${keyword}: What Platforms Actually Allow (${year()})`;
  if (item.angle === "alternative") return `${keyword}: Alternatives and an Honest Comparison (${year()})`;
  return item.suggestedTitle && !/A Practical Guide|tested|ranked|review|we tried/i.test(item.suggestedTitle) ? titleCase(item.suggestedTitle) : `${keyword}: A Practical Guide (${year()})`;
}

export function descriptionFor(registry, item) {
  if (item.type === "data") {
    const model = modelBySlug(registry, item.model);
    const other = item.other ? ` and ${modelBySlug(registry, item.other).name}` : "";
    const job = registry.useCases.find((u) => u.slug === item.useCase).name.toLowerCase();
    const lead = { price: "Credit cost table", prompts: "Example prompts and settings", "how-to": "Steps, limits and costs", vs: "Side-by-side costs and limits" }[item.intent];
    return `${lead} for ${job} with ${model.name}${other} on aivd.ai, from ${cheapest(model).credits} credits a run.`;
  }
  if (item.angle === "policy") return `What AI platforms allow for "${item.keyword}", how to check an official policy, and lawful alternatives.`;
  if (item.angle === "alternative") return `Looking into ${item.keyword}? What to compare, when to stay, and what aivd.ai offers instead.`;
  return `${titleCase(item.keyword)} explained: what to expect, how to do it, and what it costs on aivd.ai.`;
}

function related(registry, models, adult) {
  const links = models.slice(0, 3).map((m) => `- [${m.name} on aivd.ai](${registry.site}/models/${m.slug})`);
  links.push(`- [Pricing and credit packs](${registry.site}/pricing)`);
  if (adult) links.push(`- [aivd.ai terms of use](${registry.site}/terms)`, "- [Google Generative AI Prohibited Use Policy](https://policies.google.com/terms/generative-ai/use-policy)");
  return `## Check the details\n\n${links.join("\n")}`;
}

export function composeArticle(registry, item, prose, models) {
  const { intro, sections, faq } = splitProse(prose);
  const missing = missingVersion(registry, item.keyword);
  const answer = missing ? `**Short answer:** ${missing}` : "";
  const gift = item.adult ? "" : freeCredits(registry, models.slice(0, 3));
  return [`# ${titleFor(registry, item)}`, answer, intro, modelTable(models.slice(0, 3)), gift, sections, related(registry, models, item.adult), faq].filter(Boolean).join("\n\n");
}

/** The figures a data page states outside its tables, before the LLM says anything. */
export function shortAnswer(registry, item) {
  const model = modelBySlug(registry, item.model);
  const low = cheapest(model);
  return `**Short answer:** on aivd.ai one ${model.name} run starts at ${low.credits} credits (${spec(low)}), about ${low.usd}.`;
}

export function composeData(registry, item, prose) {
  const model = modelBySlug(registry, item.model);
  const other = item.other ? modelBySlug(registry, item.other) : null;
  const models = other ? [model, other] : [model];
  const { intro, sections, faq } = splitProse(prose);
  const answer = shortAnswer(registry, item);
  const data = [
    `## Credit cost table\n\n${models.map(priceTable).join("\n\n")}`,
    `## Limits on aivd.ai\n\n${limitsTable(models)}`,
  ];
  const prompts = `## Example prompts with their settings\n\nThese come from the aivd.ai prompt library; each lists the model and settings it was written for.\n\n${promptBlocks(registry, examplePrompts(registry, item))}`;
  const gift = freeCredits(registry, models);
  const blocks = item.intent === "prompts" ? [prompts, sections, ...data, gift] : [...data, gift, sections, prompts];
  return [`# ${titleFor(registry, item)}`, answer, intro, ...blocks, related(registry, models, false), faq].filter(Boolean).join("\n\n");
}

export function tagsFor(item, models) {
  const useCase = item.useCase ?? (["image-to-video", "text-to-video", "social-video", "business-video", "music-video"].includes(item.cluster) ? item.cluster : { faceless: "faceless-video", wedding: "wedding-video", "real-estate": "real-estate-video", education: "education-video", anime: "anime-video", "product-ads": "product-ads", ads: "product-ads", ugc: "ugc-ads" }[item.cluster]);
  return [...models.slice(0, 3).map((m) => `model:${m.slug}`), ...(useCase ? [`use-case:${useCase}`] : []), item.type === "data" ? item.intent : item.angle, item.cluster].filter(Boolean);
}
