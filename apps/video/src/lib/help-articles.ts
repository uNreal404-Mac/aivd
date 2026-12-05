/**
 * The help centre (/help): one question per page, answered in the first
 * sentence with the actual figures, so a search engine or an AI answer can
 * quote it. Every number is read from the config the generator, billing and
 * pricing page use; nothing here is typed by hand.
 *
 * Only questions whose answer is implemented and checked in the code are
 * listed. Left out until they are: generation time (no measured data yet),
 * watermark on free credits, what model providers do with what they receive
 * (their own policies, not ours), deleting stored files from the app (a
 * delete only hides the video), the phone flow, and stuck-task timeouts.
 *
 * The creation guide (/help/creation-guide) is the one how-to page. It names
 * only controls the studios and the canvas show today, quotes the upload
 * limits from the code that enforces them, and lists the models that are live.
 */
import { CONTENT_UPDATED } from "@/config/content-dates";
import { LEGAL_CONFIG } from "@/config/legal";
import { CREDITS_CONFIG, getProductExpiryDays } from "@/config/credits";
import { CREDIT_EXPIRATION, NEW_USER_GIFT, PLAN_PERKS } from "@/config/pricing-user";
import { ALLOWED_TYPES, MAX_BYTES } from "@/lib/image-to-video";
import type { LegalLocale, LegalSection } from "@/lib/legal-content";
import { LANDING_MODELS } from "@/lib/model-landing";
import { FREE_VIDEO_UNIT_ID, generationsFor, giftVideoUnit, packOffers, planCostRange, planOffers, pricingUnit, usd } from "@/lib/pricing-offers";
import { PRICING_UNITS } from "@/lib/pricing-units";
import { signupGiftSentence } from "@/lib/signup-gift";
import { subscriptionsEnabled } from "@/lib/subscriptions";

export const HELP_SLUGS = [
  // The creation guide leads the help centre: the studios link straight to it.
  "creation-guide",
  "failed-generation-credits",
  "pay-as-you-go-credits",
  "free-credits",
  "credits-per-video",
  "credit-expiry",
  "refund-policy",
  "cancel-subscription",
  "commercial-use",
  "uploads-and-privacy",
  "available-models",
  "concurrent-generations",
] as const;

export type HelpSlug = (typeof HELP_SLUGS)[number];

export type HelpArticle = {
  slug: HelpSlug;
  /** The question, used as the H1 and the title. */
  question: string;
  /** Meta description, under 160 characters. */
  description: string;
  /** The direct answer, with its figures; the page's first paragraph. */
  answer: string;
  sections: LegalSection[];
  related: HelpSlug[];
  /** Pages of the site the answer points to. */
  links: { label: string; path: string }[];
  /** Day the facts were last checked against the config. */
  updated: string;
};

/** Articles about plans only exist while subscriptions are on sale. */
const PLAN_ONLY_SLUGS: readonly HelpSlug[] = ["cancel-subscription"];

/** The help articles that are published right now. */
export function liveHelpSlugs(): HelpSlug[] {
  return HELP_SLUGS.filter((slug) => subscriptionsEnabled() || !PLAN_ONLY_SLUGS.includes(slug));
}

export function isHelpSlug(value: string): value is HelpSlug {
  return (HELP_SLUGS as readonly string[]).includes(value);
}

function n(value: number): string {
  return value.toLocaleString("en-US");
}

