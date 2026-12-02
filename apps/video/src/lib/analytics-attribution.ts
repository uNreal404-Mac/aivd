// Where a visit came from, for the admin analytics page.
//
// The page_view of the first page in a browser tab session carries
// `session_start: "1"` plus the referring site's host name and the landing
// path. The server turns those (with any utm_* / ref parameters) into one
// channel, so the dashboard can count search, social and AI traffic instead of
// lumping everything without a UTM link under "unknown".

export const CHANNELS = ["paid", "search", "ai", "social", "video", "email", "referral", "campaign", "direct"] as const;
export type Channel = typeof CHANNELS[number];

export const CHANNEL_LABELS: Record<Channel, string> = {
  paid: "付费广告",
  search: "自然搜索",
  ai: "AI 搜索/助手",
  social: "社交媒体",
  video: "视频平台",
  email: "邮件",
  referral: "外部网站",
  campaign: "其他推广链接",
  direct: "直接访问",
};

// Matched against a referrer host or a utm_source / ref value, lower case.
const SEARCH = /(^|\.)(google|bing|baidu|yandex|duckduckgo|yahoo|naver|sogou|so\.com|sm\.cn|ecosia|qwant|seznam|brave)\b|^search\./;
const AI = /(^|\.)(chatgpt|openai|perplexity|claude|anthropic|gemini|bard|copilot|deepseek|doubao|kimi|moonshot|you\.com|phind|poe|meta\.ai|grok|yuanbao|tongyi|qianwen)\b/;
const SOCIAL = /(^|\.)(facebook|fb|instagram|twitter|x\.com|t\.co|linkedin|lnkd|reddit|pinterest|threads|weibo|xiaohongshu|xhslink|zhihu|douban|discord|telegram|t\.me|whatsapp|wechat|weixin|qq|tiktok|douyin|snapchat|quora|producthunt|news\.ycombinator|mastodon|bsky)\b/;
const VIDEO = /(^|\.)(youtube|youtu\.be|bilibili|b23\.tv|vimeo|twitch|kuaishou|ixigua)\b/;
const EMAIL = /(^|\.)(mail\.|gmail|outlook|mail\.qq|163\.com|126\.com|yahoo\.mail)|^e-?mail$|newsletter/;
const PAID_MEDIUM = /^(cpc|ppc|cpm|cpv|paid|paid[-_ ]?social|paid[-_ ]?search|ads?|display|banner|retargeting)$/;

/** The host name of a referrer URL, without "www.", or null when it is not a usable external site. */
export function referrerHost(referrer: string, ownHost: string): string | null {
  if (!referrer) return null;
  try {
    const url = new URL(referrer);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    const own = ownHost.toLowerCase().replace(/^www\./, "");
    if (!host || host === own) return null;
    return host.slice(0, 100);
  } catch {
    return null;
  }
}

function matchSource(value: string): Channel | null {
  if (AI.test(value)) return "ai";
  if (EMAIL.test(value)) return "email";
  if (SEARCH.test(value)) return "search";
  if (VIDEO.test(value)) return "video";
  if (SOCIAL.test(value)) return "social";
  return null;
}

/** One channel per visit. Paid tags win, then the named source, then the referring site. */
export function classifyChannel(input: {
  referrerHost?: string | null; utmSource?: string | null; utmMedium?: string | null; ref?: string | null;
}): Channel {
  const medium = (input.utmMedium ?? "").trim().toLowerCase();
  const tagged = (input.utmSource ?? input.ref ?? "").trim().toLowerCase();
  const host = (input.referrerHost ?? "").trim().toLowerCase();
  if (PAID_MEDIUM.test(medium)) return "paid";
  if (medium === "email" || medium === "newsletter") return "email";
  if (medium === "organic" && tagged) return matchSource(tagged) ?? "search";
  if (medium === "social") return matchSource(tagged) === "video" ? "video" : "social";
  if (tagged) return matchSource(tagged) ?? (host ? matchSource(host) ?? "campaign" : "campaign");
  if (host) return matchSource(host) ?? "referral";
  return "direct";
}

const HOST = /^[a-z0-9.-]{1,100}$/;
const PATH = /^\/[^\s?#]{0,199}$/;
const TEXT_KEYS = ["utm_term", "utm_content", "ref"] as const;

/**
 * Extra page_view properties kept on top of the general allow list. Only
 * page_view carries them; `channel` is always computed here, never taken from
 * the browser.
 */
export function attributionProperties(eventName: string, input: unknown): Record<string, string> {
  if (eventName !== "page_view" || !input || typeof input !== "object" || Array.isArray(input)) return {};
  const source = input as Record<string, unknown>;
  const text = (key: string) => typeof source[key] === "string" ? (source[key] as string).trim().slice(0, 100) : "";
  const result: Record<string, string> = {};
  for (const key of TEXT_KEYS) if (text(key)) result[key] = text(key);
  const landing = text("landing_path");
  if (landing && PATH.test(landing)) result.landing_path = landing;
  if (source.session_start !== "1") return result;
  result.session_start = "1";
  const host = text("referrer_host").toLowerCase();
  if (host && HOST.test(host)) result.referrer_host = host;
  result.channel = classifyChannel({
    referrerHost: result.referrer_host, utmSource: text("utm_source") || null,
    utmMedium: text("utm_medium") || null, ref: result.ref ?? null,
  });
  return result;
}
