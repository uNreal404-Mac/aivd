/**
 * Competitor alternative pages: /alternatives/<slug>. Built for high-intent
 * search and AI assistant queries ("best alternative to X"). Every figure for
 * aivd.ai comes from the live model, pricing and legal configs so nothing can
 * drift; competitor descriptions stay strictly factual and structural so no
 * stale third-party pricing claims are made.
 */
import { LEGAL_CONFIG } from "@/config/legal";
import { CREDIT_PACKAGES, NEW_USER_GIFT, SUBSCRIPTION_PRODUCTS } from "@/config/pricing-user";
import { LANDING_MODELS, landingHref, landingPriceRows } from "@/lib/model-landing";
import { subscriptionsEnabled } from "@/lib/subscriptions";

type CompetitorConfig = {
  slug: string;
  name: string;
  category: { en: string; zh: string };
  stayReasons: { en: string[]; zh: string[] };
  switchReasons: { en: string[]; zh: string[] };
  comparisonNotes: {
    models: { en: string; zh: string };
    billing: { en: string; zh: string };
    pricingClarity: { en: string; zh: string };
    sound: { en: string; zh: string };
    references: { en: string; zh: string };
  };
};

const COMPETITORS: readonly CompetitorConfig[] = [
  {
    slug: "higgsfield",
    name: "Higgsfield",
    category: { en: "camera-directed AI video studio", zh: "镜头控制型 AI 视频工作室" },
    stayReasons: {
      en: [
        "You rely heavily on Higgsfield's proprietary camera-motion presets and preset-first social templates.",
        "Your team already has active workflows, saved brand presets and unused subscription credits inside Higgsfield.",
      ],
      zh: [
        "你重度依赖 Higgsfield 自研的运镜预设和成套社媒模板。",
        "你的团队已经在 Higgsfield 里沉淀了固定工作流和尚未用完的订阅额度。",
      ],
    },
    switchReasons: {
      en: [
        "You want to buy one-time pay-as-you-go credit packs without committing to a recurring monthly subscription.",
        "You want Veo 3.1, Seedance 2.5, Kling 4.0, Wan 3.0, MiniMax H3 and Grok Imagine on one shared credit balance.",
        "You want the exact credit cost shown on the generate button before every run, with automatic credit refunds if a run fails.",
        "You want synced audio video (Veo 3.1, Seedance 2.5, Wan 3.0) plus AI image and audio tools in the same workspace.",
      ],
      zh: [
        "你想按量购买一次性积分包，不想被按月自动续费的订阅绑住。",
        "你想在同一个积分余额下自由切换 Veo 3.1、Seedance 2.5、Kling 4.0、Wan 3.0、MiniMax H3 和 Grok Imagine。",
        "你希望每次生成前按钮就明确标出消耗积分，而且生成失败时自动退回积分。",
        "你需要带同步声音的视频模型（Veo 3.1、Seedance 2.5、Wan 3.0），同时在一个后台搞定图片和配音。",
      ],
    },
    comparisonNotes: {
      models: {
        en: "Preset-led studio lineup with selected video engines",
        zh: "以运镜预设和精选视频模型为主",
      },
      billing: {
        en: "Subscription-centered tiers",
        zh: "以周期订阅方案为主",
      },
      pricingClarity: {
        en: "Varies by tier and preset workflow",
        zh: "按套餐等级与预设功能区分",
      },
      sound: {
        en: "Depends on selected model and workflow",
        zh: "取决于所选模型与工作流",
      },
      references: {
        en: "Preset and character workflows inside Higgsfield",
        zh: "平台内预设与角色工作流",
      },
    },
  },
  {
    slug: "pollo-ai",
    name: "Pollo AI",
    category: { en: "multi-model AI video platform", zh: "多模型 AI 视频平台" },
    stayReasons: {
      en: [
        "You already use Pollo AI's niche meme/effect templates and have an active subscription balance there.",
        "You want a specific third-party template library that is unique to Pollo AI's catalog.",
      ],
      zh: [
        "你日常主要使用 Pollo AI 的特定趣味特效模板，且账号里还有剩余订阅额度。",
        "你的工作流依赖 Pollo AI 独有的模板库。",
      ],
    },
    switchReasons: {
      en: [
        "You prefer transparent pay-as-you-go credit packs valid for 365 days instead of losing unused monthly credits.",
        "You want side-by-side access to flagship 2026 models including Veo 3.1, Seedance 2.5, Kling 4.0, Wan 3.0 and MiniMax H3 with upfront per-clip pricing.",
        "You want automatic credit refunds whenever an upstream generation fails, without filing a support ticket.",
        "You want commercial rights included even on clips made with your sign-up credits, and clean watermark-free exports with purchased credits.",
      ],
      zh: [
        "你更想要 365 天有效的一次性积分包，避免月付积分月底清零浪费。",
        "你想在一个界面里直接按明码标价使用 Veo 3.1、Seedance 2.5、Kling 4.0、Wan 3.0、MiniMax H3 等旗舰模型。",
        "你希望上游生成报错时系统自动把积分退回余额，不用找客服申诉。",
        "你希望新账号送的积分产出也能商用，且付费导出无水印。",
      ],
    },
    comparisonNotes: {
      models: {
        en: "Multi-model video & effect hub",
        zh: "多模型视频与特效聚合平台",
      },
      billing: {
        en: "Monthly/yearly subscription plans and add-ons",
        zh: "月付/年付订阅及加购方案",
      },
      pricingClarity: {
        en: "Credit cost varies by model and effect",
        zh: "不同模型与特效消耗不同积分",
      },
      sound: {
        en: "Available on supported audio-capable models",
        zh: "支持音频的模型可生成声音",
      },
      references: {
        en: "Supports image-to-video and template effects",
        zh: "支持图生视频与特效模板",
      },
    },
  },
  {
    slug: "kling-ai",
    name: "Kling AI",
    category: { en: "single-family AI video platform", zh: "单厂商 AI 视频平台" },
    stayReasons: {
      en: [
        "You only ever generate with Kling models and want direct first-party beta features the minute they launch.",
        "You already have a high-tier Kling membership with dedicated queues.",
      ],
      zh: [
        "你只使用可灵/Kling 单一模型，并且需要第一时间体验官方内测功能。",
        "你已经开通了高档位 Kling 会员并习惯官方队列。",
      ],
    },
    switchReasons: {
      en: [
        "You still want Kling 4.0 and Kling 4.0 Flash (including multi-image reference consistency), PLUS Veo 3.1, Seedance 2.5, Wan 3.0 and MiniMax H3 under one roof.",
        "You need native synchronized sound with video — which you can run on Veo 3.1 or Seedance 2.5 without paying for a second subscription.",
        "You want flexible one-time credit packs valid for 365 days instead of paying monthly during quiet weeks.",
        "You want AI image generation (Nano Banana Pro, Seedream 5.5, Midjourney V8.1) and ElevenLabs / Gemini TTS voiceovers in the same credit wallet.",
      ],
      zh: [
        "你既想继续用 Kling 4.0 和 Kling 4.0 Flash（含多参考图一致性），又想用同一个余额调用 Veo 3.1、Seedance 2.5、Wan 3.0 和 MiniMax H3。",
        "你需要画面和声音同步生成的视频，可以在同一账号直接切到 Veo 3.1 或 Seedance 2.5，不用再开第二份订阅。",
        "你希望项目淡季不交月费，改用 365 天有效的一次性积分包按需消耗。",
        "你想在同一个积分钱包里顺手完成图片生成（Nano Banana Pro、Seedream 5.5 等）和 ElevenLabs / Gemini TTS 语音配音。",
      ],
    },
    comparisonNotes: {
      models: {
        en: "Kling video & image family only",
        zh: "仅提供 Kling 系列视频与图像模型",
      },
      billing: {
        en: "Kling-specific subscriptions and top-ups",
        zh: "Kling 专属会员订阅与充值",
      },
      pricingClarity: {
        en: "Kling credit schedule per mode/quality",
        zh: "按 Kling 模式与画质扣积分",
      },
      sound: {
        en: "Separate audio workflow depending on model version",
        zh: "取决于具体模型版本的音频能力",
      },
      references: {
        en: "Native multi-reference and motion controls",
        zh: "原生支持多参考图与动作控制",
      },
    },
  },
  {
    slug: "runway",
    name: "Runway",
    category: { en: "AI filmmaking & editing suite", zh: "AI 影视生成与剪辑套件" },
    stayReasons: {
      en: [
        "You depend on Runway's browser timeline editor, motion brush, green-screen masking and Act-One performance tools.",
        "Your post-production pipeline is standardized around Runway's proprietary Gen-series models.",
      ],
      zh: [
        "你重度依赖 Runway 浏览器端时间线剪辑、运动笔刷、抠像和表演驱动等后期工具。",
        "你的后期管线已经完全围绕 Runway 自研 Gen 系列模型定制。",
      ],
    },
    switchReasons: {
      en: [
        "You want access to multiple leading video models (Veo 3.1, Seedance 2.5, Kling 4.0, Wan 3.0, MiniMax H3, Grok Imagine) instead of being locked to one vendor's model.",
        "You want pay-as-you-go credit packs without a mandatory monthly subscription.",
        "You want synchronized sound generated directly with the video clip on Veo 3.1, Seedance 2.5 and Wan 3.0.",
        "You want exact credit cost upfront before generating and automatic refunds whenever a generation fails.",
      ],
      zh: [
        "你不想被锁死在单一厂商模型里，而是想在一个余额下自由对比 Veo 3.1、Seedance 2.5、Kling 4.0、Wan 3.0、MiniMax H3 和 Grok Imagine。",
        "你想要无需月付订阅的一次性积分包，用多少买多少。",
        "你希望在 Veo 3.1、Seedance 2.5 和 Wan 3.0 上直接生成音画同步的视频。",
        "你希望每次点击前明确看到积分消耗，且失败任务自动退还积分。",
      ],
    },
    comparisonNotes: {
      models: {
        en: "Proprietary Runway Gen-series models",
        zh: "以 Runway 自研 Gen 系列模型为主",
      },
      billing: {
        en: "Monthly/annual subscription plans",
        zh: "月付/年付订阅制为主",
      },
      pricingClarity: {
        en: "Credits per second on Runway models",
        zh: "按 Runway 模型每秒消耗积分",
      },
      sound: {
        en: "Separate audio/lip-sync tools alongside video",
        zh: "配合独立音频/口型工具使用",
      },
      references: {
        en: "Built-in timeline editing, masking and motion tools",
        zh: "内置时间线剪辑、遮罩与运镜工具",
      },
    },
  },
];