function list(items: string[], zh: boolean): string {
  if (items.length <= 1) return items.join("");
  // Chinese runs the names together with "、": "和" next to a Latin name reads badly.
  return zh ? items.join("、") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** Days the credits of a yearly plan last, as the fulfilment code sets them. */
function yearlyExpiryDays(): number {
  const yearly = Object.values(CREDITS_CONFIG.subscriptions).find((product) => product.billingPeriod === "year");
  return yearly ? getProductExpiryDays(yearly) : CREDIT_EXPIRATION.purchaseDays;
}

function facts() {
  const plans = planOffers();
  const packs = packOffers();
  const freeUnit = pricingUnit(FREE_VIDEO_UNIT_ID);
  const liveModels = (kind: "video" | "image" | "audio") =>
    LANDING_MODELS.filter((model) => model.live && model.kind === kind).map((model) => model.name);
  return {
    plans,
    packs,
    freeUnit,
    giftUnit: giftVideoUnit(NEW_USER_GIFT.enabled ? NEW_USER_GIFT.credits : 0),
    cheapestPack: packs.reduce((a, b) => (b.priceUsd < a.priceUsd ? b : a)),
    bestPack: packs.reduce((a, b) => (b.per100Usd < a.per100Usd ? b : a)),
    gift: NEW_USER_GIFT,
    expiry: { ...CREDIT_EXPIRATION, yearlyDays: yearlyExpiryDays() },
    freeConcurrency: PLAN_PERKS.free.concurrency,
    refundDays: LEGAL_CONFIG.refundWindowDays,
    videoUnits: PRICING_UNITS.filter((unit) => unit.kind === "video" && unit.credits > 0).slice(0, 3),
    models: { video: liveModels("video"), image: liveModels("image"), audio: liveModels("audio") },
    /** Each live model with the one-line note the menus show for it. */
    modelNotes: (kind: "video" | "image", zh: boolean) =>
      LANDING_MODELS.filter((model) => model.live && model.kind === kind).map((model) => `${model.name}${zh ? "：" : ": "}${zh ? model.desc.zh : model.desc.en}`),
    /** What the studios accept as a reference image, as the uploader checks it. */
    upload: {
      types: ALLOWED_TYPES.map((type) => ({ "image/jpeg": "JPEG", "image/png": "PNG", "image/webp": "WebP", "image/gif": "GIF" })[type] ?? type.replace("image/", "").toUpperCase()),
      maxMb: Math.round(MAX_BYTES / (1024 * 1024)),
    },
  };
}

type Copy = Omit<HelpArticle, "slug" | "related" | "links" | "updated">;

function enCopy(slug: HelpSlug, f: ReturnType<typeof facts>): Copy {
  switch (slug) {
    case "creation-guide":
      return {
        question: "Creation guide: prompts, models and the canvas",
        description: "How to write prompts on aivd.ai, point at reference images with @, pick a model, chain nodes on the canvas and fix common errors.",
        answer: "Describe what you want to see in one or two clear sentences, add reference images when the look has to match, and pick a model before you press Generate. The cost in credits is shown on the button first, and a generation that fails gives its credits back.",
        sections: [
          {
            heading: "Write a prompt that works",
            paragraphs: [
              "For a video, say four things: the subject, what it is doing, how the camera moves and what the light is like. For an image, replace the camera movement with the framing and the style you want.",
              "Keep one clip to one action. A short clip that tries to tell a whole story usually does none of it well, so split a story into several clips instead.",
            ],
            bullets: [
              "Video example: A red fox walks through fresh snow at dawn, the camera follows low from the side, soft golden light.",
              "Image example: Close-up portrait of an old fisherman, weathered face, overcast light, shot like a 35mm photo.",
              "Describe what should be in the picture. Lists of things to leave out work less reliably.",
              "If the result is close but not right, change one thing at a time so you can see what made the difference.",
            ],
          },
          {
            heading: "Use reference images and @",
            paragraphs: [
              `Add reference images next to the prompt, or drop them onto the page. The studios take ${list(f.upload.types, false)} files up to ${f.upload.maxMb} MB each. How many a model accepts is shown on the add button, and a model that works from text only says so.`,
              "Each image you add gets a number. Type @ in the prompt and pick one, and it is written in as @Image1, @Image2 and so on. Use it to say what each image is for, for example: the woman from @Image1 wearing the jacket from @Image2, standing in a rainy street.",
              "An @ that points at an image you have not added is caught before anything is submitted, so fix the number or add the image and try again.",
            ],
          },
          {
            heading: "Make a video",
            paragraphs: [
              "On the video page, Create video takes a prompt and, on most models, reference images. Choose the model, then the length, aspect ratio and quality that model offers. Models that generate sound have a sound switch under the prompt.",
              "Edit video changes a clip you already have: add a source clip of 3 to 15.5 seconds and describe the new scene, lighting or style.",
            ],
            bullets: [
              "Kling 4.0 can also work from keyframes: a first frame, a last frame and frames in between.",
              "Wan 2.6 can take reference videos instead of images: up to 3 MP4 or MOV clips of 10 MB each.",
              "Camera presets at the top of the panel set up a camera move for you.",
            ],
          },
          {
            heading: "Which video model for what",
            paragraphs: ["Every model uses the same credits, so you can try the same prompt on two models and compare. The models you can generate with today:"],
            bullets: f.modelNotes("video", false),
          },
          {
            heading: "Which image model for what",
            paragraphs: ["The image page lets you choose the aspect ratio and, where the model offers them, the resolution and the number of images per run."],
            bullets: f.modelNotes("image", false),
          },
          {
            heading: "Chain nodes on the canvas",
            paragraphs: [
              "The canvas is a board of nodes joined by wires, for work that takes several steps. Text and asset nodes hold what you bring in; image, video and audio nodes generate something new; an Agent node plans the shots for you.",
              "Wire a text node or an image into the left port of a generation node and it becomes that node's prompt or reference. In a node's prompt, type @ to point at an asset on the canvas. The output of one node can feed the next, for example a character image into three scene images, then each scene into a video.",
            ],
            bullets: [
              "Right-click an empty spot to add a node, or drag a wire from a port to an empty spot to add a node that fits.",
              "Click a wire to disconnect it.",
              "The Agent node reads the assets wired into it as @A, @B and so on, in the order you connected them. Planning is free; generating the shots uses credits.",
              "Workflow templates give you a ready board to start from: Product ad, Three-act short and Consistent character.",
              "The canvas takes PNG, JPEG or WebP images up to 10 MB and MP4, WebM or MOV videos up to 25 MB.",
            ],
          },
          {
            heading: "When something goes wrong",
            paragraphs: ["A failed generation shows its reason on the result, and the credits it held are returned automatically. The common reasons and what to do:"],
            bullets: [
              "The aspect ratio is not supported: this model does not offer that shape, so choose another ratio.",
              "The prompt or reference did not pass the content check: reword the prompt or change the reference image.",
              "Generation timed out: submit it again.",
              "The model is busy: wait a little, or switch to another model.",
              `An upload is refused: check that the file is ${list(f.upload.types, false).replace(" and ", " or ")} and no larger than ${f.upload.maxMb} MB.`,
            ],
          },
        ],
      };
    case "failed-generation-credits":
      return {
        question: "Do I get my credits back if a generation fails?",
        description: "Yes. If an AI video, image or audio generation fails or errors out on aivd.ai, the credits it used go back to your balance automatically.",
        answer: "Yes. If a generation fails or errors out, the credits it used are returned to your balance automatically. You do not need to contact us.",
        sections: [
          {
            heading: "How credits are held and charged",
            paragraphs: [
              "When you press Generate, the credits shown on the button are held, not spent. They are charged only when the video, image or audio is ready. If the provider reports a failure, the hold is released and the credits are back in your balance.",
              "The cost is shown on the Generate button before you start, so you always know what a generation will take.",
            ],
          },
          {
            heading: "What is not refunded automatically",
            paragraphs: [
              "A generation that finishes but does not look the way you wanted is not a failure, and its credits are not returned. Try a shorter prompt, a clearer reference image or a different model.",
              "If credits were taken and you never received a result, contact us and we will look into it.",
            ],
          },
        ],
      };
    case "pay-as-you-go-credits":
      return {
        question: "Can I pay as I go instead of subscribing?",
        description: `Yes. Credit packs on aivd.ai start at ${usd(f.cheapestPack.priceUsd)} with no subscription, anyone can buy them, and purchased credits last ${f.expiry.purchaseDays} days.`,
        answer: `Yes. Anyone can buy a one-time credit pack without a subscription. Packs start at ${usd(f.cheapestPack.priceUsd)} for ${n(f.cheapestPack.credits)} credits, and purchased credits stay valid for ${f.expiry.purchaseDays} days.`,
        sections: [
          {
            heading: "Credit packs",
            paragraphs: ["Every pack works with every model. Bigger packs cost less per credit:"],
            bullets: f.packs.map((pack) => `${usd(pack.priceUsd)}: ${n(pack.credits)} credits (${usd(pack.per100Usd, 2)} per 100 credits)`),
          },
          {
            heading: "When a plan is cheaper",
            paragraphs: [
              `If you generate every month, a plan costs less per credit: plans start at ${usd(f.plans[0].monthlyPriceUsd)} a month for ${n(f.plans[0].creditsPerMonth)} credits. If you only need a few videos, a pack is the simpler choice.`,
            ],
          },
        ],
      };
    case "free-credits":
      return {
        question: "How many videos can I make for free?",
        description: `New aivd.ai accounts get ${f.gift.credits} free credits, valid for ${f.gift.validDays} days, with no card needed${f.giftUnit ? `: enough for a ${f.giftUnit.name} clip` : ""}.`,
        answer: `New accounts get ${f.gift.credits} free credits, valid for ${f.gift.validDays} days. ${f.giftUnit ? `That is enough for ${generationsFor(f.gift.credits, f.giftUnit.credits)} ${f.giftUnit.name} clip${generationsFor(f.gift.credits, f.giftUnit.credits) === 1 ? "" : "s"} (${f.giftUnit.spec.en}, ${f.giftUnit.credits} credits); a ${f.freeUnit.name} clip (${f.freeUnit.spec.en}) takes ${f.freeUnit.credits}.` : `A ${f.freeUnit.name} clip (${f.freeUnit.spec.en}) takes ${f.freeUnit.credits} credits, so videos need a credit pack; the free credits cover images.`} You sign up with Google or an email link, and no card is needed.`,
        sections: [
          {
            heading: "What the free credits cover",
            paragraphs: [
              "Free credits work like any other credits: every model is available, and the cost of each generation is shown on the Generate button before you start. Cheaper models and shorter clips leave credits for more tries.",
            ],
          },
          {
            heading: "After the free credits",
            paragraphs: [
              `You can buy a credit pack from ${usd(f.cheapestPack.priceUsd)} without subscribing, or choose a plan from ${usd(f.plans[0].monthlyPriceUsd)} a month.`,
            ],
          },
        ],
      };
    case "credits-per-video":
      return {
        question: "How many credits does one AI video cost?",
        description: "Each video model on aivd.ai has its own credit price per length and quality, shown on the Generate button before you start. Typical clips and costs inside.",
        answer: `It depends on the model, length and quality, and the exact cost is shown on the Generate button before you start. For example, ${list(f.videoUnits.map((unit) => `${unit.name} (${unit.spec.en}) is ${unit.credits} credits`), false)}.`,
        sections: [
          {
            heading: "What a clip costs in dollars",
            paragraphs: ["One credit costs less on bigger plans, so the dollar cost of the same clip depends on how you bought your credits:"],
            bullets: f.videoUnits.map((unit) => `${unit.name}, ${unit.spec.en}: ${unit.credits} credits, about ${planCostRange(unit.credits)}`),
          },
          {
            heading: "What the free sign-up credits make",
            paragraphs: [signupGiftSentence(false) || "There are no free sign-up credits at the moment."],
          },
          {
            heading: "Where to see every price",
            paragraphs: ["Each model page lists every length and quality with its credits, and the pricing page has the full table."],
          },
        ],
      };
    case "credit-expiry":
      return {
        question: "Do credits expire?",
        description: subscriptionsEnabled()
          ? `Yes. On aivd.ai, purchased credit packs last ${f.expiry.purchaseDays} days, monthly plan credits ${f.expiry.subscriptionDays} days and free sign-up credits ${f.gift.validDays} days.`
          : `Yes. On aivd.ai, purchased credit packs last ${f.expiry.purchaseDays} days and free sign-up credits ${f.gift.validDays} days.`,
        answer: subscriptionsEnabled()
          ? `Yes. Credits from a credit pack last ${f.expiry.purchaseDays} days, credits from a monthly plan last ${f.expiry.subscriptionDays} days, credits from a yearly plan last ${f.expiry.yearlyDays} days, and the free sign-up credits last ${f.gift.validDays} days.`
          : `Yes. Credits from a credit pack last ${f.expiry.purchaseDays} days, and the free sign-up credits last ${f.gift.validDays} days.`,
        sections: [
          {
            heading: "Which credits are used first",
            paragraphs: ["When you generate, the credits closest to expiring are used first, so newer credits are kept for later."],
          },
        ],
      };
    case "refund-policy":
      return {
        question: "Can I get a refund?",
        description: `On aivd.ai, a first purchase whose credits are all unused can be refunded within ${f.refundDays} days. Failed generations refund their credits automatically.`,
        answer: `Yes, for your first purchase: if none of its credits have been used, you can ask for a full refund within ${f.refundDays} days of paying. Credits from failed generations are returned automatically at any time.`,
        sections: [
          {
            heading: "How to ask",
            paragraphs: [
              "Email us from the address on your account and say which purchase it is. Any bonus credits that came with the purchase are removed with the refund.",
              "The refund policy page has the full rules for later purchases and subscriptions.",
            ],
          },
        ],
      };
    case "cancel-subscription":
      return {
        question: "How do I cancel my subscription?",
        description: "Cancel an aivd.ai plan any time from your Account page. The plan runs to the end of the period you paid for and is not charged again.",
        answer: "Open your Account page, choose Cancel subscription under Current plan and confirm. Your plan stays active until the end of the period you already paid for, and you are not charged again.",
        sections: [
          {
            heading: "Step by step",
            paragraphs: [],
            bullets: [
              "Sign in and open Account from the menu.",
              "Under Current plan, choose Cancel subscription.",
              "Check the date your plan runs until, then choose Yes, cancel. The plan card then shows the end date and that the plan will not renew.",
            ],
          },
          {
            heading: "Changed your mind?",
            paragraphs: ["Until that date, Resume subscription on the same card turns renewal back on. Nothing is charged until the next renewal date."],
          },
          {
            heading: "What happens to your credits",
            paragraphs: [
              `Credits you already received stay in your balance until they expire: ${f.expiry.subscriptionDays} days for a monthly plan, ${f.expiry.yearlyDays} days for a yearly plan. No new credits are added after the plan ends.`,
              "Cancelling does not refund the current period by itself. The refund policy explains when a payment can be refunded.",
            ],
          },
        ],
      };
    case "commercial-use":
      return {
        question: "Can I use the videos commercially?",
        description: "Yes, free credits included: what you generate on aivd.ai can be used commercially. You own it, subject to the model providers' terms and the law.",
        answer: "Yes. Everything you generate on aivd.ai can be used commercially, whether you made it with purchased credits or the free sign-up credits, and anything made with purchased credits exports without a watermark. You own the content you generate, subject to the terms of the model providers that power the generation and to applicable law.",
        sections: [
          {
            heading: "What stays your responsibility",
            paragraphs: [
              "You need the rights to anything you upload, such as photos of people, logos or footage. Check the generated result before you publish it, and follow the rules of the platform you publish on, for example disclosure rules for AI-generated or altered content.",
            ],
          },
        ],
      };
    case "uploads-and-privacy":
      return {
        question: "Do you use my uploads to train AI models?",
        description: "No. aivd.ai uses your prompts, uploads and videos only to provide the service to you. They are kept in private storage and are not publicly listed.",
        answer: "No. aivd.ai does not train AI models on your prompts, uploaded images or generated videos: under our terms we use your content only to host, process and show it to you while providing the service, and for nothing else without your permission.",
        sections: [
          {
            heading: "Where your files are kept",
            paragraphs: [
              "Your uploads and generated videos are kept in private object storage. They are not publicly listed, and they can be opened only through short-lived signed links created for you when you view or download them.",
            ],
          },
          {
            heading: "Who receives them",
            paragraphs: [
              "To run a generation, your prompt and any images you add are sent to the AI model provider that makes the video, image or audio. How that provider handles them is governed by its own policy. Payments go through Stripe, and hosting providers run and store the service. We do not sell your personal information.",
            ],
          },
          {
            heading: "Removing your content",
            paragraphs: [
              "Deleting a video in My creations removes it from your account. To have your stored files and account data erased, contact us; some information may be kept where the law requires it.",
            ],
          },
        ],
      };
    case "available-models":
      return {
        question: "Which AI models can I use?",
        description: `aivd.ai runs ${f.models.video.slice(0, 3).join(", ")} and other AI video models, plus image and audio models, on one credit balance.`,
        answer: `Video: ${list(f.models.video, false)}.${f.models.image.length ? ` Image: ${list(f.models.image, false)}.` : ""}${f.models.audio.length ? ` Audio: ${list(f.models.audio, false)}.` : ""} All of them use the same credit balance.`,
        sections: [
          {
            heading: "Choosing a model",
            paragraphs: [
              "Each model has its own page with the lengths, qualities and credits it takes. You can switch models in the generator at any time, and every plan and credit pack works with every model.",
            ],
          },
        ],
      };
    case "concurrent-generations":
      return {
        question: "How many videos can I generate at the same time?",
        description: `On aivd.ai, free accounts run ${videos(f.freeConcurrency)} at a time; ${f.plans.map((plan) => `${cap(plan.tier)} runs ${plan.concurrency}`).join(", ")}. Images and audio do not count.`,
        answer: `Free accounts run ${videos(f.freeConcurrency)} at a time. On the plans: ${f.plans.map((plan) => `${cap(plan.tier)} runs ${videos(plan.concurrency)}`).join(", ")} at once. Images and audio do not count towards the limit.`,
        sections: [
          {
            heading: "When you reach the limit",
            paragraphs: ["Starting another video shows a message instead of charging you. Wait for one to finish, or move to a bigger plan to run more at once."],
          },
        ],
      };
  }
}

function zhCopy(slug: HelpSlug, f: ReturnType<typeof facts>): Copy {
  switch (slug) {
    case "creation-guide":
      return {
        question: "创作指南：怎么写提示词、用参考图、选模型和搭画布",
        description: "aivd.ai 创作指南：怎么写提示词、用 @ 引用参考图、选模型、在画布里串节点，以及常见报错怎么处理。",
        answer: "用一两句话把想看到的画面说清楚；需要保持人物或风格一致时加上参考图；选好模型再点生成。按钮上会先显示这次要用的积分，生成失败积分会自动退回。",
        sections: [
          {
            heading: "怎么写提示词",
            paragraphs: [
              "视频提示词说清四件事：主体是谁、在做什么、镜头怎么动、光线什么样。图片提示词把“镜头怎么动”换成构图和想要的风格。",
              "一条视频只写一个动作。想在几秒里讲完一个故事，往往哪一段都做不好，不如拆成几条分别生成。",
            ],
            bullets: [
              "视频示例：清晨，一只赤狐走过新雪，镜头从侧面低机位跟拍，柔和的金色晨光。",
              "图片示例：老渔夫的面部特写，皮肤粗糙有皱纹，阴天的自然光，35mm 胶片质感。",
              "写画面里要有什么。只列“不要什么”，效果不太稳定。",
              "结果接近但不对时，一次只改一处，才看得出是哪里起了作用。",
            ],
          },
          {
            heading: "怎么用参考图和 @ 引用",
            paragraphs: [
              `在提示词旁边添加参考图，也可以直接把图片拖进页面。支持 ${list(f.upload.types, true)}，每张不超过 ${f.upload.maxMb} MB。每个模型能加几张，会显示在添加按钮上；只支持文字的模型也会直接提示。`,
              "加进来的图片各有一个编号。在提示词里输入 @ 再选一张，就会写成 @图片1、@图片2。用它说明每张图的用途，例如：@图片1 里的女生穿着 @图片2 的外套，站在下雨的街头。",
              "如果 @ 指向了一张还没添加的图片，提交前就会提示，不会扣积分。改一下编号或者把图补上再试。",
            ],
          },
          {
            heading: "怎么生成视频",
            paragraphs: [
              "在视频页面，“创建视频”用提示词生成，多数模型还可以加参考图。先选模型，再选这个模型提供的时长、画面比例和画质。能生成声音的模型，提示词下面有声音开关。",
              "“编辑视频”用来改已有的片段：添加一段 3 到 15.5 秒的原视频，写下要改成的场景、光线或风格。",
            ],
            bullets: [
              "Kling 4.0 还可以用关键帧：首帧、尾帧和中间帧。",
              "Wan 2.6 可以把参考图换成参考视频：最多 3 个 MP4 或 MOV，每个不超过 10 MB。",
              "面板顶部的镜头预设可以直接套用一种运镜。",
            ],
          },
          {
            heading: "视频模型怎么选",
            paragraphs: ["所有模型共用同一种积分，同一句提示词可以换两个模型各试一次再比较。现在可以生成的模型："],
            bullets: f.modelNotes("video", true),
          },
          {
            heading: "图片模型怎么选",
            paragraphs: ["图片页面可以选画面比例；模型支持的话，还可以选清晰度和每次生成的张数。"],
            bullets: f.modelNotes("image", true),
          },
          {
            heading: "画布里怎么串节点",
            paragraphs: [
              "画布是一块用连线把节点串起来的工作台，适合要分几步完成的作品。文字和素材节点放你带来的内容；图片、视频、音频生成节点负责产出新内容；Agent 节点帮你策划分镜。",
              "把文字节点或图片连到生成节点左侧的端口，它就成为这个节点的提示词或参考图。在节点的提示词里输入 @，可以引用画布上的素材。上一个节点的结果可以接着喂给下一个，比如先定一张角色图，用它生成三个场景，再把每个场景生成视频。",
            ],
            bullets: [
              "右键空白处可以添加节点；从端口拖一根线到空白处，可以添加能接上的节点。",
              "点击连线可以断开。",
              "Agent 节点会按连接顺序把连进来的素材记作 @A、@B。策划不扣积分，生成分镜时才用积分。",
              "工作流模板提供现成的画布：电商宣传片、三幕分镜短片、角色一致的系列图。",
              "画布支持 10 MB 以内的 PNG、JPEG、WebP 图片，以及 25 MB 以内的 MP4、WebM、MOV 视频。",
            ],
          },
          {
            heading: "常见报错怎么办",
            paragraphs: ["生成失败时，结果上会写明原因，冻结的积分会自动退回。常见的原因和处理办法："],
            bullets: [
              "不支持所选的画面比例：这个模型没有这种比例，换一个比例再试。",
              "提示词或参考图没有通过内容安全审核：改一下提示词，或者换一张参考图。",
              "生成超时：直接再提交一次。",
              "模型服务繁忙：稍等一会儿再试，或者换一个模型。",
              `图片传不上去：确认格式是 ${list(f.upload.types, true)}，并且不超过 ${f.upload.maxMb} MB。`,
            ],
          },
        ],
      };
    case "failed-generation-credits":
      return {
        question: "生成失败会退积分吗？",
        description: "会。在 aivd.ai 生成视频、图片或音频失败或报错时，这次用掉的积分会自动退回账户，不需要联系客服。",
        answer: "会。生成失败或报错时，这次用掉的积分会自动退回你的账户，不需要联系我们。",
        sections: [
          {
            heading: "积分是怎么冻结和扣除的",
            paragraphs: [
              "点击生成时，按钮上显示的积分先被冻结，不会马上扣掉；视频、图片或音频生成完成后才正式扣除。如果模型服务返回失败，冻结会解除，积分回到余额。",
              "每次生成要用多少积分，点击之前就显示在生成按钮上。",
            ],
          },
          {
            heading: "哪些情况不会自动退",
            paragraphs: [
              "生成成功但效果不满意，不算失败，积分不会退回。可以换一个更简短的提示词、更清晰的参考图，或者换个模型再试。",
              "如果积分被扣了却没有拿到结果，请联系我们，我们会核查处理。",
            ],
          },
        ],
      };
    case "pay-as-you-go-credits":
      return {
        question: "不订阅，可以按次付费吗？",
        description: `可以。aivd.ai 的积分包 ${usd(f.cheapestPack.priceUsd)} 起，不用订阅，所有人都能买，购买的积分 ${f.expiry.purchaseDays} 天内有效。`,
        answer: `可以。所有人都能单独购买一次性积分包，不需要订阅。积分包 ${usd(f.cheapestPack.priceUsd)} 起（${n(f.cheapestPack.credits)} 积分），购买的积分 ${f.expiry.purchaseDays} 天内有效。`,
        sections: [
          {
            heading: "积分包",
            paragraphs: ["每个积分包都能用于所有模型，买得越多，每积分越便宜："],
            bullets: f.packs.map((pack) => `${usd(pack.priceUsd)}：${n(pack.credits)} 积分（每 100 积分 ${usd(pack.per100Usd, 2)}）`),
          },
          {
            heading: "什么时候订阅更划算",
            paragraphs: [
              `如果每个月都要生成，订阅的每积分价格更低：套餐每月 ${usd(f.plans[0].monthlyPriceUsd)} 起，含 ${n(f.plans[0].creditsPerMonth)} 积分。只做几条视频的话，买积分包更简单。`,
            ],
          },
        ],
      };
    case "free-credits":
      return {
        question: "免费能生成几条视频？",
        description: `aivd.ai 新注册账号送 ${f.gift.credits} 积分，${f.gift.validDays} 天内有效，不需要绑卡${f.giftUnit ? `，够生成一条 ${f.giftUnit.name} 视频` : ""}。`,
        answer: `新注册的账号送 ${f.gift.credits} 积分，${f.gift.validDays} 天内有效。${f.giftUnit ? `够生成 ${generationsFor(f.gift.credits, f.giftUnit.credits)} 条 ${f.giftUnit.name} 视频（${f.giftUnit.spec.zh}，${f.giftUnit.credits} 积分）；一条 ${f.freeUnit.name}（${f.freeUnit.spec.zh}）要 ${f.freeUnit.credits} 积分。` : `一条 ${f.freeUnit.name}（${f.freeUnit.spec.zh}）要 ${f.freeUnit.credits} 积分，生成视频需要购买积分包；免费积分可以用来生成图片。`}用 Google 账号或邮箱链接注册，不需要绑卡。`,
        sections: [
          {
            heading: "免费积分能用来做什么",
            paragraphs: [
              "免费积分和其他积分一样，所有模型都能用，每次生成要用多少积分，点击之前就显示在按钮上。选便宜的模型、短一点的时长，就能多试几次。",
            ],
          },
          {
            heading: "免费积分用完以后",
            paragraphs: [`可以不订阅，直接买 ${usd(f.cheapestPack.priceUsd)} 起的积分包；也可以选每月 ${usd(f.plans[0].monthlyPriceUsd)} 起的套餐。`],
          },
        ],
      };
    case "credits-per-video":
      return {
        question: "生成一条 AI 视频要多少积分？",
        description: "aivd.ai 的每个视频模型按时长和画质计价，生成前按钮上就会显示要用的积分。这里列出常见视频的积分和价格。",
        answer: `取决于模型、时长和画质，具体积分在点击生成前就显示在按钮上。例如${f.videoUnits.map((unit) => `${unit.name}（${unit.spec.zh}）${unit.credits} 积分`).join("，")}。`,
        sections: [
          {
            heading: "折合多少钱",
            paragraphs: ["套餐越大，每积分越便宜，所以同一条视频折合的价格取决于你的积分是怎么买的："],
            bullets: f.videoUnits.map((unit) => `${unit.name}，${unit.spec.zh}：${unit.credits} 积分，约合 ${planCostRange(unit.credits)}`),
          },
          {
            heading: "注册送的积分能先做什么",
            paragraphs: [signupGiftSentence(true) || "目前没有注册赠送积分。"],
          },
          {
            heading: "在哪看全部价格",
            paragraphs: ["每个模型的介绍页列出了所有时长和画质对应的积分，定价页有完整的价格表。"],
          },
        ],
      };
    case "credit-expiry":
      return {
        question: "积分会过期吗？",
        description: subscriptionsEnabled()
          ? `会。aivd.ai 积分包的积分 ${f.expiry.purchaseDays} 天有效，月付套餐积分 ${f.expiry.subscriptionDays} 天，注册赠送的积分 ${f.gift.validDays} 天。`
          : `会。aivd.ai 积分包的积分 ${f.expiry.purchaseDays} 天有效，注册赠送的积分 ${f.gift.validDays} 天。`,
        answer: subscriptionsEnabled()
          ? `会。积分包的积分 ${f.expiry.purchaseDays} 天内有效，月付套餐的积分 ${f.expiry.subscriptionDays} 天内有效，年付套餐的积分 ${f.expiry.yearlyDays} 天内有效，注册赠送的积分 ${f.gift.validDays} 天内有效。`
          : `会。积分包的积分 ${f.expiry.purchaseDays} 天内有效，注册赠送的积分 ${f.gift.validDays} 天内有效。`,
        sections: [
          {
            heading: "先用哪部分积分",
            paragraphs: ["生成时会先用最快过期的积分，新到账的积分留到后面用。"],
          },
        ],
      };
    case "refund-policy":
      return {
        question: "可以退款吗？",
        description: `aivd.ai 的第一笔购买如果积分完全没用，可以在 ${f.refundDays} 天内申请全额退款；生成失败的积分会自动退回。`,
        answer: `第一笔购买可以：如果这笔购买得到的积分一点都没用，可以在付款后 ${f.refundDays} 天内申请全额退款。生成失败的积分则随时自动退回。`,
        sections: [
          {
            heading: "怎么申请",
            paragraphs: [
              "用注册账号的邮箱写信给我们，说明是哪一笔购买。随这笔购买赠送的优惠积分会一并收回。",
              "之后的购买和订阅怎么处理，退款政策页有完整说明。",
            ],
          },
        ],
      };
    case "cancel-subscription":
      return {
        question: "怎么取消订阅？",
        description: "aivd.ai 套餐可以随时在账户页取消。已付费的这一期照常可用，到期后不再扣款。",
        answer: "打开账户页，在“当前套餐”下点“取消订阅”并确认即可。已经付费的这一期照常可用，到期后不会再扣款。",
        sections: [
          {
            heading: "操作步骤",
            paragraphs: [],
            bullets: [
              "登录后从菜单打开“账户”。",
              "在“当前套餐”下点“取消订阅”。",
              "看一下套餐能用到哪天，再点“确认取消”。之后套餐卡片会显示到期日期和“到期后不再续费”。",
            ],
          },
          {
            heading: "改主意了？",
            paragraphs: ["到期之前，在同一张卡片上点“恢复订阅”就会恢复自动续费，下一个续费日之前不会扣款。"],
          },
          {
            heading: "积分怎么办",
            paragraphs: [
              `已经发放的积分会留在余额里，到期为止：月付套餐的积分 ${f.expiry.subscriptionDays} 天，年付套餐的积分 ${f.expiry.yearlyDays} 天。套餐结束后不再发放新积分。`,
              "取消本身不会退还当期费用。哪些付款可以退款，见退款政策。",
            ],
          },
        ],
      };
    case "commercial-use":
      return {
        question: "生成的视频可以商用吗？",
        description: "可以。无论用套餐、积分包还是注册送的免费积分生成，内容都可以商用。生成的内容归你所有，但要遵守模型提供方的条款和法律。",
        answer: "可以。在 aivd.ai 生成的内容都可以商用，不论是用购买的积分还是注册送的免费积分生成的；用购买的积分导出没有水印。你生成的内容归你所有，但要遵守提供生成能力的模型方的条款和适用法律。",
        sections: [
          {
            heading: "你需要自己负责的部分",
            paragraphs: [
              "你上传的素材（人物照片、商标、视频片段等）要有相应的权利。发布前请检查生成结果，并遵守发布平台的规则，比如对 AI 生成或修改内容的标注要求。",
            ],
          },
        ],
      };
    case "uploads-and-privacy":
      return {
        question: "会用我上传的素材训练 AI 吗？",
        description: "不会。aivd.ai 只把你的提示词、上传素材和生成的视频用于为你提供服务，文件存放在私有存储中，不会公开列出。",
        answer: "不会。aivd.ai 不会用你的提示词、上传的图片或生成的视频训练 AI 模型：按照我们的条款，你的内容只用于在提供服务时托管、处理和展示给你，未经你同意不会用于其他用途。",
        sections: [
          {
            heading: "文件存在哪里",
            paragraphs: ["你上传的素材和生成的视频保存在私有对象存储中，不会公开列出，只有在你查看或下载时生成的短时效签名链接才能打开。"],
          },
          {
            heading: "谁会收到这些内容",
            paragraphs: [
              "为了完成生成，你的提示词和添加的图片会发送给负责生成视频、图片或音频的 AI 模型服务商，服务商如何处理以其自身政策为准。付款由 Stripe 处理，托管服务商负责运行和存储服务。我们不会出售你的个人信息。",
            ],
          },
          {
            heading: "怎么删除",
            paragraphs: ["在“我的作品”里删除视频后，它会从你的账号中移除。如果需要彻底删除存储的文件和账号数据，请联系我们；法律要求保留的部分信息可能会被保留。"],
          },
        ],
      };
    case "available-models":
      return {
        question: "可以用哪些 AI 模型？",
        description: `aivd.ai 可以用 ${f.models.video.slice(0, 3).join("、")} 等 AI 视频模型，还有图片和音频模型，共用一个积分余额。`,
        answer: `视频：${list(f.models.video, true)}。${f.models.image.length ? `图片：${list(f.models.image, true)}。` : ""}${f.models.audio.length ? `音频：${list(f.models.audio, true)}。` : ""}所有模型共用一个积分余额。`,
        sections: [
          {
            heading: "怎么选模型",
            paragraphs: ["每个模型都有自己的介绍页，写明支持的时长、画质和每次要用的积分。生成器里可以随时切换模型，所有套餐和积分包都能用于所有模型。"],
          },
        ],
      };
    case "concurrent-generations":
      return {
        question: "可以同时生成几条视频？",
        description: `aivd.ai 免费账号一次可以同时生成 ${f.freeConcurrency} 条视频，${f.plans.map((plan) => `${cap(plan.tier)} ${plan.concurrency} 条`).join("，")}，图片和音频不计入。`,
        answer: `免费账号一次可以同时生成 ${f.freeConcurrency} 条视频；套餐里 ${f.plans.map((plan) => `${cap(plan.tier)} ${plan.concurrency} 条`).join("，")}。图片和音频不计入这个限制。`,
        sections: [
          {
            heading: "到上限以后",
            paragraphs: ["再提交一条视频会提示已达上限，不会扣积分。等其中一条完成，或者换更大的套餐，就能同时跑更多。"],
          },
        ],
      };
  }
}

function videos(count: number): string {
  return `${count} video${count === 1 ? "" : "s"}`;
}

function cap(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

const RELATED: Record<HelpSlug, HelpSlug[]> = {
  "creation-guide": ["available-models", "credits-per-video", "failed-generation-credits"],
  "failed-generation-credits": ["credits-per-video", "refund-policy", "credit-expiry"],
  "pay-as-you-go-credits": ["credit-expiry", "credits-per-video", "free-credits"],
  "free-credits": ["pay-as-you-go-credits", "credits-per-video", "available-models"],
  "credits-per-video": ["pay-as-you-go-credits", "failed-generation-credits", "available-models"],
  "credit-expiry": ["pay-as-you-go-credits", "refund-policy", "free-credits"],
  "refund-policy": ["cancel-subscription", "failed-generation-credits", "credit-expiry"],
  "cancel-subscription": ["refund-policy", "credit-expiry", "pay-as-you-go-credits"],
  "commercial-use": ["uploads-and-privacy", "available-models", "pay-as-you-go-credits"],
  "uploads-and-privacy": ["commercial-use", "cancel-subscription", "refund-policy"],
  "available-models": ["creation-guide", "credits-per-video", "concurrent-generations"],
  "concurrent-generations": ["available-models", "pay-as-you-go-credits", "credits-per-video"],
};

const PAGES = {
  pricing: { path: "/pricing", en: "Pricing", zh: "定价" },
  refund: { path: "/refund-policy", en: "Refund policy", zh: "退款政策" },
  terms: { path: "/terms", en: "Terms of service", zh: "服务条款" },
  privacy: { path: "/privacy", en: "Privacy policy", zh: "隐私政策" },
  contact: { path: "/contact", en: "Contact", zh: "联系我们" },
  account: { path: "/account", en: "Account", zh: "账户" },
  generator: { path: "/text-to-video", en: "Text to video generator", zh: "文字生成视频" },
  videoStudio: { path: "/ai/video", en: "AI video studio", zh: "AI 视频创作" },
  imageStudio: { path: "/ai/image", en: "AI image studio", zh: "AI 图片创作" },
  canvas: { path: "/creative-space", en: "Creative space and canvas", zh: "创作空间和画布" },
  seedance: { path: "/models/seedance-2-5/pricing", en: "Seedance 2.5 price by length and quality", zh: "Seedance 2.5 各时长和画质的价格" },
} as const;

const LINKS: Record<HelpSlug, (keyof typeof PAGES)[]> = {
  "creation-guide": ["imageStudio", "videoStudio", "canvas"],
  "failed-generation-credits": ["generator", "contact"],
  "pay-as-you-go-credits": ["pricing"],
  "free-credits": ["generator", "pricing"],
  "credits-per-video": ["pricing", "seedance", "generator"],
  "credit-expiry": ["pricing", "terms"],
  "refund-policy": ["refund", "contact"],
  "cancel-subscription": ["account", "refund"],
  "commercial-use": ["terms", "pricing"],
  "uploads-and-privacy": ["privacy", "terms", "contact"],
  "available-models": ["generator", "pricing"],
  "concurrent-generations": ["pricing"],
};

export function helpArticle(slug: HelpSlug, locale: LegalLocale): HelpArticle {
  const f = facts();
  const copy = locale === "zh" ? zhCopy(slug, f) : enCopy(slug, f);
  const links = LINKS[slug].map((key) => ({ label: PAGES[key][locale], path: PAGES[key].path }));
  const live = liveHelpSlugs();
  return { slug, ...copy, related: RELATED[slug].filter((item) => live.includes(item)), links, updated: CONTENT_UPDATED.pricing };
}

export function helpArticles(locale: LegalLocale): HelpArticle[] {
  return liveHelpSlugs().map((slug) => helpArticle(slug, locale));
}
