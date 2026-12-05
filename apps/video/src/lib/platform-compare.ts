/**
 * Platform-vs-platform comparisons (/compare/higgsfield-vs-runway): two other
 * AI video sites side by side, with aivd.ai as a third column. Their figures
 * are copied by hand from their own pricing pages on PLATFORM_FACTS_CHECKED
 * and must be re-checked before that date is moved; ours are read from the
 * same config the generator and billing use.
 */
import { CREDIT_EXPIRATION, NEW_USER_GIFT } from "@/config/pricing-user";
import { LANDING_MODELS, landingPriceRows } from "@/lib/model-landing";
import { packOffers, usd } from "@/lib/pricing-offers";
import { subscriptionsEnabled } from "@/lib/subscriptions";

/** When Higgsfield's and Runway's pricing pages were last read (ISO date). */
export const PLATFORM_FACTS_CHECKED = "2026-12-03";

export const PLATFORM_COMPARE_SLUGS = ["higgsfield-vs-runway"] as const;
export type PlatformCompareSlug = (typeof PLATFORM_COMPARE_SLUGS)[number];

export function isPlatformCompareSlug(value: string): value is PlatformCompareSlug {
  return (PLATFORM_COMPARE_SLUGS as readonly string[]).includes(value);
}

type Bi = { en: string; zh: string };

export type PlatformComparePage = {
  slug: PlatformCompareSlug;
  title: string;
  description: string;
  h1: string;
  answer: string;
  checked: string;
  /** Row label, then Higgsfield, Runway, aivd.ai. */
  columns: [string, string, string, string];
  rows: { label: string; cells: [string, string, string] }[];
  picks: { name: string; title: string; items: string[] }[];
  faqs: { q: string; a: string }[];
  sources: { label: string; href: string }[];
};

const HIGGSFIELD = {
  name: "Higgsfield",
  pricingUrl: "https://higgsfield.ai/pricing",
  free: { en: "Free tier with 0 credits; selected models only", zh: "免费版 0 积分，只能用部分模型" },
  entry: { en: "Starter: $19 a month for 270 credits", zh: "Starter：每月 $19，270 积分" },
  mid: { en: "Plus: $59 a month, or $30 a month billed yearly ($360), for 1,200 credits", zh: "Plus：每月 $59，年付合每月 $30（$360/年），1,200 积分" },
  top: {
    en: "Ultra: 3,000 credits for $99 the first month, then $129; 6,000 for $175, then $250; 9,000 for $259, then $375",
    zh: "Ultra：3,000 积分首月 $99、之后 $129；6,000 积分首月 $175、之后 $250；9,000 积分首月 $259、之后 $375",
  },
  rollover: { en: "Subscription credits do not roll over", zh: "订阅积分不结转到下个月" },
  extra: { en: "Credit packs and top-ups on top of a plan", zh: "套餐之外可以加购积分包" },
  models: {
    en: "Seedance 2.0 and 2.5, Kling 3.0 and more; Starter is limited to Seedance 2.0 Fast and Mini, Plus and above get every Seedance model",
    zh: "Seedance 2.0 和 2.5、Kling 3.0 等；Starter 只能用 Seedance 2.0 Fast 和 Mini，Plus 及以上可用全部 Seedance 模型",
  },
  example: { en: "Seedance 2.5: 35 credits per 5 s at 720p, 80 at 1080p", zh: "Seedance 2.5：720p 每 5 秒 35 积分，1080p 80 积分" },
  team: { en: "Teams: $60 a seat monthly or $45 yearly, 1,000 credits a seat", zh: "团队版：每席位每月 $60，年付 $45，每席位 1,000 积分" },
} as const;

