/**
 * Guides about another platform's pricing: /guides/<platform>-pricing. People
 * search for what a platform costs before they look for an alternative, so
 * the page answers that question first, from the platform's own pricing page,
 * and only then says what the same money buys here.
 *
 * The other platform's figures are copied by hand from the source named in
 * each entry on its `checked` date, and must be read again before that date
 * is moved. Per-credit prices are our arithmetic on those figures and are
 * labelled as such. Everything about aivd.ai is read from the pricing config.
 */
import { CREDIT_EXPIRATION, NEW_USER_GIFT } from "@/config/pricing-user";
import type { HelpArticle, HelpSlug } from "@/lib/help-articles";
import { LANDING_MODELS, landingPriceRows } from "@/lib/model-landing";
import { packOffers, usd } from "@/lib/pricing-offers";

export type PlatformGuide = Omit<HelpArticle, "slug" | "related"> & { slug: string; related: HelpSlug[]; source: string };

type Plan = { name: string; credits: number; monthlyUsd: number; firstMonthUsd?: number; yearlyPerMonthUsd: number; yearlyBilledUsd: number };

/** Read from https://higgsfield.ai/pricing.md (prices for the United States). */
const HIGGSFIELD = {
  slug: "higgsfield-pricing",
  name: "Higgsfield",
  source: "https://higgsfield.ai/pricing",
  checked: "2026-12-04",
  plans: [
    { name: "Starter", credits: 270, monthlyUsd: 19, yearlyPerMonthUsd: 19, yearlyBilledUsd: 228 },
    { name: "Plus", credits: 1200, monthlyUsd: 59, yearlyPerMonthUsd: 30, yearlyBilledUsd: 360 },
    { name: "Ultra", credits: 3000, monthlyUsd: 129, firstMonthUsd: 99, yearlyPerMonthUsd: 45, yearlyBilledUsd: 540 },
    { name: "Ultra", credits: 6000, monthlyUsd: 250, firstMonthUsd: 175, yearlyPerMonthUsd: 80, yearlyBilledUsd: 960 },
    { name: "Ultra", credits: 9000, monthlyUsd: 375, firstMonthUsd: 259, yearlyPerMonthUsd: 115, yearlyBilledUsd: 1380 },
  ] satisfies Plan[],
} as const;

type KlingPlan = { name: string; credits: number; listUsd: number; promoUsd: number; renewUsd: number; yearFirstUsd: number; yearRenewUsd: number };

/**
 * Read from Kling AI's membership page, monthly and yearly tabs, signed out.
 * Both tabs carried a limited-time discount on the check date, so the list
 * price is kept apart from the discounted one.
 */
const KLING = {
  slug: "kling-ai-pricing",
  name: "Kling AI",
  source: "https://kling.ai/app/membership/membership-plan",
  checked: "2026-12-04",
  plans: [
    { name: "Standard", credits: 660, listUsd: 10, promoUsd: 6.5, renewUsd: 8.8, yearFirstUsd: 60, yearRenewUsd: 79.2 },
    { name: "Pro", credits: 3000, listUsd: 37, promoUsd: 24, renewUsd: 32.56, yearFirstUsd: 222, yearRenewUsd: 293.04 },
    { name: "Premier", credits: 18000, listUsd: 207, promoUsd: 135, renewUsd: 181.99, yearFirstUsd: 1242, yearRenewUsd: 1639.99 },
    { name: "Ultra+", credits: 57000, listUsd: 619, promoUsd: 402, renewUsd: 544.99, yearFirstUsd: 3714, yearRenewUsd: 4902.99 },
  ] satisfies KlingPlan[],
} as const;

const SLUGS = [HIGGSFIELD.slug, KLING.slug] as const;

const n = (value: number) => value.toLocaleString("en-US");
const money = (value: number) => `$${value.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 2 })}`;
/** Dollars for a hundred credits, the unit Kling AI quotes. */
const perHundred = (usdValue: number, credits: number) => `$${((usdValue / credits) * 100).toFixed(2)}`;
/** Dollars for one credit, to a tenth of a cent. */
const perCredit = (usdValue: number, credits: number) => `$${(usdValue / credits).toFixed(3)}`;

/** The guides that are published; they need a credit pack on sale to compare with. */
export function platformGuideSlugs(): string[] {
  return packOffers().length ? [...SLUGS] : [];
}

