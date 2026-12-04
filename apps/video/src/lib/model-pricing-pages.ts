/**
 * Model pricing pages (/models/<slug>/pricing) and the per-second price
 * table (/pricing/ai-video-cost-per-second). They answer "kling ai pricing",
 * "seedance pricing", "veo 3.1 price" and "cost per second" searches with a
 * sentence, a fact table and a full price grid. Every figure is read from the
 * generator's pricing config through model-facts.ts. Prices on the model
 * makers' own channels are not quoted: none of them publishes a per-second
 * US$ price we could cite with a source and a date (see the PR notes).
 */
import { GOOGLE_SIGNUP_GIFT_CREDITS, NEW_USER_GIFT } from "@/config/pricing-user";
import { estimateCredits } from "@/lib/ai-video-studio";
import { comparisonsFor } from "@/lib/compare-pages";
import { type FactOption, type ModelFacts, allVideoFacts, creditsUsd, modelFactsBySlug, zhModelName } from "@/lib/model-facts";
import { packOffers, usd } from "@/lib/pricing-offers";
import { LIMITS, displayWidth } from "@/lib/site-check";
import { cheapestVideoClip } from "@/lib/signup-gift";

/** Models with their own pricing page. */
export const PRICING_PAGE_SLUGS = ["veo-3-1", "seedance-2-5", "kling-4-0"] as const;

export const COST_PER_SECOND_PATH = "/pricing/ai-video-cost-per-second";

export function hasPricingPage(slug: string): boolean {
  return (PRICING_PAGE_SLUGS as readonly string[]).includes(slug);
}

export function pricingHref(slug: string): string {
  return `/models/${slug}/pricing`;
}

/** Live pricing pages: a model drops out if it stops generating. */
export function pricingPageSlugs(): string[] {
  return PRICING_PAGE_SLUGS.filter((slug) => modelFactsBySlug(slug) !== null);
}

/** The search people make, as the start of the English title. */
const EN_TITLES: Record<(typeof PRICING_PAGE_SLUGS)[number], string> = {
  "veo-3-1": "Veo 3.1 Price: Cost per Second and per Clip",
  "seedance-2-5": "Seedance Pricing: Seedance 2.5 Cost per Second",
  "kling-4-0": "Kling AI Pricing: Kling 4.0 Cost per Second",
};

export type PriceGrid = {
  /** Column heads after the length column: one per resolution. */
  resolutions: string[];
  rows: { seconds: number; cells: ({ credits: number; perSecond: number; usd: string } | null)[] }[];
};

export type ModelPricingPage = {
  slug: string;
  facts: ModelFacts;
  title: string;
  description: string;
  h1: string;
  answer: string;
  grid: PriceGrid;
  gridNote: string;
  faqs: { q: string; a: string }[];
  comparisons: { slug: string; label: string }[];
};

const num = (value: number) => value.toLocaleString("en-US");
const round1 = (value: number) => Math.round(value * 10) / 10;

/** A handful of lengths for the grid: the ends plus the usual 5, 8, 10 and 15 seconds. */
function gridLengths(durations: number[]): number[] {
  if (durations.length <= 8) return durations;
  const wanted = new Set([durations[0], 5, 8, 10, 15, 20, durations[durations.length - 1]]);
  return durations.filter((value) => wanted.has(value));
}

export function priceGrid(facts: ModelFacts): PriceGrid {
  const rows = gridLengths(facts.durations).map((seconds) => ({
    seconds,
    cells: facts.resolutions.map((resolution) => {
      const option = facts.options.find((item) => item.seconds === seconds && item.resolution === resolution);
      return option ? { credits: option.credits, perSecond: round1(option.credits / seconds), usd: creditsUsd(option.credits) } : null;
    }),
  }));
  return { resolutions: facts.resolutions, rows };
}

const optionText = (option: FactOption, zh: boolean) => (zh ? `${option.seconds} 秒 · ${option.resolution}` : `${option.seconds}s · ${option.resolution}`);

/** Same price with sound on and off, for models where sound can be switched. */
function soundIsFree(facts: ModelFacts): boolean {
  const { seconds, resolution } = facts.clip;
  const on = estimateCredits({ modelId: facts.model.id, duration: seconds, resolution }, { audio: true });
  const off = estimateCredits({ modelId: facts.model.id, duration: seconds, resolution }, { audio: false });
  return on === off;
}

