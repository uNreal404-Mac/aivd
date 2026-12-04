/**
 * Guides: /guides/<model>-without-subscription. One page per live video
 * model that answers "can I use it without a subscription, and what does a
 * clip cost". Every figure (credits per clip, packs, how long credits last,
 * free credits) is read from the same config as the generator and the
 * pricing page; nothing about other platforms is stated, so nothing here can
 * go stale when someone else changes their prices.
 */
import { CONTENT_UPDATED } from "@/config/content-dates";
import { CREDIT_EXPIRATION, NEW_USER_GIFT } from "@/config/pricing-user";
import type { HelpArticle, HelpSlug } from "@/lib/help-articles";
import type { HubDoc } from "@/components/hubs/hub-page";
import { LANDING_MODELS, type LandingModel, landingPriceRows } from "@/lib/model-landing";
import { packOffers, usd } from "@/lib/pricing-offers";
import { LIMITS, displayWidth } from "@/lib/site-check";

const SUFFIX = "-without-subscription";
const BRAND = " | aivd.ai";

export type ModelGuide = Omit<HelpArticle, "slug" | "related"> & { slug: string; model: LandingModel; related: HelpSlug[] };

function guideModels(): LandingModel[] {
  return LANDING_MODELS.filter((model) => model.live && model.kind === "video" && landingPriceRows(model).length > 0);
}

/** The guides that are published: one per live video model with a price. */
export function guideSlugs(): string[] {
  return packOffers().length ? guideModels().map((model) => `${model.slug}${SUFFIX}`) : [];
}

/** The guide for a model, for the link on its own page. */
export function guideFor(modelSlug: string): string | null {
  const slug = `${modelSlug}${SUFFIX}`;
  return guideSlugs().includes(slug) ? slug : null;
}

const n = (value: number) => value.toLocaleString("en-US");