/** What the same need costs here, read from the pricing config. */
function ourOffer(zh: boolean) {
  const packs = packOffers();
  const pack = packs.reduce((a, b) => (b.priceUsd < a.priceUsd ? b : a));
  const days = CREDIT_EXPIRATION.purchaseDays;
  const gift = NEW_USER_GIFT.enabled ? NEW_USER_GIFT.credits : 0;
  const cheapest = LANDING_MODELS.filter((model) => model.live && model.kind === "video")
    .flatMap((model) => {
      const row = landingPriceRows(model)[0];
      return row ? [{ name: model.name, credits: row.credits }] : [];
    })
    .sort((a, b) => a.credits - b.credits)[0];
  const clips = cheapest ? Math.floor(pack.credits / cheapest.credits) : 0;

  const ours = cheapest
    ? zh
      ? `aivd.ai 的做法不同：最小的积分包 ${usd(pack.priceUsd)}，含 ${n(pack.credits)} 积分，${days} 天有效，一次性付款，不会自动续费。最便宜的视频模型 ${cheapest.name} 每条最低 ${cheapest.credits} 积分，这个包大约能生成 ${clips} 条。`
      : `aivd.ai works differently: the smallest credit pack is ${usd(pack.priceUsd)} for ${n(pack.credits)} credits, valid for ${days} days, paid once with no renewal. The cheapest video model, ${cheapest.name}, starts at ${cheapest.credits} credits a clip, so that pack covers about ${clips} clips.`
    : zh
      ? `aivd.ai 的做法不同：最小的积分包 ${usd(pack.priceUsd)}，含 ${n(pack.credits)} 积分，${days} 天有效，一次性付款，不会自动续费。`
      : `aivd.ai works differently: the smallest credit pack is ${usd(pack.priceUsd)} for ${n(pack.credits)} credits, valid for ${days} days, paid once with no renewal.`;

  const free = gift ? (zh ? `新注册的账号送 ${gift} 积分，可以先试再决定。` : `New accounts get ${gift} free credits to try it first.`) : "";
  return zh ? `${ours}${free}` : `${ours} ${free}`.trim();
}

const RELATED: HelpSlug[] = ["pay-as-you-go-credits", "credit-expiry", "credits-per-video", "cancel-subscription"];

export function platformGuide(slug: string, zh: boolean): PlatformGuide | null {
  if (!platformGuideSlugs().includes(slug)) return null;
  if (slug === HIGGSFIELD.slug) return higgsfieldGuide(zh);
  if (slug === KLING.slug) return klingGuide(zh);
  return null;
}

