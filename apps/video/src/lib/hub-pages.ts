/**
 * Data builders for the three topic-cluster hub pages:
 *   /models       — full directory of every live video, image and audio model
 *   /compare      — index of all live model-vs-model comparisons
 *   /alternatives — index of all competitor alternative guides
 * Every figure is pulled live from the model and pricing configs.
 */
import type { HubDoc } from "@/components/hubs/hub-page";
import { CREDIT_PACKAGES, NEW_USER_GIFT, SUBSCRIPTION_PRODUCTS } from "@/config/pricing-user";
import { ALTERNATIVE_SLUGS, alternativePage } from "@/lib/alternative-pages";
import { comparePage, compareSlugs } from "@/lib/compare-pages";
import { PLATFORM_COMPARE_SLUGS, platformComparePage } from "@/lib/platform-compare";
import { LANDING_MODELS, PREINDEX_LANDING_MODELS, landingHref, landingPriceRows, landingSpecs } from "@/lib/model-landing";
import { giftImageCount, giftVideoUnit } from "@/lib/pricing-offers";
import { subscriptionsEnabled } from "@/lib/subscriptions";

/** What the sign-up credits really pay for, from live prices: a video only when they cover one. */
function giftTrialZh(gift: number, packUsd: number): string {
  const video = giftVideoUnit(gift);
  if (video) return `够用 ${video.name} 生成一条 ${video.spec.zh} 的视频。`;
  const images = giftImageCount(gift);
  return `${images ? `大约够生成 ${images} 张图片；` : ""}生成视频需要购买积分包（US$${packUsd} 起）。`;
}

function giftTrialEn(gift: number, packUsd: number): string {
  const video = giftVideoUnit(gift);
  if (video) return `That covers one ${video.name} clip (${video.spec.en}).`;
  const images = giftImageCount(gift);
  return `${images ? `That covers about ${images} image${images === 1 ? "" : "s"}; ` : ""}video needs a credit pack (from US$${packUsd}).`;
}

function lowestPlanAndPack() {
  // Plans are only quoted while subscriptions are on sale (packs-only launch).
  const plan = subscriptionsEnabled()
    ? SUBSCRIPTION_PRODUCTS.filter((item) => item.enabled !== false && item.period === "month").sort((a, b) => a.priceUsd - b.priceUsd)[0]
    : undefined;
  const pack = CREDIT_PACKAGES.filter((item) => item.enabled !== false).sort((a, b) => a.priceUsd - b.priceUsd)[0];
  const gift = NEW_USER_GIFT.enabled ? NEW_USER_GIFT.credits : 0;
  return { plan, pack, gift };
}

