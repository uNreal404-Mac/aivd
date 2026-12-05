import { slugify } from "./slug.mjs";

const MIN_WORDS = 900;

export function wordCount(markdown) {
  const plain = String(markdown)
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[#*`[\]()>_-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return plain ? plain.split(" ").length : 0;
}

/** Remove outbound links that do not return HTTP 200. */
export async function filterLiveLinks(markdown, fetchImpl = fetch) {
  const re = /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g;
  const urls = [...new Set([...markdown.matchAll(re)].map((m) => m[2]))];
  const dead = new Set();
  for (const url of urls) {
    try {
      const res = await fetchImpl(url, {
        method: "GET",
        redirect: "follow",
        headers: { "user-agent": "aivd-blog-qa/1.0" },
        signal: AbortSignal.timeout(12_000),
      });
      if (res.status !== 200) dead.add(url);
    } catch {
      dead.add(url);
    }
  }
  let out = markdown;
  for (const url of dead) {
    out = out.replace(
      new RegExp(`\\[([^\\]]+)\\]\\(${url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\)`, "g"),
      "$1",
    );
  }
  return { markdown: out, removed: [...dead] };
}

/**
 * Enforce aivd fact strings and reject invented "X% of users" style claims.
 */
export function assertFactsAndStats(markdown, facts) {
  const errors = [];
  const lower = markdown.toLowerCase();

  // Invented stats pattern
  if (/\b\d{1,3}%\s+of\s+(users|creators|people|customers)\b/i.test(markdown)) {
    errors.push("invented_percentage_claim");
  }

  const googleCredits = facts.credits.googleSignupCredits;
  const packFloor = Math.min(...facts.creditPackages.map((p) => p.priceUsd));

  // If the article mentions free credits / Google gift, require the real number.
  if (/google.*(sign[- ]?up|register|gift)|free credits|signup gift/i.test(markdown)) {
    if (!markdown.includes(String(googleCredits))) {
      errors.push("missing_google_signup_credits_fact");
    }
  }
  if (/trial pack|credit pack|from \$|packs from/i.test(markdown) && packFloor) {
    if (!markdown.includes(String(packFloor)) && !markdown.includes("$4.90") && !markdown.includes("$4.9")) {
      errors.push("missing_pack_price_fact");
    }
  }

  // NSFW: never claim aivd generates NSFW
  if (/aivd.*(generates?|creates?|makes?).*(nsfw|porn|explicit|uncensored)/i.test(lower)) {
    errors.push("implies_aivd_generates_nsfw");
  }
  // Flag only when the text instructs producing forbidden content (not when it prohibits it).
  if (
    /\b(how to|tips to|ways to)\b[\s\S]{0,80}\b(minors?|underage|deepfake|non-?consent)\b/i.test(
      markdown,
    ) ||
    /\b(generate|create|make)\b[\s\S]{0,40}\b(underage|child porn|csam)\b/i.test(lower)
  ) {
    errors.push("forbidden_topic");
  }

  return errors;
}

export function qaArticle({ title, description, bodyMarkdown, slug, existingSlugs, facts }) {
  const errors = [];
  const normalized = slugify(slug || title);
  if (!normalized) errors.push("bad_slug");
  if (existingSlugs.has(normalized)) errors.push("duplicate_slug");
  if (!title?.trim() || title.trim().length < 10) errors.push("title_too_short");
  if (!description?.trim() || description.trim().length < 40) errors.push("description_too_short");
  if (wordCount(bodyMarkdown) < MIN_WORDS) errors.push(`below_min_words_${MIN_WORDS}`);
  errors.push(...assertFactsAndStats(bodyMarkdown, facts));
  return { ok: errors.length === 0, errors, slug: normalized, words: wordCount(bodyMarkdown) };
}

export { MIN_WORDS };
