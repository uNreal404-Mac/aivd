/**
 * Channel of a visitor's first source. The same rules as scripts/growth-stats.mjs (Feishu
 * reports), so the admin dashboard and the Feishu sheets always agree.
 * Order matters: AI before search (gemini.google.com).
 */
export const CHANNELS = ["搜索", "AI 引擎", "社媒", "广告", "外链", "直接访问"] as const;
export type Channel = (typeof CHANNELS)[number];

export const CHANNEL_LABELS: Record<Channel, string> = {
  搜索: "搜索（SEO）",
  "AI 引擎": "AI 搜索（GEO）",
  社媒: "社媒",
  广告: "广告",
  外链: "外链和导航站",
  直接访问: "直接访问",
};

const AI = /(?:^|\.)(?:chatgpt\.com|chat\.openai\.com|openai\.com|perplexity\.ai|claude\.ai|gemini\.google\.com|bard\.google\.com|copilot\.microsoft\.com|grok\.com|deepseek\.com|kimi\.com|kimi\.moonshot\.cn|doubao\.com|yuanbao\.tencent\.com|you\.com|phind\.com|meta\.ai)$|^(?:chatgpt|openai|perplexity|claude|gemini|copilot|grok|deepseek|kimi|doubao|yuanbao|metaai)$/i;
const SEARCH = /(?:^|\.)(?:google|bing|yahoo|duckduckgo|baidu|yandex|sogou|so|naver|ecosia|brave|startpage)\.[a-z.]+$|^(?:google|bing|yahoo|duckduckgo|baidu|yandex|sogou|naver)$/i;
const SOCIAL = /(?:^|\.)(?:x\.com|twitter\.com|t\.co|facebook\.com|fb\.com|instagram\.com|threads\.net|reddit\.com|youtube\.com|youtu\.be|tiktok\.com|linkedin\.com|lnkd\.in|pinterest\.com|weibo\.com|xiaohongshu\.com|xhslink\.com|douyin\.com|bilibili\.com|zhihu\.com|discord\.com|discord\.gg|t\.me|telegram\.org|producthunt\.com|news\.ycombinator\.com|v2ex\.com|weixin\.qq\.com|mp\.weixin\.qq\.com)$|^(?:x|twitter|facebook|fb|instagram|threads|reddit|youtube|tiktok|linkedin|pinterest|weibo|xiaohongshu|xhs|douyin|bilibili|zhihu|discord|telegram|producthunt|hackernews|wechat|weixin)$/i;
const PAID = /^(?:cpc|ppc|paid|paidsocial|paid_social|ads?|display|cpm)$/i;
const MEDIUM_SOCIAL = /^(?:social|community|moments|group|dm)$/i;
const PASS_THROUGH = /^(?:accounts\.google\.[a-z.]+|accounts\.youtube\.com|(?:appleid|idmsa)\.apple\.com|login\.(?:microsoftonline|live)\.com)$|(?:^|\.)(?:stripe\.com|creem\.io|paypal\.com)$/i;
const isNonSearchGoogleHost = (s: string) =>
  /(?:^|\.)google\.[a-z.]+$/i.test(s) && !/^(?:www\.)?google\.[a-z.]+$/i.test(s) && !/^(?:gemini|bard)\.google\.com$/i.test(s);

export function channelOf(source?: string | null, utmMedium?: string | null): Channel {
  const s = String(source ?? "").trim().toLowerCase();
  if (utmMedium && PAID.test(utmMedium)) return "广告";
  if (!s || s === "直接访问" || s === "来源未知" || s === "direct" || s === "(direct)" || PASS_THROUGH.test(s)) return "直接访问";
  if (isNonSearchGoogleHost(s)) return "外链";
  if (AI.test(s)) return "AI 引擎";
  if (SEARCH.test(s)) return "搜索";
  if (SOCIAL.test(s)) return "社媒";
  if (utmMedium && MEDIUM_SOCIAL.test(utmMedium)) return "社媒";
  return "外链";
}
