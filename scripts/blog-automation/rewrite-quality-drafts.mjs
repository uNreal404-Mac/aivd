#!/usr/bin/env node
/**
 * Replace templated drafts with 12 distinct, useful articles.
 * Drops near-duplicates. Uses aivd-facts.json + model-clip-facts.json only for aivd numbers.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { wordCount, qaArticle } from "./lib/qa.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DRAFTS = path.join(__dirname, "drafts");
const facts = JSON.parse(fs.readFileSync(path.join(__dirname, "data/aivd-facts.json"), "utf8"));
const models = JSON.parse(fs.readFileSync(path.join(__dirname, "data/model-clip-facts.json"), "utf8"));

const google = facts.credits.googleSignupCredits;
const days = facts.credits.giftValidDays;
const packs = facts.creditPackages;
const packFloor = Math.min(...packs.map((p) => p.priceUsd));

function m(slug) {
  return models.find((row) => row.slug === slug);
}

function priceTable(slugs) {
  const lines = [
    "| Model | Cheapest clip | Credits | Approx. USD* | Sound | Lengths |",
    "| --- | --- | ---: | --- | --- | --- |",
  ];
  for (const slug of slugs) {
    const row = m(slug);
    if (!row) continue;
    lines.push(
      `| [${row.name}](https://aivd.ai/models/${row.slug}) | ${row.clipSeconds}s · ${row.clipRes} | ${row.clipCredits} | ${row.usdClip} | ${row.sound ? "yes" : "no"} | ${row.durations[0]}–${row.durations.at(-1)}s |`,
    );
  }
  lines.push("");
  lines.push(
    `\\*USD range uses aivd’s published credit-to-dollar band on sale; re-check [/pricing](https://aivd.ai/pricing). Google sign-up gift: **${google} credits / ${days} days**. Packs from **US$${packFloor}**.`,
  );
  return lines.join("\n");
}

function packsBlock() {
  return packs.map((p) => `- **${p.name}**: US$${p.priceUsd} → ${p.credits} credits`).join("\n");
}

function writeDraft({ slug, title, description, keyword, tags, body }) {
  const qa = qaArticle({
    title,
    description,
    bodyMarkdown: body,
    slug,
    existingSlugs: new Set(),
    facts,
  });
  const front = [
    "---",
    `slug: ${slug}`,
    `title: ${JSON.stringify(title)}`,
    `description: ${JSON.stringify(description)}`,
    `primaryKeyword: ${JSON.stringify(keyword)}`,
    `tags: ${JSON.stringify(tags)}`,
    "status: draft",
    "locale: en",
    `words: ${wordCount(body)}`,
    `qa: ${qa.ok ? "pass" : qa.errors.join(",")}`,
    "---",
    "",
    body.trim(),
    "",
  ].join("\n");
  const file = path.join(DRAFTS, `${slug}.md`);
  fs.writeFileSync(file, front);
  console.log(`${qa.ok ? "OK" : "FAIL"} ${slug} words=${wordCount(body)} ${qa.errors.join(",")}`);
  return qa.ok;
}

const articles = [];

articles.push({
  slug: "minimax-h3-prompt-guide",
  title: "MiniMax H3 Prompt Guide: Structures That Actually Stick (2026)",
  keyword: "minimax h3 prompt guide",
  tags: ["blog", "prompts", "minimax-h3"],
  description: `Copy-ready MiniMax H3 prompt patterns for text-to-video and start-frame clips on aivd.ai, plus how far ${google} Google sign-up credits go.`,
  body: `# MiniMax H3 Prompt Guide: Structures That Actually Stick (2026)

**Short answer:** MiniMax H3 responds best to prompts that name **subject + action + camera + ending frame** in one tight paragraph. On [aivd.ai](https://aivd.ai), open [/models/minimax-h3](https://aivd.ai/models/minimax-h3), start in [/text-to-video](https://aivd.ai/text-to-video) or [/image-to-video](https://aivd.ai/image-to-video), and spend the Google gift of **${google} credits (${days} days)** on short drafts before you buy a pack from **US$${packFloor}**.

## What H3 is good at (and what to avoid)

H3 is built for higher-resolution clips from text or a start frame. It rewards concrete nouns and verbs; it wastes credits on adjective stacks (“cinematic, epic, masterpiece, 8k, unreal engine”). Prefer one lighting cue and one camera move.

| Do | Don’t |
| --- | --- |
| “A red scooter turns left at a rainy Tokyo intersection, camera tracks from behind, ends on a neon shop sign” | “Beautiful cinematic Tokyo vibes, ultra detailed, masterpiece” |
| Lock the wardrobe color in the first sentence | Introduce three new characters mid-prompt |
| One shot intent per take | Ask for a full commercial storyboard in one render |

## Prompt skeleton (reuse this)

\`\`\`
[SUBJECT + AGE/LOOK], [WARDROBE], [LOCATION + TIME OF DAY].
[PRIMARY ACTION in present tense].
Camera: [move] from [start framing] to [end framing].
Lighting: [one source]. Mood: [one word]. No text overlays.
\`\`\`

### 12 copy-ready H3 prompts

1. **Product turntable** — “A matte-black wireless earbud case on a white seamless table. It rotates 180 degrees. Camera locked mid-shot. Soft overhead studio light. Clean, clinical mood.”
2. **Street food** — “A cook flips noodles in a steel wok at a night market stall. Oil sparks rise. Handheld camera pushes in from waist height to close-up of the wok. Warm sodium street light.”
3. **Architecture** — “Glass office tower at golden hour. Camera cranes upward along the façade, ending on the sky reflection. Crisp shadows. Quiet, corporate mood.”
4. **Portrait walk** — “Woman in a teal coat walks toward camera on a windy pier. Hair moves across her face. Steadicam retreats to keep medium shot. Overcast daylight.”
5. **Car insert** — “Dashboard POV at night: city lights streak past rain-dotted windshield. Slow push toward the speedometer. Cool blue dashboard glow.”
6. **Pet** — “Orange tabby leaps onto a sunlit windowsill, then sits and looks outside. Camera locked low. Soft afternoon side light.”
7. **Sports** — “Basketball player drives to the rim from the three-point line. Camera tracks laterally. Gym fluorescents. Ends at the layup release.”
8. **Nature** — “Fog lifts over a pine ridge at dawn. Slow aerial drift forward. Cool teal shadows, warm rim on the peaks.”
9. **Kitchen** — “Chef pours melted chocolate over a layered cake. Macro close-up. Warm practicals. Ends when the chocolate covers the top edge.”
10. **UX metaphor** — “Floating UI cards rearrange into a clean grid above a desk. Camera orbits 45 degrees. Soft gradient backdrop. Minimal, tech mood.”
11. **Start-frame lock** — Upload a still of your product, then: “Keep the exact product shape and logo. Camera slowly dollies left as soft light sweeps across the surface.”
12. **Before/after desk** — “Cluttered desk becomes organized in one continuous wipe from left to right. Locked wide shot. Daylight from a side window.”

## Settings that save credits

${(() => {
  const h = m("minimax-h3");
  if (!h) return "Open the MiniMax H3 model page for live credit costs.";
  return `On aivd today, H3’s cheapest listed clip is about **${h.clipSeconds}s · ${h.clipRes} for ${h.clipCredits} credits** (${h.usdClip}). Lengths: ${h.durations[0]}–${h.durations.at(-1)}s. Resolutions: ${h.resolutions.join(", ")}.`;
})()}

Workflow:

1. Draft at the shortest length that still shows the action.
2. Change **one** variable per retry (prompt, start image, or duration).
3. Only then raise resolution.

## Budget with aivd facts

${packsBlock()}

Google sign-up: **${google} credits / ${days} days**. That is enough for a few short H3 experiments if you stay on cheap presets—not a full campaign.

## FAQ

### Does MiniMax publish an official prompt bible?
Use MiniMax’s own docs when available, then adapt the skeleton above. Treat third-party “1000 prompts” lists as unverified.

### Should I put camera terms in English or Chinese?
On aivd’s English UI, English camera terms work well. Keep them short.

### Where do I generate?
[/text-to-video](https://aivd.ai/text-to-video) or [/image-to-video](https://aivd.ai/image-to-video) with MiniMax H3 selected; model page: [/models/minimax-h3](https://aivd.ai/models/minimax-h3).

## Related pages

- [MiniMax H3 model](https://aivd.ai/models/minimax-h3)
- [Pricing](https://aivd.ai/pricing)
- [All models](https://aivd.ai/models)
`,
});

articles.push({
  slug: "grok-imagine-free",
  title: "Grok Imagine Free: What You Actually Get on aivd (2026)",
  keyword: "grok imagine free",
  tags: ["blog", "pricing", "grok-imagine"],
  description: `Honest free-path explainer for Grok Imagine: aivd’s ${google} Google credits for ${days} days, Grok clip costs, and when to buy a US$${packFloor} pack.`,
  body: `# Grok Imagine Free: What You Actually Get on aivd (2026)

**Short answer:** xAI’s Grok Imagine is not an unlimited free public API. On [aivd.ai](https://aivd.ai) you can try it with the **Google sign-up gift of ${google} credits (${days} days)**. After that, credit packs start at **US$${packFloor}**. Open [/models/grok-imagine](https://aivd.ai/models/grok-imagine).

## Free vs “feels free”

| Path | What you get | Limit |
| --- | --- | --- |
| aivd Google sign-up | ${google} credits | Expires in ${days} days |
| aivd email/magic link | Smaller gift (see pricing config) | Same expiry rules |
| Trial Pack | ${packs[0].credits} credits for US$${packs[0].priceUsd} | Paid |
| X Premium / other vendors | Whatever that vendor publishes | Read their terms; do not assume aivd mirrors them |

Always verify competitor free tiers on that competitor’s official site the day you compare.

## What one Grok clip costs on aivd

${(() => {
  const g = m("grok-imagine");
  const g15 = m("grok-imagine-1-5");
  return [
    g
      ? `**Grok Imagine** cheapest clip: **${g.clipSeconds}s · ${g.clipRes} · ${g.clipCredits} credits** (${g.usdClip}). Sound: ${g.sound ? "yes" : "no"}. Lengths ${g.durations[0]}–${g.durations.at(-1)}s.`
      : "",
    g15
      ? `**Grok Imagine 1.5** cheapest clip: **${g15.clipSeconds}s · ${g15.clipRes} · ${g15.clipCredits} credits** (${g15.usdClip}).`
      : "",
  ]
    .filter(Boolean)
    .join("\n\n");
})()}

With **${google} free credits**, you can usually afford a small number of short Grok takes—not dozens of max-length renders. Plan takes before you click generate.

## Practical free-credit plan (30 minutes)

1. Sign in with Google on aivd.ai.
2. Open [/image-to-video](https://aivd.ai/image-to-video) if you have a still; otherwise [/text-to-video](https://aivd.ai/text-to-video).
3. Select Grok Imagine; pick the **shortest** duration that shows motion.
4. Write a one-sentence prompt (subject + action + camera).
5. Generate once. Note credits spent.
6. Change only the prompt’s action verb for take two.
7. Stop when remaining credits < one cheap clip; buy Trial Pack only if the look is already useful.

## When free is the wrong tool

- Client deadline this week and you already know the model works → buy a pack.
- You need native synced audio → check models marked sound=yes (Veo 3.1, Seedance 2.5, etc.) instead of assuming Grok adds audio.
- You need reference-character lock across many shots → look at Kling 4.0 reference workflows.

## Pack ladder

${packsBlock()}

## FAQ

### Is Grok Imagine free on X?
That is an xAI / X product decision and changes over time. This article only commits to aivd’s published credits.

### Does aivd gift refresh monthly?
The Google gift is a **sign-up** grant with a **${days}-day** expiry, not a monthly allowance.

### Where is the generator?
[/text-to-video](https://aivd.ai/text-to-video) · [/models/grok-imagine](https://aivd.ai/models/grok-imagine) · [/pricing](https://aivd.ai/pricing)
`,
});

articles.push({
  slug: "cheapest-ai-video-generator",
  title: "Cheapest AI Video Generator: Ranked by Credits per Clip on aivd (2026)",
  keyword: "cheapest ai video generator",
  tags: ["blog", "pricing", "comparison"],
  description: `Side-by-side cheapest-clip table for live aivd models, plus how ${google} free credits and US$${packFloor} packs change the math.`,
  body: `# Cheapest AI Video Generator: Ranked by Credits per Clip on aivd (2026)

**Short answer:** “Cheapest” only means something when you fix **duration, resolution, and whether you need sound**. Below is aivd’s live cheapest-clip ranking from the same config the generate button uses—not a scraped affiliate list.

## Cheapest clip table (live aivd models)

${priceTable(models.sort((a, b) => a.clipCredits - b.clipCredits).map((r) => r.slug))}

## How to read the table

- **Cheapest clip** is the lowest-credit option that model offers, not the best-looking one.
- **Per-second** matters when your brief needs 10–15s. A model that is cheap at 3s can be expensive at 15s.
- **Sound** is a hard filter for talking-head or music-led ads.

## Three briefs, three picks

### 1) Social teaser, silent, under 5 seconds
Sort by clip credits among short, silent-capable models. Generate two takes with the Google gift before paying.

### 2) Product demo with synced audio
Filter to sound=yes (for example Veo 3.1, Seedance 2.5, PixVerse V6, MAGI-2). Compare credits at the **same** duration.

### 3) Character consistency across shots
Price is secondary to reference-image support—open Kling 4.0 and read the model page before optimizing credits.

## Free credits vs packs

${packsBlock()}

Google gift: **${google} credits / ${days} days**. Use it to measure credits-per-usable-take, then buy the smallest pack that covers your next ten keeps.

## Method notes (no invented industry averages)

- Figures come from aivd’s studio/KIE credit estimators.
- USD bands use aivd’s published credit price range.
- Competitor “$X/month unlimited” plans are not converted here; open their pricing pages if you need that comparison.

## FAQ

### Why isn’t the absolute cheapest model always the winner?
Failed takes count. A slightly pricier model that lands on take two can beat a cheap model that needs eight retries.

### Where do I generate?
[/text-to-video](https://aivd.ai/text-to-video) · full list [/models](https://aivd.ai/models) · [/pricing](https://aivd.ai/pricing) · cost tool [/pricing/ai-video-cost-per-second](https://aivd.ai/pricing/ai-video-cost-per-second)
`,
});

articles.push({
  slug: "seedance-2-5-prompts",
  title: "Seedance 2.5 Prompts: Shot Recipes for Ads, Portraits, and Motion (2026)",
  keyword: "seedance 2.5 prompts",
  tags: ["blog", "prompts", "seedance"],
  description: `Practical Seedance 2.5 prompt recipes with camera language, plus aivd credit context (${google} Google credits; packs from US$${packFloor}).`,
  body: `# Seedance 2.5 Prompts: Shot Recipes for Ads, Portraits, and Motion (2026)

**Short answer:** Seedance 2.5 likes **clear staging + one camera move + audio-aware descriptions** when you need synced sound. Generate on aivd via [/models/seedance-2-5](https://aivd.ai/models/seedance-2-5). Free path: **${google} Google credits / ${days} days**.

## Seedance 2.5 vs Flash (when to switch)

| | Seedance 2.5 | Seedance 2.5 Flash |
| --- | --- | --- |
| Goal | Higher polish, synced sound | Faster / cheaper 720p experiments |
| Use first? | Final hero takes | Prompt iteration |
| Model page | [/models/seedance-2-5](https://aivd.ai/models/seedance-2-5) | [/models/seedance-2-5-flash](https://aivd.ai/models/seedance-2-5-flash) |

${(() => {
  const s = m("seedance-2-5");
  const f = m("seedance-2-5-flash");
  return [
    s ? `2.5 cheapest clip: **${s.clipSeconds}s · ${s.clipRes} · ${s.clipCredits} credits** (${s.usdClip}), sound=${s.sound}.` : "",
    f ? `Flash cheapest clip: **${f.clipSeconds}s · ${f.clipRes} · ${f.clipCredits} credits** (${f.usdClip}), sound=${f.sound}.` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
})()}

## Prompt recipes

### A. Product hero (sound on)
“Matte ceramic bottle centered on slate. Slow orbit clockwise. Soft top light. Quiet room tone, faint glass clink when the bottle settles. No voiceover.”

### B. Fashion walk
“Model in a charcoal trench coat walks toward camera down a concrete corridor. Steadicam retreats. Cool overhead fluorescents. Heel footsteps only.”

### C. Food pour
“Macro of espresso pouring into a clear glass with ice. Locked tripod. Warm café light. Ambience: soft café murmur, pour sound emphasized.”

### D. App UI motion
“Phone screen shows a budgeting app; cards slide into place. Camera locked. Soft gradient backdrop. Soft UI whooshes, no music bed.”

### E. Landscape establishing
“Coastal cliff at blue hour. Slow drone push inland. Wind roar, distant surf. No people.”

### F. Start-image lock
Upload the still, then: “Preserve face identity and wardrobe. Gentle push-in. Keep background bokeh. Soft room tone.”

## Iteration loop that burns fewer credits

1. Draft on **Flash** with a 5–8s clip.
2. Promote only the winning prompt to **2.5**.
3. Raise resolution last.
4. Log credits per keep so the Google gift teaches your real cost-per-usable-take.

## Packs

${packsBlock()}

## FAQ

### Do Seedance 2.0 prompts still work?
Often yes for structure, but 2.5’s sound and quality targets differ—re-test hero prompts instead of assuming identical looks.

### Official prompt docs?
Prefer ByteDance / Seedance official materials when present; treat random PDF packs as unverified.

### Generator links
[/text-to-video](https://aivd.ai/text-to-video) · [/image-to-video](https://aivd.ai/image-to-video) · [/pricing](https://aivd.ai/pricing)
`,
});

articles.push({
  slug: "seedance-2-0-price",
  title: "Seedance 2.0 Price vs Seedance 2.5 on aivd (2026)",
  keyword: "seedance 2.0 price",
  tags: ["blog", "pricing", "seedance"],
  description: `What Seedance generations cost on aivd today, how 2.5 compares, and how ${google} free credits map to real clip counts.`,
  body: `# Seedance 2.0 Price vs Seedance 2.5 on aivd (2026)

**Short answer:** Price pages that quote “Seedance 2.0” without a duration and resolution are incomplete. On aivd, check the live Seedance 2.5 / Flash pages for current credit costs, then convert with packs from **US$${packFloor}**. Google gift: **${google} credits / ${days} days**.

## Live Seedance pricing on aivd

${priceTable(["seedance-2-5", "seedance-2-5-flash", "seedance-1-5-pro"].filter((s) => m(s)))}

If an older “2.0” SKU is no longer offered in the generator, treat third-party 2.0 price blogs as historical. The generate button is the source of truth.

## Worked examples

Assume you need **10 usable clips**:

1. Estimate credits for one keep at your target preset (from the model page).
2. Multiply by 10, then add a **30–50% retry buffer**.
3. Subtract the Google gift if you still have it.
4. Pick the smallest pack that covers the remainder:

${packsBlock()}

## 2.0 vs 2.5 decision

| Need | Lean toward |
| --- | --- |
| Synced sound + polish | Seedance 2.5 |
| Fast prompt exploration | Seedance 2.5 Flash |
| Older tutorials mentioning 2.0 only | Re-run on 2.5; don’t trust outdated $/clip posts |

## Related pricing pages on aivd

- [/models/seedance-2-5/pricing](https://aivd.ai/models/seedance-2-5/pricing) (when available)
- [/pricing/ai-video-cost-per-second](https://aivd.ai/pricing/ai-video-cost-per-second)
- [/pricing](https://aivd.ai/pricing)

## FAQ

### Why do Google results disagree on Seedance price?
They mix vendors, currencies, and outdated SKUs. Anchor on aivd’s model page the day you buy.

### Is there a free Seedance tier on aivd?
Only via the shared Google gift credits—not an unlimited Seedance-specific free plan.
`,
});

articles.push({
  slug: "sora-2-alternative",
  title: "Sora 2 Alternative: Practical Options After the Waitlist Era (2026)",
  keyword: "sora 2 alternative",
  tags: ["blog", "alternatives", "sora"],
  description: `Concrete Sora 2 alternatives on aivd with credit costs, sound support, and a migration checklist—plus ${google} free credits to test.`,
  body: `# Sora 2 Alternative: Practical Options After the Waitlist Era (2026)

**Short answer:** If you searched “sora 2 free” or “sora 2 alternative,” you probably need a **live** text/image-to-video model with clear per-clip pricing. On aivd, start with Veo 3.1, Seedance 2.5, Kling 4.0, or Wan—using **${google} Google credits (${days} days)** before packs from **US$${packFloor}**.

## Replacement matrix

${priceTable(["veo-3-1", "seedance-2-5", "kling-4-0", "wan-2-6", "wan-3-0", "pixverse-v6", "grok-imagine"].filter((s) => m(s)))}

## Pick by job

- **Cinematic short with sound** → Veo 3.1 or Seedance 2.5
- **Reference characters** → Kling 4.0
- **Budget silent drafts** → Grok Imagine or Flash variants
- **Longer clips** → check MAGI-2 / Wan length ceilings on their pages

## Migration checklist from Sora-style workflows

1. Export your best Sora prompts; strip brand-specific camera macros that no longer apply.
2. Rebuild with subject/action/camera skeleton.
3. Match duration to the new model’s cheap preset.
4. Run two takes on aivd with free credits.
5. Only then buy a pack.

## “Sora 2 free” reality check

There is no honest infinite free Sora-class generator. Free usually means a capped trial. aivd’s concrete free path is the Google gift above—not a Sora clone unlimited tier.

## FAQ

### Does aivd host OpenAI Sora?
Check [/models](https://aivd.ai/models) for the live lineup; availability changes. This article focuses on working alternatives.

### Commercial use?
Read [aivd terms](https://aivd.ai/terms) and the upstream model policy for your chosen model.
`,
});

articles.push({
  slug: "veo-3-price",
  title: "Veo 3 Price in 2026: What Veo 3.1 Costs per Clip on aivd",
  keyword: "veo 3 price",
  tags: ["blog", "pricing", "veo"],
  description: `Veo 3 vs 3.1 pricing clarity: live aivd Veo 3.1 clip costs, free credits, and pack math from US$${packFloor}.`,
  body: `# Veo 3 Price in 2026: What Veo 3.1 Costs per Clip on aivd

**Short answer:** Search traffic still says “veo 3 price,” but production on aivd is **Veo 3.1**. Price it by duration × resolution on [/models/veo-3-1](https://aivd.ai/models/veo-3-1). Google gift: **${google} credits / ${days} days**. Packs from **US$${packFloor}**.

## Live Veo 3.1 numbers

${(() => {
  const v = m("veo-3-1");
  if (!v) return "Open the Veo 3.1 model page for current credits.";
  return `Cheapest clip: **${v.clipSeconds}s · ${v.clipRes} · ${v.clipCredits} credits** (${v.usdClip}). Sound: ${v.sound ? "yes" : "no"}. Lengths ${v.durations[0]}–${v.durations.at(-1)}s. Resolutions: ${v.resolutions.join(", ")}.`;
})()}

Dedicated pricing narrative: [/models/veo-3-1/pricing](https://aivd.ai/models/veo-3-1/pricing).

## Veo 3 vs 3.1

| Topic | Guidance |
| --- | --- |
| Naming in ads/blogs | Many posts still say Veo 3 |
| What aivd sells | Veo 3.1 |
| Sound | Prefer 3.1 when you need synced audio |
| Cost comparisons | Match duration + resolution or the table is meaningless |

## Budget worksheet

1. Target length: ___ s  
2. Credits on model page for that preset: ___  
3. Planned usable takes: ___  
4. Retry buffer (×1.4 recommended): ___  
5. Minus Google gift remaining: ___  
6. Pack to buy:  

${packsBlock()}

## When Veo is worth the premium

- Dialogue or foley-heavy shorts
- Google-quality motion expectations from clients
- You already validated the prompt on a cheaper model

## FAQ

### Is Google’s consumer Veo free tier the same as aivd?
No. Different product surfaces. Only aivd’s credit meter applies here.

### Cost per second page
[/pricing/ai-video-cost-per-second](https://aivd.ai/pricing/ai-video-cost-per-second)
`,
});

articles.push({
  slug: "grok-imagine-prompt",
  title: "Grok Imagine Prompt Examples: Short, Spoken, and Specific (2026)",
  keyword: "grok imagine prompt",
  tags: ["blog", "prompts", "grok-imagine"],
  description: `Twenty short Grok Imagine prompts that favor plain language, with aivd settings tips and ${google}-credit budgeting.`,
  body: `# Grok Imagine Prompt Examples: Short, Spoken, and Specific (2026)

**Short answer:** Grok Imagine prefers **short, spoken prompts**—almost like directing a friend—over novel-length paragraphs. Try them on [/models/grok-imagine](https://aivd.ai/models/grok-imagine) with aivd’s **${google} Google credits**.

## Prompt style that works

- One subject, one action, one place.
- Casual verbs: “walks,” “spins,” “pours,” “looks back.”
- Skip “masterpiece / 8k / unreal engine.”
- Mention camera only if it changes the shot.

## 20 prompts

1. “A skateboarder ollies over a hydrant on a sunny sidewalk, camera follows low.”
2. “Close-up of hands shaping sourdough on a floured table.”
3. “Neon umbrella in heavy rain at a crosswalk, slow motion.”
4. “Cat knocks a pen off a desk and stares at the camera.”
5. “Train windows blur past at dusk, reflections of a passenger.”
6. “Barista draws a heart in latte foam, top-down.”
7. “Kids chase bubbles in a park, handheld, joyful.”
8. “Drone lifts off a rooftop garden into the skyline.”
9. “Mechanic spins a tire onto a hub, garage lighting.”
10. “Ballerina practices a turn at a studio barre.”
11. “Street musician’s violin bow in slow motion.”
12. “Sushi chef slices a roll, sharp knife glints.”
13. “Vintage car door closes, chrome detail, golden hour.”
14. “Hiker reaches a summit marker and turns to the view.”
15. “Ink drops into clear water, macro.”
16. “Basketball swishes through a net, bottom-up angle.”
17. “Bookstore aisle, someone pulls a red book, dust motes.”
18. “Wave crashes on black rocks, mist rises.”
19. “Robot arm picks a strawberry in a greenhouse.”
20. “Night bus interior, passengers sway, city lights outside.”

## Settings

${(() => {
  const g = m("grok-imagine");
  return g
    ? `Cheapest clip about **${g.clipSeconds}s · ${g.clipRes} · ${g.clipCredits} credits** (${g.usdClip}). Sound=${g.sound}. Start short; Grok’s value is fast iteration.`
    : "";
})()}

## Pairing with image-to-video

Upload a face or product still, then add one motion sentence only. Fighting the still with a contradictory prompt wastes the Google gift.

## FAQ

### Grok Imagine prompts vs Grok Imagine 1.5
Re-test; 1.5 may differ on length and look. Model pages: [/models/grok-imagine](https://aivd.ai/models/grok-imagine), [/models/grok-imagine-1-5](https://aivd.ai/models/grok-imagine-1-5).

### Packs after free credits
${packsBlock()}
`,
});

articles.push({
  slug: "hailuo-ai-free",
  title: "Hailuo AI Free vs aivd Free Credits: A Straight Comparison (2026)",
  keyword: "hailuo ai free",
  tags: ["blog", "alternatives", "pricing"],
  description: `How to compare Hailuo free tiers with aivd’s ${google} Google credits without trusting vague “unlimited” claims.`,
  body: `# Hailuo AI Free vs aivd Free Credits: A Straight Comparison (2026)

**Short answer:** Compare **documented allowances**, not slogans. On aivd you get **${google} credits for ${days} days** with Google sign-up, then packs from **US$${packFloor}**. For Hailuo, open Hailuo’s official pricing/help the day you compare—this article does not invent their quota.

## Comparison worksheet (fill with official numbers)

| Question | Hailuo (official page) | aivd |
| --- | --- | --- |
| Free credits / minutes | ___ | ${google} credits |
| Expiry | ___ | ${days} days |
| Watermark on free? | ___ | Check output / terms |
| Commercial use on free? | ___ | See [terms](https://aivd.ai/terms) |
| Cheapest paid step | ___ | US$${packFloor} Trial Pack (${packs[0].credits} credits) |

## What to do on aivd instead of chasing “free forever”

1. Burn the Google gift on the model you actually need ([/models](https://aivd.ai/models)).
2. Measure credits per usable take.
3. Buy the smallest pack that covers the next batch.

${packsBlock()}

## Related aivd alternative pages

If you already land on Hailuo alternative content on aivd, prefer updating that page’s free/price sections over inventing new claims. Generator: [/text-to-video](https://aivd.ai/text-to-video).

## Policy note

Neither “uncensored” ads nor free tiers override platform rules. Read official policies; skip illegal or non-consensual requests entirely.

## FAQ

### Can I transfer Hailuo credits to aivd?
No. Separate accounts and meters.

### Where is aivd pricing?
[/pricing](https://aivd.ai/pricing)
`,
});

articles.push({
  slug: "pixverse-ai-price",
  title: "PixVerse AI Price: Per-Clip Credits on aivd (2026)",
  keyword: "pixverse ai price",
  tags: ["blog", "pricing", "pixverse"],
  description: `PixVerse V6 clip costs on aivd with worked pack examples, free credits, and sound/length notes.`,
  body: `# PixVerse AI Price: Per-Clip Credits on aivd (2026)

**Short answer:** Price PixVerse by **seconds × resolution × sound**, not by monthly rumor posts. On aivd see [/models/pixverse-v6](https://aivd.ai/models/pixverse-v6). Google gift **${google} / ${days} days**; packs from **US$${packFloor}**.

## Live PixVerse V6 snapshot

${(() => {
  const p = m("pixverse-v6");
  if (!p) return "Open the PixVerse V6 page for live credits.";
  return `Cheapest clip: **${p.clipSeconds}s · ${p.clipRes} · ${p.clipCredits} credits** (${p.usdClip}). Sound: ${p.sound ? "optional/yes" : "no"}. Lengths ${p.durations[0]}–${p.durations.at(-1)}s. Resolutions: ${p.resolutions.join(", ")}.`;
})()}

## Example budgets

| Plan | Math |
| --- | --- |
| Try with free credits | ${google} credits ÷ your chosen clip cost = max attempts before pack |
| Light batch (20 keeps) | 20 × clip credits × 1.4 retry factor |
| Weekly client work | Prefer Standard/Pro packs for better credits per dollar |

${packsBlock()}

## PixVerse vs nearby options

${priceTable(["pixverse-v6", "seedance-2-5-flash", "grok-imagine", "wan-2-6"].filter((s) => m(s)))}

## FAQ

### Why do blogs quote different PixVerse prices?
Different resellers and outdated plans. Trust the aivd generate estimate.

### Pricing page
[/models/pixverse-v6/pricing](https://aivd.ai/models/pixverse-v6/pricing) when listed · [/pricing](https://aivd.ai/pricing)
`,
});

articles.push({
  slug: "wan-2-2-prompt-guide",
  title: "Wan Prompt Guide: From Wan 2.2 Searches to Wan 2.6 / 3.0 on aivd (2026)",
  keyword: "wan 2.2 prompt guide",
  tags: ["blog", "prompts", "wan"],
  description: `Prompt patterns that carry from Wan 2.2 articles to live Wan 2.6/3.0 on aivd, with credit-aware workflow tips.`,
  body: `# Wan Prompt Guide: From Wan 2.2 Searches to Wan 2.6 / 3.0 on aivd (2026)

**Short answer:** Google still surfaces “wan 2.2 prompt guide,” but on aivd you will likely generate with **Wan 2.6** or **Wan 3.0**. Keep the old prompt structure; update length/resolution to the live model pages. Free credits: **${google} / ${days} days**.

## Live Wan options

${priceTable(["wan-2-6", "wan-3-0"].filter((s) => m(s)))}

## Prompt pattern (works across Wan versions)

\`\`\`
Subject (specific). Action (one verb phrase). Environment.
Camera move + framing. Lighting. Optional: sound notes if the model supports audio.
\`\`\`

### Examples

1. “Courier on an e-bike weaves through evening traffic in Seoul. Camera tracks from a side car mount. Neon reflections on wet asphalt. City ambience.”
2. “Origami crane unfolds on a black desk. Macro, locked camera. Soft side light.”
3. “Soccer player takes a penalty kick. Behind-the-goal camera. Stadium lights. Crowd murmur.”
4. “Ceramic glaze cracks as a mug cools. Extreme close-up. Workshop ambience.”
5. “Paper lanterns release over a river at night. Slow upward tilt. Warm practicals.”

## Porting a Wan 2.2 prompt library

1. Delete quality spam tokens.
2. Keep subject/action/camera.
3. Set duration to a cheap live preset.
4. Test once on Wan 2.6, once on Wan 3.0 if available; keep the cheaper usable one.

## FAQ

### Is Wan 2.2 still sold on aivd?
Check [/models](https://aivd.ai/models). If absent, use 2.6/3.0 and stop anchoring tutorials to retired SKUs.

### Packs
${packsBlock()}
`,
});

articles.push({
  slug: "minimax-h3-pricing",
  title: "MiniMax H3 Pricing: Credits, Packs, and Free Allowance on aivd (2026)",
  keyword: "minimax h3 pricing",
  tags: ["blog", "pricing", "minimax-h3"],
  description: `MiniMax H3 credit costs on aivd with pack ladder from US$${packFloor} and ${google} Google sign-up credits.`,
  body: `# MiniMax H3 Pricing: Credits, Packs, and Free Allowance on aivd (2026)

**Short answer:** H3 is priced **per generation preset**, not as a flat monthly “H3 plan” on aivd. Read [/models/minimax-h3](https://aivd.ai/models/minimax-h3), use **${google} Google credits** to sample, then buy packs from **US$${packFloor}**.

## Live H3 clip cost

${(() => {
  const h = m("minimax-h3");
  if (!h) return "See model page.";
  return `Cheapest listed clip: **${h.clipSeconds}s · ${h.clipRes} · ${h.clipCredits} credits** (${h.usdClip}). Lengths ${h.durations[0]}–${h.durations.at(-1)}s. Resolutions: ${h.resolutions.join(", ")}.`;
})()}

## Pack ladder

${packsBlock()}

## Cost control tips

- Draft short; upscale length after the motion works.
- Prefer image-to-video when you already have framing.
- Track failed takes—your real KPI is credits per **accepted** clip.

## FAQ

### Official MiniMax list price vs aivd
Different channels. aivd’s meter is authoritative for aivd invoices.

### Generator
[/text-to-video](https://aivd.ai/text-to-video) · [/pricing](https://aivd.ai/pricing)
`,
});

// Wipe old numbered drafts, write new set
for (const file of fs.readdirSync(DRAFTS)) {
  if (file.endsWith(".md") || file === "manifest.json") fs.unlinkSync(path.join(DRAFTS, file));
}

const manifest = [];
let ok = 0;
for (const article of articles) {
  const passed = writeDraft(article);
  if (passed) ok += 1;
  manifest.push({ slug: article.slug, title: article.title, keyword: article.keyword });
}
fs.writeFileSync(path.join(DRAFTS, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Wrote ${articles.length} drafts (${ok} QA pass)`);