export function modelsHubDoc(zh: boolean): HubDoc {
  const { plan, pack, gift } = lowestPlanAndPack();
  const live = LANDING_MODELS.filter((model) => model.live);
  const byKind = (kind: "video" | "image" | "audio") =>
    live
      .filter((model) => model.kind === kind)
      .map((model) => {
        const row = landingPriceRows(model)[0];
        const specs = landingSpecs(model);
        const spec = (enLabel: string) => {
          const found = specs.find((item) => item.label.en === enLabel);
          return found ? (zh ? found.value.zh : found.value.en) : "—";
        };
        return {
          label: model.name,
          href: landingHref(model.slug),
          cells:
            kind === "video"
              ? [
                  spec("Sound"),
                  spec("Resolution"),
                  row ? (zh ? `${row.credits} 积分（${row.option.zh}）` : `${row.credits} credits (${row.option.en})`) : "—",
                  row?.cost ?? "—",
                ]
              : [
                  zh ? model.desc.zh : model.desc.en,
                  row ? (zh ? `${row.credits} 积分` : `${row.credits} credits`) : "—",
                  row?.cost ?? "—",
                ],
        };
      });

  const videoRows = byKind("video");
  const imageRows = byKind("image");
  const audioRows = byKind("audio");

  return {
    path: "/models",
    crumb: zh ? "AI 模型" : "Models",
    title: zh ? "AI 视频、图片与音频模型总览与价格" : "AI Video, Image & Audio Models Directory",
    description: zh
      ? `一站查看 aivd.ai 上线全部 ${live.length} 款 AI 视频、图片与语音模型：Veo 3.1、Seedance 2.5、Kling 4.0、Wan 3.0、Nano Banana Pro、Eleven v3 实时积分。`
      : `Browse all ${live.length} live AI video, image and voice models on aivd.ai — Veo 3.1, Seedance 2.5, Kling 4.0, Wan 3.0, Nano Banana Pro & Eleven v3 credits.`,
    h1: zh ? "AI 视频、图片与音频模型总览" : "Live AI Video, Image & Audio Models",
    answer: zh
      ? `aivd.ai 当前共上线 ${live.length} 款可立即生成的模型（${videoRows.length} 款视频模型、${imageRows.length} 款图像模型、${audioRows.length} 款音频与配音模型），全部共用同一个积分余额。${gift ? `新账号注册即送 ${gift} 免费积分；` : ""}一次性积分包 US$${pack.priceUsd} 起（365 天有效，无需订阅）${plan ? `，按月付费的套餐 US$${plan.priceUsd}/月起` : ""}，每次生成前明码显示积分，失败自动退回。`
      : `aivd.ai currently runs ${live.length} live generative models (${videoRows.length} video, ${imageRows.length} image, and ${audioRows.length} audio & voice models) under one shared credit balance. ${gift ? `New accounts start with ${gift} free credits; ` : ""}pay-as-you-go credit packs start at US$${pack.priceUsd} (365-day validity, no subscription)${plan ? `, plans billed monthly start at US$${plan.priceUsd}/mo` : ""}, exact credits show before every run, and failed runs auto-refund.`,
    tables: [
      {
        id: "hub-video-models",
        heading: zh ? `在线 AI 视频模型（${videoRows.length} 款）` : `Live AI video models (${videoRows.length})`,
        columns: zh ? ["模型", "声音", "分辨率", "每条最低积分", "约合美元"] : ["Model", "Sound", "Resolution", "Starting credits", "Est. cost in US$"],
        rows: videoRows,
      },
      {
        id: "hub-image-models",
        heading: zh ? `在线 AI 图像模型（${imageRows.length} 款）` : `Live AI image models (${imageRows.length})`,
        columns: zh ? ["模型", "核心特点", "每张起步积分", "约合美元"] : ["Model", "Highlights", "Starting credits", "Est. cost in US$"],
        rows: imageRows,
      },
      {
        id: "hub-audio-models",
        heading: zh ? `在线 AI 配音与语音模型（${audioRows.length} 款）` : `Live AI audio & voice models (${audioRows.length})`,
        columns: zh ? ["模型", "核心特点", "起步积分", "约合美元"] : ["Model", "Highlights", "Starting credits", "Est. cost in US$"],
        rows: audioRows,
      },
    ],
    guideHeading: zh ? "如何在一个账号里高效组合多模型" : "How to combine models on one credit balance",
    guidePoints: zh
      ? [
          "需要原生声音和电影质感：优先对比 Veo 3.1、Seedance 2.5 与 Wan 3.0，在提示词里直接写出环境音或台词。",
          "需要同一人物或商品跨镜头一致：先用 Nano Banana Pro 或 Seedream 5.5 出清晰参考图，再交给 Kling 4.0 生成连续镜头。",
          "想低成本快速测 5–10 条脚本创意：先用 Wan 3.0（35 积分起）或 MiniMax H3（65 积分起）试镜，定稿后再切旗舰模型出高清成片。",
          "无声视频补配音与多语言旁白：直接在同账号调用 Eleven v3、Eleven Multilingual v2 或 Gemini 3.8 Flash TTS，无需开多份会员。",
        ]
      : [
          "For native synced audio and cinematic motion: compare Veo 3.1, Seedance 2.5 and Wan 3.0, describing ambience or dialogue directly in the prompt.",
          "For consistent characters or products across shots: generate crisp reference assets with Nano Banana Pro or Seedream 5.5, then animate them in Kling 4.0.",
          "For fast, low-cost prompt testing: prototype 5–10 variations on Grok Imagine or Wan 3.0 before spending higher credits on final 1080p/2K renders.",
          "For silent video clips: add natural Eleven v3, Eleven Multilingual v2 or Gemini 3.8 Flash TTS voiceovers using the exact same credit balance.",
        ],
    faqs: zh
      ? [
          {
            q: "所有模型都要分别买会员吗？",
            a: "不需要。aivd.ai 上线的全部视频、图片和音频模型共用一个积分钱包，买一份 US$4.9 起的积分包或订阅套餐即可任意切换。",
          },
          {
            q: "哪些模型支持同步生成声音？",
            a: "视频模型中的 Veo 3.1、Seedance 2.5、Seedance 2.5 Flash、Wan 3.0 和 Grok Imagine 1.5 支持画面与声音同步生成；无声视频也可配 ElevenLabs 或 Gemini TTS 语音旁白。",
          },
          {
            q: "表格里的“约合美元”是怎么算的？",
            a: subscriptionsEnabled()
              ? "按站内最高性价比年付套餐到入门月付套餐的积分单价区间折算；每次生成前按钮会显示准确积分，绝无隐藏扣费。"
              : "按最大的积分包到最小的积分包的积分单价区间折算；每次生成前按钮会显示准确积分，绝无隐藏扣费。",
          },
          {
            q: "如果某个模型生成失败，积分会退回吗？",
            a: "会自动全额退回。提交时积分先冻结，只要上游任务失败或超时，积分立即回到你的账户余额。",
          },
        ]
      : [
          {
            q: "Do I need separate subscriptions for each AI model?",
            a: "No. Every live video, image and audio model on aivd.ai draws from one credit wallet, whether you buy a one-time credit pack or, when plans are on sale, a subscription.",
          },
          {
            q: "Which video models generate native sound?",
            a: "Veo 3.1, Seedance 2.5, Seedance 2.5 Flash, Wan 3.0 and Grok Imagine 1.5 support synchronized audio alongside the video. Silent models can be paired with ElevenLabs and Gemini TTS voiceovers on the same balance.",
          },
          {
            q: "How is the estimated plan cost calculated?",
            a: "It multiplies each model's starting credit cost by the credit rate across our largest yearly plan through our entry monthly plan. Exact credits always appear on the generate button first.",
          },
          {
            q: "Are credits refunded if a model run fails?",
            a: "Yes. Credits are held when a job starts and returned automatically if the upstream provider errors out.",
          },
        ],
    related: [
      { href: "/compare", label: zh ? "模型两两对比" : "Model comparisons" },
      { href: "/alternatives", label: zh ? "竞品替代方案" : "Platform alternatives" },
      { href: "/pricing", label: zh ? "价格与积分包" : "Pricing & credit packs" },
      { href: "/text-to-video", label: zh ? "AI 文生视频" : "Text to video AI" },
      // Announced models with a pre-launch page, so those pages have internal links.
      ...PREINDEX_LANDING_MODELS.map((model) => ({ href: landingHref(model.slug), label: zh ? `${model.name}（即将上线）` : `${model.name} (coming soon)` })),
    ],
  };
}

