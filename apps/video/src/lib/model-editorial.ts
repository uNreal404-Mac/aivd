/**
 * Deep, hand-written SEO & GEO editorial copy for our highest-demand live
 * models. Keeps every claim strictly aligned with what aivd.ai actually offers
 * (never hard-codes stale specs; specs & credit prices come from live config).
 */
import type { Bi } from "@/lib/home-showcase";

export type ModelEditorial = {
  title: Bi;
  description: Bi;
  intro: Bi;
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
          a: "Yes. Videos generated on aivd.ai are cleared for commercial use, and paid plans export without a watermark.",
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
      ],
    },
  },
  "veo-3-1": {
    title: {
      en: "Veo 3.1 AI Video Generator with Sound",
      zh: "Veo 3.1 AI 视频生成器：谷歌同步有声短视频",
    },
    description: {
      en: "Run Google Veo 3.1 online with synced audio on aivd.ai. New accounts get 75 free credits covering 1 clip, pay-as-you-go packs from $4.9, auto-refunds on errors.",
      zh: "在线使用 Google Veo 3.1 生成带同步声音的电影级 AI 视频。新账号 75 免费积分可直出首条短片，支持一次性积分包，生成前明码标价。",
    },
    intro: {
      en: "Google's cinematic video model with synchronized dialogue, sound effects and ambience — ready to test with your sign-up credits and upfront pricing.",
      zh: "Google 出品的电影级有声视频模型，原生同步生成环境声、音效与台词，注册赠送积分即可直接体验。",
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
          q: "Can I try Veo 3.1 for free on aivd.ai?",
          a: "Yes. New accounts receive 75 free sign-up credits (valid 7 days, no card required), which covers one 8-second 720p Veo 3.1 clip with sound.",
        },
        {
          q: "Does Veo 3.1 generate audio together with video?",
          a: "Yes. Veo 3.1 generates synchronized ambience, sound effects and spoken lines alongside the video when sound is enabled.",
        },
        {
          q: "How much does Veo 3.1 cost per video?",
          a: "The live price table above lists the exact credits and approximate USD cost on a plan for each Veo 3.1 setting. Failed generations automatically refund credits.",
        },
        {
          q: "Can I use Veo 3.1 for image-to-video?",
          a: "Yes. Upload a start frame image and describe the motion and sound you want from that opening frame.",
        },
        {
          q: "Are Veo 3.1 outputs cleared for commercial use?",
          a: "Yes. Everything you generate on aivd.ai can be used commercially, and paid plans export without a watermark.",
        },
      ],
      zh: [
        {
          q: "可以免费试用 Veo 3.1 吗？",
          a: "可以。新注册账号赠送 75 免费积分（7 天内有效、无需绑卡），刚好够生成 1 条 8 秒 720p 带声音的 Veo 3.1 视频。",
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
          a: "可以，包含免费积分产出的视频均可商用，付费套餐导出无水印。",
        },
      ],
    },
  },
  "kling-4-0": {
    title: {
      en: "Kling 4.0 AI Video & Reference Generator",
      zh: "Kling 4.0 AI 视频生成器：多参考图人物一致",
    },
    description: {
      en: "Use Kling 4.0 online with multiple reference images to keep characters and products consistent across clips. Upfront credits, pay-as-you-go from $4.9.",
      zh: "在线使用 Kling 4.0，支持多张参考图锁定人物、商品和画风一致性。生成前显示积分，支持一次性积分包与失败自动退回。",
    },
    intro: {
      en: "Multi-reference video generation built to keep the same character, outfit, product or visual style consistent from shot to shot.",
      zh: "主打多图参考一致性的旗舰视频模型，在连续多条分镜中稳稳锁住同一人物、商品与画风。",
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
        {
          q: "What makes Kling 4.0 different from text-only video models?",
          a: "Kling 4.0 accepts multiple reference images at once so the same person, product or style carries reliably across different scenes and shots.",
        },
        {
          q: "Does Kling 4.0 generate sound?",
          a: "Kling 4.0 generates silent video clips. You can pair it with ElevenLabs voiceovers or Suno music right inside aivd.ai, or use Veo 3.1 / Seedance 2.5 when you need synced audio.",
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
        {
          q: "Kling 4.0 相比普通文生视频模型最大的优势是什么？",
          a: "Kling 4.0 支持同时上传多张参考图，让同一个人物、商品或画风在完全不同的新场景里保持高度一致。",
        },
        {
          q: "Kling 4.0 生成的视频带声音吗？",
          a: "Kling 4.0 生成无声视频。你可以在 aivd.ai 直接用 ElevenLabs 配音或 Suno 配乐，或需要原声同步时切到 Veo 3.1 / Seedance 2.5。",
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
      zh: "Wan 3.0 AI 视频生成器：高性价比有声视频",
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
          a: "Yes. New accounts get 75 free credits valid for 7 days, enough to generate multiple starting-tier Wan 3.0 clips.",
        },
        {
          q: "Do I need a subscription to use Wan 3.0?",
          a: "No. One-time credit packs start at US$4.9 with 365-day validity, alongside monthly and yearly plans.",
        },
        {
          q: "Are Wan 3.0 clips safe for commercial projects?",
          a: "Yes. Outputs generated on aivd.ai can be used commercially, and paid plans export without watermarks.",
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
          a: "够用。新账号赠送 75 积分（7 天内有效），足够在起步档位生成多条 Wan 3.0 测试视频。",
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
      en: "MiniMax H3 AI Video Generator (Up to 2K)",
      zh: "MiniMax H3 AI 视频生成器：最高 2K 高清视频",
    },
    description: {
      en: "Generate sharp up-to-2K AI videos from text or a start frame with MiniMax H3 on aivd.ai. Affordable per-clip credits, upfront pricing, auto-refunds on errors.",
      zh: "在线使用 MiniMax H3 从文字或起始帧生成最高 2K 高清 AI 视频。起步积分实惠，生成前显示费用，失败自动退回。",
    },
    intro: {
      en: "High-resolution video generation up to 2K from text or a start image, balancing crisp visual detail with mid-range credit cost.",
      zh: "支持最高 2K 分辨率的文字/图生视频模型，在清晰画面质感与实惠单条成本之间取得极佳平衡。",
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
        "Pair finished MiniMax H3 clips with ElevenLabs narration or Suno soundtracks in aivd.ai's audio studio.",
      ],
      zh: [
        "多交代材质纹理、反光和景深细节，能充分发挥 MiniMax H3 最高 2K 分辨率的清晰度优势。",
        "对构图要求严格的镜头，优先上传高清起始帧再描述动作。",
        "出片后可在 aivd.ai 音频工具里直接补配 ElevenLabs 旁白或 Suno 背景音乐。",
      ],
    },
    faqs: {
      en: [
        {
          q: "What resolution does MiniMax H3 support?",
          a: "MiniMax H3 supports high-definition output up to 2K — check the live specs and credit table above for every selectable option.",
        },
        {
          q: "Can I try MiniMax H3 with the free sign-up credits?",
          a: "Yes. New accounts get 75 free credits (valid 7 days), which covers a starting MiniMax H3 clip with credits to spare.",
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
        {
          q: "MiniMax H3 最高支持什么分辨率？",
          a: "最高支持 2K 高清输出，所有可选分辨率和对应积分均在上方参数与价格表实时展示。",
        },
        {
          q: "新用户免费积分能试 MiniMax H3 吗？",
          a: "可以。新账号赠送的 75 积分（7 天有效）足够直接生成一条起步档位的 MiniMax H3 视频。",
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
  "grok-imagine": {
    title: {
      en: "Grok Imagine AI Video Generator Online",
      zh: "Grok Imagine AI 视频生成器：低成本快速出片",
    },
    description: {
      en: "Create fast, affordable AI videos from text or images with Grok Imagine on aivd.ai. Starting at 30 credits per clip with upfront pricing and auto-refunds.",
      zh: "在线使用 Grok Imagine 快速低成本生成 AI 视频，支持文字和图片输入。低至 30 积分/条，新用户免费积分可测多条。",
    },
    intro: {
      en: "One of the lowest-cost ways to turn prompts or images into 6-second clips — ideal for rapid storyboarding and testing 5–10 ideas fast.",
      zh: "单条积分门槛极低的快速视频模型，非常适合 30 积分起批量测试脚本分镜、社媒创意和画面节奏。",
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
        {
          q: "How many Grok Imagine clips do the free sign-up credits cover?",
          a: "New accounts receive 75 free credits (valid 7 days), enough for two starting-tier Grok Imagine clips right away with no card required.",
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
          a: "Yes. Outputs generated on aivd.ai are cleared for commercial use, and paid plans export watermark-free.",
        },
        {
          q: "What if a generation fails?",
          a: "Failed runs automatically refund their credits back to your aivd.ai balance.",
        },
      ],
      zh: [
        {
          q: "注册送的 75 免费积分能生成几条 Grok Imagine 视频？",
          a: "在起步档位（30 积分/条）下，75 免费积分可以直接生成 2 条完整测试视频，无需绑卡。",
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
          a: "Yes. New accounts get 75 free credits (valid 7 days, no card needed) that work across images, videos and audio.",
        },
        {
          q: "Do I need a monthly subscription?",
          a: "No. One-time credit packs start at US$4.9 and stay valid for 365 days; failed generations refund automatically.",
        },
        {
          q: "Are Nano Banana Pro images cleared for commercial use?",
          a: "Yes. Images generated on aivd.ai can be used commercially, and paid plans export without watermarks.",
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
          a: "可以。新账号送 75 免费积分（7 天有效、无需绑卡），图片、视频和音频模型通用。",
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
          a: "Yes. New accounts get 75 free credits (valid 7 days), which work across Suno V6 music, ElevenLabs voiceovers and video models.",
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
          a: "可以。新账号赠送的 75 积分（7 天有效）全站通用，可以直接用来生成 Suno V6 音乐、ElevenLabs 配音和 AI 视频。",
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
          a: "Yes. New accounts get 75 free credits (valid 7 days, no card needed) that work on Seedream 5.5 and all other live models.",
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
          a: "Yes. Outputs created on aivd.ai can be used commercially, and paid plans export without watermarks.",
        },
      ],
      zh: [
        {
          q: "Seedream 5.5 支持透明背景吗？",
          a: "支持，非常适合直接生成免抠图的商品素材、贴纸和设计图标。",
        },
        {
          q: "新用户免费积分能试 Seedream 5.5 吗？",
          a: "可以，注册即送 75 免费积分（7 天有效、无需绑卡），可直接体验。",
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
          a: "可以，全站生成作品均可商用，付费套餐导出无水印。",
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
        "Test your prompt cheaply on HappyHorse 1.1 before pairing it with Suno Sounds effects.",
      ],
      zh: [
        "大胆写明鲜明配色、夸张动作和趣味视觉隐喻，最能发挥 HappyHorse 1.1 的风格表现力。",
        "竖屏 9:16 短视频每条聚焦一个爽点或反转镜头，完播率更高。",
        "出片后可在站内音频工具用 Suno Sounds 补上节奏音效。",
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
          a: "Check the live credit table above; new accounts receive 75 free credits (valid 7 days) usable across eligible live models.",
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
          a: "Yes. Outputs generated on aivd.ai are cleared for commercial use, and paid plans export without watermarks.",
        },
      ],
      zh: [
        {
          q: "HappyHorse 1.1 最适合做什么视频？",
          a: "最适合风格鲜明、充满趣味感的社媒短视频、创意开场和脑洞视觉内容。",
        },
        {
          q: "新用户免费积分可以用 HappyHorse 1.1 吗？",
          a: "新账号赠送 75 免费积分（7 天有效），结合上方实时积分表即可查看起步档位消耗。",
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
};