const RUNWAY = {
  name: "Runway",
  pricingUrl: "https://runway.com/pricing",
  free: { en: "125 credits, once", zh: "一次性 125 积分" },
  entry: { en: "Standard: $15 a month, or $12 billed yearly, for 625 credits", zh: "Standard：每月 $15，年付合每月 $12，625 积分" },
  mid: { en: "Pro: $35 a month, or $28 billed yearly, for 2,250 credits", zh: "Pro：每月 $35，年付合每月 $28，2,250 积分" },
  top: { en: "Max: $95 a month, or $76 billed yearly, for 9,500 credits", zh: "Max：每月 $95，年付合每月 $76，9,500 积分" },
  rollover: { en: "Standard and Pro credits reset each cycle; Max credits roll over for one month", zh: "Standard 和 Pro 的积分每期清零；Max 的积分可以结转一个月" },
  extra: { en: "Extra credits from 1,000 at a time, and they never expire", zh: "可加购积分，每次至少 1,000，永不过期" },
  models: {
    en: "Gen-4.5, Aleph 2.0, Kling 4.0, Seedance 2.0 Pro; Pro and Max include unlimited Seedance 2.5",
    zh: "Gen-4.5、Aleph 2.0、Kling 4.0、Seedance 2.0 Pro；Pro 和 Max 含不限量 Seedance 2.5",
  },
  example: { en: "Gen-4.5: 60 credits per 5 s; Kling 4.0 at 1080p: 118 per 5 s", zh: "Gen-4.5：每 5 秒 60 积分；Kling 4.0 1080p：每 5 秒 118 积分" },
} as const;

const FEATURED = ["veo-3-1", "kling-4-0", "seedance-2-5", "wan-3-0"];

/** "Trial Pack" reads "Trial" before the word pack. */
function packName(name: string): string {
  return name.replace(/\s*pack$/i, "");
}