export function compareHubDoc(zh: boolean): HubDoc {
  const { pack, gift } = lowestPlanAndPack();
  const pages = compareSlugs()
    .map((slug) => comparePage(slug, zh))
    .filter((page): page is NonNullable<typeof page> => Boolean(page));

  return {
    path: "/compare",
    crumb: zh ? "模型对比" : "Compare",
    title: zh ? "AI 视频模型对比：价格、画质与声音" : "AI Video Model Comparisons: Cost & Sound",
    description: zh
      ? `并排对比 Veo 3.1、Seedance 2.5、Kling 4.0、Wan 3.0、MiniMax H3 与 Grok Imagine 的每条积分、分辨率、时长与原声能力。`
      : `Side-by-side comparisons of Veo 3.1, Seedance 2.5, Kling 4.0, Wan 3.0, MiniMax H3 & Grok Imagine: real credit cost, sound, length and resolution.`,
    h1: zh ? "AI 视频模型对比 — 参数与价格实测" : "AI Video Model Comparisons",
    answer: zh
      ? `不知道选哪款 AI 视频模型？这里把 aivd.ai 上最受关注的 ${pages.length} 组旗舰模型做了逐项实测参数与价格横评。每组对比表都直接读取自站内实时模型与积分配置，涵盖时长、最高分辨率、是否支持同步原声、参考图上限和单条起步积分；${gift ? `新账号送 ${gift} 积分，` : ""}也支持 US$${pack.priceUsd} 起一次性积分包，你可以用同一句提示词在两个模型各跑一条直接对比效果。`
      : `Not sure which AI video model fits your shot? Browse ${pages.length} live side-by-side comparisons built directly from aivd.ai's model and credit config — covering clip length, max resolution, native sound, reference images and per-clip credits. ${gift ? `New accounts start with ${gift} free credits and ` : ""}one-time packs start at US$${pack.priceUsd}, so you can test the exact same prompt across two models on one credit balance.`,
    tables: [
      {
        id: "hub-comparisons",
        heading: zh ? `全部在线模型对比（${pages.length} 组）` : `All live model comparisons (${pages.length})`,
        columns: zh ? ["对比组合", "起步积分对比", "核心差异"] : ["Comparison", "Starting credits", "Key takeaway"],
        rows: pages.map((page) => {
          const image = page.kind === "image";
          const audio = page.kind === "audio";
          const creditsRow = page.rows.find((row) => row.label === (image ? (zh ? "每张最低积分" : "Credits an image, from") : audio ? (zh ? "每 200 字最低积分" : "Credits per 200 characters, from") : zh ? "每条最低积分" : "Credits a clip, from"));
          const soundRow = page.rows.find((row) => row.label === (image ? (zh ? "分辨率" : "Resolution") : audio ? (zh ? "音色" : "Voices") : zh ? "声音" : "Sound"));
          return {
            label: page.h1,
            href: `/compare/${page.slug}`,
            cells: [
              creditsRow ? `${page.a.name}: ${creditsRow.a} vs ${page.b.name}: ${creditsRow.b}` : "—",
              soundRow ? `${page.a.name}: ${soundRow.a} · ${page.b.name}: ${soundRow.b}` : "—",
            ],
          };
        }),
      },
      {
        id: "hub-platforms",
        heading: zh ? "AI 视频平台对比" : "AI video platform comparisons",
        columns: zh ? ["对比", "入门价", "积分结转"] : ["Comparison", "Entry price", "Unused credits"],
        rows: PLATFORM_COMPARE_SLUGS.map((slug) => platformComparePage(slug, zh))
          .filter((page): page is NonNullable<typeof page> => Boolean(page))
          .map((page) => {
            const entry = page.rows[2];
            const unused = page.rows[5];
            return {
              label: page.h1,
              href: `/compare/${page.slug}`,
              cells: [`${page.columns[1]}: ${entry.cells[0]} · ${page.columns[2]}: ${entry.cells[1]}`, `${page.columns[1]}: ${unused.cells[0]} · ${page.columns[2]}: ${unused.cells[1]}`],
            };
          }),
      },
    ],
    guideHeading: zh ? "选模型时的 5 条实战判断标准" : "Four practical rules for choosing a video model",
    guidePoints: zh
      ? [
          "先看是否需要同步声音：需要画面自带环境声、音效或台词，优先比较 Veo 3.1、Seedance 2.5 和 Wan 3.0，直接在提示词里描述声音层次，后期省去大量配音找音效时间。",
          "再看是否需要人物/商品一致性：多镜头需要同一主角或同一件产品保持服装、脸型与包装细节稳定，优先选支持多张参考图输入的 Kling 4.0。",
          "再看单条预算与试镜频率：前期打磨提示词、测运镜节奏先用 Grok Imagine 或 Wan 3.0 控成本，脚本定稿后再换高画质旗舰模型出 1080p 或 2K 终版。",
          "关注单条时长与画面比例：短视频投放选 9:16 竖屏，品牌宣传片选 16:9 横屏；需要 15–30 秒长镜头叙事时优先对照 Seedance 2.5、Kling 4.0 与 Wan 3.0。",
          "同提示词实测最靠谱：任何参数表都不如用同一句提示词各跑 1 条来得直观，aivd.ai 同一积分钱包下切换零摩擦，上游失败自动退回积分。",
        ]
      : [
          "Decide on native audio first: if you want ambience, foley or dialogue generated with the video, compare Veo 3.1, Seedance 2.5 and Wan 3.0.",
          "Check reference consistency next: for recurring characters or product shots, compare Kling 4.0's multi-image references against single-frame models.",
          "Match budget to iteration stage: test prompt variations on Grok Imagine or Wan 3.0, then render approved shots on flagship tiers.",
          "Always run an A/B prompt check: running the same prompt on two models from one credit wallet settles look and motion faster than specs alone.",
        ],
    faqs: zh
      ? [
          {
            q: "这些对比表里的价格和参数会过期吗？",
            a: "不会。每张对比表都在服务端直接读取站内当前上线的模型能力与积分配置，一旦模型调价或更新参数，对比页会自动同步。",
          },
          {
            q: "能不能在同一个账号里同时测试两个对比模型？",
            a: "可以。所有模型共用同一份积分余额，无需分别注册或开通多份订阅，生成失败还会自动退回积分。",
          },
          {
            q: "为什么有些模型没有列进对比？",
            a: "我们只对比当前真实可在线生成的视频模型，不拿未上线或无法体验的模型充数；如果某个模型暂时下线，对应对比组合也会自动隐藏。",
          },
          {
            q: "商业项目最推荐哪一组模型组合？",
            a: "常见高效组合是：Grok Imagine / Wan 3.0 快速试分镜 + Kling 4.0 锁人物商品一致性 + Veo 3.1 / Seedance 2.5 出高清有声主镜头。",
          },
          {
            q: "不同模型生成的成片在商用授权和水印政策上有区别吗？",
            a: "没有区别。aivd.ai 全站视频模型产出的短片均支持商用，付费订阅套餐与按量积分包均提供无水印导出，生成前明码显示积分，无任何隐藏费用。",
          },
        ]
      : [
          {
            q: "Do the prices and specs in these comparisons stay accurate?",
            a: "Yes. Every comparison table reads directly from the same live model and pricing config as the generator, so numbers never drift out of date.",
          },
          {
            q: "Can I test both compared models from one account?",
            a: "Yes. Both models draw from one credit balance — no second subscription needed — and failed runs refund automatically.",
          },
          {
            q: "Why are only live models compared here?",
            a: "Every pair is restricted to models you can generate with today on aivd.ai; a comparison drops out automatically if either model is unavailable.",
          },
          {
            q: "What model combination works best for commercial production?",
            a: "Many creators draft cheaply with Grok Imagine or Wan 3.0, lock character/product consistency with Kling 4.0, and finish hero synced-audio shots on Veo 3.1 or Seedance 2.5.",
          },
        ],
    related: [
      { href: "/models", label: zh ? "全部在线模型总览" : "All live AI models" },
      { href: "/alternatives", label: zh ? "竞品替代方案" : "Platform alternatives" },
      { href: "/pricing", label: zh ? "价格与积分包" : "Pricing & credit packs" },
      { href: "/text-to-video", label: zh ? "AI 文生视频" : "Text to video AI" },
    ],
  };
}

