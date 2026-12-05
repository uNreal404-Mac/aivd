/**
 * Deep, hand-written SEO & GEO editorial copy for our highest-demand live
 * models. Keeps every claim strictly aligned with what aivd.ai actually offers
 * (never hard-codes stale specs; specs & credit prices come from live config).
 */
import { GOOGLE_SIGNUP_GIFT_CREDITS, NEW_USER_GIFT } from "@/config/pricing-user";
import type { Bi } from "@/lib/home-showcase";
import { cheapestClipForModel, giftClipSpec, googleGiftClip } from "@/lib/signup-gift";

const GIFT = NEW_USER_GIFT.enabled ? NEW_USER_GIFT.credits : 0;
const GIFT_DAYS = NEW_USER_GIFT.validDays;
const GOOGLE_GIFT = NEW_USER_GIFT.enabled ? GOOGLE_SIGNUP_GIFT_CREDITS : 0;

/** Honest free-credit answer for brand FAQs ("is X free?"). */
function freeClipFaq(modelName: string, modelId: string): { en: { q: string; a: string }; zh: { q: string; a: string } } {
  const gift = googleGiftClip();
  const modelClip = cheapestClipForModel(modelId);
  const covers = Boolean(modelClip && GOOGLE_GIFT > 0 && modelClip.credits <= GOOGLE_GIFT);
  const giftEn = gift
    ? `Google sign-up gives ${GOOGLE_GIFT} free credits, enough for one ${gift.name} clip (${giftClipSpec(gift, false)}, ${gift.credits} credits)`
    : `Google sign-up gives ${GOOGLE_GIFT} free credits`;
  const giftZh = gift
    ? `用 Google 注册送 ${GOOGLE_GIFT} 积分，够用 ${gift.name} 生成一条视频（${giftClipSpec(gift, true)}，${gift.credits} 积分）`
    : `用 Google 注册送 ${GOOGLE_GIFT} 积分`;
  return {
    en: {
      q: `Is ${modelName} free?`,
      a: covers
        ? `${giftEn}; that also covers one lowest-settings ${modelName} clip on aivd.ai. Email sign-ups get ${GIFT} credits (images). Free credits last ${GIFT_DAYS} days, no card needed.`
        : `${giftEn}; a ${modelName} clip needs more than that${modelClip ? ` (from ${modelClip.credits} credits)` : ""}, so buy a credit pack from US$4.9. Email sign-ups get ${GIFT} credits (enough for a few images). Free credits last ${GIFT_DAYS} days, no card needed.`,
    },
    zh: {
      q: `${modelName} 免费吗？`,
      a: covers
        ? `${giftZh}，也够在 aivd.ai 用 ${modelName} 最低配置生成一条。邮箱注册送 ${GIFT} 积分（够试几张图）。赠送积分 ${GIFT_DAYS} 天有效，无需绑卡。`
        : `${giftZh}；一条 ${modelName} 需要的积分比这多${modelClip ? `（最低 ${modelClip.credits} 积分）` : ""}，需购买积分包（US$4.9 起）。邮箱注册送 ${GIFT} 积分（够试几张图）。赠送积分 ${GIFT_DAYS} 天有效，无需绑卡。`,
    },
  };
}

export type ModelEditorial = {
  title: Bi;
  description: Bi;
  intro: Bi;
  /**
   * Brand-facing name in the H1 (e.g. "Hailuo AI (MiniMax H3)"). When set,
   * the page H1 uses this instead of the catalogue name.
   */
  headingName?: Bi;
  /**
   * Short "what it is / who makes it / what you can do on aivd / price" block
   * for high-volume brand searches.
   */
  about?: Bi;
  useCases: { en: string[]; zh: string[] };
  promptTips: { en: string[]; zh: string[] };
  faqs: { en: { q: string; a: string }[]; zh: { q: string; a: string }[] };
};

