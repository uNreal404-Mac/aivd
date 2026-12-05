#!/usr/bin/env node
/**
 * Build aivd-facts.json from the LIVE model registry the generator uses.
 * Prefer landing-live.json (from model-landing LANDING_MODELS where live=true)
 * plus model-clip-facts.json (studio/KIE credit estimators). Never treat
 * model-seo.ts alone or "soon" models (e.g. sora-2, seedance-1-5-pro) as live.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const PRICING = path.join(ROOT, "apps/video/src/config/pricing-user.ts");
const LANDING_LIVE = path.join(__dirname, "data/landing-live.json");
const CLIP_FACTS = path.join(__dirname, "data/model-clip-facts.json");
const OUT = path.join(__dirname, "data/aivd-facts.json");

function read(p) {
  return fs.readFileSync(p, "utf8");
}

function numAfter(src, re) {
  const m = src.match(re);
  return m ? Number(m[1]) : null;
}

function extractPacks(src) {
  const packs = [];
  const block = src.match(/export const CREDIT_PACKAGES[\s\S]*?=\s*\[([\s\S]*?)\];/);
  if (!block) return packs;
  for (const chunk of block[1].split(/\{\s*\n/).slice(1)) {
    const name = chunk.match(/name:\s*"([^"]+)"/)?.[1];
    const priceUsd = chunk.match(/priceUsd:\s*([0-9.]+)/)?.[1];
    const credits = chunk.match(/credits:\s*([0-9]+)/)?.[1];
    const enabled = !/enabled:\s*false/.test(chunk.split("}")[0] ?? "");
    if (name && priceUsd && credits && enabled) {
      packs.push({ name, priceUsd: Number(priceUsd), credits: Number(credits) });
    }
  }
  return packs;
}

function extractSubscriptions(src) {
  const subs = [];
  const block = src.match(/export const SUBSCRIPTION_PRODUCTS[\s\S]*?=\s*\[([\s\S]*?)\];/);
  if (!block) return subs;
  for (const chunk of block[1].split(/\{\s*\n/).slice(1)) {
    const name = chunk.match(/name:\s*"([^"]+)"/)?.[1];
    const priceUsd = chunk.match(/priceUsd:\s*([0-9.]+)/)?.[1];
    const credits = chunk.match(/credits:\s*([0-9]+)/)?.[1];
    const period = chunk.match(/period:\s*"([^"]+)"/)?.[1];
    const enabled = !/enabled:\s*false/.test(chunk.split("}")[0] ?? "");
    if (name && priceUsd && credits && period && enabled) {
      subs.push({ name, priceUsd: Number(priceUsd), credits: Number(credits), period });
    }
  }
  return subs;
}

if (!fs.existsSync(LANDING_LIVE)) {
  console.error(
    "Missing data/landing-live.json. From apps/video run:\n" +
      '  pnpm exec tsx -e \'import { LANDING_MODELS } from "./src/lib/model-landing.ts"; import fs from "fs";\n' +
      "  const live = LANDING_MODELS.filter(m => m.live).map(m => ({slug:m.slug,name:m.name,kind:m.kind}));\n" +
      '  fs.writeFileSync("../../scripts/blog-automation/data/landing-live.json", JSON.stringify({live},null,2));\'',
  );
  process.exit(1);
}

const pricing = read(PRICING);
const landing = JSON.parse(read(LANDING_LIVE));
const live = landing.live || [];
const liveSlugs = live.map((m) => m.slug);
const clipFacts = fs.existsSync(CLIP_FACTS) ? JSON.parse(read(CLIP_FACTS)) : [];
const liveClipBySlug = new Map(clipFacts.map((c) => [c.slug, c]));

// Only clip prices for models that are live in landing.
const videoPricing = live
  .filter((m) => m.kind === "video")
  .map((m) => {
    const clip = liveClipBySlug.get(m.slug);
    return {
      slug: m.slug,
      name: m.name,
      ...(clip
        ? {
            clipCredits: clip.clipCredits,
            clipSeconds: clip.clipSeconds,
            clipRes: clip.clipRes,
            perSecCredits: clip.perSecCredits,
            usdClip: clip.usdClip,
            sound: clip.sound,
            durations: clip.durations,
            resolutions: clip.resolutions,
          }
        : { note: "live but no credit estimate in clip facts — do not invent prices" }),
    };
  });

const notLive = (landing.all || []).filter((m) => !m.live).map((m) => ({
  slug: m.slug,
  name: m.name,
  state: m.state,
}));

const facts = {
  generatedAt: new Date().toISOString(),
  sourceFiles: [
    "apps/video/src/config/pricing-user.ts",
    "apps/video/src/lib/model-landing.ts (live=true only)",
    "apps/video/src/lib/model-facts.ts / studio+KIE estimators via model-clip-facts.json",
  ],
  brand: {
    name: "aivd.ai",
    site: "https://aivd.ai",
    generatorPaths: ["/text-to-video", "/image-to-video", "/pricing", "/models"],
  },
  credits: {
    googleSignupCredits: numAfter(pricing, /GOOGLE_SIGNUP_GIFT_CREDITS\s*=\s*(\d+)/) ?? 30,
    emailSignupCredits: numAfter(pricing, /NEW_USER_GIFT[\s\S]*?credits:\s*(\d+)/) ?? 20,
    giftValidDays: numAfter(pricing, /validDays:\s*(\d+)/) ?? 7,
    note:
      "Google sign-up gift is 30 credits for 7 days. Email/magic-link gift is lower (see NEW_USER_GIFT). Packs start at US$4.90.",
  },
  creditPackages: extractPacks(pricing),
  subscriptions: extractSubscriptions(pricing),
  modelSlugs: liveSlugs,
  models: live,
  videoPricing,
  notOfferedOrNotLive: notLive,
  officialPolicyLinks: [
    { label: "OpenAI Usage Policies", url: "https://openai.com/policies/usage-policies/" },
    { label: "Google Generative AI Prohibited Use", url: "https://policies.google.com/terms/generative-ai/use-policy" },
    { label: "xAI Terms", url: "https://x.ai/legal/terms-of-service" },
    { label: "aivd Terms", url: "https://aivd.ai/terms" },
    { label: "aivd Privacy", url: "https://aivd.ai/privacy" },
  ],
};

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, `${JSON.stringify(facts, null, 2)}\n`);
console.log(
  `Wrote ${OUT} (${facts.modelSlugs.length} live models, ${facts.videoPricing.length} video, ${facts.creditPackages.length} packs; excluded not-live: ${notLive.map((m) => m.slug).join(", ") || "none"})`,
);