function higgsfieldGuide(zh: boolean): PlatformGuide {
  const { slug, name, plans, checked, source } = HIGGSFIELD;
  const host = source.replace("https://", "");
  const [starter, plus] = plans;
  const dearest = plans[plans.length - 1];
  const offer = ourOffer(zh);

  const planLine = (plan: Plan) => {
    const monthly = plan.firstMonthUsd ? (zh ? `月付首月 ${money(plan.firstMonthUsd)}，之后每月 ${money(plan.monthlyUsd)}` : `${money(plan.firstMonthUsd)} for the first month on monthly billing, then ${money(plan.monthlyUsd)} a month`) : zh ? `月付每月 ${money(plan.monthlyUsd)}` : `${money(plan.monthlyUsd)} a month on monthly billing`;
    return zh
      ? `${plan.name}，每月 ${n(plan.credits)} 积分：${monthly}；年付合每月 ${money(plan.yearlyPerMonthUsd)}（一次付 ${money(plan.yearlyBilledUsd)}）。`
      : `${plan.name}, ${n(plan.credits)} credits a month: ${monthly}; ${money(plan.yearlyPerMonthUsd)} a month billed yearly (${money(plan.yearlyBilledUsd)} up front).`;
  };

  const creditLine = (plan: Plan) =>
    zh
      ? `${plan.name}（${n(plan.credits)} 积分）：月付每积分约 ${perCredit(plan.monthlyUsd, plan.credits)}，年付约 ${perCredit(plan.yearlyPerMonthUsd, plan.credits)}。`
      : `${plan.name} (${n(plan.credits)} credits): about ${perCredit(plan.monthlyUsd, plan.credits)} a credit on monthly billing, ${perCredit(plan.yearlyPerMonthUsd, plan.credits)} billed yearly.`;

  const en = {
    question: `${name} Pricing: Plans, Credits and Rollover`,
    description: `${name} costs from ${money(starter.monthlyUsd)} a month for ${n(starter.credits)} credits to ${money(dearest.monthlyUsd)} for ${n(dearest.credits)}. Subscription credits do not roll over. Checked ${checked}.`,
    answer: `${name} has a free plan with no monthly credits and paid plans from ${money(starter.monthlyUsd)} a month (${starter.name}, ${n(starter.credits)} credits) to ${money(dearest.monthlyUsd)} a month (${dearest.name}, ${n(dearest.credits)} credits). ${plus.name} is ${money(plus.monthlyUsd)} a month or ${money(plus.yearlyPerMonthUsd)} a month billed yearly for ${n(plus.credits)} credits. Subscription credits do not roll over: unused credits expire at the end of each billing cycle. These are ${name}'s published prices for the United States, read from ${host} on ${checked}.`,
    sections: [
      {
        heading: `${name} plans and prices`,
        paragraphs: [`The free plan gives access to selected models only, with no monthly credits and one generation at a time. The paid plans are:`],
        bullets: plans.map(planLine),
      },
      {
        heading: `Do ${name} credits roll over?`,
        paragraphs: [
          `No. ${name} states that subscription credits do not roll over and expire at the end of each credit cycle; new credits arrive when the subscription renews.`,
          `Subscriptions renew automatically. You can cancel in your account settings, and the plan stays active until the end of the period you paid for.`,
          `If you run out, ${name} sells credit packs on top of a subscription, and paid plans get a discount on top-ups.`,
        ],
      },
      {
        heading: "What one credit costs on each plan",
        paragraphs: [`${name} does not publish a price per credit. Dividing each plan's price by its monthly credits gives the figures below; this is our arithmetic on the published prices, not a figure from ${name}.`],
        bullets: plans.map(creditLine),
      },
      {
        heading: "How many videos is that?",
        paragraphs: [
          `${name} says each model uses a different number of credits depending on the model, the length and the resolution, and points to its pricing table for the figure per model. We do not list those here because they change with each model release; check the cost shown in ${name} before you generate.`,
        ],
      },
      {
        heading: "If you would rather not subscribe",
        paragraphs: [
          offer,
          `aivd.ai does not offer ${name}'s own models, presets or apps. It runs models from other labs, such as Veo, Seedance, Kling and Wan, on one credit balance, and the generate button shows the cost before each run.`,
        ],
      },
    ],
    links: [
      { label: `${name} alternative`, path: "/alternatives/higgsfield" },
      { label: "Higgsfield vs Runway", path: "/compare/higgsfield-vs-runway" },
      { label: "aivd.ai pricing", path: "/pricing" },
      { label: "AI video cost calculator", path: "/video-cost-calculator" },
    ],
  };

  const cn = {
    question: `${name} 价格：套餐、积分和是否结转`,
    description: `${name} 最低每月 ${money(starter.monthlyUsd)}（${n(starter.credits)} 积分），最高每月 ${money(dearest.monthlyUsd)}（${n(dearest.credits)} 积分）。订阅积分不结转。核对日期 ${checked}。`,
    answer: `${name} 有一个不含月度积分的免费版，付费套餐从每月 ${money(starter.monthlyUsd)}（${starter.name}，${n(starter.credits)} 积分）到每月 ${money(dearest.monthlyUsd)}（${dearest.name}，${n(dearest.credits)} 积分）。${plus.name} 每月 ${money(plus.monthlyUsd)}，年付合每月 ${money(plus.yearlyPerMonthUsd)}，含 ${n(plus.credits)} 积分。订阅积分不结转，没用完的积分在每个计费周期结束时作废。以上是 ${name} 公布的美国区价格，${checked} 读自 ${host}。`,
    sections: [
      {
        heading: `${name} 套餐和价格`,
        paragraphs: ["免费版只能用部分模型，没有月度积分，一次只能生成一个。付费套餐如下："],
        bullets: plans.map(planLine),
      },
      {
        heading: `${name} 的积分会结转吗？`,
        paragraphs: [
          `不会。${name} 写明订阅积分不结转，在每个积分周期结束时作废，续费后发放新的积分。`,
          "订阅会自动续费。可以在账号设置里取消，取消后套餐用到已付周期结束。",
          `积分用完时，${name} 在订阅之外另售积分包，付费套餐加购有折扣。`,
        ],
      },
      {
        heading: "各套餐每个积分多少钱",
        paragraphs: [`${name} 没有公布每个积分的单价。下面的数字是用各套餐价格除以每月积分得出的，是我们按公布价格做的计算，不是 ${name} 给出的数字。`],
        bullets: plans.map(creditLine),
      },
      {
        heading: "这些积分能生成多少条视频？",
        paragraphs: [`${name} 说明每个模型消耗的积分随模型、时长和分辨率变化，具体数字见它的价格表。这里不列出，因为每次模型更新都会变；生成前请以 ${name} 里显示的消耗为准。`],
      },
      {
        heading: "如果你不想订阅",
        paragraphs: [
          offer,
          `aivd.ai 没有 ${name} 自家的模型、预设和应用。这里用的是其他厂商的模型，比如 Veo、Seedance、Kling 和 Wan，共用一个积分余额，每次生成前按钮上会显示消耗。`,
        ],
      },
    ],
    links: [
      { label: `${name} 替代品`, path: "/alternatives/higgsfield" },
      { label: "Higgsfield 和 Runway 对比", path: "/compare/higgsfield-vs-runway" },
      { label: "aivd.ai 价格", path: "/pricing" },
      { label: "AI 视频成本计算器", path: "/video-cost-calculator" },
    ],
  };

  return {
    slug,
    source,
    ...(zh ? cn : en),
    related: RELATED,
    updated: checked,
  };
}