function fit(title: string, fallback: string): string {
  return displayWidth(`${title} | aivd.ai`) <= LIMITS.title[1] ? title : fallback;
}

export function modelPricingPage(slug: string, zh: boolean): ModelPricingPage | null {
  if (!hasPricingPage(slug)) return null;
  const facts = modelFactsBySlug(slug);
  if (!facts) return null;
  const name = facts.model.name;
  const zhName = zhModelName(name);
  const { clip, perSecond } = facts;
  const pack = [...packOffers()].sort((a, b) => a.priceUsd - b.priceUsd)[0];
  const giftClip = NEW_USER_GIFT.enabled ? cheapestVideoClip() : null;
  const giftCovers = NEW_USER_GIFT.enabled && GOOGLE_SIGNUP_GIFT_CREDITS >= clip.credits;
  const tenSeconds = facts.options.find((item) => item.seconds === 10 && item.resolution === clip.resolution);
  const longest = facts.options.filter((item) => item.resolution === clip.resolution).at(-1) ?? clip;

  const title = zh
    ? fit(`${zhName} 价格：每秒和每条多少钱`, `${zhName} 价格和每秒费用`)
    : EN_TITLES[slug as (typeof PRICING_PAGE_SLUGS)[number]];
  const description = zh
    ? `${zhName} 在 aivd.ai 每条 ${clip.credits} 积分起（约 ${creditsUsd(clip.credits)}），每秒 ${perSecond.credits} 积分起。列出每种时长和画质的积分与美元价格，不用订阅。`
    : `${name} on aivd.ai costs from ${clip.credits} credits a clip (about ${creditsUsd(clip.credits)}) and ${perSecond.credits} credits a second. Every length and quality priced, no subscription.`;

  const answer = zh
    ? `在 aivd.ai 用 ${name} 生成视频，每条最低 ${clip.credits} 积分（${optionText(clip, true)}，约合 ${creditsUsd(clip.credits)}），按秒算最低 ${perSecond.credits} 积分/秒（约合 ${creditsUsd(perSecond.credits)}）。${longest !== clip ? `最长的 ${optionText(longest, true)} 一条 ${longest.credits} 积分。` : ""}不用订阅，积分包一次性付款 ${usd(pack.priceUsd)} 起；生成前按钮上显示准确积分，失败自动退回。`
    : `On aivd.ai, ${name} costs from ${clip.credits} credits a clip (${optionText(clip, false)}, about ${creditsUsd(clip.credits)}), or from ${perSecond.credits} credits a second (about ${creditsUsd(perSecond.credits)}).${longest !== clip ? ` The longest ${optionText(longest, false)} clip is ${longest.credits} credits.` : ""} No subscription is needed: one-time credit packs start at ${usd(pack.priceUsd)}, the generate button shows the exact cost, and failed runs are refunded.`;

  const soundAnswer = !facts.sound
    ? zh
      ? `${name} 生成的是无声视频，价格里不含声音。需要声音可以换 Veo 3.1 或 Seedance 2.5，或者用站内的配音工具另配。`
      : `${name} makes silent clips, so there is no sound to pay for. For sound, use Veo 3.1 or Seedance 2.5, or add a voiceover with the audio tools.`
    : soundIsFree(facts)
      ? zh
        ? `不加钱。${name} 的声音和画面一起生成，打开或关闭声音积分都一样。`
        : `No. ${name} generates sound with the picture, and the credits are the same with sound on or off.`
      : zh
        ? `${name} 的声音和画面一起生成，打开声音时积分会变化，生成按钮上会显示准确积分。`
        : `${name} generates sound with the picture; turning sound on changes the credits, and the generate button shows the exact figure.`;

  const freeAnswer = !NEW_USER_GIFT.enabled
    ? zh
      ? "目前没有免费积分，需要购买积分包。"
      : "There are no free credits at the moment; you need a credit pack."
    : giftCovers
      ? zh
        ? `可以试一条。用 Google 注册送 ${GOOGLE_SIGNUP_GIFT_CREDITS} 积分，够 ${name} 生成一条最低配置的视频（${clip.credits} 积分）。`
        : `One clip. Signing up with Google gives ${GOOGLE_SIGNUP_GIFT_CREDITS} free credits, enough for one ${name} clip at the lowest settings (${clip.credits} credits).`
      : zh
        ? `不够。用 Google 注册送 ${GOOGLE_SIGNUP_GIFT_CREDITS} 积分、邮箱注册送 ${NEW_USER_GIFT.credits} 积分，而 ${name} 每条最低 ${clip.credits} 积分，需要购买积分包（${usd(pack.priceUsd)} 起）。${giftClip && giftClip.credits <= GOOGLE_SIGNUP_GIFT_CREDITS ? `免费积分够用 ${giftClip.name} 生成一条视频。` : ""}`
        : `Not on ${name}. Google sign-ups get ${GOOGLE_SIGNUP_GIFT_CREDITS} free credits and email sign-ups ${NEW_USER_GIFT.credits}, while one ${name} clip starts at ${clip.credits}, so it needs a credit pack (from ${usd(pack.priceUsd)}).${giftClip && giftClip.credits <= GOOGLE_SIGNUP_GIFT_CREDITS ? ` The free credits do cover one ${giftClip.name} clip.` : ""}`;

  const faqs = zh
    ? [
        { q: `${zhName} 每秒多少钱？`, a: `在 aivd.ai 最低 ${perSecond.credits} 积分/秒（${optionText(perSecond.option, true)}），约合 ${creditsUsd(perSecond.credits)}。不同时长和画质的每秒价格见上面的价格表。` },
        {
          q: `${name} 生成一条视频要多少积分？`,
          a: `最低 ${clip.credits} 积分（${optionText(clip, true)}，约合 ${creditsUsd(clip.credits)}）。${tenSeconds ? `10 秒 ${tenSeconds.resolution} 一条 ${tenSeconds.credits} 积分（约合 ${creditsUsd(tenSeconds.credits)}）。` : ""}`,
        },
        { q: `用 ${name} 必须订阅吗？`, a: `不用。可以买一次性积分包，${usd(pack.priceUsd)} 起（${num(pack.credits)} 积分），没有自动续费；积分和站内其他模型共用。` },
        { q: `能免费试 ${name} 吗？`, a: freeAnswer },
        { q: `${name} 的声音要另外收费吗？`, a: soundAnswer },
      ]
    : [
        { q: `How much does ${name} cost per second?`, a: `On aivd.ai, from ${perSecond.credits} credits a second (${optionText(perSecond.option, false)}), about ${creditsUsd(perSecond.credits)}. The price grid above lists every length and quality.` },
        {
          q: `How many credits is one ${name} video?`,
          a: `From ${clip.credits} credits (${optionText(clip, false)}, about ${creditsUsd(clip.credits)}).${tenSeconds ? ` A 10-second ${tenSeconds.resolution} clip is ${tenSeconds.credits} credits (about ${creditsUsd(tenSeconds.credits)}).` : ""}`,
        },
        { q: `Do I need a subscription for ${name}?`, a: `No. One-time credit packs start at ${usd(pack.priceUsd)} for ${num(pack.credits)} credits, with no auto-renewal, and the credits work on every model on the site.` },
        { q: `Can I try ${name} for free?`, a: freeAnswer },
        { q: `Does sound cost extra on ${name}?`, a: soundAnswer },
      ];

  return {
    slug,
    facts,
    title,
    description,
    h1: zh ? `${zhName} 价格` : `${name} Pricing`,
    answer,
    grid: priceGrid(facts),
    gridNote: zh
      ? "每格是一条视频的积分，括号里是每秒积分和约合美元。"
      : "Each cell is the credits for one clip, with credits per second and the cost in US$.",
    faqs,
    comparisons: comparisonsFor(slug).map((item) => ({ slug: item.slug, label: zh ? `${name} 和 ${item.other.name} 对比` : `${name} vs ${item.other.name}` })),
  };
}