export function alternativesHubDoc(zh: boolean): HubDoc {
  const { plan, pack, gift } = lowestPlanAndPack();
  const liveVideoCount = LANDING_MODELS.filter((model) => model.live && model.kind === "video").length;
  const pages = ALTERNATIVE_SLUGS.map((slug) => alternativePage(slug, zh)).filter(
    (page): page is NonNullable<typeof page> => Boolean(page),
  );

  return {
    path: "/alternatives",
    crumb: zh ? "替代方案" : "Alternatives",
    title: zh ? "AI 视频平台替代方案：按量付费对比" : "AI Video Generator Alternatives: Pay As You Go",
    description: zh
      ? `对比 Higgsfield、Pollo AI、Kling AI、Runway、Hailuo AI、Pika 与 Luma 的多模型替代方案。US$${pack.priceUsd} 积分包起，运行 ${liveVideoCount} 款视频模型。`
      : `Compare alternatives to Higgsfield, Pollo AI, Kling AI, Runway, Hailuo AI, Pika & Luma. Pay-as-you-go packs from US$${pack.priceUsd}, ${liveVideoCount} video models.`,
    h1: zh ? "AI 视频平台替代方案 — 按量付费多模型对比" : "AI Video Generator Alternatives",
    answer: zh
      ? `很多创作者不想同时维护 3–4 份按月扣费的 AI 视频订阅。这里整理了针对 Higgsfield、Pollo AI、Kling AI、Runway、Hailuo AI、Pika 与 Luma Dream Machine 共 ${pages.length} 篇客观替代对比：每页都明确写出什么时候继续留用原平台、什么时候切换到 aivd.ai 更划算。在 aivd.ai，${gift ? `新账号送 ${gift} 免费积分，` : ""}一次性积分包 US$${pack.priceUsd} 起（365 天有效，不用订阅）${plan ? `，按月付费的套餐 US$${plan.priceUsd}/月起` : ""}，生成前明码标价、失败自动退回积分。`
      : `Many creators switch to aivd.ai to avoid paying three or four separate monthly AI video subscriptions. Below are ${pages.length} objective alternative guides covering Higgsfield, Pollo AI, Kling AI, Runway, Hailuo AI, Pika and Luma Dream Machine — including when staying with the original tool still makes sense. On aivd.ai, ${gift ? `new accounts start with ${gift} free credits, ` : ""}one-time credit packs start at US$${pack.priceUsd} (365-day validity, no subscription)${plan ? `, plans billed monthly start at US$${plan.priceUsd}/mo` : ""}, costs show upfront, and failed runs auto-refund.`,
    tables: [
      {
        id: "hub-alternatives",
        heading: zh ? `全部平台替代指南（${pages.length} 篇）` : `Platform alternative guides (${pages.length})`,
        columns: zh ? ["替代指南", "为什么考虑切换", "aivd.ai 核心优势"] : ["Alternative guide", "Best for switching when", "aivd.ai advantage"],
        rows: pages.map((page) => ({
          label: zh ? `${page.competitor} 替代方案` : `${page.competitor} Alternative`,
          href: `/alternatives/${page.slug}`,
          cells: [page.switchReasons[0] ?? "—", page.rows[1]?.aivd ?? "—"],
        })),
      },
    ],
    guideHeading: zh ? "评估 AI 视频替代平台必看的 4 个维度" : "Four things to check when switching AI video platforms",
    guidePoints: zh
      ? [
          "是否强绑月付订阅：很多创作者并不是每周都高频出片，365 天有效的一次性积分包能避免月度积分过期浪费。",
          "是否允许单余额跨模型测试：把 Veo 3.1、Seedance 2.5、Kling 4.0、Wan 3.0 和 MiniMax H3 放在同一个钱包，同一句提示词就能比出最优解。",
          "生成失败是否自动退积分：视频生成上游偶发超时或报错很常见，自动退回机制直接决定真实有效成本。",
          "是否写清商用授权与无水印规则：确认免费试用、积分包和付费套餐的商用边界，避免交付客户时踩坑。",
        ]
      : [
          "Check subscription lock-in: if your workload is project-based, 365-day pay-as-you-go credit packs prevent unused monthly credits from expiring.",
          "Check multi-model flexibility: running Veo 3.1, Seedance 2.5, Kling 4.0, Wan 3.0 and MiniMax H3 on one wallet lets you pick the right engine per shot.",
          "Check failure refund policy: upstream model errors happen across the industry — automatic credit refunds protect your real cost per usable clip.",
          "Check commercial & watermark terms upfront before delivering clips to clients or running paid ads.",
        ],
    faqs: zh
      ? [
          {
            q: "这些替代对比是否客观，会不会虚标竞品价格？",
            a: "我们在对比中只列明 aivd.ai 来自实时配置的精确数字，对第三方平台只做结构与工作流层面的客观对比，并明确写出何时继续使用原平台更合适。",
          },
          {
            q: "切换到 aivd.ai 后可以先不绑卡体验吗？",
            a: gift
              ? `可以。注册即可获得 ${gift} 免费积分（${NEW_USER_GIFT.validDays} 天有效，无需绑卡），${giftTrialZh(gift, pack.priceUsd)}`
              : `可以直接从 US$${pack.priceUsd} 的入门积分包开始测试，未消耗积分的首单支持 7 天内全额退款。`,
          },
          {
            q: "如果我平时只偶尔做几条视频，选哪种付费方式最省钱？",
            a: `直接买 US$${pack.priceUsd} 起的一次性积分包最划算：有效期整整 365 天，没有任何自动续费。`,
          },
          {
            q: "同一个余额除了视频，还能生图和配音吗？",
            a: "可以，Nano Banana Pro、Seedream 5.5、Midjourney V8.1、ElevenLabs 配音与 Gemini 3.8 Flash TTS 语音模型全部共用同一个积分余额。",
          },
          {
            q: "从其他平台迁移到 aivd.ai 需要重写全部提示词吗？",
            a: "不需要。你原来在 Kling、Runway、Higgsfield 或 Pollo AI 里打磨好的中英文提示词、人物设定与参考图都可以直接带入 aivd.ai，在同一个页面并排对比不同模型的成片效果。",
          },
        ]
      : [
          {
            q: "Are these alternative comparisons objective?",
            a: "Yes. Every aivd.ai figure comes directly from live config, third-party platforms are described structurally without stale guessed pricing, and every page states when staying with the original tool is still better.",
          },
          {
            q: "Can I test aivd.ai before entering a credit card?",
            a: gift
              ? `Yes. New accounts get ${gift} free credits valid for ${NEW_USER_GIFT.validDays} days with no card required. ${giftTrialEn(gift, pack.priceUsd)}`
              : `You can start with a US$${pack.priceUsd} one-time pack; unused first purchases can be refunded within 7 days.`,
          },
          {
            q: "What is the cheapest option for occasional video creators?",
            a: `A one-time pay-as-you-go credit pack from US$${pack.priceUsd} lasts 365 days with zero recurring billing.`,
          },
          {
            q: "Does the same balance also cover images and audio?",
            a: "Yes — Nano Banana Pro, Seedream 5.5, Midjourney V8.1, ElevenLabs voiceovers and Gemini 3.8 Flash TTS all share one credit wallet.",
          },
        ],
    related: [
      { href: "/models", label: zh ? "全部在线模型总览" : "All live AI models" },
      { href: "/compare", label: zh ? "模型两两对比" : "Model comparisons" },
      { href: "/pricing", label: zh ? "价格与积分包" : "Pricing & credit packs" },
      { href: "/text-to-video", label: zh ? "AI 文生视频" : "Text to video AI" },
    ],
  };
}