export function modelGuide(slug: string, zh: boolean): ModelGuide | null {
  if (!guideSlugs().includes(slug)) return null;
  const model = guideModels().find((item) => `${item.slug}${SUFFIX}` === slug);
  if (!model) return null;
  const rows = landingPriceRows(model);
  const packs = packOffers();
  const pack = packs.reduce((a, b) => (b.priceUsd < a.priceUsd ? b : a));
  const name = model.name;
  const credits = rows[0].credits;
  const perCredit = pack.priceUsd / pack.credits;
  const clipUsd = usd(credits * perCredit, 2);
  const clips = Math.floor(pack.credits / credits);
  const days = CREDIT_EXPIRATION.purchaseDays;
  const gift = NEW_USER_GIFT.enabled ? NEW_USER_GIFT.credits : 0;
  const others = guideModels()
    .filter((item) => item.slug !== model.slug)
    .map((item) => ({ name: item.name, credits: landingPriceRows(item)[0].credits }))
    .sort((a, b) => a.credits - b.credits)
    .slice(0, 5);

  const free = !gift
    ? zh
      ? "目前没有免费积分。"
      : "There are no free credits at the moment."
    : gift >= credits
      ? zh
        ? `可以。新注册的账号送 ${gift} 积分，够用最低配置生成一条 ${name}（${credits} 积分）。`
        : `Yes. New accounts get ${gift} free credits, enough for one ${name} clip at the lowest settings (${credits} credits).`
      : zh
        ? `不够。新注册的账号送 ${gift} 积分，可以用来试图片模型；${name} 每条最低 ${credits} 积分，需要购买积分包。`
        : `No. New accounts get ${gift} free credits, which cover image models; ${name} starts at ${credits} credits a clip, so it needs a credit pack.`;

  const enLong = `How to Use ${name} Without a Subscription`;
  const enTitle = displayWidth(enLong + BRAND) <= LIMITS.title[1] ? enLong : `Use ${name} Without a Subscription`;
  const zhLong = `不订阅怎么用 ${name}：每条视频多少钱`;
  const zhTitle = displayWidth(zhLong + BRAND) <= LIMITS.title[1] ? zhLong : `不订阅怎么用 ${name}`;

  const en: Pick<ModelGuide, "question" | "description" | "answer" | "sections" | "links"> = {
    question: enTitle,
    description: `Use ${name} on aivd.ai with no subscription: from ${credits} credits a clip, about ${clipUsd} on a one-time ${usd(pack.priceUsd)} pack. Credits last ${days} days.`,
    answer: `You can use ${name} on aivd.ai without a subscription. A one-time credit pack starts at ${usd(pack.priceUsd)} for ${n(pack.credits)} credits, valid for ${days} days, and ${name} starts at ${credits} credits a clip: about ${clipUsd} each, or ${clips} ${clips === 1 ? "clip" : "clips"} from that pack. The generate button shows the exact cost before each run, and a failed run returns its credits.`,
    sections: [
      {
        heading: `What a ${name} video costs`,
        paragraphs: [`The cost depends on length and quality. In credits, and in US dollars at the ${usd(pack.priceUsd)} pack's rate:`],
        bullets: rows.map((row) => `${row.option.en}: ${row.credits} credits (about ${usd(row.credits * perCredit, 2)})`),
      },
      {
        heading: `How many ${name} clips each pack makes`,
        paragraphs: ["Packs are one-time purchases that do not renew. At the lowest settings:"],
        bullets: packs.map((item) => `${usd(item.priceUsd)}: ${n(item.credits)} credits, ${n(Math.floor(item.credits / credits))} clips (about ${usd((item.priceUsd / item.credits) * credits, 2)} each)`),
      },
      {
        heading: `How to use ${name} without subscribing`,
        paragraphs: [],
        bullets: [
          "Create an aivd.ai account. No card is needed to sign up.",
          `Buy a one-time credit pack, from ${usd(pack.priceUsd)}. Nothing renews.`,
          `Open the video generator, pick ${name}, and write your prompt or add an image.`,
          "Check the credit cost on the generate button, then generate. If the run fails, the credits come back automatically.",
        ],
      },
      { heading: `Can I try ${name} with free credits?`, paragraphs: [free] },
      {
        heading: "Other models on the same credits",
        paragraphs: [`The same balance works on every model, so you can draft on a cheaper one and finish on ${name}. Lowest cost per clip:`],
        bullets: others.map((item) => `${item.name}: from ${item.credits} credits (about ${usd(item.credits * perCredit, 2)})`),
      },
    ],
    links: [
      { label: `${name} model page`, path: `/models/${model.slug}` },
      { label: "Pricing and credit packs", path: "/pricing" },
      { label: "Model comparisons", path: "/compare" },
    ],
  };

  const cn: typeof en = {
    question: zhTitle,
    description: `在 aivd.ai 不订阅也能用 ${name}：每条最低 ${credits} 积分，按 ${usd(pack.priceUsd)} 一次性积分包约合 ${clipUsd}，积分 ${days} 天内有效。`,
    answer: `在 aivd.ai 不订阅也能用 ${name}。一次性积分包 ${usd(pack.priceUsd)} 起（${n(pack.credits)} 积分，${days} 天内有效），${name} 每条最低 ${credits} 积分，约合 ${clipUsd}，这个积分包可以生成 ${clips} 条。生成按钮会先显示这次要花的积分，生成失败积分自动退回。`,
    sections: [
      {
        heading: `${name} 每条视频多少钱`,
        paragraphs: [`价格随时长和画质变化。下面是积分，以及按 ${usd(pack.priceUsd)} 积分包折算的美元：`],
        bullets: rows.map((row) => `${row.option.zh}：${row.credits} 积分（约 ${usd(row.credits * perCredit, 2)}）`),
      },
      {
        heading: `每个积分包能生成多少条 ${name}`,
        paragraphs: ["积分包是一次性购买，不会自动续费。按最低配置计算："],
        bullets: packs.map((item) => `${usd(item.priceUsd)}：${n(item.credits)} 积分，${n(Math.floor(item.credits / credits))} 条（每条约 ${usd((item.priceUsd / item.credits) * credits, 2)}）`),
      },
      {
        heading: `不订阅使用 ${name} 的步骤`,
        paragraphs: [],
        bullets: [
          "注册 aivd.ai 账号，注册不需要绑卡。",
          `购买一次性积分包，${usd(pack.priceUsd)} 起，不会续费。`,
          `打开视频生成器，选择 ${name}，写提示词或上传图片。`,
          "看清生成按钮上的积分再点生成。生成失败时积分自动退回。",
        ],
      },
      { heading: `能用免费积分试 ${name} 吗？`, paragraphs: [free] },
      {
        heading: "同一份积分还能用哪些模型",
        paragraphs: [`所有模型共用一个积分余额，可以先用便宜的模型打样，再用 ${name} 出成片。每条最低：`],
        bullets: others.map((item) => `${item.name}：${item.credits} 积分起（约 ${usd(item.credits * perCredit, 2)}）`),
      },
    ],
    links: [
      { label: `${name} 模型页`, path: `/models/${model.slug}` },
      { label: "价格和积分包", path: "/pricing" },
      { label: "模型对比", path: "/compare" },
    ],
  };

  return {
    slug,
    model,
    ...(zh ? cn : en),
    related: ["pay-as-you-go-credits", "failed-generation-credits", "credit-expiry", "commercial-use"],
    updated: CONTENT_UPDATED.models,
  };
}

