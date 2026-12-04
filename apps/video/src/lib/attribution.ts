// v2: cookies written before sign-in returns were excluded could say "google / organic"
// for a visitor who only signed in with Google; the old name is left to expire unread.
export const ATTRIBUTION_COOKIE = "du_attr_v2";

export const ATTRIBUTION_PARAMS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "ref",
  "source",
] as const;

const MAX_VALUE_LENGTH = 100;

const ATTRIBUTION_KEYS: readonly string[] = [
  ...ATTRIBUTION_PARAMS,
  "landing_path",
  "first_seen",
];

function sanitizeValue(value: string): string {
  return value.trim().slice(0, MAX_VALUE_LENGTH);
}

export function pickAttribution(
  search: URLSearchParams,
): Record<string, string> | null {
  const result: Record<string, string> = {};

  for (const key of ATTRIBUTION_PARAMS) {
    const raw = search.get(key);
    if (raw === null) {
      continue;
    }
    const value = sanitizeValue(raw);
    if (value.length === 0) {
      continue;
    }
    result[key] = value;
  }

  if (Object.keys(result).length === 0) {
    return null;
  }

  return result;
}

export function readAttributionCookie(): Record<string, string> | null {
  if (typeof document === "undefined") {
    return null;
  }

  const cookieString = document.cookie;
  if (!cookieString) {
    return null;
  }

  const prefix = `${ATTRIBUTION_COOKIE}=`;
  let rawValue: string | undefined;

  for (const part of cookieString.split(";")) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      rawValue = trimmed.slice(prefix.length);
      break;
    }
  }

  if (!rawValue) {
    return null;
  }

  let decoded: string;
  try {
    decoded = decodeURIComponent(rawValue);
  } catch {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(decoded);
  } catch {
    return null;
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return null;
  }

  const result: Record<string, string> = {};
  for (const key of ATTRIBUTION_KEYS) {
    const value = (parsed as Record<string, unknown>)[key];
    if (typeof value === "string") {
      result[key] = value;
    }
  }

  if (Object.keys(result).length === 0) {
    return null;
  }

  return result;
}

/**
 * Hosts a visitor passes through while signing in or paying. Coming back from
 * one of them is the same visit continuing, never a new source: without this,
 * "Sign in with Google" returned from accounts.google.com and was counted as
 * Google organic search.
 */
const PASS_THROUGH_REFERRERS: readonly RegExp[] = [
  /^accounts\.google\.[a-z.]+$/i,
  /^accounts\.youtube\.com$/i,
  /^(appleid|idmsa)\.apple\.com$/i,
  /^login\.(microsoftonline|live)\.com$/i,
  /(^|\.)stripe\.com$/i,
  /(^|\.)creem\.io$/i,
  /(^|\.)paypal\.com$/i,
];

export function isPassThroughReferrer(hostname: string): boolean {
  const host = hostname.trim().toLowerCase();
  return PASS_THROUGH_REFERRERS.some((pattern) => pattern.test(host));
}

/** Hostname of an external referrer, or null for none, same-site, or a sign-in / payment hop. */
export function externalReferrerHost(referrer: string, currentHost?: string): string | null {
  const trimmed = referrer.trim();
  if (!trimmed) return null;
  let hostname: string;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    hostname = parsed.hostname.toLowerCase();
  } catch {
    return null;
  }
  const normalizedCurrent = currentHost?.trim().toLowerCase().replace(/^www\./, "");
  const normalizedRef = hostname.replace(/^www\./, "");
  if (!normalizedRef || (normalizedCurrent && normalizedRef === normalizedCurrent)) return null;
  if (isPassThroughReferrer(hostname)) return null;
  return hostname;
}

const AI_REFERRERS: readonly [RegExp, string][] = [
  [/(^|\.)(chatgpt\.com|chat\.openai\.com)$/i, "chatgpt"],
  [/(^|\.)perplexity\.ai$/i, "perplexity"],
  [/(^|\.)claude\.ai$/i, "claude"],
  [/(^|\.)gemini\.google\.com$/i, "gemini"],
  [/(^|\.)copilot\.microsoft\.com$/i, "copilot"],
  [/(^|\.)grok\.com$/i, "grok"],
  [/(^|\.)deepseek\.com$/i, "deepseek"],
  [/(^|\.)(kimi\.moonshot\.cn|kimi\.com)$/i, "kimi"],
];

const ORGANIC_REFERRERS: readonly [RegExp, string][] = [
  // Search result pages only: mail., docs., accounts. and other Google properties are not search.
  [/^(www\.)?google\.[a-z.]+$/i, "google"],
  [/(^|\.)bing\.com$/i, "bing"],
  [/(^|\.)duckduckgo\.com$/i, "duckduckgo"],
  [/(^|\.)search\.yahoo\.com$/i, "yahoo"],
  [/(^|\.)yandex\.[a-z]+$/i, "yandex"],
  [/(^|\.)baidu\.com$/i, "baidu"],
];

const SOCIAL_REFERRERS: readonly [RegExp, string][] = [
  [/(^|\.)reddit\.com$/i, "reddit"],
  [/(^|\.)(x\.com|twitter\.com|t\.co)$/i, "x"],
  [/(^|\.)(youtube\.com|youtu\.be)$/i, "youtube"],
  [/(^|\.)github\.com$/i, "github"],
  [/(^|\.)producthunt\.com$/i, "producthunt"],
  [/(^|\.)news\.ycombinator\.com$/i, "hackernews"],
  [/(^|\.)linkedin\.com$/i, "linkedin"],
];

/**
 * Derive source/medium from an external document.referrer when URL parameters
 * have no UTM tags, so organic search, AI search (ChatGPT/Perplexity/Claude),
 * community posts and directories are attributed instead of falling into Direct.
 */
export function pickReferrerAttribution(
  referrer: string,
  currentHost?: string,
): Record<string, string> | null {
  const hostname = externalReferrerHost(referrer, currentHost);
  if (!hostname) return null;
  const normalizedRef = hostname.replace(/^www\./, "");

  for (const [pattern, source] of AI_REFERRERS) {
    if (pattern.test(hostname)) {
      return { utm_source: source, utm_medium: "ai" };
    }
  }

  for (const [pattern, source] of ORGANIC_REFERRERS) {
    if (pattern.test(hostname)) {
      return { utm_source: source, utm_medium: "organic" };
    }
  }

  for (const [pattern, source] of SOCIAL_REFERRERS) {
    if (pattern.test(hostname)) {
      return { utm_source: source, utm_medium: "social" };
    }
  }

  return {
    utm_source: sanitizeValue(normalizedRef),
    utm_medium: "referral",
  };
}