export type CostPerSecondPage = {
  title: string;
  description: string;
  h1: string;
  answer: string;
  facts: ModelFacts[];
  faqs: { q: string; a: string }[];
};

/** Every live video model, cheapest per second first. */
export function costPerSecondPage(zh: boolean): CostPerSecondPage {
  const facts = allVideoFacts().sort((a, b) => a.perSecond.credits - b.perSecond.credits || a.clip.credits - b.clip.credits);
  const cheapest = facts[0];
  const dearest = facts[facts.length - 1];
  const named = ["veo-3-1", "kling-4-0", "seedance-2-5"].map((slug) => facts.find((item) => item.model.slug === slug)).filter((item): item is ModelFacts => Boolean(item));
  const line = (item: ModelFacts) => (zh ? `${item.model.name} ${item.perSecond.credits} 积分/秒` : `${item.model.name} ${item.perSecond.credits} credits/s`);
  const pack = [...packOffers()].sort((a, b) => a.priceUsd - b.priceUsd)[0];

  return {
    title: zh ? "AI 视频每秒多少钱：Veo、可灵、即梦价格表" : "AI Video Cost per Second: Veo, Kling, Seedance",
    description: zh
      ? `${facts.length} 个 AI 视频模型的每秒和每条价格：${named.map(line).join("，")}。不用订阅。`
      : `Cost per second for ${facts.length} AI video models on aivd.ai: ${named.map(line).join(", ")}. In credits and US$.`,
    h1: zh ? "AI 视频每秒价格总表" : "AI video cost per second, model by model",
    answer: zh
      ? `在 aivd.ai，${facts.length} 个视频模型里每秒最便宜的是 ${cheapest.model.name}（${cheapest.perSecond.credits} 积分/秒，约合 ${creditsUsd(cheapest.perSecond.credits)}），最贵的是 ${dearest.model.name}（${dearest.perSecond.credits} 积分/秒）。${named.map(line).join("，")}。所有模型共用一个积分余额，积分包 ${usd(pack.priceUsd)} 起、不用订阅。`
      : `On aivd.ai, the cheapest of ${facts.length} video models per second is ${cheapest.model.name} (${cheapest.perSecond.credits} credits/s, about ${creditsUsd(cheapest.perSecond.credits)}) and the dearest is ${dearest.model.name} (${dearest.perSecond.credits} credits/s). ${named.map(line).join(", ")}. Every model draws on one credit balance, with credit packs from ${usd(pack.priceUsd)} and no subscription.`,
    facts,
    faqs: zh
      ? [
          { q: "哪个 AI 视频模型每秒最便宜？", a: `${cheapest.model.name}：最低 ${cheapest.perSecond.credits} 积分/秒（${optionText(cheapest.perSecond.option, true)}），约合 ${creditsUsd(cheapest.perSecond.credits)}。` },
          { q: "Veo 3.1、可灵 Kling 4.0 和即梦 Seedance 2.5 每秒多少钱？", a: named.length ? `${named.map((item) => `${line(item)}（约合 ${creditsUsd(item.perSecond.credits)}）`).join("；")}。` : "这几个模型目前没有开放。" },
          { q: "为什么同一个模型不同时长的每秒价格不一样？", a: "部分模型每条有固定的起步费用，或者只能生成固定时长，所以短视频按秒算会贵一点。表里的每秒价格取的是所有时长和画质里最低的一档。" },
          { q: "需要订阅吗？", a: `不需要。积分包一次性付款 ${usd(pack.priceUsd)} 起，没有自动续费，所有模型共用一个积分余额。` },
        ]
      : [
          { q: "Which AI video model is cheapest per second?", a: `${cheapest.model.name}: from ${cheapest.perSecond.credits} credits a second (${optionText(cheapest.perSecond.option, false)}), about ${creditsUsd(cheapest.perSecond.credits)}.` },
          { q: "What do Veo 3.1, Kling 4.0 and Seedance 2.5 cost per second?", a: named.length ? `${named.map((item) => `${line(item)} (about ${creditsUsd(item.perSecond.credits)})`).join("; ")}.` : "None of them is open at the moment." },
          { q: "Why does the price per second change with the length?", a: "Some models charge a fixed amount per clip on top of the length, or only make fixed lengths, so short clips cost a little more per second. The table shows the lowest per-second price over every length and quality." },
          { q: "Do I need a subscription?", a: `No. One-time credit packs start at ${usd(pack.priceUsd)}, with no auto-renewal, and every model draws on the same balance.` },
        ],
  };
}
