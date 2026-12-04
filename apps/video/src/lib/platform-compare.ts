/**
 * Platform-vs-platform comparisons (/compare/higgsfield-vs-runway): two other
 * AI video sites side by side, with aivd.ai as a third column. Their figures
 * are copied by hand from their own pricing pages on the page's check date
 * and must be re-checked before that date is moved; ours are read from the
 * same config the generator and billing use.
 */
import { CREDIT_EXPIRATION, NEW_USER_GIFT } from "@/config/pricing-user";
import { LANDING_MODELS, landingPriceRows } from "@/lib/model-landing";
import { packOffers, usd } from "@/lib/pricing-offers";
import { subscriptionsEnabled } from "@/lib/subscriptions";

/** When Higgsfield's and Runway's pricing pages were last read (ISO date). */
export const PLATFORM_FACTS_CHECKED = "2026-12-03";

/** When OpenArt's and Magnific's pricing pages, and Higgsfield's for those pages, were last read. */
const OPENART_FACTS_CHECKED = "2026-12-04";

export const PLATFORM_COMPARE_SLUGS = ["higgsfield-vs-runway", "openart-vs-higgsfield", "magnific-vs-higgsfield"] as const;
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
  /** The check date as an ISO date, for dateModified. */
  checkedIso: string;
  /** Alternative pages for the platforms compared, where we have one. */
  related: { label: string; path: string }[];
  /** Row label, then the two platforms, then aivd.ai. */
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

/** Read from https://openart.ai/pricing, individual plans, both billing tabs. */
const OPENART = {
  name: "OpenArt",
  pricingUrl: "https://openart.ai/pricing",
  free: { en: "40 trial credits, once, valid 7 days; about 40 images", zh: "一次性 40 试用积分，7 天有效；约 40 张图片" },
  entry: { en: "Starter: $14 a month, or $13 billed yearly, for 4,000 credits", zh: "Starter：每月 $14，年付合每月 $13，4,000 积分" },
  mid: { en: "Plus: $34 a month, or $27 billed yearly, for 12,000 credits; Pro: $56, or $44, for 24,000", zh: "Plus：每月 $34，年付合 $27，12,000 积分；Pro：每月 $56，年付合 $44，24,000 积分" },
  top: { en: "Wonder: $240 a month, or $175 billed yearly, for 106,000 credits", zh: "Wonder：每月 $240，年付合每月 $175，106,000 积分" },
  rollover: { en: "Subscription credits do not carry over; they reset every 30 days", zh: "订阅积分不结转，每 30 天重置" },
  extra: { en: "Add-on of 5,000 credits for $15 a month, on Plus and above", zh: "Plus 及以上可加购，每月 $15 加 5,000 积分" },
  models: { en: "Over 100 image, video and audio models on every paid plan; the pricing page does not name them", zh: "所有付费套餐可用 100 多个图片、视频和音频模型；价格页没有逐个列出" },
  example: { en: "OpenArt's own estimate: Starter covers about 50 videos or 4,000 images a month", zh: "OpenArt 自己的估算：Starter 每月约 50 条视频或 4,000 张图片" },
} as const;

/**
 * Read from https://www.magnific.com/pricing, individual plans, both billing
 * tabs. freepik.com/pricing redirects there: Freepik now trades as Magnific.
 */