/** The /guides directory, linking every published model guide. */
export function guidesHubDoc(zh: boolean): HubDoc {
  const guides = guideSlugs()
    .map((slug) => modelGuide(slug, zh))
    .filter((guide): guide is ModelGuide => Boolean(guide));
  return {
    path: "/guides",
    crumb: zh ? "创作指南" : "Guides",
    title: zh ? "AI 模型使用指南：不订阅也能生成" : "AI Model Guides: Use Models Without a Subscription",
    description: zh
      ? `查看 ${guides.length} 篇 AI 视频模型指南，了解每条价格、积分包和不订阅使用步骤。`
      : `Read ${guides.length} practical AI video model guides covering per-clip cost, credit packs and how to use each model without a subscription.`,
    h1: zh ? "AI 模型使用指南" : "AI model guides",
    answer: zh
      ? `这里汇总 aivd.ai 上线的 ${guides.length} 篇模型指南。每篇都从当前模型与积分配置读取价格，说明一次性积分包能生成多少条，以及如何在不订阅的情况下开始创作。`
      : `Browse all ${guides.length} model guides published on aivd.ai. Each guide reads the current model and credit config, explains how many clips a one-time pack covers, and shows the steps to start without a subscription.`,
    tables: [
      {
        id: "model-guides",
        heading: zh ? `全部模型指南（${guides.length} 篇）` : `All model guides (${guides.length})`,
        columns: zh ? ["指南", "起步积分", "内容"] : ["Guide", "Starting credits", "What it covers"],
        rows: guides.map((guide) => {
          const credits = landingPriceRows(guide.model)[0]?.credits ?? 0;
          return {
            label: guide.model.name,
            href: `/guides/${guide.slug}`,
            cells: [
              zh ? `${credits} 积分/条起` : `${credits} credits a clip`,
              zh ? "价格、积分包和不订阅使用步骤" : "Price, credit packs and no-subscription steps",
            ],
          };
        }),
      },
    ],
    guideHeading: zh ? "如何使用这些指南" : "How to use these guides",
    guidePoints: zh
      ? [
          "先打开与你要用的模型对应的页面，查看最低配置和每条积分。",
          "按照步骤购买一次性积分包，积分在有效期内不会自动续费。",
          "生成按钮会在提交前显示准确积分，失败时积分自动退回。",
        ]
      : [
          "Open the guide for the model you want and check its lowest settings and starting credits.",
          "Follow the steps to buy a one-time credit pack. Credits do not renew automatically.",
          "The generate button shows the exact cost before you submit, and failed runs refund credits automatically.",
        ],
    faqs: zh
      ? [
          { q: "这些指南适用于哪些模型？", a: `目前收录 ${guides.length} 款可直接生成的在线视频模型，每款模型都有独立页面。` },
          { q: "不订阅能用这些模型吗？", a: "可以。aivd.ai 支持一次性购买积分包，指南会列出起步价格和使用步骤。" },
          { q: "指南里的价格会更新吗？", a: "会。页面从站内模型和积分配置读取当前数字，模型或价格变化后会同步。" },
        ]
      : [
          { q: "Which models are covered?", a: `The directory currently covers ${guides.length} live video models, with one guide for each model.` },
          { q: "Can I use the models without a subscription?", a: "Yes. aivd.ai supports one-time credit packs, and each guide lists the starting cost and steps." },
          { q: "Do the prices stay current?", a: "Yes. Each page reads its numbers from the site's model and credit config, so changes flow through automatically." },
        ],
    related: [
      { href: "/models", label: zh ? "全部模型" : "All AI models" },
      { href: "/compare", label: zh ? "模型对比" : "Model comparisons" },
      { href: "/pricing", label: zh ? "价格与积分包" : "Pricing & credit packs" },
    ],
  };
}