export const MODEL_EDITORIAL: Record<string, ModelEditorial> = {
  "seedance-2-5": {
    title: {
      en: "Seedance 2.5 AI Video Generator with Sound",
      zh: "Seedance 2.5 AI 视频生成器：1080p 同步有声视频",
    },
    description: {
      en: "Generate 1080p AI videos with synced sound using Seedance 2.5 on aivd.ai. See exact credit cost upfront, pay as you go from $4.9, failed runs auto-refund.",
      zh: "在线使用 Seedance 2.5 生成最高 1080p、带同步声音的电影级 AI 视频。生成前明码显示积分，支持按量积分包无需订阅，失败自动退积分。",
    },
    intro: {
      en: "Flagship cinematic video generation up to 1080p with synchronized sound, natural camera motion and upfront credit pricing on one shared balance.",
      zh: "旗舰级 1080p 电影感 AI 视频模型，支持画面与环境声/台词同步生成，与站内所有模型共用一个积分余额。",
    },
    useCases: {
      en: [
        "Cinematic short ads and product hero shots with matched ambient audio",
        "Narrative scenes with smooth camera tracking and expressive human motion",
        "High-resolution 1080p social reels and YouTube Shorts without separate audio editing",
      ],
      zh: [
        "带原声氛围的电影感品牌短广告与产品主视觉镜头",
        "运镜流畅、人物动作自然的故事短片与分镜演示",
        "无需后期补配音的高清 1080p 短视频与 Reels / Shorts 素材",
      ],
    },
    promptTips: {
      en: [
        "Describe both the visual shot and the audio bed in the same prompt (e.g., rain hitting glass, quiet footsteps, a short spoken line).",
        "Specify one clear camera movement — slow dolly-in, gentle pan or handheld follow — rather than stacking competing moves.",
        "Draft your framing on Seedance 2.5 Flash or lower resolution first, then render the final approved prompt at 1080p.",
      ],
      zh: [
        "把画面和想听到的声音写在同一段提示词里（例如雨打玻璃、脚步声或一句简短台词），音画匹配最自然。",
        "每条视频只写一种主运镜（缓慢推近、横移跟拍或轻微手持），避免多个冲突动作叠加。",
        "先用 Seedance 2.5 Flash 或较低分辨率验证构图与动作，确认满意后再用 1080p 出终版更省积分。",
      ],
    },
    faqs: {
      en: [
        {
          q: "Does Seedance 2.5 generate sound with the video?",
          a: "Yes. Seedance 2.5 can generate synchronized ambient sound, sound effects and dialogue together with the picture when audio is enabled before submitting.",
        },
        {
          q: "How much does one Seedance 2.5 clip cost on aivd.ai?",
          a: "The exact credit table above lists every duration and resolution option. The generate button always shows the exact credit cost before you start, and failed runs refund automatically.",
        },
        {
          q: "Can I use Seedance 2.5 without a monthly subscription?",
          a: "Yes. You can buy a one-time pay-as-you-go credit pack valid for 365 days, or choose a monthly or yearly plan for a lower per-credit rate.",
        },
        {
          q: "When should I pick Seedance 2.5 over Seedance 2.5 Flash?",
          a: "Use Seedance 2.5 Flash for fast, lower-credit prompt tests and storyboarding, then switch to full Seedance 2.5 for final 1080p client or ad exports.",
        },
        {
          q: "Can Seedance 2.5 videos be used commercially?",
          a: "Yes. Videos generated on aivd.ai are cleared for commercial use, and anything made with purchased credits exports without a watermark.",
        },
        {
          q: "Can I try Seedance 2.5 for free?",
          a: "The free sign-up credits are enough to test a short clip on a lower-cost model, not a full Seedance 2.5 clip. The smallest one-time credit pack, from US$4.9 with no subscription, covers short Seedance 2.5 clips, and the generate button shows the exact cost before you start.",
        },
        {
          q: "Do I need to install an app or have a ByteDance account to use Seedance 2.5?",
          a: "No. Seedance 2.5 runs in your browser on aivd.ai. Sign in with Google or email, write a prompt, and download the finished MP4.",
        },
      ],
      zh: [
        {
          q: "Seedance 2.5 能同时生成声音和画面吗？",
          a: "可以。提交前打开声音开关，Seedance 2.5 就能把环境声、音效和台词与画面同步生成，在提示词里写清声音细节效果更好。",
        },
        {
          q: "用 Seedance 2.5 生成一条视频要多少积分？",
          a: "上方价格表按时长和画质列出了实时积分与折合美元单价；每次点击生成前按钮都会标明准确积分，失败自动退回。",
        },
        {
          q: "不想按月订阅，能按量用 Seedance 2.5 吗？",
          a: "可以。支持购买 365 天有效的一次性积分包，不绑定自动续费；高频出片也可以选月付或年付套餐摊薄单条成本。",
        },
        {
          q: "Seedance 2.5 和 Seedance 2.5 Flash 怎么选？",
          a: "先用 Seedance 2.5 Flash 低成本试提示词和动作节奏，定稿后再切到完整版 Seedance 2.5 出 1080p 成品。",
        },
        {
          q: "Seedance 2.5 生成的视频可以商用吗？",
          a: "可以。在 aivd.ai 生成的内容均可商用，付费方案导出无水印。",
        },
        {
          q: "能免费试用 Seedance 2.5 吗？",
          a: "注册赠送的积分够在低价模型上先试一条短视频，但不够生成一条完整的 Seedance 2.5 视频。最小的一次性积分包 US$4.9 起、无需订阅，够做较短的 Seedance 2.5 视频；每次生成前按钮上都会显示准确积分。",
        },
        {
          q: "用 Seedance 2.5 需要下载 App 或注册字节跳动账号吗？",
          a: "不需要。Seedance 2.5 在 aivd.ai 网页里直接用，用 Google 或邮箱登录，写好提示词就能生成并下载 MP4。",
        },
      ],
    },
  },
  "veo-3-1": {
    title: {
      en: "Veo 3.1 AI Video Generator with Sound",
      zh: "Veo 3.1 AI 视频生成器：谷歌同步有声短视频",
    },
    description: {
      en: "Run Google Veo 3.1 online with synced audio on aivd.ai. Transparent credit table, one-time credit packs from $4.9, no subscription, auto-refunds.",
      zh: "在线使用 Google Veo 3.1 生成带同步声音的电影级 AI 视频。支持 US$4.9 起按量积分包，生成前明码显示积分，上游失败自动退回。",
    },
    intro: {
      en: "Google's cinematic video model with synchronized dialogue, sound effects and ambience — pay as you go with upfront pricing and automatic refunds.",
      zh: "Google 出品的电影级有声视频模型，原生同步生成环境声、音效与台词，支持按量积分包与生成前明码标价。",
    },
    useCases: {
      en: [
        "Product explainers and short commercials that need crisp dialogue or foley",
        "Animating a still hero photograph into a realistic 8-second cinematic shot",
        "Comparing Google Veo 3.1 directly against Seedance 2.5 and Kling 4.0 on one prompt",
      ],
      zh: [
        "需要清晰台词、音效和环境氛围的产品短片与广告创意",
        "把一张高质量静态主图扩展成 8 秒电影感镜头",
        "在同一个积分余额里用同一句提示词横评 Veo 3.1、Seedance 2.5 与 Kling 4.0",
      ],
    },
    promptTips: {
      en: [
        "State lighting, lens feel and sound explicitly — Veo 3.1 responds strongly to specific audio cues like footsteps, wind or café chatter.",
        "Keep spoken dialogue concise (one short sentence fits an 8-second shot cleanly without rushing).",
        "Upload a crisp start frame when you want exact product typography or framing locked from frame one.",
      ],
      zh: [
        "同时写清光线、镜头质感与声音细节（如脚步声、风声、咖啡馆人声），Veo 3.1 对声音提示词响应非常准确。",
        "如果需要人物说话，台词尽量控制在一句短句以内，8 秒镜头节奏最自然。",
        "做电商或品牌主图动效时，先上传清晰起始帧能牢牢锁住构图和商品外观。",
      ],
    },
    faqs: {
      en: [
        {
          q: "Can I use Veo 3.1 without a monthly subscription on aivd.ai?",
          a: `Yes. You can buy a one-time pay-as-you-go credit pack starting from US$4.9 (valid 365 days, no auto-renewal). New accounts also get ${GIFT} free credits for image models, and they add to any pack you buy.`,
        },
        {
          q: "Does Veo 3.1 generate audio together with video?",
          a: "Yes. Veo 3.1 generates synchronized ambience, sound effects and spoken lines alongside the video when sound is enabled.",
        },
        {
          q: "How much does Veo 3.1 cost per video?",
          a: "The live price table above lists the exact credits and approximate USD cost for each Veo 3.1 setting. Failed generations automatically refund credits.",
        },
        {
          q: "Can I use Veo 3.1 for image-to-video?",
          a: "Yes. Upload a start frame image and describe the motion and sound you want from that opening frame.",
        },
        {
          q: "Are Veo 3.1 outputs cleared for commercial use?",
          a: "Yes. Everything you generate on aivd.ai can be used commercially, and anything made with purchased credits exports without a watermark.",
        },
      ],
      zh: [
        {
          q: "不想包月订阅，能按量使用 Veo 3.1 吗？",
          a: `可以。支持购买 US$4.9 起的一次性积分包（365 天有效、无自动续费）；新注册账号还会赠送 ${GIFT} 免费积分，可以先用来生成图片，也会和积分包一起计入余额。`,
        },
        {
          q: "Veo 3.1 生成的视频自带声音吗？",
          a: "是的。打开声音开关后，Veo 3.1 会同步生成环境音、音效和人声台词。",
        },
        {
          q: "Veo 3.1 生成一条要多少钱？",
          a: "上方实时价格表列出了每个分辨率档位的准确积分与折合美元单价；生成前按钮直接显示积分，失败自动退回。",
        },
        {
          q: "Veo 3.1 支持图片生成视频吗？",
          a: "支持。上传一张起始帧图片并描述后续动作和声音，即可从该帧自然延续成片。",
        },
        {
          q: "Veo 3.1 生成的视频可以商用吗？",
          a: "可以，包含免费积分产出的视频均可商用，用购买的积分导出无水印。",
        },
      ],
    },
  },
  "kling-4-0": {
    title: {
      en: "Kling AI Video Generator (Kling 4.0)",
      zh: "可灵 Kling AI 视频生成器（Kling 4.0）",
    },
    description: {
      en: "Run Kling AI (Kling 4.0) online with reference images to keep characters consistent. Credits shown first; packs from $4.9.",
      zh: "在线使用可灵 Kling AI（Kling 4.0），多张参考图锁定人物与商品。生成前显示积分，积分包 US$4.9 起。",
    },
    headingName: {
      en: "Kling AI (Kling 4.0)",
      zh: "可灵 Kling AI（Kling 4.0）",
    },
    about: {
      en: "Kling AI is Kuaishou's video model family; on aivd.ai the live generation model is Kling 4.0. Upload up to ten reference images to keep the same character, outfit or product steady across shots, then generate silent clips with the credit cost shown before you start. Packs start at US$4.9; Google sign-up credits cover a short Gemini Omni Flash 1.2 clip, not a full Kling 4.0 render.",
      zh: "可灵 Kling AI 是快手的视频模型系列；在 aivd.ai 上线的是 Kling 4.0。最多上传 10 张参考图，锁定同一人物、服装或商品，生成前显示积分。积分包 US$4.9 起；Google 注册赠送积分够一条 Gemini Omni Flash 1.2 短片，不够一条完整的 Kling 4.0。",
    },
    intro: {
      en: "Kling AI video generation on aivd.ai: Kling 4.0 keeps the same character, outfit, product or style consistent from shot to shot with multiple reference images.",
      zh: "在 aivd.ai 使用可灵 Kling AI：Kling 4.0 用多张参考图，让同一人物、商品与画风在连续分镜里保持一致。",
    },
    useCases: {
      en: [
        "Multi-shot short stories where the same protagonist keeps one face and outfit",
        "E-commerce product showcases placing one SKU into multiple lifestyle scenes",
        "Brand mascots and virtual presenters requiring consistent visual identity",
      ],
      zh: [
        "多镜头连续短剧与故事片，让同一个主角在不同镜头里不换脸、不换装",
        "电商商品多场景展示，把同一款产品自然融入不同生活镜头",
        "品牌吉祥物、虚拟主播与 IP 角色的系列化短视频制作",
      ],
    },
    promptTips: {
      en: [
        "Upload clean, evenly lit reference images from multiple angles (front + profile + full body) rather than three nearly identical photos.",
        "Reference each image explicitly in your prompt and describe actions rather than contradicting clothing or colors already visible in the reference.",
        "Prototype camera moves on Kling 4.0 Flash to save credits, then run final hero renders on Kling 4.0.",
      ],
      zh: [
        "上传光线均匀、主体清晰的多角度参考图（正面 + 侧面 + 全身），比三张雷同角度更容易锁定人物特征。",
        "在提示词里聚焦写动作与运镜，不要写出与参考图衣服或外观冲突的描述。",
        "先用 Kling 4.0 Flash 低成本试动作与镜头，满意后再切回 Kling 4.0 出正式高画质成品。",
      ],
    },
    faqs: {
      en: [
        freeClipFaq("Kling AI", "kling/v4-reference-to-video").en,
        {
          q: "What makes Kling 4.0 different from text-only video models?",
          a: "Kling 4.0 accepts multiple reference images at once so the same person, product or style carries reliably across different scenes and shots.",
        },
        {
          q: "Does Kling 4.0 generate sound?",
          a: "Kling 4.0 generates silent video clips. You can pair it with ElevenLabs or Gemini TTS voiceovers right inside aivd.ai, or use Veo 3.1 / Seedance 2.5 when you need synced audio.",
        },
        {
          q: "How much does Kling 4.0 cost per clip?",
          a: "Check the live credit table above for exact pricing by duration and resolution. You can pay as you go with credit packs from US$4.9 without subscribing.",
        },
        {
          q: "Should I use Kling 4.0 or Kling 4.0 Flash?",
          a: "Use Kling 4.0 Flash for fast drafts and motion checks at fewer credits, and full Kling 4.0 for final high-detail exports.",
        },
        {
          q: "Are failed Kling 4.0 runs refunded?",
          a: "Yes. Credits are returned automatically to your balance whenever a generation fails or errors out.",
        },
      ],
      zh: [
        freeClipFaq("可灵 Kling AI", "kling/v4-reference-to-video").zh,
        {
          q: "Kling 4.0 相比普通文生视频模型最大的优势是什么？",
          a: "Kling 4.0 支持同时上传多张参考图，让同一个人物、商品或画风在完全不同的新场景里保持高度一致。",
        },
        {
          q: "Kling 4.0 生成的视频带声音吗？",
          a: "Kling 4.0 生成无声视频。你可以在 aivd.ai 直接用 ElevenLabs 或 Gemini TTS 配音，或需要原声同步时切到 Veo 3.1 / Seedance 2.5。",
        },
        {
          q: "Kling 4.0 每条视频消耗多少积分？",
          a: "上方价格表展示了不同时长与画质的实时积分；支持 US$4.9 起的一次性积分包，无需订阅也能按量用。",
        },
        {
          q: "Kling 4.0 和 Kling 4.0 Flash 怎么搭配？",
          a: "先用 Kling 4.0 Flash 快速试镜头和人物稳定度，确认效果后再用完整版 Kling 4.0 导出终稿。",
        },
        {
          q: "如果生成失败，积分会退还吗？",
          a: "会的，上游报错或失败的任务会自动把对应积分退回你的余额。",
        },
      ],
    },
  },
  "wan-3-0": {
    title: {
      en: "Wan 3.0 AI Video Generator with Sound",
      zh: "通义万相 Wan 3.0 AI 视频生成器：高性价比有声视频",
    },
    description: {
      en: "Try Wan 3.0 online for fast, affordable AI videos with sound from text or a start image. Starting from 35 credits on aivd.ai with automatic failure refunds.",
      zh: "在线体验 Wan 3.0 生成带声音的 AI 视频，支持文生视频与图生视频。低至 35 积分起，生成前明码标价，支持按量积分包。",
    },
    intro: {
      en: "Fast, cost-efficient video generation with synchronized sound — built for rapid social iterations, drafts and everyday short-form clips.",
      zh: "高性价比的新一代有声视频模型，起步积分更低，非常适合快速试镜、社媒日更和批量测试创意。",
    },
    useCases: {
      en: [
        "Low-cost prompt iteration with audio before committing credits to longer hero clips",
        "Animating product photos and thumbnails into punchy social hooks",
        "High-frequency short-form content pipelines for TikTok, Reels and Shorts",
      ],
      zh: [
        "低成本快速测试多版带声音的提示词创意与节奏",
        "把商品主图或封面图快速做成吸睛的社媒动态开场",
        "TikTok、Reels、短视频账号的高频日更素材生产",
      ],
    },
    promptTips: {
      en: [
        "Keep prompts crisp and focused on one clear action so shorter clips land cleanly within the first two seconds.",
        "Add a short audio cue when sound is enabled to match the movement rhythm.",
        "Compare Wan 3.0 against Veo 3.1 or Seedance 2.5 on the same prompt using the same aivd.ai credit wallet.",
      ],
      zh: [
        "短镜头提示词保持简洁，聚焦一个核心动作，让前 2 秒的动态冲击更利落。",
        "开启声音后顺手写上简单音效或环境音提示，画面节奏会更有代入感。",
        "用同一个 aivd.ai 积分钱包，把满意的提示词再放到 Veo 3.1 或 Seedance 2.5 对比成片质感。",
      ],
    },
    faqs: {
      en: [
        {
          q: "Does Wan 3.0 support sound?",
          a: "Yes. Wan 3.0 can generate synchronized sound alongside the picture from either a text prompt or a start frame.",
        },
        {
          q: "How does Wan 3.0 compare to Wan 2.6?",
          a: "Wan 3.0 adds lower starting credit tiers and native sound support for fast iteration, while Wan 2.6 remains available on the same balance for 5–15s 720p/1080p clips.",
        },
        {
          q: "Can I try Wan 3.0 with the free sign-up credits?",
          a: `New accounts get ${GIFT} free credits (valid ${GIFT_DAYS} days, no card needed). They cover image models such as Nano Banana 2.1 or GPT Image 2.6; a Wan 3.0 clip costs more than that, so video needs a credit pack.`,
        },
        {
          q: "Do I need a subscription to use Wan 3.0?",
          a: "No. One-time credit packs start at US$4.9 with 365-day validity, alongside monthly and yearly plans.",
        },
        {
          q: "Are Wan 3.0 clips safe for commercial projects?",
          a: "Yes. Outputs generated on aivd.ai can be used commercially, and anything made with purchased credits exports without a watermark.",
        },
      ],
      zh: [
        {
          q: "Wan 3.0 支持生成声音吗？",
          a: "支持。无论文生视频还是首帧图生视频，Wan 3.0 都可以把声音和画面一起生成。",
        },
        {
          q: "Wan 3.0 和 Wan 2.6 有什么区别？",
          a: "Wan 3.0 起步积分更低且支持同步有声，适合快速试镜和短钩子镜头；Wan 2.6 则适合 5–15 秒的 720p/1080p 镜头，两者在同一余额下随时切换。",
        },
        {
          q: "新注册送的免费积分够试 Wan 3.0 吗？",
          a: `新账号赠送 ${GIFT} 免费积分（${GIFT_DAYS} 天有效、无需绑卡），可以用来生成 Nano Banana 2.1、GPT Image 2.6 等模型的图片；一条 Wan 3.0 视频需要的积分比这多，生成视频要先购买积分包。`,
        },
        {
          q: "使用 Wan 3.0 必须开通包月吗？",
          a: "不需要。可以购买 US$4.9 起、365 天有效的一次性积分包，按需使用。",
        },
        {
          q: "Wan 3.0 生成的视频可以商用吗？",
          a: "可以，aivd.ai 全站生成作品均允许商用，付费方案无水印导出。",
        },
      ],
    },
  },
  "minimax-h3": {
    title: {
      en: "Hailuo AI (MiniMax H3) Video Generator",
      zh: "海螺 Hailuo AI（MiniMax H3）视频生成器",
    },
    description: {
      en: "Use Hailuo AI (MiniMax H3) on aivd.ai for up-to-2K video from text or a start frame. Credits shown first; packs from $4.9.",
      zh: "在 aivd.ai 使用海螺 Hailuo AI（MiniMax H3）从文字或起始帧生成最高 2K 视频。生成前显示积分，积分包 US$4.9 起。",
    },
    headingName: {
      en: "Hailuo AI (MiniMax H3)",
      zh: "海螺 Hailuo AI（MiniMax H3）",
    },
    about: {
      en: "Hailuo AI is MiniMax's video brand; the model you run on aivd.ai today is MiniMax H3. Generate from a text prompt or a start frame, up to 2K, with the exact credit cost on the generate button. Pay-as-you-go packs start at US$4.9. Google sign-up gives 30 free credits for one short Gemini Omni Flash 1.2 clip — not enough for a MiniMax H3 render.",
      zh: "Hailuo AI（海螺）是 MiniMax 的视频品牌；在 aivd.ai 上线的是 MiniMax H3。可用文字或起始帧生成，最高 2K，生成按钮上会显示准确积分。按量积分包 US$4.9 起。用 Google 注册送 30 积分，够一条 Gemini Omni Flash 1.2 短片，不够一条 MiniMax H3。",
    },
    intro: {
      en: "Hailuo AI video generation on aivd.ai via MiniMax H3: up to 2K from text or a start image, with upfront credits and mid-range per-clip cost.",
      zh: "在 aivd.ai 使用海螺 Hailuo AI（MiniMax H3）：文字或起始帧生成最高 2K 视频，生成前明码积分，单条成本适中。",
    },
    useCases: {
      en: [
        "Sharp 2K visual scenes, architecture fly-throughs and atmospheric B-roll",
        "Animating high-detail concept art or portraits while keeping crisp textures",
        "Mid-budget commercial visuals where image clarity matters most",
      ],
      zh: [
        "建筑漫游、自然风光与高清晰度空镜 B-roll 素材",
        "让高细节概念插画或人像照动起来同时保留锐利纹理",
        "看重画面清晰度、同时希望控制单条积分成本的商业视觉项目",
      ],
    },
    promptTips: {
      en: [
        "Describe textures, surface reflections and depth of field to take full advantage of MiniMax H3's higher resolution ceilings.",
        "Start from a crisp image when you want strict composition control across the clip.",
        "Pair finished MiniMax H3 clips with ElevenLabs or Gemini TTS narration in aivd.ai's audio studio.",
      ],
      zh: [
        "多交代材质纹理、反光和景深细节，能充分发挥 MiniMax H3 最高 2K 分辨率的清晰度优势。",
        "对构图要求严格的镜头，优先上传高清起始帧再描述动作。",
        "出片后可在 aivd.ai 音频工具里直接补配 ElevenLabs 或 Gemini TTS 语音旁白。",
      ],
    },
    faqs: {
      en: [
        freeClipFaq("Hailuo AI", "minimax-h3/text-to-video").en,
        {
          q: "Is Hailuo AI the same as MiniMax H3?",
          a: "Yes on aivd.ai. Hailuo is MiniMax's consumer brand name; the live model you generate with here is MiniMax H3.",
        },
        {
          q: "What resolution does MiniMax H3 support?",
          a: "MiniMax H3 supports high-definition output up to 2K — check the live specs and credit table above for every selectable option.",
        },
        {
          q: "Does MiniMax H3 support image-to-video?",
          a: "Yes. You can generate either from a text prompt alone or from a starting image plus motion prompt.",
        },
        {
          q: "How much does MiniMax H3 cost on aivd.ai?",
          a: "The exact credit cost for each setting is listed in the price table above and shown on the generate button before you submit.",
        },
        {
          q: "What happens if a MiniMax H3 generation fails?",
          a: "Any credits held for a failed run are automatically refunded to your balance.",
        },
      ],
      zh: [
        freeClipFaq("海螺 Hailuo AI", "minimax-h3/text-to-video").zh,
        {
          q: "Hailuo AI 和 MiniMax H3 是同一个模型吗？",
          a: "在 aivd.ai 上是同一条产品线：Hailuo（海螺）是 MiniMax 面向用户的品牌名，这里实际调用的生成模型是 MiniMax H3。",
        },
        {
          q: "MiniMax H3 最高支持什么分辨率？",
          a: "最高支持 2K 高清输出，所有可选分辨率和对应积分均在上方参数与价格表实时展示。",
        },
        {
          q: "MiniMax H3 支持图生视频吗？",
          a: "支持，既可以纯文字生成，也可以上传起始帧配合动作描述生成。",
        },
        {
          q: "MiniMax H3 每条要花多少积分？",
          a: "上方价格表列出了各档位准确积分和套餐折合美元成本，提交前按钮也会实时显示。",
        },
        {
          q: "生成失败会白扣积分吗？",
          a: "不会，任何失败任务都会自动全额退回所占用的积分。",
        },
      ],
    },
  },
  "magi-2": {
    title: {
      en: "MAGI-2 AI Video Generator: 30s 1080p with Sound",
      zh: "MAGI-2 AI 视频生成器：30 秒 1080p 有声视频",
    },
    description: {
      en: "Make 4–30 second 1080p AI videos with sound using Sand AI's MAGI-2 on aivd.ai. Up to 10 reference images, credits shown before you run, failed runs refunded.",
      zh: "在线使用 Sand AI 的 MAGI-2 生成 4–30 秒、1080p、可带声音的 AI 视频，最多 10 张参考图。生成前显示积分，失败自动退回。",
    },
    intro: {
      en: "Sand AI's flagship video model: one clip of 4 to 30 seconds at 1080p, with sound on or off, from text, a first frame or up to 10 reference images.",
      zh: "Sand AI 的旗舰视频模型：单条 4–30 秒、1080p，声音可开可关，支持纯文字、首帧图或最多 10 张参考图生成。",
    },
    useCases: {
      en: [
        "Longer single takes, up to 30 seconds, without stitching short clips together",
        "Product and brand stories that keep the same subject across up to 10 reference images",
        "Scenes where picture and sound should come out of the same run",
      ],
      zh: [
        "一条最长 30 秒的长镜头，不用把多条短片拼起来",
        "用最多 10 张参考图锁定同一个产品或人物的品牌故事短片",
        "希望画面和声音一次生成的场景",
      ],
    },
    promptTips: {
      en: [
        "For a 20–30 second clip, write the action in order (first, then, finally) so the model knows how the take unfolds.",
        "With several reference images, say in the prompt which image is the subject and which sets the place or style.",
        "Check framing on a 4–5 second run first; a 30 second clip costs about six times as much.",
      ],
      zh: [
        "生成 20–30 秒的长片时，按先后顺序写动作（先……然后……最后……），让模型知道整条镜头怎么推进。",
        "上传多张参考图时，在提示词里写明哪张是主体、哪张定场景或风格。",
        "先用 4–5 秒试构图，满意再出 30 秒成片；30 秒的积分约是 5 秒的六倍。",
      ],
    },
    faqs: {
      en: [
        {
          q: "Who makes MAGI-2?",
          a: "MAGI-2 is made by Sand AI. On aivd.ai it runs at 1080p with clips from 4 to 30 seconds.",
        },
        {
          q: "How long can a MAGI-2 video be?",
          a: "Any length from 4 to 30 seconds per clip. Credits are charged per second, and the exact total shows on the generate button before you start.",
        },
        {
          q: "Does MAGI-2 make sound?",
          a: "Yes. Sound is on by default and can be switched off; on aivd.ai the price is the same either way.",
        },
        {
          q: "Can I use reference images with MAGI-2?",
          a: "Yes. Use one image as the first frame, or up to 10 images as references for the subject and style.",
        },
        {
          q: `Can I try MAGI-2 with the free sign-up credits?`,
          a: `New accounts get free credits (${GIFT} with email, valid ${GIFT_DAYS} days, no card needed). The price table above lists what each MAGI-2 option costs, and the generate button shows before you start whether your balance covers it.`,
        },
        {
          q: "What happens if a MAGI-2 run fails?",
          a: "The credits held for a failed run are refunded to your balance automatically.",
        },
      ],
      zh: [
        {
          q: "MAGI-2 是哪家出的？",
          a: "MAGI-2 由 Sand AI 推出。在 aivd.ai 上输出 1080p，单条 4–30 秒。",
        },
        {
          q: "MAGI-2 一条视频最长多久？",
          a: "单条可选 4 到 30 秒，按秒计积分，提交前生成按钮会显示准确总价。",
        },
        {
          q: "MAGI-2 能生成声音吗？",
          a: "能。默认带声音，也可以关闭；在 aivd.ai 上开不开声音价格一样。",
        },
        {
          q: "MAGI-2 支持参考图吗？",
          a: "支持。可以用一张图做首帧，也可以上传最多 10 张参考图锁定主体和风格。",
        },
        {
          q: "新用户免费积分能试 MAGI-2 吗？",
          a: `新账号有免费积分（邮箱注册 ${GIFT} 积分，${GIFT_DAYS} 天有效、无需绑卡）。上方价格表列出了 MAGI-2 各档位的积分，生成按钮会在提交前显示余额够不够。`,
        },
        {
          q: "MAGI-2 生成失败会扣积分吗？",
          a: "不会，失败任务占用的积分会自动退回余额。",
        },
      ],
    },
  },
  "pixverse-v6": {
    title: {
      en: "PixVerse V6 AI Video Generator Online",
      zh: "PixVerse V6 AI 视频生成器：1–15 秒可带声音",
    },
    description: {
      en: "Generate 1–15 second AI videos from 360p to 1080p with PixVerse V6 on aivd.ai, with optional sound, up to 7 reference images and credits shown upfront.",
      zh: "在线使用 PixVerse V6 生成 1–15 秒、360p 到 1080p 的 AI 视频，可带声音，最多 7 张参考图。生成前显示积分，失败自动退回。",
    },
    intro: {
      en: "PixVerse's V6 video model: clips from 1 to 15 seconds at 360p up to 1080p, with optional sound, from text, a start image or up to 7 reference images.",
      zh: "PixVerse 的 V6 视频模型：单条 1–15 秒，360p 到 1080p，声音可选，支持文字、起始图或最多 7 张参考图生成。",
    },
    useCases: {
      en: [
        "Cheap drafts at 360p or 540p to test an idea before a 1080p render",
        "Short social clips with sound, from a single second up to 15 seconds",
        "Keeping a character or product consistent with up to 7 reference images",
      ],
      zh: [
        "先用 360p 或 540p 低价试稿，确认创意后再出 1080p",
        "1 秒到 15 秒、可带声音的社媒短视频",
        "用最多 7 张参考图让人物或产品在镜头里保持一致",
      ],
    },
    promptTips: {
      en: [
        "Name one camera move per clip (push in, orbit, crane up) and say how fast it goes.",
        "Draft at 360p or 540p, then re-run the prompt you like at 720p or 1080p.",
        "Turn sound off when you will add your own music or voiceover; the run costs less.",
      ],
      zh: [
        "每条只写一种运镜（推近、环绕、升镜），并说明快慢。",
        "先用 360p 或 540p 试稿，满意的提示词再用 720p 或 1080p 重跑。",
        "打算自己配音乐或旁白时关掉声音，这一条更省积分。",
      ],
    },
    faqs: {
      en: [
        {
          q: "Who makes PixVerse V6?",
          a: "PixVerse. V6 is its flagship video model, announced in March 2026.",
        },
        {
          q: "What resolutions and lengths does PixVerse V6 support on aivd.ai?",
          a: "360p, 540p, 720p and 1080p, with clips from 1 to 15 seconds. The price table above lists the credits for each option.",
        },
        {
          q: "Does PixVerse V6 make sound?",
          a: "Yes, sound is on by default. Switching it off lowers the credit cost of the run.",
        },
        {
          q: "Can I use reference images with PixVerse V6?",
          a: "Yes. Use one image as the start frame, or up to 7 images as references for characters and objects.",
        },
        {
          q: "Can I try PixVerse V6 with the free sign-up credits?",
          a: `New accounts get free credits (${GIFT} with email, valid ${GIFT_DAYS} days, no card needed). The generate button shows the cost of your settings before you start, so you can see whether they cover a short low-resolution clip.`,
        },
        {
          q: "What happens if a PixVerse V6 run fails?",
          a: "The credits held for a failed run are refunded to your balance automatically.",
        },
      ],
      zh: [
        {
          q: "PixVerse V6 是哪家出的？",
          a: "PixVerse。V6 是它在 2026 年 3 月发布的旗舰视频模型。",
        },
        {
          q: "PixVerse V6 在 aivd.ai 支持哪些分辨率和时长？",
          a: "360p、540p、720p 和 1080p，单条 1 到 15 秒。各档位积分见上方价格表。",
        },
        {
          q: "PixVerse V6 能生成声音吗？",
          a: "能，默认带声音；关掉声音这一条的积分更少。",
        },
        {
          q: "PixVerse V6 支持参考图吗？",
          a: "支持。可以用一张图做起始帧，也可以上传最多 7 张参考图锁定人物和物体。",
        },
        {
          q: "新用户免费积分能试 PixVerse V6 吗？",
          a: `新账号有免费积分（邮箱注册 ${GIFT} 积分，${GIFT_DAYS} 天有效、无需绑卡）。生成按钮会在提交前显示当前设置的积分，可以看够不够生成一条低分辨率短片。`,
        },
        {
          q: "PixVerse V6 生成失败会扣积分吗？",
          a: "不会，失败任务占用的积分会自动退回余额。",
        },
      ],
    },
  },
  "grok-imagine": {
    title: {
      en: "Grok Imagine Video Generator",
      zh: "Grok Imagine 视频生成器",
    },
    description: {
      en: "Grok Imagine video generator on aivd.ai: fast clips from text or an image, credits shown first, packs from $4.9. Also answers Grok video searches.",
      zh: "在 aivd.ai 使用 Grok Imagine 视频生成器：文字或图片快速出片，生成前显示积分，积分包 US$4.9 起。",
    },
    headingName: {
      en: "Grok Imagine",
      zh: "Grok Imagine",
    },
    about: {
      en: "Grok Imagine is xAI's video model. On aivd.ai you can run Grok Imagine for fast text-to-video or image-to-video drafts, and Grok Imagine 1.5 when you want a start-image clip with synced sound. Credit cost shows before every run; packs start at US$4.9. Google sign-up gives 30 free credits for one short Gemini Omni Flash 1.2 clip — not enough for a Grok Imagine render (from 75 credits at the cheapest settings).",
      zh: "Grok Imagine 是 xAI 的视频模型。在 aivd.ai 可用 Grok Imagine 做快速文生/图生视频，也可用 Grok Imagine 1.5 做带同步声音的起始帧动画。生成前显示积分，积分包 US$4.9 起。用 Google 注册送 30 积分，够一条 Gemini Omni Flash 1.2 短片；一条 Grok Imagine 最低也要 75 积分，赠送额度不够。",
    },
    intro: {
      en: "Grok Imagine video generator: fast 6–15 second clips from text or an image on aivd.ai, with upfront credits and automatic refunds on failed runs.",
      zh: "Grok Imagine 视频生成器：在 aivd.ai 用文字或图片快速生成 6–15 秒短片，生成前明码积分，失败自动退回。",
    },
    useCases: {
      en: [
        "Testing 5–10 prompt variations cheaply before rendering a final hero shot",
        "Fast social media visual hooks and dynamic meme or reaction clips",
        "Animating sketches and still concepts into quick motion previews",
      ],
      zh: [
        "花极少积分快速跑 5–10 版提示词变体，筛出最佳创意后再精修",
        "制作社媒快速开场镜头、创意短片与动态视觉素材",
        "把静态草图或概念图快速变成动态预览",
      ],
    },
    promptTips: {
      en: [
        "Use Grok Imagine to lock down your framing and pacing cheaply, then re-run the winning prompt on Veo 3.1, Seedance 2.5 or Grok Imagine 1.5 if you want synced sound.",
        "Focus on clear visual verbs and lighting cues rather than long paragraphs.",
        "Compare different aspect ratios (9:16 for Shorts/TikTok, 16:9 for YouTube) before scaling a batch.",
      ],
      zh: [
        "先用 Grok Imagine 低成本跑通构图和动作节奏，选出最佳提示词后再切到 Veo 3.1、Seedance 2.5 或 Grok Imagine 1.5 出有声高画质终版。",
        "用简明具体的动作动词和光线词，比堆砌长段形容词出片更稳。",
        "批量生成前先选准目标平台比例（竖屏 9:16 适配短视频，横屏 16:9 适配 YouTube）。",
      ],
    },
    faqs: {
      en: [
        freeClipFaq("Grok Imagine", "grok-imagine/text-to-video").en,
        {
          q: "Is Grok video the same as Grok Imagine?",
          a: "People searching for Grok video usually mean Grok Imagine clips. On aivd.ai, Grok Imagine is the fast draft model; Grok Imagine 1.5 animates a start image with synced sound.",
        },
        {
          q: "What is the difference between Grok Imagine and Grok Imagine 1.5?",
          a: "Grok Imagine focuses on ultra-affordable fast drafts from text or images, while Grok Imagine 1.5 focuses on cinematic start-image animation with synchronized sound.",
        },
        {
          q: "Can I use Grok Imagine without a subscription?",
          a: "Yes. Pay-as-you-go credit packs start at US$4.9 and remain valid for 365 days.",
        },
        {
          q: "Can I use Grok Imagine videos commercially?",
          a: "Yes. Outputs generated on aivd.ai are cleared for commercial use, and anything made with purchased credits exports without a watermark.",
        },
        {
          q: "What if a generation fails?",
          a: "Failed runs automatically refund their credits back to your aivd.ai balance.",
        },
      ],
      zh: [
        freeClipFaq("Grok Imagine", "grok-imagine/text-to-video").zh,
        {
          q: "Grok video 和 Grok Imagine 是一回事吗？",
          a: "搜 Grok video 的人多半是在找 Grok Imagine 视频。在 aivd.ai，Grok Imagine 负责快速试片；Grok Imagine 1.5 负责起始帧驱动的有声电影感短片。",
        },
        {
          q: "Grok Imagine 和 Grok Imagine 1.5 有什么区别？",
          a: "Grok Imagine 主打超低积分快速试镜与文/图生视频；Grok Imagine 1.5 主打起始帧驱动的电影感有声视频。",
        },
        {
          q: "可以不订阅按量购买积分用 Grok Imagine 吗？",
          a: "可以，一次性积分包 US$4.9 起、365 天有效，随时按需使用。",
        },
        {
          q: "生成的视频可以商用吗？",
          a: "可以，包含免费积分产出的视频均可商用，付费套餐无水印导出。",
        },
        {
          q: "生成失败会扣积分吗？",
          a: "不会，任何失败任务都会自动退回所占积分。",
        },
      ],
    },
  },
  "grok-imagine-1-5": {
    title: {
      en: "Grok Imagine 1.5 Video Generator",
      zh: "Grok Imagine 1.5 视频生成器",
    },
    description: {
      en: "Grok Imagine 1.5 video generator on aivd.ai: cinematic clips with synced sound from a start image. Credits shown first; packs from $4.9.",
      zh: "在 aivd.ai 使用 Grok Imagine 1.5 视频生成器：以起始图生成带同步声音的电影感短片。生成前显示积分，积分包 US$4.9 起。",
    },
    headingName: {
      en: "Grok Imagine 1.5",
      zh: "Grok Imagine 1.5",
    },
    about: {
      en: "Grok Imagine 1.5 is xAI's start-image video model with synchronized sound. On aivd.ai you upload a frame you have rights to, describe the motion, and generate with the credit cost shown first. Packs start at US$4.9. Google's 30 free credits cover one short Gemini Omni Flash 1.2 clip, not a typical Grok Imagine 1.5 render.",
      zh: "Grok Imagine 1.5 是 xAI 的起始帧有声视频模型。在 aivd.ai 上传你有权使用的画面、写清动作，生成前显示积分。积分包 US$4.9 起。Google 注册送的 30 积分够一条 Gemini Omni Flash 1.2 短片，通常不够一条 Grok Imagine 1.5。",
    },
    intro: {
      en: "Grok Imagine 1.5 video generator: cinematic motion with synced sound from one start image on aivd.ai.",
      zh: "Grok Imagine 1.5 视频生成器：在 aivd.ai 用一张起始图生成带同步声音的电影感短片。",
    },
    useCases: {
      en: [
        "Turning a portrait or product still into a talking or moving hero shot with sound",
        "Consistent AI influencer or presenter clips that start from the same face image",
        "Short cinematic openers where picture and ambience should land together",
      ],
      zh: [
        "把人像或产品静图做成带声音的动态主镜头",
        "用同一张脸图做系列 AI 网红 / 口播短片",
        "需要画面和环境声一次生成的电影感开场",
      ],
    },
    promptTips: {
      en: [
        "Use a sharp, well-lit start image and describe one clear camera move plus the sound you want to hear.",
        "Put spoken lines in quotes when you want lip-synced speech; keep each line short.",
        "Reuse the same portrait as the start frame every time you need the same character.",
      ],
      zh: [
        "起始图要清晰、光线均匀，提示词里写清一种主运镜和想听到的声音。",
        "需要口型同步时把台词放在引号里，每句尽量短。",
        "需要固定人物时，每次都用同一张人像作为起始帧。",
      ],
    },
    faqs: {
      en: [
        freeClipFaq("Grok Imagine 1.5", "grok-imagine-1-5").en,
        {
          q: "Does Grok Imagine 1.5 need a start image?",
          a: "Yes. It is built to animate a start image with synchronized sound. For pure text drafts, use Grok Imagine instead.",
        },
        {
          q: "Does Grok Imagine 1.5 generate sound?",
          a: "Yes. Enable sound before you generate so ambience, effects or speech come with the picture.",
        },
        {
          q: "Can I use Grok Imagine 1.5 without a subscription?",
          a: "Yes. Pay-as-you-go credit packs start at US$4.9 and remain valid for 365 days.",
        },
        {
          q: "What if a generation fails?",
          a: "Failed runs automatically refund their credits back to your aivd.ai balance.",
        },
      ],
      zh: [
        freeClipFaq("Grok Imagine 1.5", "grok-imagine-1-5").zh,
        {
          q: "Grok Imagine 1.5 必须上传起始图吗？",
          a: "是的，它主打起始帧驱动的有声视频。纯文字试片请用 Grok Imagine。",
        },
        {
          q: "Grok Imagine 1.5 能生成声音吗？",
          a: "可以。提交前打开声音，环境声、音效或台词会与画面一起生成。",
        },
        {
          q: "可以不订阅按量用 Grok Imagine 1.5 吗？",
          a: "可以，一次性积分包 US$4.9 起、365 天有效。",
        },
        {
          q: "生成失败会扣积分吗？",
          a: "不会，失败任务占用的积分会自动退回余额。",
        },
      ],
    },
  },
  "vidu-q4": {
    title: {
      en: "Vidu AI Video Generator (Vidu Q4)",
      zh: "Vidu AI 视频生成器（Vidu Q4）",
    },
    description: {
      en: "Vidu AI (Vidu Q4) on aivd.ai: image and reference-to-video up to 4K with optional sound. Credits shown first; packs from $4.9.",
      zh: "在 aivd.ai 使用 Vidu AI（Vidu Q4）：图生/参考生视频，最高 4K，可带声音。生成前显示积分，积分包 US$4.9 起。",
    },
    headingName: {
      en: "Vidu AI (Vidu Q4)",
      zh: "Vidu AI（Vidu Q4）",
    },
    about: {
      en: "Vidu AI is Shengshu Technology's video brand; the live model on aivd.ai is Vidu Q4. Start from one image or up to 12 references to keep a subject steady, optionally with sound, at resolutions up to 4K. Credit cost shows before you run; packs start at US$4.9. Google's 30 free credits cover one short Gemini Omni Flash 1.2 clip, not a Vidu Q4 render (from 45 credits at the cheapest settings).",
      zh: "Vidu AI 是生数科技的视频品牌；在 aivd.ai 上线的是 Vidu Q4。可用一张图或最多 12 张参考图锁定主体，可选声音，最高 4K。生成前显示积分，积分包 US$4.9 起。Google 注册送的 30 积分够一条 Gemini Omni Flash 1.2 短片；一条 Vidu Q4 最低 45 积分，赠送额度不够。",
    },
    intro: {
      en: "Vidu AI video generator on aivd.ai via Vidu Q4: image and multi-reference video with optional sound and high resolutions.",
      zh: "在 aivd.ai 使用 Vidu AI（Vidu Q4）视频生成器：图生与多参考图视频，可选声音，支持高分辨率。",
    },
    useCases: {
      en: [
        "Animating a character sheet or product photo while holding likeness across shots",
        "Reference-driven clips for AI influencers and recurring brand mascots",
        "High-resolution image-to-video when you already have a strong still",
      ],
      zh: [
        "让角色设定图或产品图动起来，并在多镜头里保持外形一致",
        "用参考图做 AI 网红或品牌吉祥物的系列短片",
        "已有高质量静图时出高分辨率图生视频",
      ],
    },
    promptTips: {
      en: [
        "Upload clear reference images first; describe motion and camera rather than redesigning the subject's face or outfit.",
        "Turn sound on only when you need ambience or speech in the same run.",
        "Start at a mid resolution to check consistency, then raise resolution for the final export.",
      ],
      zh: [
        "先上传清晰参考图；提示词聚焦动作和运镜，不要改写人物五官或服装。",
        "只有需要同一次生成环境声或台词时再打开声音。",
        "先用中等画质检查一致性，确认后再升高分辨率出终版。",
      ],
    },
    faqs: {
      en: [
        freeClipFaq("Vidu AI", "vidu-q4/image-to-video").en,
        {
          q: "Is Vidu AI the same as Vidu Q4?",
          a: "Yes on aivd.ai. Vidu AI is the brand people search for; Vidu Q4 is the live generation model connected here.",
        },
        {
          q: "Does Vidu Q4 require an image?",
          a: "Yes. Vidu Q4 on aivd.ai is image-to-video and reference-to-video: upload at least one image before you generate.",
        },
        {
          q: "Does Vidu Q4 generate sound?",
          a: "Sound is optional. Turn it on before you submit when you want ambience or speech with the picture.",
        },
        {
          q: "How much does Vidu Q4 cost?",
          a: "The live credit table above lists each duration and resolution. Packs start at US$4.9; failed runs refund automatically.",
        },
      ],
      zh: [
        freeClipFaq("Vidu AI", "vidu-q4/image-to-video").zh,
        {
          q: "Vidu AI 和 Vidu Q4 是同一个吗？",
          a: "在 aivd.ai 上是：大家搜的品牌词是 Vidu AI，这里实际调用的生成模型是 Vidu Q4。",
        },
        {
          q: "Vidu Q4 必须上传图片吗？",
          a: "必须。本站的 Vidu Q4 是图生视频 / 参考生视频，至少上传一张图才能生成。",
        },
        {
          q: "Vidu Q4 能生成声音吗？",
          a: "声音可选。需要环境声或台词时，在提交前打开声音开关。",
        },
        {
          q: "Vidu Q4 多少钱一条？",
          a: "上方价格表按时长和画质列出实时积分；积分包 US$4.9 起，失败自动退回。",
        },
      ],
    },
  },
  "nano-banana-pro": {
    title: {
      en: "Nano Banana Pro 4K AI Image Generator",
      zh: "Nano Banana Pro 4K AI 图片生成器",
    },
    description: {
      en: "Generate crisp 4K AI images with Nano Banana Pro on aivd.ai. Ideal for posters, product shots and video start frames on one pay-as-you-go credit balance.",
      zh: "在线使用 Nano Banana Pro 生成 4K 超清 AI 图片，适合海报、电商产品图与视频起始帧制作，与视频模型共用积分余额。",
    },
    intro: {
      en: "High-detail 4K image generation built for sharp typography, product photography and clean starting frames for AI video.",
      zh: "高细节 4K AI 图像模型，适合高质量产品主图、海报视觉，以及直接作为 Veo/Kling/Seedance 视频起始帧。",
    },
    useCases: {
      en: [
        "4K product photography, packaging mockups and ad creatives",
        "Creating crisp hero start frames to animate in Veo 3.1, Kling 4.0 or Seedance 2.5",
        "Consistent character reference sheets for multi-shot video workflows",
      ],
      zh: [
        "4K 电商产品主图、包装展示图与信息流广告视觉",
        "直接生成高清起始帧，无缝送入 Veo 3.1 / Kling 4.0 / Seedance 2.5 做图生视频",
        "制作多角度人物与商品参考图，用于 Kling 4.0 角色一致性视频",
      ],
    },
    promptTips: {
      en: [
        "Name the exact camera angle, lighting setup and surface material (e.g., matte ceramic, softbox key light, shallow depth of field).",
        "When generating a start frame for video, leave clean breathing room around the subject so camera movement does not crop it.",
        "Put any short text you want rendered inside quotation marks and specify clean placement.",
      ],
      zh: [
        "明确写出拍摄机位、布光方式与材质质感（如柔光箱主光、磨砂陶瓷、浅景深），4K 细节表现最出彩。",
        "如果打算拿这张图去做图生视频，人物或商品四周留出适当空间，避免镜头运动时裁切主体。",
        "需要在画面里出现简短文字时，用引号标明文字内容和摆放位置。",
      ],
    },
    faqs: {
      en: [
        {
          q: "What resolution can Nano Banana Pro generate?",
          a: "Nano Banana Pro supports crisp high-resolution output up to 4K — see the live specs and credit table above for every option.",
        },
        {
          q: "Can I turn Nano Banana Pro images straight into video on aivd.ai?",
          a: "Yes. Because image and video models share one credit balance on aivd.ai, you can generate a 4K frame here and animate it immediately with Veo 3.1, Seedance 2.5 or Kling 4.0.",
        },
        {
          q: "Can I try Nano Banana Pro with free sign-up credits?",
          a: `New accounts get ${GIFT} free credits (valid ${GIFT_DAYS} days, no card needed). They cover image models such as Nano Banana 2.1 or GPT Image 2.6; a Nano Banana Pro image costs more than that, so it needs a credit pack.`,
        },
        {
          q: "Do I need a monthly subscription?",
          a: "No. One-time credit packs start at US$4.9 and stay valid for 365 days; failed generations refund automatically.",
        },
        {
          q: "Are Nano Banana Pro images cleared for commercial use?",
          a: "Yes. Images generated on aivd.ai can be used commercially, and anything made with purchased credits exports without a watermark.",
        },
      ],
      zh: [
        {
          q: "Nano Banana Pro 最高支持多少分辨率？",
          a: "最高支持 4K 超清输出，所有可选分辨率、比例和对应积分均在上方参数与价格表实时显示。",
        },
        {
          q: "生成的图片可以直接在站内转成视频吗？",
          a: "可以。aivd.ai 的图片和视频模型共用一个积分钱包，生成 4K 画面后可直接作为起始帧或参考图送入 Veo 3.1、Seedance 2.5 或 Kling 4.0。",
        },
        {
          q: "新注册的免费积分可以用 Nano Banana Pro 吗？",
          a: `新账号赠送 ${GIFT} 免费积分（${GIFT_DAYS} 天有效、无需绑卡），可以用来生成 Nano Banana 2.1、GPT Image 2.6 等模型的图片；一张 Nano Banana Pro 图片需要的积分比这多，要先购买积分包。`,
        },
        {
          q: "不想包月可以按量购买积分吗？",
          a: "可以，一次性积分包 US$4.9 起、365 天有效，生成失败自动退积分。",
        },
        {
          q: "生成的 4K 图片可以商用吗？",
          a: "可以，全站产出均可商用，付费套餐无水印导出。",
        },
      ],
    },
  },
  "suno-v6": {
    title: {
      en: "Suno V6 AI Music & Song Generator",
      zh: "Suno V6 AI 音乐生成器：一句话生成完整歌曲",
    },
    description: {
      en: "Generate full songs and custom video soundtracks from a single prompt with Suno V6 on aivd.ai. Shared pay-as-you-go credits, upfront pricing, auto-refunds.",
      zh: "在线使用 Suno V6 一句话生成完整歌曲与视频专属配乐。与视频/配音模型共用积分余额，支持按量积分包，失败自动退积分。",
    },
    intro: {
      en: "Turn a one-line mood, genre and instrument description into a complete song or custom soundtrack for your AI videos.",
      zh: "用一句话描述曲风、情绪和乐器，即可生成完整歌曲或专属短视频背景配乐，直接配合你的 AI 视频使用。",
    },
    useCases: {
      en: [
        "Original background tracks for YouTube, TikTok, Reels and product launches",
        "Custom jingles and brand audio signatures without licensing stock music",
        "Scoring silent AI video clips from Kling 4.0 or MiniMax H3 inside one workspace",
      ],
      zh: [
        "为 YouTube、TikTok、短视频和产品发布会定制原创背景音乐",
        "无需单独购买版权曲库，快速生成品牌片头旋律与广告配乐",
        "在同一个后台给 Kling 4.0 或 MiniMax H3 生成的无声视频配上完整原声音乐",
      ],
    },
    promptTips: {
      en: [
        "Name the genre, tempo, lead instruments and use case (e.g., 'warm acoustic guitar and soft piano, 95 BPM, uplifting travel vlog intro').",
        "Specify 'instrumental' if you want a clean backing track that will not compete with a voiceover.",
        "Describe emotional pacing — quiet opening building into an energetic chorus — for commercial trailers.",
      ],
      zh: [
        "写明曲风、速度、主奏乐器和用途（例如“温暖原声吉他配轻柔钢琴，中速，适合旅行 vlog 开场”）。",
        "如果要垫在口播旁白下面，明确写上“纯音乐/无人声（instrumental）”避免人声打架。",
        "写清情绪推进（如前奏安静铺垫、中段鼓点推向高潮），广告片配乐质感会明显提升。",
      ],
    },
    faqs: {
      en: [
        {
          q: "What can Suno V6 generate on aivd.ai?",
          a: "Suno V6 generates complete songs and instrumental soundtracks from a text prompt describing genre, mood, tempo and instruments.",
        },
        {
          q: "Can I use Suno V6 with the free sign-up credits?",
          a: `New accounts get ${GIFT} free credits (valid ${GIFT_DAYS} days, no card needed). They cover image models such as Nano Banana 2.1 or GPT Image 2.6. Check the credit table on this page for what a Suno V6 track costs; if it is more than your balance, a credit pack covers it.`,
        },
        {
          q: "How much does one Suno V6 generation cost?",
          a: "See the live credit table above; exact credits always show on the generate button before you start, and failed runs refund automatically.",
        },
        {
          q: "Can I use Suno V6 tracks in commercial videos?",
          a: "Yes. Outputs created on aivd.ai can be used in commercial projects, subject to applicable law and model provider terms.",
        },
        {
          q: "Do I need a separate music subscription?",
          a: "No. Suno V6 draws from the exact same pay-as-you-go credit pack (from US$4.9) or plan balance as all video and image models on aivd.ai.",
        },
      ],
      zh: [
        {
          q: "Suno V6 在 aivd.ai 上能生成什么？",
          a: "只需输入曲风、情绪、节奏和乐器描述，Suno V6 即可生成完整歌曲或纯音乐背景配乐。",
        },
        {
          q: "免费注册积分可以用 Suno V6 吗？",
          a: `新账号赠送 ${GIFT} 免费积分（${GIFT_DAYS} 天有效、无需绑卡），可以用来生成 Nano Banana 2.1、GPT Image 2.6 等模型的图片。Suno V6 每首要多少积分请看本页的积分表，余额不够时可以购买积分包。`,
        },
        {
          q: "生成一首 Suno V6 音乐要多少积分？",
          a: "上方价格表展示了单次准确积分；每次点击前按钮都会明码提示，生成失败自动退回积分。",
        },
        {
          q: "Suno V6 生成的音乐能用在商业视频里吗？",
          a: "可以。在 aivd.ai 生成的音频可用于商业视频和社媒发布，并遵循适用法律与模型提供方条款。",
        },
        {
          q: "需要单独买音乐会员吗？",
          a: "不需要。Suno V6 与站内所有视频、图片模型共用同一个 US$4.9 起积分包或套餐余额。",
        },
      ],
    },
  },
  "seedream-5-5": {
    title: {
      en: "Seedream 5.5 AI Image Generator",
      zh: "Seedream 5.5 AI 图片生成器：支持透明背景",
    },
    description: {
      en: "Generate clean AI images and transparent-background assets with Seedream 5.5 on aivd.ai. Shared pay-as-you-go credits, upfront pricing, auto-refunds.",
      zh: "在线使用 Seedream 5.5 生成智能高清图片与透明背景素材，适合电商主图、贴纸与设计出图，支持按量积分包。",
    },
    intro: {
      en: "Smart image generation with transparent background support — ready for product cut-outs, stickers, posters and video start frames.",
      zh: "支持透明背景的智能 AI 图像模型，适合电商抠图素材、贴纸图标、海报设计与视频起始帧准备。",
    },
    useCases: {
      en: [
        "Clean transparent-background product assets, icons and stickers",
        "E-commerce banners, social thumbnails and campaign key visuals",
        "Generating clean character or object references for video models",
      ],
      zh: [
        "直接生成透明背景商品素材、贴纸、图标与 UI 元素",
        "制作电商详情页主图、社媒封面与活动海报主视觉",
        "为图生视频与参考生视频准备干净的主体参考素材",
      ],
    },
    promptTips: {
      en: [
        "Specify 'isolated on transparent background' with clean edges when producing stickers, icons or e-commerce cut-outs.",
        "Describe lighting direction and color palette clearly so assets match your target landing page or video scene.",
        "Feed finished Seedream 5.5 subjects straight into Kling 4.0 as reference images for animated product spots.",
      ],
      zh: [
        "做贴纸、图标或电商抠图素材时，明确写清主体边界清晰、孤立居中与透明背景需求。",
        "提前交代光线方向和主色调，生成素材放到海报或视频里更融合。",
        "生成的干净商品或角色图，可直接作为 Kling 4.0 参考图进一步做成动态视频。",
      ],
    },
    faqs: {
      en: [
        {
          q: "Does Seedream 5.5 support transparent backgrounds?",
          a: "Yes. Seedream 5.5 is designed for clean asset creation including transparent-background outputs for design and e-commerce workflows.",
        },
        {
          q: "Can I try Seedream 5.5 for free?",
          a: `New accounts get ${GIFT} free credits (valid ${GIFT_DAYS} days, no card needed). They cover image models such as Nano Banana 2.1 or GPT Image 2.6. Check the credit table on this page for what a Seedream 5.5 image costs.`,
        },
        {
          q: "How much does Seedream 5.5 cost per image?",
          a: "The live price table above lists the exact credits per image, and the generate button always shows the cost before you submit.",
        },
        {
          q: "Do I need a subscription?",
          a: "No. One-time credit packs start at US$4.9 (valid 365 days) and failed runs refund automatically.",
        },
        {
          q: "Can Seedream 5.5 images be used commercially?",
          a: "Yes. Outputs created on aivd.ai can be used commercially, and anything made with purchased credits exports without a watermark.",
        },
      ],
      zh: [
        {
          q: "Seedream 5.5 支持透明背景吗？",
          a: "支持，非常适合直接生成免抠图的商品素材、贴纸和设计图标。",
        },
        {
          q: "新用户免费积分能试 Seedream 5.5 吗？",
          a: `新账号赠送 ${GIFT} 免费积分（${GIFT_DAYS} 天有效、无需绑卡），可以用来生成 Nano Banana 2.1、GPT Image 2.6 等模型的图片。Seedream 5.5 每张要多少积分请看本页的积分表。`,
        },
        {
          q: "Seedream 5.5 生成一张要多少积分？",
          a: "上方实时价格表列出了单张积分与套餐折合单价，点击生成前按钮也会准确提示。",
        },
        {
          q: "可以不包月按量购买吗？",
          a: "可以，US$4.9 起的一次性积分包有效期 365 天，失败自动退回积分。",
        },
        {
          q: "生成的图片可以商用吗？",
          a: "可以，全站生成作品均可商用，用购买的积分导出无水印。",
        },
      ],
    },
  },
  "happyhorse-1-1": {
    title: {
      en: "HappyHorse 1.1 AI Video Generator",
      zh: "HappyHorse 1.1 AI 视频生成器：风格化短视频",
    },
    description: {
      en: "Create stylized, playful short-form AI videos with HappyHorse 1.1 on aivd.ai. Transparent credit pricing, pay-as-you-go packs from $4.9, auto-refunds.",
      zh: "在线使用 HappyHorse 1.1 生成风格鲜明的趣味 AI 短视频。生成前明码标价，支持按量积分包，失败自动退积分。",
    },
    intro: {
      en: "Expressive, strongly stylized short-form video generation built for playful social clips and standout visual storytelling.",
      zh: "风格鲜明、节奏轻快的趣味短视频模型，适合社媒创意短片、视觉实验与吸睛开场镜头。",
    },
    useCases: {
      en: [
        "Playful social shorts, creative loops and eye-catching feed hooks",
        "Stylized character moments and whimsical visual storytelling",
        "Comparing stylized motion against realistic engines like Veo 3.1 on one balance",
      ],
      zh: [
        "吸睛的社媒趣味短视频、创意循环镜头与爆款开场",
        "强风格化的角色动态与脑洞视觉故事创作",
        "在同一积分钱包里对比风格化模型与写实模型（如 Veo 3.1）的成片差异",
      ],
    },
    promptTips: {
      en: [
        "Lean into bold colors, exaggerated motion and playful visual metaphors where HappyHorse 1.1 shines.",
        "Keep each clip focused on one punchy gag or visual reveal for maximum impact in vertical 9:16 feeds.",
        "Test your prompt cheaply on HappyHorse 1.1 before pairing it with ElevenLabs voiceovers in the audio studio.",
      ],
      zh: [
        "大胆写明鲜明配色、夸张动作和趣味视觉隐喻，最能发挥 HappyHorse 1.1 的风格表现力。",
        "竖屏 9:16 短视频每条聚焦一个爽点或反转镜头，完播率更高。",
        "出片后可在站内音频工具用 Eleven v3 或 Gemini TTS 补上趣味旁白配音。",
      ],
    },
    faqs: {
      en: [
        {
          q: "What kind of videos is HappyHorse 1.1 best for?",
          a: "HappyHorse 1.1 excels at playful, strongly stylized short clips designed to stand out on TikTok, Reels and Shorts.",
        },
        {
          q: "Can I try HappyHorse 1.1 with free sign-up credits?",
          a: `New accounts get ${GIFT} free credits (valid ${GIFT_DAYS} days, no card needed). They cover image models such as Nano Banana 2.1 or GPT Image 2.6. Check the live credit table above for what a HappyHorse 1.1 clip costs; video needs a credit pack.`,
        },
        {
          q: "Do I need a subscription to run HappyHorse 1.1?",
          a: "No. One-time credit packs start at US$4.9 and stay valid for 365 days.",
        },
        {
          q: "What if a generation fails?",
          a: "Failed runs automatically return their credits to your aivd.ai balance.",
        },
        {
          q: "Can HappyHorse 1.1 clips be used commercially?",
          a: "Yes. Outputs generated on aivd.ai are cleared for commercial use, and anything made with purchased credits exports without a watermark.",
        },
      ],
      zh: [
        {
          q: "HappyHorse 1.1 最适合做什么视频？",
          a: "最适合风格鲜明、充满趣味感的社媒短视频、创意开场和脑洞视觉内容。",
        },
        {
          q: "新用户免费积分可以用 HappyHorse 1.1 吗？",
          a: `新账号赠送 ${GIFT} 免费积分（${GIFT_DAYS} 天有效、无需绑卡），可以用来生成 Nano Banana 2.1、GPT Image 2.6 等模型的图片。HappyHorse 1.1 每条要多少积分请看上方的实时积分表，生成视频需要购买积分包。`,
        },
        {
          q: "必须包月订阅才能用吗？",
          a: "不需要，支持 US$4.9 起、365 天有效的一次性积分包。",
        },
        {
          q: "生成失败会扣积分吗？",
          a: "不会，任何失败任务会自动全额退还积分。",
        },
        {
          q: "生成的视频能商用吗？",
          a: "可以，全站产出均可商用，付费方案导出无水印。",
        },
      ],
    },
  },
  "eleven-v3": {
    title: {
      en: "Eleven v3 AI Voiceover & TTS Generator",
      zh: "Eleven v3 AI 语音配音生成器",
    },
    description: {
      en: "Generate expressive, lifelike AI voiceovers with Eleven v3 on aivd.ai. Choose preset voices, pay as you go from $4.9, upfront credits, auto-refunds.",
      zh: "在线使用 Eleven v3 生成富有情绪与表现力的真人感 AI 配音与视频旁白。支持多语种与预设音色，与视频模型共用积分，失败自动退回。",
    },
    intro: {
      en: "ElevenLabs' most expressive text-to-speech engine — built for emotional pacing, natural breathing and studio-grade narration alongside your AI videos.",
      zh: "ElevenLabs 表现力最强的文字转语音模型，擅长细腻情绪起伏、自然换气停顿与播音级质感，直接与站内 AI 视频模型共用同一份积分余额。",
    },
    useCases: {
      en: [
        "High-emotion brand films, product launch trailers and documentary voiceovers",
        "Character dialogue and narrative storytelling for vertical short-form videos",
        "Scoring silent AI video clips from Kling 4.0 or MiniMax H3 inside one workspace",
      ],
      zh: [
        "强情绪感染力的品牌宣传片、新品发布预告片与纪录片质感旁白",
        "短视频剧情角色对白、知识科普与播客级故事讲述",
        "在同一个积分钱包里为 Kling 4.0 或 MiniMax H3 无声成片快速配上高质量人声",
      ],
    },
    promptTips: {
      en: [
        "Use natural punctuation — commas for short beats, periods for clear pauses and ellipses for reflective pacing.",
        "Split long scripts by mood so every section keeps consistent vocal energy and clean breathing.",
        "Audition a preset voice on a single 15-word sentence first to verify tone before rendering the full script.",
      ],
      zh: [
        "善用中文与英文标点控制停顿节奏：逗号短停、句号换气、省略号拉长情绪尾音，效果最自然。",
        "长脚本文案建议按情绪段落拆开生成，每段保持单一情绪基调，成片起伏更可控。",
        "挑音色时先用一两句短台词试听确认口音与语速，再一次性粘贴完整脚本，省积分更高效。",
      ],
    },
    faqs: {
      en: [
        {
          q: "What makes Eleven v3 different from faster TTS models?",
          a: "Eleven v3 prioritizes vocal expressiveness, nuanced intonation and natural delivery, making it the best choice when audience connection and storytelling matter most.",
        },
        {
          q: "How is Eleven v3 priced on aivd.ai?",
          a: "Credits scale with script length and always appear on the generate button before you submit. You can pay as you go with US$4.9+ credit packs valid for 365 days.",
        },
        {
          q: "Can I use Eleven v3 for Chinese, English and multilingual scripts?",
          a: "Yes. Eleven v3 handles English, Chinese and many major languages; audition your chosen preset voice on a short line in your target language first.",
        },
        {
          q: "Does Eleven v3 share credits with Veo 3.1 and Kling 4.0?",
          a: "Yes. All video, image and voice models on aivd.ai share one credit balance with no separate voice subscription required.",
        },
        {
          q: "Are Eleven v3 voiceovers cleared for commercial videos?",
          a: "Yes. Audio generated on aivd.ai can be used in commercial ads, YouTube videos and client deliverables, and failed runs auto-refund credits.",
        },
      ],
      zh: [
        {
          q: "Eleven v3 和极速配音模型相比优势在哪里？",
          a: "Eleven v3 重点强化人声情绪表现力、语调自然度与呼吸停顿细节，特别适合品牌宣传片、情感类短视频和纪录片旁白。",
        },
        {
          q: "在 aivd.ai 用 Eleven v3 配音怎么计费？",
          a: "按脚本文本长度透明计费，点击生成前按钮会直接显示准确积分；支持 US$4.9 起、365 天有效的一次性积分包，无需按月绑卡。",
        },
        {
          q: "Eleven v3 支持中文和英文配音吗？",
          a: "支持中文、英文及多种主流语言，建议正式生成长脚本前先用一句中文或英文试听确认所选音色的发音风格。",
        },
        {
          q: "Eleven v3 的积分可以和站内视频模型共用吗？",
          a: "可以，Eleven v3 与 Veo 3.1、Seedance 2.5、Kling 4.0 及所有图像模型共用同一个余额，不用再单独开通配音会员。",
        },
        {
          q: "生成的配音可以商用吗？失败会扣积分吗？",
          a: "可以用于商业广告、自媒体发布和客户交付；如遇上游生成失败或超时，冻结积分会自动全额退回账户余额。",
        },
      ],
    },
  },
  "eleven-multilingual-v2": {
    title: {
      en: "Eleven Multilingual v2 AI Voice Generator",
      zh: "Eleven Multilingual v2 多语种 AI 配音",
    },
    description: {
      en: "Localize video voiceovers in Chinese, English, Spanish, Japanese and more with Eleven Multilingual v2 on aivd.ai. Shared credits, upfront cost.",
      zh: "在线使用 Eleven Multilingual v2 生成中文、英文、日文等多语言自然配音，适合出海视频本地化与多语种旁白，支持按量积分包。",
    },
    intro: {
      en: "Consistent, lifelike multilingual speech across dozens of languages — ideal for localizing one AI video campaign for global markets.",
      zh: "专为跨语言内容打造的多语种高自然度配音模型，帮助跨境电商、出海应用与多语种创作者把一条视频快速本地化到全球市场。",
    },
    useCases: {
      en: [
        "Localizing one product ad or explainer into English, Chinese, Spanish, Japanese and European languages",
        "Maintaining a consistent brand narrator voice across international YouTube and TikTok channels",
        "Reading mixed-language tech scripts containing English product names cleanly",
      ],
      zh: [
        "把同一条产品广告或教程快速本地化成英文、中文、日文、西班牙文等多语种配音版本",
        "为跨境品牌矩阵号保持统一稳定的声线辨识度与播音质感",
        "流畅朗读中英文夹杂的科技产品介绍、品牌词与行业术语脚本",
      ],
    },
    promptTips: {
      en: [
        "Spell out unfamiliar acronyms or model numbers phonetically when translating scripts across languages.",
        "Keep sentence lengths natural for the target language rather than mirroring literal English word order.",
        "Test one short localized line first to confirm pronunciation of your brand name before generating the full read.",
      ],
      zh: [
        "涉及品牌缩写、型号或数字时，按实际读法写清楚（如把年份或专有名词用空格隔开），跨语种发音更准确。",
        "出海脚本尽量按目标语言的自然短句习惯改写，避免生硬直译导致换气位置别扭。",
        "整段生成前先用含品牌名的一两句话试听，确认重音与发音准确后再跑完整文案。",
      ],
    },
    faqs: {
      en: [
        {
          q: "When should I pick Eleven Multilingual v2 over Eleven v3?",
          a: "Pick Eleven Multilingual v2 when reliable cross-language pronunciation and consistent voice identity across international translations are your top priority.",
        },
        {
          q: "Which languages does Eleven Multilingual v2 support?",
          a: "It supports major global languages including English, Chinese, Spanish, Japanese, French, German, Korean and more using ElevenLabs' preset voices.",
        },
        {
          q: "Can I buy one-time credits without a monthly subscription?",
          a: "Yes. Pay-as-you-go credit packs start at US$4.9 and stay valid for 365 days across all voice, video and image models.",
        },
        {
          q: "How long can one script be?",
          a: "Check the character limit shown in the audio studio; longer multilingual scripts can be rendered section by section and joined in your editor.",
        },
        {
          q: "Are failed generations refunded automatically?",
          a: "Yes. If an upstream audio job fails, the credits return to your aivd.ai balance automatically.",
        },
      ],
      zh: [
        {
          q: "什么时候优先选 Eleven Multilingual v2 而不是 Eleven v3？",
          a: "当你最看重多语种发音稳定度、出海广告本地化一致性以及中英文混读准确度时，优先选 Eleven Multilingual v2。",
        },
        {
          q: "Eleven Multilingual v2 支持哪些常见语言？",
          a: "支持中文、英文、日文、韩文、西班牙文、法文、德文等主流语种，并可直接选用站内多款预设音色。",
        },
        {
          q: "不想包月，可以按量购买配音积分吗？",
          a: "可以。支持 US$4.9 起的一次性积分包（365 天有效，无自动续费），配音、生图、生视频全部共用同一个余额。",
        },
        {
          q: "长脚本可以一次转完吗？",
          a: "音频工作室会标明单次最大字符上限；更长的课程或解说文案可按章节分段生成，也更方便在剪辑软件里对齐画面。",
        },
        {
          q: "生成的配音能否商用？生成失败怎么办？",
          a: "全部产出均允许商业发布；如果任务因上游波动失败，积分会自动退回账户余额，无需人工申诉。",
        },
      ],
    },
  },
  "eleven-turbo-2-5": {
    title: {
      en: "Eleven Turbo 2.5 Fast AI Voiceover",
      zh: "Eleven Turbo 2.5 极速 AI 语音配音",
    },
    description: {
      en: "Generate fast, budget-friendly AI voiceovers with Eleven Turbo 2.5 on aivd.ai. Ideal for high-volume short clips, shared credits, auto-refunds.",
      zh: "在线使用 Eleven Turbo 2.5 快速生成低成本高自然度 AI 配音，适合批量短视频旁白与脚本试听，生成前明码标价，失败自动退积分。",
    },
    intro: {
      en: "Low-latency, credit-efficient AI text-to-speech built for rapid script iteration and high-volume social video production.",
      zh: "主打极速响应与高性价比的 AI 语音模型，适合高频批量制作短视频口播、快速试听广告钩子与控制单条内容成本。",
    },
    useCases: {
      en: [
        "Rapidly testing 5–10 ad hooks and call-to-action variations before locking final voiceovers",
        "High-volume daily TikTok, Reels, YouTube Shorts and e-commerce product clips",
        "Drafting timed narration tracks to match video pacing before final mastering",
      ],
      zh: [
        "批量测试 5–10 版短视频开场钩子与不同话术，快速筛选高完播率文案",
        "高频日更的 TikTok、Reels、抖音与电商带货短视频配音制作",
        "剪辑初期快速生成对时长的参考旁白，定稿后再决定是否升级旗舰音色",
      ],
    },
    promptTips: {
      en: [
        "Keep ad hooks crisp and punchy — short clauses under 12 words read with clean, energetic rhythm.",
        "Use Eleven Turbo 2.5 to time your script against video cuts cheaply, then keep it or upgrade hero lines to Eleven v3.",
        "Write out currency, percentages and product codes clearly so rapid generation stays accurate on the first pass.",
      ],
      zh: [
        "短视频开场钩子尽量用 10–15 字短句，配合清晰标点，极速模式下的节奏感与重音更干脆利落。",
        "可以先用 Eleven Turbo 2.5 低成本核对全片语速和画面时长，关键广告主片再按需切换 Eleven v3。",
        "数字、百分比与产品型号尽量写明读法，减少返工，把单条视频的配音成本压到最低。",
      ],
    },
    faqs: {
      en: [
        {
          q: "Why choose Eleven Turbo 2.5 over other ElevenLabs models?",
          a: "Eleven Turbo 2.5 delivers faster turnaround and lower credit cost per script, making it ideal for high-volume shorts and rapid A/B hook testing.",
        },
        {
          q: "Can I use my free sign-up credits on Eleven Turbo 2.5?",
          a: `New accounts get ${GIFT} free credits (valid ${GIFT_DAYS} days, no card needed). They cover image models such as Nano Banana 2.1 or GPT Image 2.6. Check the credit table on this page for what an Eleven Turbo 2.5 voiceover costs; longer scripts need a credit pack.`,
        },
        {
          q: "Do I need a monthly subscription to run Eleven Turbo 2.5?",
          a: "No. One-time credit packs start at US$4.9 and remain valid for 365 days with no recurring charges.",
        },
        {
          q: "How do I know the exact credit cost before generating?",
          a: "The audio studio calculates your script length live and displays the exact credits on the generate button before you click.",
        },
        {
          q: "Can Eleven Turbo 2.5 audio be used commercially?",
          a: "Yes. Commercial use is permitted across aivd.ai outputs, and failed generations refund credits automatically.",
        },
      ],
      zh: [
        {
          q: "Eleven Turbo 2.5 相比其他 ElevenLabs 模型最适合什么场景？",
          a: "它响应更快、单次积分消耗更低，最适合日更短视频批量出片、电商信息流素材以及多版本广告话术快速试错。",
        },
        {
          q: "新用户免费积分可以用来体验 Eleven Turbo 2.5 吗？",
          a: `新账号赠送 ${GIFT} 免费积分（${GIFT_DAYS} 天有效、无需绑卡），可以用来生成 Nano Banana 2.1、GPT Image 2.6 等模型的图片。Eleven Turbo 2.5 每段配音要多少积分请看本页的积分表，较长的文案需要购买积分包。`,
        },
        {
          q: "必须订阅月付套餐才能用吗？",
          a: "不需要。支持 US$4.9 起的一次性按量积分包，有效期 365 天，无自动续费，随用随充。",
        },
        {
          q: "生成前怎么知道这段文案要扣多少积分？",
          a: "输入文案后系统会按实际字符长度实时核算，并在生成按钮上明码显示本次所需积分，绝无隐性扣费。",
        },
        {
          q: "生成的配音可以商用吗？失败会不会白扣积分？",
          a: "允许用于商业视频与广告投放；任何上游失败任务都会自动全额退回积分到你的账户余额。",
        },
      ],
    },
  },
  "gemini-3-8-flash-tts": {
    title: {
      en: "Gemini 3.8 Flash TTS AI Voice Generator",
      zh: "Gemini 3.8 Flash TTS AI 语音生成器",
    },
    description: {
      en: "Turn scripts into clear, natural AI narration with Gemini 3.8 Flash TTS on aivd.ai. Direct style prompts, shared credit packs from $4.9, auto-refunds.",
      zh: "在线使用 Gemini 3.8 Flash TTS 生成清晰自然的多语言 AI 旁白，支持一句话控制播讲语气，与站内视频模型共用积分钱包。",
    },
    intro: {
      en: "Google's fast, style-steerable text-to-speech model — guide vocal tone, pace and mood with a plain-language instruction alongside your script.",
      zh: "支持自然语言语气指令的高速多语种语音模型：除了粘贴脚本文案，还能用一句话直接指定播讲情绪、语速与场景质感。",
    },
    useCases: {
      en: [
        "Style-directed explainers, tech walkthroughs and educational video narration",
        "Multilingual product demos pairing clean speech with Veo 3.1 or Kling 4.0 visuals",
        "Fast, cost-effective voice tracks where you want plain-English delivery instructions",
      ],
      zh: [
        "可用自然语言微调语气的软件教程、产品演示与知识讲解旁白",
        "与 Veo 3.1、Kling 4.0 或 Seedance 2.5 视频成片搭配的多语种清晰人声",
        "兼顾生成速度、多语言自然度与低积分成本的日常内容配音",
      ],
    },
    promptTips: {
      en: [
        "Use the voice details box to describe tone and pace directly, such as 'calm, articulate tech presenter, medium pace with warm emphasis'.",
        "Keep each generation focused on one clear vocal style rather than switching moods mid-paragraph.",
        "Combine crisp punctuation with short sentences so technical terms and step numbers land cleanly.",
      ],
      zh: [
        "充分利用“声音详情”输入框，直接写明“温暖沉稳的科技解说男声、语速适中、重点词略微放慢”这类具体语气指令。",
        "每段脚本尽量保持一种播讲情绪，需要切换氛围时分段生成，成片衔接更自然。",
        "教程或产品介绍文案善用句号和短句，数字和步骤编号读起来会更清晰有力。",
      ],
    },
    faqs: {
      en: [
        {
          q: "What is unique about Gemini 3.8 Flash TTS?",
          a: "Gemini 3.8 Flash TTS lets you steer vocal style, mood and pacing with a short plain-language delivery note in addition to picking a voice.",
        },
        {
          q: "Does Gemini 3.8 Flash TTS support Chinese and English?",
          a: "Yes. It handles English, Chinese and other major languages cleanly; test a short sentence first to dial in your delivery note.",
        },
        {
          q: "Can I run Gemini 3.8 Flash TTS without a subscription?",
          a: `Yes. New accounts start with ${GIFT} free credits (valid ${GIFT_DAYS} days), and one-time credit packs start at US$4.9 with 365-day validity.`,
        },
        {
          q: "Does it share credits with Google Veo 3.1 and other video models?",
          a: "Yes. Every audio, video and image model on aivd.ai draws from one shared credit balance.",
        },
        {
          q: "Are failed generations refunded?",
          a: "Yes. Credits are held on submit and automatically refunded if an upstream generation fails.",
        },
      ],
      zh: [
        {
          q: "Gemini 3.8 Flash TTS 最大的特色是什么？",
          a: "除了提供专属预设音色，它还支持用一句话直接描述播讲情绪、语速和场景风格，让旁白更贴合你的视频画面。",
        },
        {
          q: "支持中文、英文以及其他语言吗？",
          a: "支持中文、英文及多种主流语言，建议正式生成长脚本前先用一两句短台词测试语气描述的效果。",
        },
        {
          q: "可以不订阅会员按量使用吗？",
          a: `可以。新账号赠送 ${GIFT} 免费积分（${GIFT_DAYS} 天有效），也可按需购买 US$4.9 起、365 天有效的一次性积分包。`,
        },
        {
          q: "能和 Veo 3.1 等视频模型共用一个积分钱包吗？",
          a: "可以，aivd.ai 全站所有语音、视频和图像模型全部共用同一份积分余额，随时切换零摩擦。",
        },
        {
          q: "生成失败会扣积分吗？成品可以商用吗？",
          a: "生成失败会自动全额退还积分；生成的语音文件可用于商业视频与自媒体发布。",
        },
      ],
    },
  },
};