const MAGNIFIC = {
  name: "Magnific",
  pricingUrl: "https://www.magnific.com/pricing",
  free: { en: "The pricing page lists no free credit allowance", zh: "价格页没有列出免费积分额度" },
  entry: { en: "Premium: $20 a month for 20,000 credits, or $14.50 a month billed yearly for 240,000 a year", zh: "Premium：每月 $20，20,000 积分；年付合每月 $14.50，全年 240,000 积分" },
  mid: { en: "Plus: $45 a month for 45,000 credits, or $33.75 a month billed yearly for 600,000 a year", zh: "Plus：每月 $45，45,000 积分；年付合每月 $33.75，全年 600,000 积分" },
  top: {
    en: "Pro: $110 a month for 112,500 credits, or $82.50 a month billed yearly for 1.5 million a year; a larger Pro tier is also sold",
    zh: "Pro：每月 $110，112,500 积分；年付合每月 $82.50，全年 150 万积分；另有更大的 Pro 档",
  },
  rollover: {
    en: "Yearly plans: credits are valid for 1 year with no monthly reset. The page does not say for monthly billing",
    zh: "年付套餐：积分一年内有效，不按月清零。月付的情况价格页没有写",
  },
  extra: { en: "Credit top-ups at any time on every paid plan", zh: "所有付费套餐都可以随时加购积分" },
  models: {
    en: "Kling, Seedance, Veo, Wan, MiniMax and other video models, plus image and audio models and a stock library, on every paid plan",
    zh: "所有付费套餐可用 Kling、Seedance、Veo、Wan、MiniMax 等视频模型，另有图片、音频模型和素材库",
  },
  example: { en: "Seedance 2.5 at 720p: 1,760 credits per 4 s; Kling 4.0 at 1080p: 840 per 3 s", zh: "Seedance 2.5 720p：每 4 秒 1,760 积分；Kling 4.0 1080p：每 3 秒 840 积分" },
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

function formatChecked(zh: boolean, iso: string = PLATFORM_FACTS_CHECKED): string {
  const [y, m, d] = iso.split("-").map(Number);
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
    checkedIso: PLATFORM_FACTS_CHECKED,
    related: [
      { label: zh ? "Higgsfield 替代方案" : "Higgsfield alternative", path: "/alternatives/higgsfield" },
      { label: zh ? "Runway 替代方案" : "Runway alternative", path: "/alternatives/runway" },
    ],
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

function openartVsHiggsfield(zh: boolean): PlatformComparePage {
  const t = (value: Bi) => (zh ? value.zh : value.en);
  const a = ours(zh);
  const checked = formatChecked(zh, OPENART_FACTS_CHECKED);
  const subscription = zh ? "按月或按年订阅" : "Monthly or yearly subscription";
  const days = CREDIT_EXPIRATION.purchaseDays;
  // Higgsfield lines that were read again on this page's check date.
  const hfModels = zh ? "Seedance、Kling 3.0 等模型；Starter 只能用 Seedance 2.0 Fast 和 Mini" : "Seedance, Kling 3.0 and other models; Starter is limited to Seedance 2.0 Fast and Mini";
  const hfExample = zh ? "随模型、时长和分辨率变化，见它的价格表" : "Varies by model, length and resolution; see its pricing table";

  return {
    slug: "openart-vs-higgsfield",
    title: zh ? "OpenArt 和 Higgsfield 对比：价格、积分与模型" : "OpenArt vs Higgsfield: Pricing, Credits & Models",
    description: zh
      ? `OpenArt 和 Higgsfield 的套餐价格、每月积分、积分是否结转和免费额度逐项对比，数据核对于 ${checked}，另附不用订阅的 aivd.ai 积分包。`
      : `OpenArt vs Higgsfield, line by line: plan prices, monthly credits, rollover and free tiers, checked ${checked}. Plus a no-subscription option.`,
    h1: zh ? "OpenArt 和 Higgsfield 对比：价格、积分与模型" : "OpenArt vs Higgsfield: Pricing, Credits and Models",
    answer: zh
      ? `入门价 OpenArt 更低：Starter 每月 $14（年付合 $13），给 4,000 积分；Higgsfield Starter 每月 $19，给 270 积分，而且只能用 Seedance 2.0 Fast 和 Mini。两家的积分不是一个单位，不能直接比数量：OpenArt 自己估算 4,000 积分约 50 条视频或 4,000 张图片，Higgsfield 每条视频的积分随模型变化。两家的订阅积分都不结转。如果不想订阅，aivd.ai 卖一次性积分包，${usd(a.smallest.priceUsd)} 起，${days} 天内有效。两家的数字于 ${checked} 核对自官方价格页。`
      : `OpenArt is cheaper to start: Starter is $14 a month ($13 billed yearly) for 4,000 credits, while Higgsfield Starter is $19 for 270 credits and only runs Seedance 2.0 Fast and Mini. The two credits are not the same unit, so the counts do not compare directly: OpenArt estimates 4,000 credits at about 50 videos or 4,000 images, and Higgsfield's cost per video depends on the model. Neither rolls subscription credits over. If you would rather not subscribe, aivd.ai sells one-time credit packs from ${usd(a.smallest.priceUsd)}, valid ${days} days. Both sets of figures were checked against the official pricing pages on ${checked}.`,
    checked,
    checkedIso: OPENART_FACTS_CHECKED,
    related: [{ label: zh ? "Higgsfield 替代方案" : "Higgsfield alternative", path: "/alternatives/higgsfield" }],
    columns: [zh ? "对比项" : "", OPENART.name, HIGGSFIELD.name, "aivd.ai"],
    rows: [
      { label: zh ? "付费方式" : "How you pay", cells: [subscription, subscription, a.billing] },
      { label: zh ? "免费额度" : "Free credits", cells: [t(OPENART.free), t(HIGGSFIELD.free), a.free] },
      { label: zh ? "入门档" : "Entry", cells: [t(OPENART.entry), t(HIGGSFIELD.entry), a.entry] },
      { label: zh ? "中间档" : "Middle", cells: [t(OPENART.mid), t(HIGGSFIELD.mid), a.mid] },
      { label: zh ? "最高档" : "Top", cells: [t(OPENART.top), t(HIGGSFIELD.top), a.top] },
      { label: zh ? "没用完的积分" : "Unused credits", cells: [t(OPENART.rollover), t(HIGGSFIELD.rollover), a.rollover] },
      { label: zh ? "加购积分" : "More credits", cells: [t(OPENART.extra), t(HIGGSFIELD.extra), a.extra] },
      { label: zh ? "模型" : "Models", cells: [t(OPENART.models), hfModels, a.models] },
      { label: zh ? "用量举例" : "What it covers", cells: [t(OPENART.example), hfExample, a.example] },
    ],
    picks: [
      {
        name: OPENART.name,
        title: zh ? "什么时候选 OpenArt" : "Pick OpenArt if",
        items: zh
          ? ["你图片和视频都做，想要最低的订阅入门价：$14 一个月，年付 $13。", "你要用它的角色一致性和 Director 分镜工具。", "你用量很大：Wonder 每月 106,000 积分。"]
          : ["You make images as well as video and want the lowest subscription entry price: $14 a month, $13 billed yearly.", "You want its consistent characters and the Director storyboard tool.", "You generate a great deal: Wonder is 106,000 credits a month."],
      },
      {
        name: HIGGSFIELD.name,
        title: zh ? "什么时候选 Higgsfield" : "Pick Higgsfield if",
        items: zh
          ? ["你主要做视频，要用 Higgsfield 自家的预设和应用。", "你主要用 Seedance，并且愿意订 Plus 或以上的套餐。", "年付能接受：Plus 年付合每月 $30，比月付 $59 低不少。"]
          : ["You mostly make video and want Higgsfield's own presets and apps.", "You mostly generate with Seedance and will take Plus or above.", "You are fine paying yearly: Plus is $30 a month billed yearly against $59 monthly."],
      },
      {
        name: "aivd.ai",
        title: zh ? "什么时候选 aivd.ai" : "Pick aivd.ai if",
        items: zh
          ? [`你不想订阅：积分包 ${usd(a.smallest.priceUsd)} 起，一次付清，${days} 天内有效。`, `你想在一个余额里换着用 ${a.few(4)}模型。`, "你想在点生成之前就看到这次要用多少积分，失败自动退回。"]
          : [`You would rather not subscribe: packs from ${usd(a.smallest.priceUsd)}, paid once, valid ${days} days.`, `You want ${a.few(4)} on one balance.`, "You want to see the exact credits before each run, with failed runs refunded automatically."],
      },
    ],
    faqs: zh
      ? [
          { q: "OpenArt 和 Higgsfield 哪个便宜？", a: "入门价 OpenArt 便宜：Starter 每月 $14（年付 $13），Higgsfield Starter 每月 $19。不过两家的积分不是一个单位，OpenArt 的 4,000 积分按它自己的估算约 50 条视频，Higgsfield 的 270 积分能做多少条要看模型，所以要按你常用的模型来算。" },
          { q: "没用完的积分会留到下个月吗？", a: "都不会。OpenArt 的订阅积分每 30 天重置，不结转；Higgsfield 的订阅积分也不结转。" },
          { q: "哪个有免费额度？", a: `OpenArt 给一次性 40 试用积分，7 天有效，只够生成图片。Higgsfield 有免费版，但不给积分，只能用部分模型。aivd.ai 注册送 ${a.gift} 积分，${NEW_USER_GIFT.validDays} 天内有效，够生成几张图片。` },
          { q: "积分不够可以加购吗？", a: "OpenArt 的 Plus 及以上套餐可以加购，每月 $15 加 5,000 积分。Higgsfield 在订阅之外另售积分包。" },
          { q: "有不用订阅的选择吗？", a: `有。aivd.ai 卖一次性积分包，${usd(a.smallest.priceUsd)} 起，${days} 天内有效，可以用 ${a.few(4)}模型，生成前显示积分，失败自动退回。` },
        ]
      : [
          { q: "Is OpenArt or Higgsfield cheaper?", a: "OpenArt is cheaper to start: Starter is $14 a month ($13 billed yearly) against $19 for Higgsfield Starter. The credits are different units, though. OpenArt estimates its 4,000 credits at about 50 videos, while what Higgsfield's 270 credits cover depends on the model, so work it out for the model you use most." },
          { q: "Do unused credits roll over?", a: "On neither. OpenArt subscription credits reset every 30 days and do not carry over, and Higgsfield subscription credits do not roll over." },
          { q: "Which one has free credits?", a: `OpenArt gives 40 trial credits once, valid 7 days, which covers images only. Higgsfield has a free tier with no credits and a limited set of models. aivd.ai gives ${a.gift} credits on sign-up, valid ${NEW_USER_GIFT.validDays} days, enough for a few images.` },
          { q: "Can I buy more credits when I run out?", a: "On OpenArt, Plus and above can add 5,000 credits for $15 a month. Higgsfield sells credit packs on top of a subscription." },
          { q: "Is there an option without a subscription?", a: `Yes. aivd.ai sells one-time credit packs from ${usd(a.smallest.priceUsd)}, valid ${days} days, for ${a.few(4)}, with the cost shown before each run and failed runs refunded.` },
        ],
    sources: [
      { label: zh ? "OpenArt 官方价格页" : "OpenArt pricing", href: OPENART.pricingUrl },
      { label: zh ? "Higgsfield 官方价格页" : "Higgsfield pricing", href: HIGGSFIELD.pricingUrl },
    ],
  };
}

function magnificVsHiggsfield(zh: boolean): PlatformComparePage {
  const t = (value: Bi) => (zh ? value.zh : value.en);
  const a = ours(zh);
  const checked = formatChecked(zh, OPENART_FACTS_CHECKED);
  const subscription = zh ? "按月或按年订阅" : "Monthly or yearly subscription";
  const days = CREDIT_EXPIRATION.purchaseDays;
  const hfModels = zh ? "Seedance、Kling 3.0 等模型；Starter 只能用 Seedance 2.0 Fast 和 Mini" : "Seedance, Kling 3.0 and other models; Starter is limited to Seedance 2.0 Fast and Mini";
  const hfExample = zh ? "随模型、时长和分辨率变化，见它的价格表" : "Varies by model, length and resolution; see its pricing table";

  return {
    slug: "magnific-vs-higgsfield",
    title: zh ? "Magnific 和 Higgsfield 对比：价格、积分与模型" : "Magnific vs Higgsfield: Pricing, Credits & Models",
    description: zh
      ? `Magnific（原 Freepik）和 Higgsfield 的套餐价格、积分、积分有效期和可用模型逐项对比，数据核对于 ${checked}，另附不用订阅的 aivd.ai 积分包。`
      : `Magnific (formerly Freepik) vs Higgsfield: plan prices, credits, rollover and video models, checked ${checked}. Plus a no-subscription option.`,
    h1: zh ? "Magnific（原 Freepik）和 Higgsfield 对比：价格、积分与模型" : "Magnific (formerly Freepik) vs Higgsfield: Pricing, Credits and Models",
    answer: zh
      ? `Magnific 就是原来的 Freepik，freepik.com 的价格页现在跳转到 magnific.com。入门价两家接近：Magnific Premium 每月 $20（年付合 $14.50），Higgsfield Starter 每月 $19。差别在积分怎么给：Magnific 年付是一次给全年积分，一年内有效，不按月清零；Higgsfield 的订阅积分每期作废，不结转。两家的积分不是一个单位，数量不能直接比。如果不想订阅，aivd.ai 卖一次性积分包，${usd(a.smallest.priceUsd)} 起，${days} 天内有效。两家的数字于 ${checked} 核对自官方价格页。`
      : `Magnific is the new name of Freepik; freepik.com's pricing page now redirects to magnific.com. The two start close together: Magnific Premium is $20 a month ($14.50 billed yearly) and Higgsfield Starter is $19 a month. The difference is how credits arrive. A yearly Magnific plan grants the whole year's credits, valid for 1 year with no monthly reset, while Higgsfield subscription credits expire each cycle and do not roll over. The two credits are not the same unit, so the counts do not compare directly. If you would rather not subscribe, aivd.ai sells one-time credit packs from ${usd(a.smallest.priceUsd)}, valid ${days} days. Both sets of figures were checked against the official pricing pages on ${checked}.`,
    checked,
    checkedIso: OPENART_FACTS_CHECKED,
    related: [{ label: zh ? "Higgsfield 替代方案" : "Higgsfield alternative", path: "/alternatives/higgsfield" }],
    columns: [zh ? "对比项" : "", MAGNIFIC.name, HIGGSFIELD.name, "aivd.ai"],
    rows: [
      { label: zh ? "付费方式" : "How you pay", cells: [subscription, subscription, a.billing] },
      { label: zh ? "免费额度" : "Free credits", cells: [t(MAGNIFIC.free), t(HIGGSFIELD.free), a.free] },
      { label: zh ? "入门档" : "Entry", cells: [t(MAGNIFIC.entry), t(HIGGSFIELD.entry), a.entry] },
      { label: zh ? "中间档" : "Middle", cells: [t(MAGNIFIC.mid), t(HIGGSFIELD.mid), a.mid] },
      { label: zh ? "最高档" : "Top", cells: [t(MAGNIFIC.top), t(HIGGSFIELD.top), a.top] },
      { label: zh ? "没用完的积分" : "Unused credits", cells: [t(MAGNIFIC.rollover), t(HIGGSFIELD.rollover), a.rollover] },
      { label: zh ? "加购积分" : "More credits", cells: [t(MAGNIFIC.extra), t(HIGGSFIELD.extra), a.extra] },
      { label: zh ? "模型" : "Models", cells: [t(MAGNIFIC.models), hfModels, a.models] },
      { label: zh ? "单条价格举例" : "Example cost", cells: [t(MAGNIFIC.example), hfExample, a.example] },
    ],
    picks: [
      {
        name: MAGNIFIC.name,
        title: zh ? "什么时候选 Magnific" : "Pick Magnific if",
        items: zh
          ? ["你除了 AI 生成，还要用素材库里的照片、矢量图和视频。", "你愿意年付，想要一年内有效、不按月清零的积分。", "你要用它的放大工具和设计编辑工具。"]
          : ["You want the stock library of photos, vectors and video as well as AI generation.", "You will pay yearly and want credits that last the year instead of resetting each month.", "You want its upscalers and design editing tools."],
      },
      {
        name: HIGGSFIELD.name,
        title: zh ? "什么时候选 Higgsfield" : "Pick Higgsfield if",
        items: zh
          ? ["你主要做视频，要用 Higgsfield 自家的预设和应用。", "你主要用 Seedance，并且愿意订 Plus 或以上的套餐。", `你要给团队开账号：${t(HIGGSFIELD.team)}。`]
          : ["You mostly make video and want Higgsfield's own presets and apps.", "You mostly generate with Seedance and will take Plus or above.", `You are buying for a team. ${t(HIGGSFIELD.team)}.`],
      },
      {
        name: "aivd.ai",
        title: zh ? "什么时候选 aivd.ai" : "Pick aivd.ai if",
        items: zh
          ? [`你不想订阅：积分包 ${usd(a.smallest.priceUsd)} 起，一次付清，${days} 天内有效。`, `你想在一个余额里换着用 ${a.few(4)}模型。`, "你想在点生成之前就看到这次要用多少积分，失败自动退回。"]
          : [`You would rather not subscribe: packs from ${usd(a.smallest.priceUsd)}, paid once, valid ${days} days.`, `You want ${a.few(4)} on one balance.`, "You want to see the exact credits before each run, with failed runs refunded automatically."],
      },
    ],
    faqs: zh
      ? [
          { q: "Magnific 和 Freepik 是同一家吗？", a: "是。Freepik 已改名为 Magnific，freepik.com 的价格页现在跳转到 magnific.com，页面标题写着“原 Freepik”。" },
          { q: "Magnific 和 Higgsfield 哪个便宜？", a: "月付入门价接近：Magnific Premium 每月 $20，Higgsfield Starter 每月 $19。年付 Magnific Premium 合每月 $14.50。两家的积分不是一个单位，要按你常用的模型来算：Magnific 上 Seedance 2.5 720p 每 4 秒 1,760 积分，Premium 月付的 20,000 积分按它的估算约 9 条 5 秒视频。" },
          { q: "没用完的积分会留到下个月吗？", a: "Magnific 年付套餐的积分一年内有效，不按月清零；月付的情况它的价格页没有写。Higgsfield 的订阅积分不结转。" },
          { q: "两家都能用 Kling 和 Seedance 吗？", a: "都能。Magnific 的价格页列了 Kling 2.5、3.0 Pro、4.0 和 Seedance 2.0、2.5 等。Higgsfield 有 Seedance 和 Kling 3.0，但 Starter 只能用 Seedance 2.0 Fast 和 Mini。" },
          { q: "有不用订阅的选择吗？", a: `有。aivd.ai 卖一次性积分包，${usd(a.smallest.priceUsd)} 起，${days} 天内有效，可以用 ${a.few(4)}模型，生成前显示积分，失败自动退回。` },
        ]
      : [
          { q: "Are Magnific and Freepik the same company?", a: "Yes. Freepik now trades as Magnific: freepik.com's pricing page redirects to magnific.com, and the page title reads \"formerly Freepik\"." },
          { q: "Is Magnific or Higgsfield cheaper?", a: "On monthly billing they start close: Magnific Premium is $20 a month and Higgsfield Starter is $19. Billed yearly, Magnific Premium works out at $14.50 a month. The credits are different units, so work it out for the model you use most: on Magnific, Seedance 2.5 at 720p is 1,760 credits per 4 s, and by its own estimate the 20,000 credits of monthly Premium cover about 9 five-second videos." },
          { q: "Do unused credits roll over?", a: "On a yearly Magnific plan, credits are valid for 1 year with no monthly reset; its pricing page does not say what happens on monthly billing. Higgsfield subscription credits do not roll over." },
          { q: "Can I use Kling and Seedance on both?", a: "Yes. Magnific's pricing page lists Kling 2.5, 3.0 Pro and 4.0 and Seedance 2.0 and 2.5, among others. Higgsfield has Seedance and Kling 3.0, but Starter only runs Seedance 2.0 Fast and Mini." },
          { q: "Is there an option without a subscription?", a: `Yes. aivd.ai sells one-time credit packs from ${usd(a.smallest.priceUsd)}, valid ${days} days, for ${a.few(4)}, with the cost shown before each run and failed runs refunded.` },
        ],
    sources: [
      { label: zh ? "Magnific 官方价格页" : "Magnific pricing", href: MAGNIFIC.pricingUrl },
      { label: zh ? "Higgsfield 官方价格页" : "Higgsfield pricing", href: HIGGSFIELD.pricingUrl },
    ],
  };
}

export function platformComparePage(slug: string, zh: boolean): PlatformComparePage | null {
  if (slug === "magnific-vs-higgsfield") return magnificVsHiggsfield(zh);
  if (slug === "higgsfield-vs-runway") return higgsfieldVsRunway(zh);
  if (slug === "openart-vs-higgsfield") return openartVsHiggsfield(zh);
  return null;
}