function list(items: string[], zh: boolean): string {
  if (items.length <= 1) return items.join("");
  return zh ? `${items.slice(0, -1).join("、")}和${items[items.length - 1]}` : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

function formatChecked(zh: boolean): string {
  const [y, m, d] = PLATFORM_FACTS_CHECKED.split("-").map(Number);
  if (zh) return `${y} 年 ${m} 月 ${d} 日`;
  const month = new Date(Date.UTC(y, m - 1, d)).toLocaleString("en-US", { month: "long", timeZone: "UTC" });
  return `${d} ${month} ${y}`;
}

/** What aivd.ai offers, from the live config. */
function ours(zh: boolean) {
  const packs = [...packOffers()].sort((a, b) => a.priceUsd - b.priceUsd);
  const smallest = packs[0];
  const largest = packs[packs.length - 1];
  const middle = packs[Math.floor(packs.length / 2)] ?? smallest;
  const gift = NEW_USER_GIFT.enabled ? NEW_USER_GIFT.credits : 0;
  const num = (value: number) => value.toLocaleString("en-US");
  const pack = (item: typeof smallest): string =>
    zh ? `${packName(item.name)} 积分包：一次性 ${usd(item.priceUsd)}，${num(item.credits)} 积分` : `${packName(item.name)} pack: ${usd(item.priceUsd)} once for ${num(item.credits)} credits`;
  const liveVideo = LANDING_MODELS.filter((model) => model.live && model.kind === "video");
  // The best-known models first, for sentences that name a few.
  const headline = [...FEATURED.map((slug) => liveVideo.find((model) => model.slug === slug)).filter((model): model is (typeof liveVideo)[number] => model !== undefined), ...liveVideo.filter((model) => !FEATURED.includes(model.slug))].map((model) => model.name);
  const seedance = liveVideo.find((model) => model.slug === "seedance-2-5");
  const seedanceRow = seedance ? landingPriceRows(seedance)[0] : undefined;
  return {
    gift,
    smallest,
    liveVideo,
    /** "Veo 3.1, Kling 4.0, Seedance 2.5 and more" / "Veo 3.1、Kling 4.0、Seedance 2.5 等". */
    few: (count: number) => (zh ? `${headline.slice(0, count).join("、")} 等` : `${headline.slice(0, count).join(", ")} and more`),
    free: gift
      ? zh
        ? `注册送 ${gift} 积分，${NEW_USER_GIFT.validDays} 天内有效，够生成几张图片`
        : `${gift} credits on sign-up, valid ${NEW_USER_GIFT.validDays} days: enough for a few images`
      : zh
        ? "没有免费积分"
        : "No free credits",
    entry: pack(smallest),
    mid: pack(middle),
    top: pack(largest),
    rollover: zh ? `积分包的积分 ${CREDIT_EXPIRATION.purchaseDays} 天内有效，不按月清零` : `Pack credits last ${CREDIT_EXPIRATION.purchaseDays} days; nothing resets monthly`,
    extra: zh ? "随时再买一个积分包，余额叠加" : "Buy another pack any time; balances add up",
    models: zh ? `${list(liveVideo.map((model) => model.name), true)}，共用一个积分余额` : `${list(liveVideo.map((model) => model.name), false)} on one credit balance`,
    example: seedanceRow
      ? zh
        ? `Seedance 2.5：${seedanceRow.option.zh} ${seedanceRow.credits} 积分（约合 ${seedanceRow.cost}）`
        : `Seedance 2.5: ${seedanceRow.credits} credits for ${seedanceRow.option.en} (about ${seedanceRow.cost})`
      : zh
        ? "每个模型的积分写在它的介绍页上"
        : "Each model page lists its credits",
    billing: subscriptionsEnabled()
      ? zh
        ? "积分包一次付清，也可以选月付或年付套餐"
        : "One-time packs, or a monthly or yearly plan"
      : zh
        ? "只卖一次性积分包，不订阅、不自动续费"
        : "One-time packs only: no subscription, no auto-renewal",
  };
}

function higgsfieldVsRunway(zh: boolean): PlatformComparePage {
  const t = (value: Bi) => (zh ? value.zh : value.en);
  const a = ours(zh);
  const checked = formatChecked(zh);
  const subscription = zh ? "按月或按年订阅" : "Monthly or yearly subscription";

  return {
    slug: "higgsfield-vs-runway",
    title: zh ? "Higgsfield 和 Runway 对比：价格、积分与模型" : "Higgsfield vs Runway: Pricing, Credits & Models",
    description: zh
      ? `Higgsfield 和 Runway 的套餐价格、每月积分、积分是否结转和可用模型逐项对比，数据核对于 ${checked}，另附不用订阅的 aivd.ai 积分包。`
      : `Higgsfield vs Runway, line by line: plan prices, monthly credits, rollover and video models, checked ${checked}. Plus a no-subscription option.`,
    h1: zh ? "Higgsfield 和 Runway 对比：价格、积分与模型" : "Higgsfield vs Runway: Pricing, Credits and Models",
    answer: zh
      ? `入门价 Runway 更低：Standard 每月 $15（年付合 $12），给 625 积分；Higgsfield Starter 每月 $19，给 270 积分，而且只能用 Seedance 2.0 Fast 和 Mini。高档位 Higgsfield 选择更多，Ultra 最高每月 9,000 积分；Runway Max 每月 $95 给 9,500 积分，并且是两家里唯一能把积分结转一个月的套餐。两家的积分单位不同，同样的积分数买到的视频长度不一样，要看具体模型的单价。两家都是订阅制；如果你只想按需付一次钱，aivd.ai 卖 ${usd(a.smallest.priceUsd)} 起的一次性积分包，可以用 ${a.few(3)}模型。以上价格核对于 ${checked}。`
      : `Runway is cheaper to start: Standard is $15 a month ($12 billed yearly) for 625 credits, while Higgsfield Starter is $19 for 270 credits and only runs Seedance 2.0 Fast and Mini. Higgsfield has more room at the top, up to 9,000 credits a month on Ultra; Runway Max is $95 for 9,500 credits and is the only plan of the two whose credits roll over, for one month. The two count credits differently, so compare the cost of the model you will use, not the credit totals. Both are subscriptions; if you would rather pay once, aivd.ai sells credit packs from ${usd(a.smallest.priceUsd)} for ${a.few(3)}. Prices checked on ${checked}.`,
    checked,
    columns: [zh ? "对比项" : "", HIGGSFIELD.name, RUNWAY.name, "aivd.ai"],
    rows: [
      { label: zh ? "付费方式" : "How you pay", cells: [subscription, subscription, a.billing] },
      { label: zh ? "免费额度" : "Free credits", cells: [t(HIGGSFIELD.free), t(RUNWAY.free), a.free] },
      { label: zh ? "入门档" : "Entry", cells: [t(HIGGSFIELD.entry), t(RUNWAY.entry), a.entry] },
      { label: zh ? "中间档" : "Middle", cells: [t(HIGGSFIELD.mid), t(RUNWAY.mid), a.mid] },
      { label: zh ? "最高档" : "Top", cells: [t(HIGGSFIELD.top), t(RUNWAY.top), a.top] },
      { label: zh ? "没用完的积分" : "Unused credits", cells: [t(HIGGSFIELD.rollover), t(RUNWAY.rollover), a.rollover] },
      { label: zh ? "加购积分" : "More credits", cells: [t(HIGGSFIELD.extra), t(RUNWAY.extra), a.extra] },
      { label: zh ? "视频模型" : "Video models", cells: [t(HIGGSFIELD.models), t(RUNWAY.models), a.models] },
      { label: zh ? "单条价格举例" : "Example cost", cells: [t(HIGGSFIELD.example), t(RUNWAY.example), a.example] },
    ],
    picks: [
      {
        name: HIGGSFIELD.name,
        title: zh ? "什么时候选 Higgsfield" : "Pick Higgsfield if",
        items: zh
          ? ["你主要用 Seedance，并且愿意订 Plus 或以上的套餐。", "你每月要用几千积分，需要 Ultra 那样的大档位。", `你要给团队开账号：${t(HIGGSFIELD.team)}。`]
          : ["You mostly generate with Seedance and will take Plus or above.", "You need several thousand credits a month, which Ultra covers.", `You are buying for a team. ${t(HIGGSFIELD.team)}.`],
      },
      {
        name: RUNWAY.name,
        title: zh ? "什么时候选 Runway" : "Pick Runway if",
        items: zh
          ? ["你想要最低的订阅入门价：$15 一个月，年付 $12。", "你要用 Runway 自家的 Gen-4.5 和 Aleph 2.0。", "你用量大，想要 Max 的积分结转，或者买永不过期的加购积分。"]
          : ["You want the lowest subscription entry price: $15 a month, $12 billed yearly.", "You want Runway's own Gen-4.5 and Aleph 2.0 models.", "You generate a lot and want Max's rollover or top-up credits that never expire."],
      },
      {
        name: "aivd.ai",
        title: zh ? "什么时候选 aivd.ai" : "Pick aivd.ai if",
        items: zh
          ? [
              `你不想订阅：积分包 ${usd(a.smallest.priceUsd)} 起，一次付清，${CREDIT_EXPIRATION.purchaseDays} 天内有效。`,
              `你想在一个余额里换着用 ${a.few(4)}模型。`,
              "你想在点生成之前就看到这次要用多少积分，失败自动退回。",
            ]
          : [
              `You would rather not subscribe: packs from ${usd(a.smallest.priceUsd)}, paid once, valid ${CREDIT_EXPIRATION.purchaseDays} days.`,
              `You want ${a.few(4)} on one balance.`,
              "You want to see the exact credits before each run, with failed runs refunded automatically.",
            ],
      },
    ],
    faqs: zh
      ? [
          { q: "Higgsfield 和 Runway 哪个便宜？", a: `入门价 Runway 便宜：Standard 每月 $15（年付 $12），Higgsfield Starter 每月 $19。不过两家的积分单位不同，比如 Higgsfield 上 Seedance 2.5 720p 每 5 秒 35 积分，Runway 上 Gen-4.5 每 5 秒 60 积分，所以要按你常用的模型来算。价格核对于 ${checked}。` },
          { q: "没用完的积分会留到下个月吗？", a: "Higgsfield 的订阅积分不结转。Runway 的 Standard 和 Pro 每期清零，Max 可以结转一个月，另外加购的积分永不过期。" },
          { q: "哪个有免费额度？", a: `Runway 注册给一次性 125 积分；Higgsfield 有免费版，但不给积分，只能用部分模型。aivd.ai 注册送 ${a.gift} 积分，${NEW_USER_GIFT.validDays} 天内有效，够生成几张图片。` },
          { q: "两家都能用 Kling 和 Seedance 吗？", a: "Runway 有 Kling 4.0 和 Seedance 2.0 Pro，Pro 和 Max 套餐含不限量 Seedance 2.5。Higgsfield 有 Seedance 2.0、2.5 和 Kling 3.0，但 Starter 只能用 Seedance 2.0 Fast 和 Mini。" },
          { q: "有不用订阅的选择吗？", a: `有。aivd.ai 卖一次性积分包，${usd(a.smallest.priceUsd)} 起，${CREDIT_EXPIRATION.purchaseDays} 天内有效，可以用 ${a.few(4)}模型，生成前显示积分，失败自动退回。` },
        ]
      : [
          { q: "Is Higgsfield or Runway cheaper?", a: `Runway is cheaper to start: Standard is $15 a month ($12 billed yearly) against $19 for Higgsfield Starter. The two count credits differently, though: Seedance 2.5 at 720p is 35 credits per 5 s on Higgsfield, and Gen-4.5 is 60 credits per 5 s on Runway, so work it out for the model you use most. Prices checked on ${checked}.` },
          { q: "Do unused credits roll over?", a: "Not on Higgsfield subscriptions. On Runway, Standard and Pro credits reset each cycle, Max credits roll over for one month, and extra credits you buy never expire." },
          { q: "Which one has free credits?", a: `Runway gives 125 credits once when you sign up. Higgsfield has a free tier with no credits and a limited set of models. aivd.ai gives ${a.gift} credits on sign-up, valid ${NEW_USER_GIFT.validDays} days, enough for a few images.` },
          { q: "Can I use Kling and Seedance on both?", a: "Runway has Kling 4.0 and Seedance 2.0 Pro, and its Pro and Max plans include unlimited Seedance 2.5. Higgsfield has Seedance 2.0, Seedance 2.5 and Kling 3.0, but Starter only runs Seedance 2.0 Fast and Mini." },
          { q: "Is there an option without a subscription?", a: `Yes. aivd.ai sells one-time credit packs from ${usd(a.smallest.priceUsd)}, valid ${CREDIT_EXPIRATION.purchaseDays} days, for ${a.few(4)}, with the cost shown before each run and failed runs refunded.` },
        ],
    sources: [
      { label: zh ? "Higgsfield 官方价格页" : "Higgsfield pricing", href: HIGGSFIELD.pricingUrl },
      { label: zh ? "Runway 官方价格页" : "Runway pricing", href: RUNWAY.pricingUrl },
    ],
  };
}

export function platformComparePage(slug: string, zh: boolean): PlatformComparePage | null {
  if (slug === "higgsfield-vs-runway") return higgsfieldVsRunway(zh);
  return null;
}

export type PublishedPrices = {
  name: string;
  rows: { label: string; value: string }[];
  source: { label: string; href: string };
  /** ISO date the source was read. */
  checked: string;
};

/**
 * A competitor's own published prices, for its alternative page, with the
 * page they were copied from and the date. Only competitors whose pricing
 * page has been read and recorded above have them.
 */
export function publishedPrices(slug: string, zh: boolean): PublishedPrices | null {
  const source = slug === "higgsfield" ? HIGGSFIELD : slug === "runway" ? RUNWAY : null;
  if (!source) return null;
  const t = (value: Bi) => (zh ? value.zh : value.en);
  return {
    name: source.name,
    rows: [
      { label: zh ? "免费额度" : "Free credits", value: t(source.free) },
      { label: zh ? "入门档" : "Entry", value: t(source.entry) },
      { label: zh ? "中间档" : "Middle", value: t(source.mid) },
      { label: zh ? "最高档" : "Top", value: t(source.top) },
      { label: zh ? "没用完的积分" : "Unused credits", value: t(source.rollover) },
      { label: zh ? "视频模型" : "Video models", value: t(source.models) },
      { label: zh ? "单条价格举例" : "Example cost", value: t(source.example) },
    ],
    source: { label: zh ? `${source.name} 官方价格页` : `${source.name} pricing page`, href: source.pricingUrl },
    checked: PLATFORM_FACTS_CHECKED,
  };
}