export const ALTERNATIVE_SLUGS: string[] = COMPETITORS.map((item) => item.slug);

export type AlternativePage = {
  slug: string;
  competitor: string;
  title: string;
  description: string;
  h1: string;
  answer: string;
  columns: [string, string, string];
  rows: { label: string; aivd: string; competitor: string }[];
  featuredModels: { slug: string; name: string; href: string; credits: number; option: string; cost: string }[];
  stayTitle: string;
  stayReasons: string[];
  switchTitle: string;
  switchReasons: string[];
  faqs: { q: string; a: string }[];
};

export function alternativePage(slug: string, zh: boolean): AlternativePage | null {
  const config = COMPETITORS.find((item) => item.slug === slug);
  if (!config) return null;

  const liveVideos = LANDING_MODELS.filter((model) => model.live && model.kind === "video");
  const gift = NEW_USER_GIFT.enabled ? NEW_USER_GIFT.credits : 0;
  // Plans are only quoted while subscriptions are on sale (packs-only launch).
  const plan = subscriptionsEnabled()
    ? SUBSCRIPTION_PRODUCTS.filter((item) => item.enabled !== false && item.period === "month").sort((a, b) => a.priceUsd - b.priceUsd)[0]
    : undefined;
  const pack = CREDIT_PACKAGES.filter((item) => item.enabled !== false).sort((a, b) => a.priceUsd - b.priceUsd)[0];
  const refundDays = LEGAL_CONFIG.refundWindowDays;

  const featuredSlugs = ["veo-3-1", "seedance-2-5", "kling-4-0", "wan-3-0", "minimax-h3", "grok-imagine"];
  const featuredModels = featuredSlugs
    .map((modelSlug) => liveVideos.find((model) => model.slug === modelSlug))
    .filter((model): model is NonNullable<typeof model> => Boolean(model))
    .map((model) => {
      const cheapest = landingPriceRows(model)[0];
      return cheapest
        ? {
            slug: model.slug,
            name: model.name,
            href: landingHref(model.slug),
            credits: cheapest.credits,
            option: zh ? cheapest.option.zh : cheapest.option.en,
            cost: cheapest.cost,
          }
        : null;
    })
    .filter((row): row is NonNullable<typeof row> => Boolean(row));

  const name = config.name;
  const title = zh
    ? `${name} 替代方案：按量付费的多模型 AI 视频站`
    : `${name} Alternative: Multi-Model AI Video`;
  const description = zh
    ? `寻找 ${name} 替代工具？在 aivd.ai 用同一积分余额运行 Veo 3.1、Seedance 2.5、Kling 4.0 与 Wan 3.0，积分包 US$${pack.priceUsd} 起无需订阅，失败自动退积分。`
    : `Looking for a ${name} alternative? Run Veo 3.1, Seedance 2.5, Kling 4.0 & Wan 3.0 on one credit balance. Packs from US$${pack.priceUsd}, no subscription needed.`;
  const h1 = zh ? `${name} 替代方案：为什么创作者选择 aivd.ai` : `${name} Alternative: Multi-Model AI Video on aivd.ai`;

  const answer = zh
    ? `如果你正在寻找 ${name}（${config.category.zh}）的替代方案，aivd.ai 提供了一种更灵活的多模型选择：在同一个积分余额下直接调用 ${liveVideos.length} 款在线 AI 视频模型（含 Veo 3.1、Seedance 2.5、Kling 4.0、Wan 3.0、MiniMax H3、Grok Imagine），以及图片和配音工具。${gift ? `新账号注册即送 ${gift} 积分（${NEW_USER_GIFT.validDays} 天内有效）；` : ""}无需订阅即可购买 US$${pack.priceUsd} 起的一次性积分包（365 天有效）${plan ? `，按月付费的套餐 US$${plan.priceUsd}/月起` : ""}，每次生成前明码显示积分，失败自动退回。`
    : `If you are looking for an alternative to ${name} (${config.category.en}), aivd.ai lets you run ${liveVideos.length} live AI video models — including Veo 3.1, Seedance 2.5, Kling 4.0, Wan 3.0, MiniMax H3 and Grok Imagine — plus AI images and audio from one credit balance. ${gift ? `New accounts start with ${gift} free credits valid for ${NEW_USER_GIFT.validDays} days, ` : ""}one-time pay-as-you-go credit packs start at US$${pack.priceUsd} (valid 365 days, no subscription required)${plan ? `, plans billed monthly start at US$${plan.priceUsd}/mo` : ""}, exact credit costs show before every run, and failed runs are refunded automatically.`;

  const rows = [
    {
      label: zh ? "可选视频模型" : "Live video models",
      aivd: zh
        ? `${liveVideos.length} 款一站聚合（Veo 3.1、Seedance 2.5、Kling 4.0、Wan 3.0、MiniMax H3、Grok Imagine 等）`
        : `${liveVideos.length} models in one wallet (Veo 3.1, Seedance 2.5, Kling 4.0, Wan 3.0, MiniMax H3, Grok Imagine & more)`,
      competitor: zh ? config.comparisonNotes.models.zh : config.comparisonNotes.models.en,
    },
    {
      label: zh ? "付费方式" : "Billing flexibility",
      aivd: zh
        ? `一次性积分包 US$${pack.priceUsd} 起（365 天有效，不用订阅）${plan ? `，或月付 US$${plan.priceUsd}/月起` : ""}`
        : `Pay-as-you-go packs from US$${pack.priceUsd} (365-day validity, no subscription)${plan ? ` or monthly plans from US$${plan.priceUsd}/mo` : ""}`,
      competitor: zh ? config.comparisonNotes.billing.zh : config.comparisonNotes.billing.en,
    },
    {
      label: zh ? "价格透明度" : "Upfront cost clarity",
      aivd: zh ? "点击生成前按钮直接显示本次消耗积分，失败自动退回余额" : "Exact credit cost shown on the generate button before starting; failed runs auto-refund",
      competitor: zh ? config.comparisonNotes.pricingClarity.zh : config.comparisonNotes.pricingClarity.en,
    },
    {
      label: zh ? "原生同步声音" : "Native sound with video",
      aivd: zh ? "Veo 3.1、Seedance 2.5、Wan 3.0 等支持音画同步生成" : "Synced audio generated with the picture on Veo 3.1, Seedance 2.5, Wan 3.0 and more",
      competitor: zh ? config.comparisonNotes.sound.zh : config.comparisonNotes.sound.en,
    },
    {
      label: zh ? "多图参考与一致性" : "Reference consistency",
      aivd: zh ? "支持首帧图生视频及 Kling 4.0 多参考图锁定人物与商品风格" : "Start-frame image-to-video plus multi-image reference consistency on Kling 4.0",
      competitor: zh ? config.comparisonNotes.references.zh : config.comparisonNotes.references.en,
    },
    {
      label: zh ? "免费试用与商用权" : "Trial & commercial rights",
      aivd: zh
        ? `${gift ? `注册送 ${gift} 积分（无需绑卡），` : ""}全站作品均可商用；用购买的积分导出无水印`
        : `${gift ? `${gift} sign-up credits (no card needed); ` : ""}all outputs cleared for commercial use; purchased credits export watermark-free`,
      competitor: zh ? "依平台各自条款与会员等级而定" : "Governed by platform-specific tier terms",
    },
  ];

  const faqs = zh
    ? [
        {
          q: `为什么选择 aivd.ai 作为 ${name} 的替代方案？`,
          a: `aivd.ai 把 ${liveVideos.length} 款主流 AI 视频模型放在同一个积分余额里，你可以用同一句提示词对比 Veo 3.1、Seedance 2.5、Kling 4.0 和 Wan 3.0，还能买 US$${pack.priceUsd} 起的一次性积分包，不用按月续费。`,
        },
        {
          q: `不订阅月费也能用 aivd.ai 吗？`,
          a: `可以。一次性积分包 US$${pack.priceUsd} 起（含 ${pack.credits.toLocaleString("en-US")} 积分），购买后 365 天有效，没有任何自动续费。${plan ? `高频创作者也可以选 US$${plan.priceUsd}/月起的订阅套餐降低单条成本。` : ""}`,
        },
        {
          q: `新用户怎么先体验再决定？`,
          a: gift
            ? `注册账号即可获得 ${gift} 免费积分（${NEW_USER_GIFT.validDays} 天内有效，无需绑卡），可以先生成几张图片看看效果；生成视频需要购买积分包，US$${pack.priceUsd} 起，每次生成前都会显示要用多少积分。`
            : `可以直接购买 US$${pack.priceUsd} 的入门积分包先测试，未使用任何积分的首次购买支持 ${refundDays} 天内全额退款。`,
        },
        {
          q: `如果某次视频生成失败，积分会被扣掉吗？`,
          a: "不会。只要上游模型返回失败或超时中止，本次冻结的积分会自动退回你的余额，不需要人工联系客服。",
        },
        {
          q: `在 aivd.ai 上生成的视频可以用于商业广告或客户项目吗？`,
          a: `可以。无论是免费试用积分、一次性积分包还是订阅套餐生成的视频都允许商用，付费方案导出无水印。首次购买在未消耗积分的前提下支持 ${refundDays} 天内退款。`,
        },
      ]
    : [
        {
          q: `Why consider aivd.ai as a ${name} alternative?`,
          a: `aivd.ai puts ${liveVideos.length} live AI video models under one credit balance so you can compare Veo 3.1, Seedance 2.5, Kling 4.0 and Wan 3.0 side by side, with pay-as-you-go credit packs from US$${pack.priceUsd} instead of requiring a monthly subscription.`,
        },
        {
          q: "Can I use aivd.ai without a monthly subscription?",
          a: `Yes. One-time credit packs start at US$${pack.priceUsd} for ${pack.credits.toLocaleString("en-US")} credits and remain valid for 365 days with no recurring charge.${plan ? ` Monthly plans start at US$${plan.priceUsd}/mo if you generate regularly.` : ""}`,
        },
        {
          q: "How can I test aivd.ai before paying?",
          a: gift
            ? `New accounts receive ${gift} free credits valid for ${NEW_USER_GIFT.validDays} days with no card required, enough to try a few images first. Videos need a credit pack, from US$${pack.priceUsd}, and the cost shows before every run.`
            : `You can start with the US$${pack.priceUsd} one-time pack; unused first purchases can be refunded within ${refundDays} days.`,
        },
        {
          q: "What happens if a video generation fails?",
          a: "Credits are held when a job starts and returned to your balance automatically if the upstream model errors out — no support ticket needed.",
        },
        {
          q: "Can I use aivd.ai videos commercially?",
          a: `Yes. Outputs generated with free sign-up credits, credit packs or paid plans can be used commercially, and anything made with purchased credits exports without a watermark. Unused first purchases are eligible for a refund within ${refundDays} days.`,
        },
      ];

  return {
    slug,
    competitor: name,
    title,
    description,
    h1,
    answer,
    columns: [zh ? "对比维度" : "Dimension", "aivd.ai", name],
    rows,
    featuredModels,
    stayTitle: zh ? `什么时候继续用 ${name}` : `When ${name} is still the better fit`,
    stayReasons: zh ? config.stayReasons.zh : config.stayReasons.en,
    switchTitle: zh ? "什么时候更适合换到 aivd.ai" : "When aivd.ai is the better fit",
    switchReasons: zh ? config.switchReasons.zh : config.switchReasons.en,
    faqs,
  };
}
