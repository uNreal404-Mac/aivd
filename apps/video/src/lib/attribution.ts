export const ATTRIBUTION_COOKIE = "du_attr";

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
  [/(^|\.)google\.[a-z.]+$/i, "google"],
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
  if (!normalizedRef || (normalizedCurrent && normalizedRef === normalizedCurrent)) {
    return null;
  }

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