function klingGuide(zh: boolean): PlatformGuide {
  const { slug, name, plans, checked, source } = KLING;
  const host = "kling.ai";
  const [standard, pro] = plans;
  const dearest = plans[plans.length - 1];
  const offer = ourOffer(zh);

  const planLine = (plan: KlingPlan) =>
    zh
      ? `${plan.name}，每月 ${n(plan.credits)} 积分：月付标价每月 ${money(plan.listUsd)}；核对当天的限时优惠是前 3 个月每月 ${money(plan.promoUsd)}，之后每月 ${money(plan.renewUsd)}。年付首年 ${money(plan.yearFirstUsd)}，之后每年 ${money(plan.yearRenewUsd)}。`
      : `${plan.name}, ${n(plan.credits)} credits a month: list price ${money(plan.listUsd)} a month; the limited-time offer on the check date was ${money(plan.promoUsd)} a month for the first 3 months, then ${money(plan.renewUsd)} a month. Yearly billing was ${money(plan.yearFirstUsd)} for the first year, then ${money(plan.yearRenewUsd)} a year.`;

  const creditLine = (plan: KlingPlan) =>
    zh
      ? `${plan.name}：按月付标价每 100 积分约 ${perHundred(plan.listUsd, plan.credits)}，按优惠后的月付续费价约 ${perHundred(plan.renewUsd, plan.credits)}。`
      : `${plan.name}: about ${perHundred(plan.listUsd, plan.credits)} per 100 credits at the monthly list price, ${perHundred(plan.renewUsd, plan.credits)} at the discounted monthly renewal price.`;

  const en = {
    question: `${name} Pricing: Plans, Credits and Expiry`,
    description: `${name} plans list from ${money(standard.listUsd)} a month for ${n(standard.credits)} credits to ${money(dearest.listUsd)} for ${n(dearest.credits)}. Monthly credits last 31 days. Checked ${checked}.`,
    answer: `${name} has a free Basic plan and four paid plans. At list price they run from ${money(standard.listUsd)} a month (${standard.name}, ${n(standard.credits)} credits) to ${money(dearest.listUsd)} a month (${dearest.name}, ${n(dearest.credits)} credits); ${pro.name} is ${money(pro.listUsd)} a month for ${n(pro.credits)} credits. A limited-time discount was running on the check date, so the price you see may be lower or different. Monthly credits are valid for 31 days from the day they are issued, and credits you buy separately are valid for 2 years. These are ${name}'s published prices in US dollars, read from ${host} on ${checked}.`,
    sections: [
      {
        heading: `${name} plans and prices`,
        paragraphs: [
          `The Basic plan is free. On the check date the page showed 35% off the first 3 months of monthly billing and 50% off the first year of yearly billing, both marked limited-time. The list price is the figure the page shows crossed out; the offer prices are what a new subscriber was charged that day.`,
        ],
        bullets: plans.map(planLine),
      },
      {
        heading: `How long do ${name} credits last?`,
        paragraphs: [`It depends on how you got them. ${name}'s membership page gives these validity periods:`],
        bullets: [
          "Monthly credits from a subscription: 31 days from the day they are issued.",
          "Credits bought separately: 2 years from the date of purchase.",
          "Monthly free credits for people without a subscription: claimed by logging in each month, valid for 31 days.",
          "Daily bonus credits for subscribers: issued on the first login of the day and gone at midnight local time.",
          "7-day trial credits: 7 days.",
        ],
      },
      {
        heading: "What 100 credits cost on each plan",
        paragraphs: [
          `${name} prints a price per 100 credits under each plan, worked out at the offer price: on the check date ${standard.name} showed $0.98 on monthly billing and $0.76 on yearly. The figures below use the list price and the renewal price instead, so they hold after the first months; this is our arithmetic on the published prices, not a figure from ${name}.`,
        ],
        bullets: plans.map(creditLine),
      },
      {
        heading: "If you run out of credits",
        paragraphs: [
          `${name} gives two ways: upgrade the subscription, or buy credits separately. Bought credits are added at once. A higher plan, or a longer billing cycle on the same plan, takes effect immediately; a lower plan starts after the current one ends.`,
          `The membership page does not list what each model costs per video. That is shown in the generator before you run it, and it changes with the model, the length and the resolution.`,
        ],
      },
      {
        heading: "If you would rather not subscribe",
        paragraphs: [
          offer,
          `aivd.ai is not ${name} and does not have its app, its daily free credits or its editing tools. It offers Kling video models next to models from other labs, such as Veo, Seedance and Wan, on one credit balance, and the generate button shows the cost before each run.`,
        ],
      },
    ],
    links: [
      { label: `${name} alternative`, path: "/alternatives/kling-ai" },
      { label: "aivd.ai pricing", path: "/pricing" },
      { label: "AI video cost calculator", path: "/video-cost-calculator" },
    ],
  };

  const cn = {
    question: `${name} 价格：套餐、积分和有效期`,
    description: `${name} 套餐标价从每月 ${money(standard.listUsd)}（${n(standard.credits)} 积分）到每月 ${money(dearest.listUsd)}（${n(dearest.credits)} 积分）。月度积分有效期 31 天。核对日期 ${checked}。`,
    answer: `${name} 有免费的 Basic 版和四档付费套餐。按标价，从每月 ${money(standard.listUsd)}（${standard.name}，${n(standard.credits)} 积分）到每月 ${money(dearest.listUsd)}（${dearest.name}，${n(dearest.credits)} 积分）；${pro.name} 每月 ${money(pro.listUsd)}，含 ${n(pro.credits)} 积分。核对当天页面上有限时折扣，所以你看到的价格可能更低或不同。月度积分自发放之日起 31 天有效，单独购买的积分 2 年有效。以上是 ${name} 公布的美元价格，${checked} 读自 ${host}。`,
    sections: [
      {
        heading: `${name} 套餐和价格`,
        paragraphs: ["Basic 版免费。核对当天页面显示月付前 3 个月 65 折、年付首年 5 折，都标着限时。标价是页面上划掉的那个数字，优惠价是当天新订阅实际支付的价格。"],
        bullets: plans.map(planLine),
      },
      {
        heading: `${name} 的积分多久过期？`,
        paragraphs: [`要看积分是怎么来的。${name} 会员页写的有效期如下：`],
        bullets: [
          "订阅发放的月度积分：自发放之日起 31 天。",
          "单独购买的积分：自购买之日起 2 年。",
          "非订阅用户的每月免费积分：每月登录领取，31 天有效。",
          "订阅用户的每日赠送积分：当天首次登录时发放，当地时间当天 24 点作废。",
          "7 天试用积分：7 天。",
        ],
      },
      {
        heading: "各套餐每 100 积分多少钱",
        paragraphs: [
          `${name} 在每个套餐下面标了每 100 积分的价格，是按优惠价算的：核对当天 ${standard.name} 月付显示 $0.98，年付显示 $0.76。下面改用标价和续费价来算，这样过了前几个月仍然成立；这是我们按公布价格做的计算，不是 ${name} 给出的数字。`,
        ],
        bullets: plans.map(creditLine),
      },
      {
        heading: "积分用完了怎么办",
        paragraphs: [
          `${name} 给了两个办法：升级订阅，或者单独购买积分。购买的积分立即到账。升到更高档，或同档换成更长的计费周期，立即生效；换到更低档要等当前订阅到期后才生效。`,
          "会员页没有列出每个模型生成一条视频要多少积分。这个数字在生成前的界面里显示，随模型、时长和分辨率变化。",
        ],
      },
      {
        heading: "如果你不想订阅",
        paragraphs: [
          offer,
          `aivd.ai 不是 ${name}，没有它的应用、每日免费积分和编辑工具。这里提供 Kling 的视频模型，也有其他厂商的模型，比如 Veo、Seedance 和 Wan，共用一个积分余额，每次生成前按钮上会显示消耗。`,
        ],
      },
    ],
    links: [
      { label: `${name} 替代品`, path: "/alternatives/kling-ai" },
      { label: "aivd.ai 价格", path: "/pricing" },
      { label: "AI 视频成本计算器", path: "/video-cost-calculator" },
    ],
  };

  return { slug, source, ...(zh ? cn : en), related: RELATED, updated: checked };
}
