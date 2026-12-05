#!/usr/bin/env node
/**
 * Build aivd-facts.json from the repo's pricing / model config sources.
 * Blog QA must only use these facts for aivd claims (credits, packs, models).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const PRICING = path.join(ROOT, "apps/video/src/config/pricing-user.ts");
const LANDING = path.join(ROOT, "apps/video/src/lib/model-landing.ts");
const MODEL_SEO = path.join(ROOT, "apps/video/src/lib/model-seo.ts");
const NAV_MODELS = path.join(ROOT, "apps/video/src/lib/nav-models.ts");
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

function toLandingSlug(name) {
  return String(name)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function extractModels(src) {
  const models = [];
  for (const m of src.matchAll(/slug:\s*"([a-z0-9-]+)"/g)) {
    models.push(m[1]);
  }
  for (const m of src.matchAll(/landingSlug\("([^"]+)"\)/g)) {
    const slug = toLandingSlug(m[1]);
    if (slug) models.push(slug);
  }
  for (const m of src.matchAll(/href:\s*"\/models\/([a-z0-9-]+)"/g)) {
    models.push(m[1]);
  }
  // nav-models.ts: m("id", "Display Name", ...)
  for (const m of src.matchAll(/\bm\(\s*"[^"]+"\s*,\s*"([^"]+)"/g)) {
    const slug = toLandingSlug(m[1]);
    if (slug) models.push(slug);
  }
  return [...new Set(models)];
}

const pricing = read(PRICING);
const landing = read(LANDING);
const modelSeo = fs.existsSync(MODEL_SEO) ? read(MODEL_SEO) : "";
const navModels = fs.existsSync(NAV_MODELS) ? read(NAV_MODELS) : "";

const facts = {
  generatedAt: new Date().toISOString(),
  sourceFiles: [
    "apps/video/src/config/pricing-user.ts",
    "apps/video/src/lib/model-landing.ts",
    "apps/video/src/lib/model-seo.ts",
    "apps/video/src/lib/nav-models.ts",
  ],
  brand: {
    name: "aivd.ai",
    site: "https://aivd.ai",
    generatorPaths: ["/text-to-video", "/image-to-video", "/pricing", "/models"],
  },
  credits: {
    googleSignupCredits: numAfter(pricing, /GOOGLE_SIGNUP_GIFT_CREDITS\s*=\s*(\d+)/) ?? 30,
    emailSignupCredits: numAfter(pricing, /credits:\s*(\d+)/) ?? 20,
    giftValidDays: numAfter(pricing, /validDays:\s*(\d+)/) ?? 7,
    note:
      "Google sign-up gift is 30 credits for 7 days. Email/magic-link gift is lower (see NEW_USER_GIFT). Packs start at US$4.90.",
  },
  creditPackages: extractPacks(pricing),
  subscriptions: extractSubscriptions(pricing),
  modelSlugs: [
    ...new Set([
      ...extractModels(landing),
      ...extractModels(modelSeo),
      ...extractModels(navModels),
    ]),
  ],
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
console.log(`Wrote ${OUT} (${facts.modelSlugs.length} model slugs, ${facts.creditPackages.length} packs)`);
