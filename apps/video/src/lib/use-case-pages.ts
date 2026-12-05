// Use-case pages: /use-cases/<slug>. One page per job people search for
// ("product photo to ads", "ai ugc", ...), each with prompts that open the
// studio already filled in, the models that suit the job, and its own FAQ.
// Topics and prompts come from docs/use-case-keyword-research-2026-12-04.md.
//
// Left out on purpose: "hotel lobby ai video" (ranked first in the research).
// The trend recreates a real music performance by named artists, the same
// likeness risk that ruled out "migos ai video".
import type { Bi, ShowMedia } from "@/lib/home-showcase";
import { navModelHref, type NavModelKind } from "@/lib/nav-models";

export type StudioPrompt = {
  title: Bi;
  /** English: the studio models follow English prompts most closely. */
  prompt: string;
  kind: Extract<NavModelKind, "video" | "image">;
  /** Nav / catalogue id the studio opens with. */
  modelId: string;
  aspect?: string;
  /** Turn native sound on (video models that have it). */
  audio?: boolean;
  /** What to do before generating, e.g. upload the product photo. */
  note?: Bi;
};

export type UseCaseSample = {
  media: ShowMedia;
  caption: Bi;
};

export type UseCasePage = {
  slug: string;
  /** The search phrase the page is written for. */
  keyword: string;
  title: Bi;
  description: Bi;
  h1: Bi;
  answer: Bi;
  /**
   * A real clip generated on aivd.ai. Pages without one render no sample
   * block; add one here once a suitable generation exists.
   */
  sample: UseCaseSample | null;
  prompts: StudioPrompt[];
  steps: { heading: Bi; items: Bi[] };
  tips: { heading: Bi; items: Bi[] };
  /** Model landing slugs, best fit first, with why each suits the job. */
  models: { slug: string; why: Bi }[];
  /** Compare page slugs worth reading for this job. */
  compare: string[];
  faqs: { q: Bi; a: Bi }[];
};

/** Studio link that opens with the model, prompt and options filled in. */
export function studioPromptHref(item: StudioPrompt): string {
  const params = new URLSearchParams();
  params.set("prompt", item.prompt);
  if (item.aspect) params.set("aspect", item.aspect);
  if (item.audio !== undefined) params.set("audio", String(item.audio));
  return `${navModelHref(item.kind, item.modelId)}&${params.toString()}`;
}

const VEO = "veo-3.1";
const SEEDANCE = "bytedance/seedance-2-5";
const KLING = "kling/v4-reference-to-video";
const WAN3 = "wan/3-0-video";

export const USE_CASE_PAGES: UseCasePage[] = [
  {
    slug: "product-ads",
    keyword: "product photo to ads",
    title: {
      en: "Product Photo to Video Ads with AI",
      zh: "产品图一键变视频广告（AI 生成）",
    },
    description: {
      en: "Turn one product photo into a short video ad: upload the photo, pick a ready-made ad prompt, and render on Kling 4.0, Seedance 2.5 or Veo 3.1.",
      zh: "上传一张产品图，套用现成的广告提示词，用 Kling 4.0、Seedance 2.5 或 Veo 3.1 生成几秒钟的产品视频广告，生成前显示积分。",
    },
    h1: { en: "Product photo to video ads", zh: "产品图生成视频广告" },
    answer: {
      en: "Upload a clean photo of your product as a reference, load one of the ad prompts below, and generate a 5–10 second clip. Kling 4.0 keeps the product's shape, label and colours closest to the photo because it reads up to ten reference images; Seedance 2.5 and Veo 3.1 add music and sound effects in the same render. You see the credit cost before you press generate, and a failed run is refunded.",
      zh: "把一张干净的产品图上传为参考图，套用下面任意一条广告提示词，生成 5–10 秒的短片即可。Kling 4.0 最多读取 10 张参考图，产品的外形、标签和颜色最贴近原图；Seedance 2.5 和 Veo 3.1 能在同一次生成里带上音乐和音效。点生成前会显示要用多少积分，生成失败自动退回。",
    },
    sample: {
      media: {
        src: "/home/example-fried-chicken-22-29.mp4",
        video: true,
        poster: "/home/example-fried-chicken-22-29-poster.webp",
        aspectRatio: 16 / 9,
      },
      caption: {
        en: "Generated on aivd.ai from a text prompt: a 7-second cut of a food commercial, glazed chicken tossed in a pan. Sound removed for the page.",
        zh: "在 aivd.ai 用文字提示词生成：一条美食广告中的 7 秒片段，裹酱的炸鸡在锅中翻炒。页面上的版本去掉了声音。",
      },
    },
    prompts: [
      {
        title: { en: "Hero spin on a pedestal", zh: "展台旋转主镜头" },
        prompt:
          "The product from the reference image rotates slowly on a glossy black pedestal, rim light sweeps across it, droplets of water fall in slow motion, premium commercial look, 5s.",
        kind: "video",
        modelId: KLING,
        aspect: "16:9",
        note: { en: "Upload your product photo as the reference first.", zh: "先把产品图上传为参考图。" },
      },
      {
        title: { en: "Lifestyle kitchen shot", zh: "生活化厨房场景" },
        prompt:
          "Place the product on a sunlit marble kitchen counter, a hand reaches in and picks it up, shallow depth of field, bright lifestyle ad style, 9:16.",
        kind: "video",
        modelId: KLING,
        aspect: "9:16",
        note: { en: "Upload your product photo as the reference first.", zh: "先把产品图上传为参考图。" },
      },
      {
        title: { en: "Paint-splash social ad", zh: "颜料飞溅社媒广告" },
        prompt:
          "The product floats in mid-air while colorful paint splashes explode around it in slow motion, studio lighting, high-energy social ad.",
        kind: "video",
        modelId: SEEDANCE,
        aspect: "9:16",
        audio: true,
        note: { en: "Add the product photo as a reference image.", zh: "把产品图加为参考图。" },
      },
      {
        title: { en: "Unboxing reveal with sound", zh: "带音效的开箱镜头" },
        prompt:
          "Unboxing shot: the box lid lifts and the product rises out with soft light spilling from inside, clean white background, satisfying ASMR-style sound.",
        kind: "video",
        modelId: SEEDANCE,
        aspect: "1:1",
        audio: true,
        note: { en: "Add the product photo as a reference image.", zh: "把产品图加为参考图。" },
      },
      {
        title: { en: "Outdoor sunrise push-in", zh: "户外日出推镜" },
        prompt:
          "Outdoor adventure ad: the product sits on a rock by a mountain lake at sunrise, camera pushes in from wide to close-up, epic orchestral swell.",
        kind: "video",
        modelId: VEO,
        aspect: "16:9",
        audio: true,
      },
    ],
    steps: {
      heading: { en: "From one product photo to a finished ad", zh: "从一张产品图到一条成片广告" },
      items: [
        {
          en: "Shoot or export the product on a plain background, front-on, with the label readable. Cut-outs on white work best; busy lifestyle photos make the model copy the background too.",
          zh: "准备一张纯色背景、正面、标签清晰的产品图。白底抠图效果最好；背景杂乱的生活照会让模型连背景一起照搬。",
        },
        {
          en: "Pick a prompt below. It opens the video studio with the model and aspect ratio already chosen: 9:16 for Reels, TikTok and Shorts, 1:1 for feeds, 16:9 for YouTube and websites.",
          zh: "在下面选一条提示词，点开后视频工作台已经选好模型和比例：9:16 用于抖音、Reels、Shorts，1:1 用于信息流，16:9 用于 YouTube 和官网。",
        },
        {
          en: "Upload the photo as the reference image, replace the scene words with your own (a café table, a gym bag, a bathroom shelf) and keep the camera and lighting words as they are.",
          zh: "把产品图上传为参考图，把场景词换成你自己的（咖啡桌、健身包、浴室置物架），镜头和光线的描述保持不变。",
        },
        {
          en: "Render a short, low-resolution draft first. When the product looks right, render the final at full resolution and add your logo and offer text in your editor.",
          zh: "先用短时长、低分辨率出一条草稿；产品看起来没问题后，再用高分辨率出成片，最后在剪辑软件里加上 Logo 和促销文字。",
        },
      ],
    },
    tips: {
      heading: { en: "What makes a product video ad work", zh: "产品视频广告的实用要点" },
      items: [
        {
          en: "Give the product one clear action: it spins, it is picked up, it is unboxed. Two or three actions in a five-second clip usually blur the product.",
          zh: "让产品只做一个明确的动作：旋转、被拿起、被开箱。5 秒里塞两三个动作，产品往往会变形或模糊。",
        },
        {
          en: "Describe light, not adjectives. \"Rim light sweeps across it\" gives a premium look; \"amazing, high quality\" changes nothing.",
          zh: "多写光线，少写形容词。“轮廓光扫过产品”会带来高级感，“超级好看、高质量”这类词几乎不起作用。",
        },
        {
          en: "Small text on packaging is the hardest part for every model. Keep the camera far enough away, or add the exact text in your editor afterwards.",
          zh: "包装上的小字是所有模型最难还原的部分。镜头别推得太近，或者在后期里把准确的文字贴上去。",
        },
        {
          en: "Make three variants of the same ad (different backgrounds or openings) and test them as separate ads; the cost of a clip is far below a reshoot.",
          zh: "同一条广告做三个版本（换背景或换开头），分别投放测试；生成一条的成本远低于重新拍摄。",
        },
      ],
    },
    models: [
      {
        slug: "kling-4-0",
        why: {
          en: "Reads up to ten reference images, so the product's shape and label stay closest to your photo.",
          zh: "最多读取 10 张参考图，产品的外形和标签最贴近原图。",
        },
      },
      {
        slug: "seedance-2-5",
        why: {
          en: "1080p with music and sound effects in one pass; good for punchy social ads.",
          zh: "最高 1080p，并能同时生成音乐和音效，适合节奏感强的社媒广告。",
        },
      },
      {
        slug: "veo-3-1",
        why: {
          en: "Cinematic 8-second clips with natural sound, for brand films and hero shots.",
          zh: "8 秒电影感短片，声音自然，适合品牌片和主视觉镜头。",
        },
      },
    ],
    compare: ["seedance-2-5-vs-kling-4-0", "veo-3-1-vs-kling-4-0"],
    faqs: [
      {
        q: { en: "Can AI keep my product looking exactly like the photo?", zh: "AI 能让产品和照片一模一样吗？" },
        a: {
          en: "Shape, colour and large logos usually hold well when the photo is used as a reference, especially on Kling 4.0. Fine print on labels can drift, so keep the camera at a medium distance or add the exact text in editing.",
          zh: "把照片作为参考图时，外形、颜色和大 Logo 通常都能保持住，Kling 4.0 尤其稳定。标签上的小字可能会走样，镜头保持中景，或者在后期里补上准确文字。",
        },
      },
      {
        q: { en: "Which aspect ratio should I use for ads?", zh: "广告用什么画面比例？" },
        a: {
          en: "9:16 for TikTok, Reels and Shorts, 1:1 for feed placements, 16:9 for YouTube pre-roll and websites. Each prompt above opens with a sensible ratio, and you can change it before generating.",
          zh: "抖音、Reels、Shorts 用 9:16，信息流用 1:1，YouTube 贴片和官网用 16:9。上面每条提示词都预设了合适的比例，生成前可以改。",
        },
      },
      {
        q: { en: "Can I use the videos in paid ads?", zh: "生成的视频可以用来投广告吗？" },
        a: {
          en: "Yes. Videos made with purchased credits can be used commercially. You are responsible for the product photos you upload and for any claims the ad makes.",
          zh: "可以。用购买的积分生成的视频可以商用。你上传的产品图和广告里的宣传说法需要你自己负责。",
        },
      },
      {
        q: { en: "Do I need several photos of the product?", zh: "需要准备多张产品图吗？" },
        a: {
          en: "One good front-on photo is enough to start. Add a side or back view as extra references on Kling 4.0 when the camera moves around the product.",
          zh: "一张清晰的正面图就能开始。如果镜头要绕着产品转，可以在 Kling 4.0 里再加侧面或背面图作为参考。",
        },
      },
    ],
  },
  {
    slug: "ugc-ads",
    keyword: "ai ugc video generator",
    title: {
      en: "AI UGC Video Generator for Ads",
      zh: "AI UGC 视频生成：真人感口播种草广告",
    },
    description: {
      en: "Make UGC-style ad videos with AI: handheld, selfie-framed creators talking about your product, with synced voice from Veo 3.1 or Seedance 2.5.",
      zh: "用 AI 生成 UGC 风格的种草视频：手持自拍视角的博主对着镜头介绍产品，Veo 3.1 或 Seedance 2.5 同步生成人声。",
    },
    h1: { en: "AI UGC video generator", zh: "AI UGC 视频生成" },
    answer: {
      en: "UGC ads look like a real customer filmed them on a phone: vertical, handheld, natural light, someone talking straight to camera. To get that look, describe the phone framing and the room, write the exact line the person says in quotes, and use a model that generates speech with the picture. Veo 3.1 and Seedance 2.5 both render voice and room sound in the same pass; keep each line under about 8 seconds of speech.",
      zh: "UGC 广告看起来像真实用户用手机拍的：竖屏、手持、自然光、对着镜头说话。要做出这种感觉，提示词里要写清手机拍摄的构图和房间环境，用引号写出人物要说的原话，并选用能同步生成人声的模型。Veo 3.1 和 Seedance 2.5 都能在同一次生成里带出人声和环境声；每段台词控制在 8 秒左右以内。",
    },
    sample: null,
    prompts: [
      {
        title: { en: "Bedroom selfie review", zh: "卧室自拍测评" },
        prompt:
          'A young woman in a bright bedroom holds the product up to a phone camera and says excitedly: "Okay, I have used this every day for two weeks and I am obsessed." Natural window light, handheld selfie framing, casual UGC style, 9:16.',
        kind: "video",
        modelId: VEO,
        aspect: "9:16",
        audio: true,
      },
      {
        title: { en: "In-car testimonial at sunset", zh: "车内日落口碑视频" },
        prompt:
          'A man sitting in his parked car at sunset holds the product and tells the camera: "Honestly, I did not expect this to work this well." Slight handheld shake, phone-camera look, authentic testimonial tone, 9:16.',
        kind: "video",
        modelId: VEO,
        aspect: "9:16",
        audio: true,
      },
      {
        title: { en: "Get ready with me", zh: "GRWM 化妆台" },
        prompt:
          "Get-ready-with-me style: a creator at a vanity mirror applies the product, quick cuts between close-ups, upbeat voice describing each step, ring-light glow, vertical phone video.",
        kind: "video",
        modelId: SEEDANCE,
        aspect: "9:16",
        audio: true,
      },
      {
        title: { en: "Couch surprise reaction", zh: "沙发惊喜反应" },
        prompt:
          "A friend hands the product to another person on a couch, both react with genuine surprise and laugh, phone-shot look, living-room ambience, 9:16.",
        kind: "video",
        modelId: SEEDANCE,
        aspect: "9:16",
        audio: true,
      },
    ],
    steps: {
      heading: { en: "How to make a UGC ad with AI", zh: "用 AI 做一条 UGC 广告" },
      items: [
        {
          en: "Write the hook first: one sentence a real customer would say in the first two seconds. Put it in quotes in the prompt so the model speaks it.",
          zh: "先写钩子：一句真实用户会在前 2 秒说的话，用引号写进提示词，模型就会把它说出来。",
        },
        {
          en: "Describe the person, the room and the phone: \"handheld selfie framing\", \"window light\", \"slight shake\". These words matter more than the person's looks.",
          zh: "写清人物、房间和手机拍法：“手持自拍构图”“窗边自然光”“轻微晃动”。这些词比人物外貌更重要。",
        },
        {
          en: "Generate three or four short clips with different hooks, keep the best take, and cut them together with your product shots.",
          zh: "用不同的钩子生成三四条短片，挑最好的一条，再和产品镜头剪在一起。",
        },
        {
          en: "Add captions in your editor; most UGC ads are watched without sound.",
          zh: "在剪辑软件里加字幕；大多数 UGC 广告是静音观看的。",
        },
      ],
    },
    tips: {
      heading: { en: "Keep it believable", zh: "让它看起来更真实" },
      items: [
        {
          en: "Short lines sound natural. One or two sentences per clip lip-sync better than a full script; split longer scripts across clips.",
          zh: "台词越短越自然。每条一两句话，口型更容易对上；长脚本拆成几条分别生成。",
        },
        {
          en: "Avoid studio words like \"cinematic\" or \"8K\". They push the model towards a polished commercial look, which is the opposite of UGC.",
          zh: "不要写“电影感”“8K”这类词，它们会让画面变成精致的广告片，正好和 UGC 相反。",
        },
        {
          en: "Do not imitate a real creator or celebrity. Describe a type of person instead, and label AI-generated people where the ad platform requires it.",
          zh: "不要模仿真实的博主或明星，改为描述一类人；按投放平台要求标注 AI 生成的人物。",
        },
        {
          en: "To show your real product, add a product photo as a reference on Seedance 2.5, or cut in product shots made on the product-ads page.",
          zh: "要出现你的真实产品，可以在 Seedance 2.5 里加产品图作为参考，或者剪入用产品广告页做的产品镜头。",
        },
      ],
    },
    models: [
      {
        slug: "veo-3-1",
        why: {
          en: "Speech, room sound and picture in one 8-second clip; the most natural talking delivery.",
          zh: "一条 8 秒视频里同时生成台词、环境声和画面，说话最自然。",
        },
      },
      {
        slug: "seedance-2-5",
        why: {
          en: "Synced sound up to 1080p and longer clips; accepts product photos as references.",
          zh: "带同步声音，最高 1080p，时长更长，并能把产品图作为参考。",
        },
      },
      {
        slug: "seedance-2-5-flash",
        why: {
          en: "Cheaper 720p drafts with sound, for testing many hooks before the final render.",
          zh: "更便宜的 720p 带声草稿，适合先批量测试不同钩子。",
        },
      },
    ],
    compare: ["seedance-2-5-vs-veo-3-1", "veo-3-1-vs-wan-3-0"],
    faqs: [
      {
        q: { en: "What is an AI UGC video?", zh: "什么是 AI UGC 视频？" },
        a: {
          en: "A short ad made to look like user-generated content, a customer filming themselves on a phone, but generated by an AI video model instead of hiring a creator.",
          zh: "一种看起来像用户自己拍摄的短视频广告，比如顾客用手机自拍介绍产品，但它是由 AI 视频模型生成的，不需要请博主拍摄。",
        },
      },
      {
        q: { en: "Can the person in the video speak my script?", zh: "视频里的人能说我写的台词吗？" },
        a: {
          en: "Yes. Put the line in quotes in the prompt and use Veo 3.1 or Seedance 2.5 with sound on. Keep it to one or two sentences per clip for the best lip sync, and check a short draft before a long run.",
          zh: "可以。把台词用引号写进提示词，选择 Veo 3.1 或 Seedance 2.5 并打开声音。每条一两句话口型最稳，长片之前先出一条短草稿检查。",
        },
      },
      {
        q: { en: "Do I have to disclose that the creator is AI?", zh: "需要说明视频里的人是 AI 吗？" },
        a: {
          en: "Rules differ by platform and country. Many ad platforms ask you to label realistic AI-generated people; check the policy of the platform you advertise on.",
          zh: "不同平台和国家的规定不一样。很多广告平台要求标注逼真的 AI 生成人物，投放前请查看对应平台的政策。",
        },
      },
      {
        q: { en: "Can I use one consistent AI creator across many ads?", zh: "能在多条广告里用同一个 AI 人物吗？" },
        a: {
          en: "Generate a portrait you like with an image model, then use it as the start frame or reference for each clip. Reference-based models keep the face steadier than text alone.",
          zh: "先用图片模型生成一张满意的人物肖像，再把它作为每条视频的首帧或参考图。用参考图的模型比只用文字更能保持同一张脸。",
        },
      },
    ],
  },
  {
    slug: "anime-video",
    keyword: "ai anime generator",
    title: {
      en: "AI Anime Video Generator: Animate Anime Art",
      zh: "AI 动漫视频生成：让动漫插画动起来",
    },
    description: {
      en: "Generate anime-style video from a prompt or bring an anime illustration to life: hair and cloth motion, camera moves and loops on Kling 4.0 or Wan 3.0.",
      zh: "用提示词生成动漫风格视频，或让一张动漫插画动起来：发丝和衣摆飘动、镜头运动、循环动画，可用 Kling 4.0 或 Wan 3.0。",
    },
    h1: { en: "AI anime video generator", zh: "AI 动漫视频生成" },
    answer: {
      en: "There are two ways to make anime video here. Text to video: describe the scene and start the prompt with \"Anime style\" plus a shading cue such as cel shading. Image to video: upload an anime illustration (your own or one you made with an image model) as the start frame and describe only the motion. The second keeps the art style far more consistent, because the model animates your drawing instead of inventing a new one.",
      zh: "这里有两种做法。文生视频：描述场景，提示词开头写上“Anime style”并加上赛璐璐上色之类的画风词。图生视频：把一张动漫插画（你自己画的，或用图片模型生成的）上传为首帧，只描述动作。第二种画风稳定得多，因为模型是在让你的画动起来，而不是重新画一张。",
    },
    sample: null,
    prompts: [
      {
        title: { en: "Rooftop at sunset", zh: "黄昏天台" },
        prompt:
          "Anime style: a schoolgirl stands on a rooftop at sunset, wind lifts her hair and scarf, cherry blossom petals drift past, camera slowly orbits, clean cel shading, soft painted sky.",
        kind: "video",
        modelId: WAN3,
        aspect: "16:9",
        audio: true,
      },
      {
        title: { en: "Bamboo forest sword dash", zh: "竹林拔刀冲刺" },
        prompt:
          "Anime action scene: a swordsman dashes through a bamboo forest, speed lines, leaves slicing in the air, dynamic tracking shot, dramatic contrast, cel-shaded.",
        kind: "video",
        modelId: KLING,
        aspect: "16:9",
      },
      {
        title: { en: "Rainy window, lo-fi mood", zh: "雨天窗边 Lo-fi" },
        prompt:
          "Cozy anime slice-of-life: a cat sleeps by a rainy window in a small apartment, steam rising from a cup of tea, gentle push-in, lo-fi mood, soft rain sound.",
        kind: "video",
        modelId: WAN3,
        aspect: "9:16",
        audio: true,
      },
      {
        title: { en: "Animate your illustration", zh: "让你的插画动起来" },
        prompt:
          "Animate the uploaded anime illustration: subtle breathing, blinking, hair swaying in the breeze, background clouds drifting, keep the original line art and colors, loopable.",
        kind: "video",
        modelId: KLING,
        aspect: "9:16",
        note: { en: "Upload your illustration as the reference first.", zh: "先把你的插画上传为参考图。" },
      },
    ],
    steps: {
      heading: { en: "Animate anime art in four steps", zh: "四步做出动漫视频" },
      items: [
        {
          en: "Start from a still: draw one, or generate a key visual with an image model such as Midjourney V8.1 or Nano Banana, so you approve the look before paying for video.",
          zh: "先有一张静帧：自己画，或者用 Midjourney V8.1、Nano Banana 这类图片模型生成主视觉，先确定画风再花积分做视频。",
        },
        {
          en: "Open a prompt below and upload the still as the start frame or reference.",
          zh: "打开下面任意一条提示词，把静帧上传为首帧或参考图。",
        },
        {
          en: "Describe motion in small, physical terms: hair sways, petals drift, the camera orbits. Anime reads best with one main movement per shot.",
          zh: "用小而具体的动作来描述：发丝飘动、花瓣飘落、镜头环绕。动漫画面每个镜头只放一个主要动作效果最好。",
        },
        {
          en: "Chain shots by using the last frame of one clip as the start frame of the next, then cut them together with music.",
          zh: "用上一条视频的最后一帧作为下一条的首帧，把镜头接起来，再配上音乐剪成一段。",
        },
      ],
    },
    tips: {
      heading: { en: "Getting a clean anime look", zh: "让动漫感更干净" },
      items: [
        {
          en: "Name the technique, not a studio or an artist: \"cel shading\", \"painted background\", \"limited animation\", \"speed lines\". Style words describe the look without copying anyone's work.",
          zh: "写技法，不写工作室或画师的名字：“赛璐璐上色”“手绘背景”“有限动画”“速度线”。这些词能描述画风，又不会抄袭任何人的作品。",
        },
        {
          en: "Faces drift most during fast motion. Keep close-ups calm and save fast action for wide shots.",
          zh: "快速运动时脸最容易变形。特写镜头保持平稳，快速动作放在远景里。",
        },
        {
          en: "For loops, ask for \"loopable\" and keep the camera still; the first and last frames then match more easily.",
          zh: "做循环动画时写上“loopable”，并让镜头保持不动，首尾帧更容易接上。",
        },
        {
          en: "Use original characters. Well-known anime characters belong to their rights holders, and platforms may remove them.",
          zh: "使用原创角色。知名动漫角色归版权方所有，发布后可能被平台下架。",
        },
      ],
    },
    models: [
      {
        slug: "kling-4-0",
        why: {
          en: "Animates your illustration from references and holds the line art steady.",
          zh: "根据参考图让插画动起来，线稿和配色保持稳定。",
        },
      },
      {
        slug: "wan-3-0",
        why: {
          en: "Text or start frame to video with sound, at a low credit cost for trying many shots.",
          zh: "文字或首帧生成带声音的视频，积分低，适合多试几个镜头。",
        },
      },
      {
        slug: "midjourney-v8-1",
        why: {
          en: "Makes the anime key visual first, four images per run, before you animate it.",
          zh: "先生成动漫主视觉，每次出 4 张，再拿去做视频。",
        },
      },
    ],
    compare: ["kling-4-0-vs-wan-3-0", "seedance-2-5-vs-wan-3-0"],
    faqs: [
      {
        q: { en: "Can AI turn my anime drawing into a video?", zh: "AI 能把我画的动漫图变成视频吗？" },
        a: {
          en: "Yes. Upload the drawing as the start frame or reference and describe the motion. The model keeps your composition and colours and adds movement such as blinking, hair and cloth motion, or a camera move.",
          zh: "可以。把画上传为首帧或参考图，再描述动作。模型会保留你的构图和配色，加上眨眼、头发和衣服的摆动或镜头运动。",
        },
      },
      {
        q: { en: "Which model is best for anime style?", zh: "哪个模型最适合动漫风格？" },
        a: {
          en: "For animating existing art, Kling 4.0 holds the drawing most faithfully. For quick text-to-video ideas with sound, Wan 3.0 is cheaper. Generate a short test on both with the same prompt to see which suits your style.",
          zh: "让已有的画动起来，Kling 4.0 最忠于原画；想用文字快速试想法并带声音，Wan 3.0 更省积分。用同一条提示词在两个模型上各出一条短片，就能看出哪个更适合你的画风。",
        },
      },
      {
        q: { en: "Can I make anime videos with famous characters?", zh: "能用知名动漫角色做视频吗？" },
        a: {
          en: "Please don't. Characters from published anime belong to their rights holders. Design an original character with an image model and keep it consistent with reference images.",
          zh: "请不要这样做。已发表动漫里的角色归版权方所有。可以用图片模型设计原创角色，再用参考图保持角色一致。",
        },
      },
      {
        q: { en: "How long can an anime clip be?", zh: "动漫视频最长能做多长？" },
        a: {
          en: "Each model has its own range, shown in the studio's duration picker. For longer scenes, chain several clips by using the last frame of one as the start of the next.",
          zh: "每个模型的时长范围不同，以工作台里的时长选项为准。更长的场景可以把多条视频首尾相接：用上一条的最后一帧作为下一条的开头。",
        },
      },
    ],
  },
  {
    slug: "ai-avatar-video",
    keyword: "ai avatar video generator",
    title: {
      en: "AI Avatar Video Generator: Talking Presenters",
      zh: "AI 数字人视频生成：会说话的口播主持人",
    },
    description: {
      en: "Create talking avatar videos: a presenter, cartoon host or news-style anchor that speaks your line with synced voice, made with Veo 3.1 or Seedance 2.5.",
      zh: "生成会说话的数字人视频：主持人、卡通形象或新闻主播风格的人物用同步人声说出你写的台词，可用 Veo 3.1 或 Seedance 2.5。",
    },
    h1: { en: "AI avatar video generator", zh: "AI 数字人视频生成" },
    answer: {
      en: "An avatar video here is a short clip of a presenter speaking a line you write. Describe who is speaking and where, put the exact words in quotes, and generate with sound on. Veo 3.1 and Seedance 2.5 create the voice and the mouth movement together. To use the same face in every video, start from a portrait image (made with an image model or a photo you have the rights to) with Grok Imagine 1.5, which animates a start image with synced sound. Clips are short, so a longer script is made from several clips.",
      zh: "这里的数字人视频，是一段人物说出你所写台词的短片。描述谁在说、在哪里说，用引号写出原话，打开声音生成。Veo 3.1 和 Seedance 2.5 会同时生成声音和口型。想让每条视频都是同一张脸，可以从一张人像图（用图片模型生成，或你拥有使用权的照片）开始，用 Grok Imagine 1.5 让首帧图片带着同步声音动起来。每条视频都较短，长脚本需要分成几条来做。",
    },
    sample: null,
    prompts: [
      {
        title: { en: "Studio presenter tip", zh: "演播室主持人小贴士" },
        prompt:
          'A friendly presenter in a bright studio looks into the camera and says: "Here are three tips to save time every morning." Medium shot, natural gestures, clean background.',
        kind: "video",
        modelId: VEO,
        aspect: "16:9",
        audio: true,
      },
      {
        title: { en: "Cartoon host feature intro", zh: "卡通主持人介绍新功能" },
        prompt:
          'A 3D stylized cartoon avatar waves and says with an upbeat voice: "Big news! You can now share your projects in one tap." Colorful flat background, 9:16.',
        kind: "video",
        modelId: SEEDANCE,
        aspect: "9:16",
        audio: true,
      },
      {
        title: { en: "News-desk product update", zh: "新闻主播式产品更新" },
        prompt:
          'A news-anchor style avatar at a desk delivers a short update in a calm, professional tone: "This week we added faster exports and a new dark mode." Subtle camera push-in.',
        kind: "video",
        modelId: VEO,
        aspect: "16:9",
        audio: true,
      },
    ],
    steps: {
      heading: { en: "Make a talking avatar clip", zh: "做一条会说话的数字人短片" },
      items: [
        {
          en: "Write the line first and read it aloud. If it takes longer than about eight seconds, split it into two clips.",
          zh: "先写台词并大声读一遍；超过 8 秒左右就拆成两条。",
        },
        {
          en: "Describe the speaker by role and setting (\"a presenter in a bright studio\", \"a cartoon host on a flat background\"), not by a real person's name.",
          zh: "用角色和场景来描述说话的人（“明亮演播室里的主持人”“纯色背景前的卡通主持人”），不要用真实人物的名字。",
        },
        {
          en: "Open a prompt below, keep sound on, and generate a short draft to check the voice and lip sync before longer runs.",
          zh: "打开下面任意一条提示词，保持声音开启，先出一条短草稿检查声音和口型，再做更长的内容。",
        },
        {
          en: "For a recurring host, keep one portrait image and use it as the start frame every time; for a separate voiceover, make the audio with Eleven v3 and lay it over a silent clip.",
          zh: "需要固定主持人时，保留一张人像图，每次都作为首帧；如果想单独配音，可以用 Eleven v3 生成音频，再配到无声视频上。",
        },
      ],
    },
    tips: {
      heading: { en: "Tips for clear, natural delivery", zh: "让口播更清楚自然" },
      items: [
        {
          en: "Medium shots lip-sync better than extreme close-ups, and a steady camera keeps the face stable.",
          zh: "中景比大特写口型更准，镜头稳定时脸也更稳定。",
        },
        {
          en: "Say how the line is delivered: \"calm, professional tone\", \"upbeat\", \"whispers\". Tone words change the voice as much as the face.",
          zh: "写清说话的语气：“冷静专业”“轻快”“小声说”。语气词对声音和表情的影响一样大。",
        },
        {
          en: "Numbers, brand names and unusual words are the most likely to be mispronounced; spell them the way they sound.",
          zh: "数字、品牌名和生僻词最容易读错，可以按读音来拼写。",
        },
        {
          en: "Use only faces you have the rights to. Do not make videos of real people saying things they did not say.",
          zh: "只使用你有权使用的人像。不要制作真实人物说出他们没说过的话的视频。",
        },
      ],
    },
    models: [
      {
        slug: "veo-3-1",
        why: {
          en: "Voice, lip movement and room sound generated together; the most natural speaking presenter.",
          zh: "人声、口型和环境声一起生成，说话最自然。",
        },
      },
      {
        slug: "seedance-2-5",
        why: {
          en: "Synced sound up to 1080p, and handles stylized and cartoon hosts well.",
          zh: "带同步声音，最高 1080p，卡通和风格化的主持人也能做好。",
        },
      },
      {
        slug: "grok-imagine-1-5",
        why: {
          en: "Animates one portrait as the start image with synced sound, for a host that looks the same every time.",
          zh: "以一张人像为首帧生成带同步声音的视频，适合每次都长一样的固定主持人。",
        },
      },
      {
        slug: "eleven-v3",
        why: {
          en: "Expressive voiceover on its own, when you want to control the read separately.",
          zh: "单独生成富有表现力的配音，适合想单独把控语气的时候。",
        },
      },
    ],
    compare: ["seedance-2-5-vs-veo-3-1", "grok-imagine-vs-veo-3-1"],
    faqs: [
      {
        q: { en: "Is this the same as a dedicated avatar platform?", zh: "这和常见的数字人平台一样吗？" },
        a: {
          en: "Not quite. Avatar platforms record a fixed presenter and read long scripts. Here each clip is generated from a prompt, so you get more freedom of setting and style but short clips; longer scripts are made from several clips.",
          zh: "不完全一样。专门的数字人平台用固定的形象朗读长脚本；这里每条视频都由提示词生成，场景和风格更自由，但每条较短，长脚本需要分几条来做。",
        },
      },
      {
        q: { en: "Can the avatar speak languages other than English?", zh: "数字人能说英语以外的语言吗？" },
        a: {
          en: "Write the line in the language you want inside the quotes. English is the most reliable; check a short draft for other languages. For full control, generate the voice with Eleven v3 or Gemini TTS and add it in editing.",
          zh: "在引号里直接写目标语言的台词即可。英语最稳定，其他语言建议先出短草稿检查。想完全把控，可以用 Eleven v3 或 Gemini TTS 生成配音，再在后期配上。",
        },
      },
      {
        q: { en: "Can I make an avatar of myself?", zh: "能用我自己做数字人吗？" },
        a: {
          en: "You can use your own photo as the start image on Grok Imagine 1.5. Use only photos of yourself or of people who have agreed, and follow the content rules in the studio.",
          zh: "可以在 Grok Imagine 1.5 里把你自己的照片作为首帧。只使用你本人或已同意的人的照片，并遵守工作台的内容规则。",
        },
      },
      {
        q: { en: "How do I keep the lip sync accurate?", zh: "怎么让口型更准？" },
        a: {
          en: "Keep each line short, use a medium shot with a steady camera, and avoid fast head movement. Always generate a short test before a long batch.",
          zh: "每段台词短一些，用中景和稳定的镜头，避免快速转头。批量生成之前先出一条短片测试。",
        },
      },
    ],
  },
  {
    slug: "ai-influencer",
    keyword: "ai influencer generator",
    title: {
      en: "AI Influencer & Avatar Video Generator",
      zh: "AI 网红 / 虚拟人视频生成器",
    },
    description: {
      en: "Make AI influencer videos with a consistent character from reference images on Kling 4.0, Vidu Q4 or MiniMax H3. No real-person likeness without consent.",
      zh: "用参考图在 Kling 4.0、Vidu Q4 或 MiniMax H3 上生成形象稳定的 AI 网红短视频。未经同意请勿使用真人肖像。",
    },
    h1: { en: "AI influencer and avatar video generator", zh: "AI 网红与虚拟人视频生成" },
    answer: {
      en: "An AI influencer video here is a short clip of an original character you design — not a celebrity lookalike. Build the face and outfit once with an image model or your own art, keep those stills as references, then animate on Kling 4.0 (up to ten references), Vidu Q4 (image / up to 12 references) or MiniMax H3 (up to nine). For talking clips with synced sound, start the same portrait on Grok Imagine 1.5, Veo 3.1 or Seedance 2.5. Google sign-up gives 30 credits for one short Gemini Omni Flash 1.2 clip; longer or higher-tier models need a credit pack.",
      zh: "这里的 AI 网红视频，是你原创角色的短片，不是名人仿脸。先用图片模型或自有画稿定好人脸和服装，把静图当作参考，再用 Kling 4.0（最多 10 张参考图）、Vidu Q4（图生 / 最多 12 张参考）或 MiniMax H3（最多 9 张）做动态。需要口播和同步声音时，用同一张人像走 Grok Imagine 1.5、Veo 3.1 或 Seedance 2.5。Google 注册送 30 积分，够一条 Gemini Omni Flash 1.2 短片；更长或更高配的模型需要积分包。",
    },
    sample: null,
    prompts: [
      {
        title: { en: "Café lifestyle reel", zh: "咖啡馆生活短视频" },
        prompt:
          "A young original virtual influencer with silver bob hair and a mustard coat sits by a sunny café window, smiles at the camera, lifts a ceramic cup and takes a sip. Soft natural light, shallow depth of field, gentle handheld, 9:16.",
        kind: "video",
        modelId: KLING,
        aspect: "9:16",
        note: {
          en: "Upload 2–4 reference images of the same character before generating.",
          zh: "生成前上传同一角色的 2–4 张参考图。",
        },
      },
      {
        title: { en: "Product unboxing reaction", zh: "开箱种草反应" },
        prompt:
          "The same original influencer character holds a matte skincare bottle toward the camera, turns it slowly to show the label, then nods approvingly. Clean desk, bright key light, medium shot, keep face and outfit consistent with the references.",
        kind: "video",
        modelId: "vidu-q4/image-to-video",
        aspect: "9:16",
        note: {
          en: "Vidu Q4 needs at least one image; add more references to lock the look.",
          zh: "Vidu Q4 至少需要一张图；多加参考图更能锁住外形。",
        },
      },
      {
        title: { en: "Talking avatar tip", zh: "虚拟人口播小贴士" },
        prompt:
          'The same original influencer looks into the camera in a bright loft and says: "Three habits that keep my mornings calm." Medium shot, natural gestures, synced speech, soft daylight.',
        kind: "video",
        modelId: "grok-imagine-1-5",
        aspect: "9:16",
        audio: true,
        note: {
          en: "Use one approved portrait as the start frame; change only the quoted line.",
          zh: "用一张你有权使用的人像作起始帧；只需改引号里的台词。",
        },
      },
      {
        title: { en: "City-walk B-roll", zh: "城市漫步空镜" },
        prompt:
          "The same original influencer walks along a rainy neon street at dusk, coat collar up, looking thoughtful. Tracking shot from the side, reflections on wet pavement, cinematic color, no dialogue.",
        kind: "video",
        modelId: "minimax-h3/text-to-video",
        aspect: "16:9",
        note: {
          en: "Attach references so MiniMax H3 keeps the same face across lifestyle B-roll.",
          zh: "附上参考图，让 MiniMax H3 在生活空镜里保持同一张脸。",
        },
      },
    ],
    steps: {
      heading: { en: "Build a consistent AI influencer", zh: "做出形象稳定的 AI 网红" },
      items: [
        {
          en: "Design an original character (or use art you own). Save front, three-quarter and full-body stills as your reference pack.",
          zh: "设计原创角色（或使用你拥有版权的画稿）。保存正面、四分之三侧和全身静图作为参考包。",
        },
        {
          en: "Open a prompt below on Kling 4.0, Vidu Q4 or MiniMax H3 and attach those references before you generate.",
          zh: "打开下面任意一条提示词，在 Kling 4.0、Vidu Q4 或 MiniMax H3 上先挂上参考图再生成。",
        },
        {
          en: "For talking posts, reuse the same portrait as a start frame on Grok Imagine 1.5, Veo 3.1 or Seedance 2.5 with sound on.",
          zh: "做口播时，用同一张人像作起始帧，在 Grok Imagine 1.5、Veo 3.1 或 Seedance 2.5 上打开声音生成。",
        },
        {
          en: "Never upload a real person's photo without consent, and do not recreate celebrities or public figures.",
          zh: "未经同意不要上传真人照片，也不要复刻明星或公众人物的长相。",
        },
      ],
    },
    tips: {
      heading: { en: "Honest limits", zh: "诚实说明限制" },
      items: [
        {
          en: "Reference models hold identity better than text alone, but tiny details (earrings, logos, freckles) can still drift between clips.",
          zh: "有参考图的模型比纯文字更能锁住身份，但耳环、Logo、雀斑这类细节仍可能在镜头间漂移。",
        },
        {
          en: "Clips are short. A longer influencer script is several clips edited together, not one endless take.",
          zh: "每条视频都较短。更长的口播脚本要拆成几条再剪，而不是一次生成很长。",
        },
        {
          en: "Free Google credits cover one cheap short clip; packs start at US$4.9 for Kling, Vidu, Hailuo and Grok Imagine runs.",
          zh: "Google 赠送积分只够一条便宜短片；Kling、Vidu、海螺和 Grok Imagine 需积分包，US$4.9 起。",
        },
        {
          en: "Do not generate real-person likenesses without consent. That includes deepfake-style celebrity or private-individual videos.",
          zh: "未经同意不要生成真人肖像，包括名人换脸或私人深伪类视频。",
        },
      ],
    },
    models: [
      {
        slug: "kling-4-0",
        why: {
          en: "Up to ten reference images; strongest everyday option for keeping one influencer look across lifestyle shots.",
          zh: "最多 10 张参考图，日常做同一网红外形的生活镜头最稳。",
        },
      },
      {
        slug: "vidu-q4",
        why: {
          en: "Image and multi-reference video up to high resolutions, built for holding a subject from stills.",
          zh: "图生与多参考视频，支持高分辨率，适合从静图锁住主体。",
        },
      },
      {
        slug: "minimax-h3",
        why: {
          en: "Hailuo AI (MiniMax H3) accepts multiple references and goes up to 2K for sharper hero frames.",
          zh: "海螺 Hailuo AI（MiniMax H3）支持多参考，最高 2K，适合更锐利的主镜头。",
        },
      },
      {
        slug: "grok-imagine-1-5",
        why: {
          en: "Animates one portrait with synced sound for talking avatar / influencer lines.",
          zh: "用一张人像生成带同步声音的口播 / 网红台词短片。",
        },
      },
    ],
    compare: ["seedance-2-5-vs-kling-4-0", "veo-3-1-vs-kling-4-0"],
    faqs: [
      {
        q: { en: "Which aivd models support reference images for a consistent character?", zh: "哪些模型支持参考图来保持角色一致？" },
        a: {
          en: "Kling 4.0 (up to ten references), Vidu Q4 (image / up to 12 references), MiniMax H3 / Hailuo AI (up to nine), and MAGI-2 (up to ten). Grok Imagine 1.5 uses one start image. Pure text models drift more between clips.",
          zh: "Kling 4.0（最多 10 张）、Vidu Q4（图生 / 最多 12 张）、MiniMax H3 / 海螺（最多 9 张）、MAGI-2（最多 10 张）。Grok Imagine 1.5 使用一张起始图。纯文字模型更容易在镜头间漂移。",
        },
      },
      {
        q: { en: "Can I make videos of a real influencer or celebrity?", zh: "能做真人网红或明星的视频吗？" },
        a: {
          en: "No. Only use faces you created or that you have written consent to use. Do not recreate real people, celebrities or private individuals.",
          zh: "不可以。只使用你原创的形象，或你已获得书面同意的肖像。不要复刻真人、明星或私人。",
        },
      },
      {
        q: { en: "Is there a free AI influencer generator on aivd.ai?", zh: "aivd.ai 有免费的 AI 网红生成器吗？" },
        a: {
          en: "Google sign-up gives 30 credits for one short Gemini Omni Flash 1.2 clip (about 3s at the cheapest settings). Email sign-ups get fewer credits for images. Kling, Vidu, Hailuo and Grok Imagine clips usually need a credit pack from US$4.9.",
          zh: "用 Google 注册送 30 积分，够一条 Gemini Omni Flash 1.2 短片（约 3 秒最低配置）。邮箱注册积分更少，主要够试图片。Kling、Vidu、海螺和 Grok Imagine 通常需要 US$4.9 起的积分包。",
        },
      },
      {
        q: { en: "How is this different from the talking avatar page?", zh: "这和数字人口播页有什么不同？" },
        a: {
          en: "The avatar page focuses on a presenter reading a line with synced voice. This page focuses on a recurring visual identity across lifestyle, product and talking clips, using reference-image models.",
          zh: "数字人页侧重主持人念台词、口型同步；本页侧重用参考图模型，在生活、带货和口播镜头里保持同一个视觉形象。",
        },
      },
    ],
  },
  {
    slug: "christmas-video",
    keyword: "ai santa video",
    title: {
      en: "AI Santa & Christmas Video Generator",
      zh: "AI 圣诞老人视频与圣诞祝福视频生成",
    },
    description: {
      en: "Make a video message from Santa or a Christmas greeting clip: Santa says your line with synced voice, made with Veo 3.1 or Seedance 2.5. Credits shown first.",
      zh: "生成圣诞老人对你说话的祝福视频和圣诞贺卡短片：圣诞老人用同步人声说出你写的台词，可用 Veo 3.1 或 Seedance 2.5，生成前显示积分。",
    },
    h1: { en: "AI Santa and Christmas video generator", zh: "AI 圣诞老人与圣诞视频生成" },
    answer: {
      en: "A video from Santa here is a short clip of Santa Claus speaking a line you write, with voice and lip movement generated together. Put the child's first name and the message in quotes, keep it under about eight seconds, and generate with sound on in Veo 3.1 or Seedance 2.5. For cards and social posts, the same studio makes silent snowy scenes, a cozy fireplace or a product in a holiday setting. Each clip is short, so a longer message is made from two or three clips.",
      zh: "这里的「圣诞老人视频」是一段圣诞老人说出你所写台词的短片，声音和口型一起生成。把孩子的名字和祝福写在引号里，控制在 8 秒左右，打开声音，用 Veo 3.1 或 Seedance 2.5 生成。做贺卡或社媒内容时，同一个生成器也能做雪景、壁炉旁的温馨画面，或把商品放进节日场景。每条视频都较短，长一些的祝福可以分两三条来做。",
    },
    sample: null,
    prompts: [
      {
        title: { en: "Personal message from Santa", zh: "圣诞老人的专属祝福" },
        prompt:
          'Santa Claus sits in a cozy armchair by a crackling fireplace in his North Pole workshop, looks warmly into the camera and says: "Merry Christmas, Emma! I heard you have been very kind this year." Medium shot, soft golden light, gentle snow outside the window.',
        kind: "video",
        modelId: VEO,
        aspect: "16:9",
        audio: true,
        note: { en: "Change the name and the line inside the quotes.", zh: "把引号里的名字和台词换成你自己的。" },
      },
      {
        title: { en: "Santa checks the nice list", zh: "圣诞老人查看好孩子名单" },
        prompt:
          'Close-up of Santa Claus holding a long paper scroll, he runs his finger down it, smiles and says with a jolly voice: "Ho ho ho, you are on the nice list!" Elves busy in the warm workshop behind him, vertical video.',
        kind: "video",
        modelId: SEEDANCE,
        aspect: "9:16",
        audio: true,
      },
      {
        title: { en: "Snowy village greeting card", zh: "雪中小镇圣诞贺卡" },
        prompt:
          "Slow aerial drift over a tiny snow-covered village at night, warm windows glowing, a lit Christmas tree in the town square, snowflakes falling, the words Merry Christmas appear softly in the sky, storybook style.",
        kind: "video",
        modelId: WAN3,
        aspect: "16:9",
      },
      {
        title: { en: "Product in a holiday scene", zh: "商品放进节日场景" },
        prompt:
          "The product from the reference image sits under a decorated Christmas tree among wrapped gifts, fairy lights twinkle and snow falls past the window, slow push-in, warm festive commercial look, 5s.",
        kind: "video",
        modelId: KLING,
        aspect: "9:16",
        note: { en: "Upload your product photo as the reference first.", zh: "先把产品图上传为参考图。" },
      },
    ],
    steps: {
      heading: { en: "Make a video message from Santa", zh: "做一条圣诞老人祝福视频" },
      items: [
        {
          en: "Write the message first and read it aloud. Keep it to one or two short sentences; split anything longer into a second clip.",
          zh: "先写祝福语并读一遍，一两句话最合适；更长的内容拆成第二条。",
        },
        {
          en: "Open the first prompt below, change the name and the words in quotes, and keep sound on.",
          zh: "打开下面第一条提示词，替换引号里的名字和台词，保持声音开启。",
        },
        {
          en: "Generate a short draft to check the voice and the name's pronunciation, then make the final clip.",
          zh: "先出一条短草稿检查声音和名字的读音，再做正式版本。",
        },
        {
          en: "Download it and send it by message or email, or post it as a story; vertical 9:16 fits phones best.",
          zh: "下载后可以直接发消息、发邮件或发到动态；竖屏 9:16 最适合手机观看。",
        },
      ],
    },
    tips: {
      heading: { en: "Tips for a believable Santa", zh: "让圣诞老人更自然" },
      items: [
        {
          en: "Spell unusual names the way they sound (\"Zoey\" rather than \"Zoë\") so the voice says them correctly.",
          zh: "不常见的名字按读音来拼写，声音才会读对。",
        },
        {
          en: "Describe the tone: \"jolly\", \"warm and gentle\", \"whispers a secret\". Tone words change the voice as much as the face.",
          zh: "写清语气：“爽朗”“温和”“悄悄说一个秘密”。语气词对声音和表情的影响一样大。",
        },
        {
          en: "Medium shots with a steady camera give the cleanest lip sync; avoid fast head turns.",
          zh: "中景加稳定镜头口型最准，避免快速转头。",
        },
        {
          en: "Keep characters generic: Santa, elves, reindeer. Do not use characters from films or brands, or real people's faces without their consent.",
          zh: "使用通用形象：圣诞老人、小精灵、驯鹿。不要用电影或品牌里的角色，也不要未经同意使用真人的脸。",
        },
      ],
    },
    models: [
      {
        slug: "veo-3-1",
        why: {
          en: "Voice, lip movement and fireplace sound generated together; the most natural speaking Santa.",
          zh: "人声、口型和壁炉声一起生成，圣诞老人说话最自然。",
        },
      },
      {
        slug: "seedance-2-5",
        why: {
          en: "Synced sound up to 1080p, good for vertical clips to send on phones.",
          zh: "带同步声音，最高 1080p，适合发到手机上的竖屏短片。",
        },
      },
      {
        slug: "wan-3-0",
        why: {
          en: "Low-cost silent scenes for greeting cards and backgrounds.",
          zh: "成本低，适合做贺卡和背景用的无声画面。",
        },
      },
      {
        slug: "kling-4-0",
        why: {
          en: "Keeps your product true to the reference photo for holiday ads.",
          zh: "做节日广告时能较好地保持商品与参考图一致。",
        },
      },
    ],
    compare: ["seedance-2-5-vs-veo-3-1"],
    faqs: [
      {
        q: { en: "Can Santa say my child's name?", zh: "圣诞老人能叫出我孩子的名字吗？" },
        a: {
          en: "Yes. Write the name inside the quoted line. If it is unusual, spell it the way it sounds and check a short draft first.",
          zh: "可以。把名字写进引号里的台词即可。不常见的名字按读音拼写，先出一条短草稿确认。",
        },
      },
      {
        q: { en: "How long can a video from Santa be?", zh: "圣诞老人视频最长能多长？" },
        a: {
          en: "Each clip is a few seconds to about fifteen, depending on the model. For a longer message, make two or three clips and join them in any video editor.",
          zh: "每条从几秒到 15 秒左右，取决于模型。想要更长的祝福，可以做两三条，再用任意剪辑软件拼起来。",
        },
      },
      {
        q: { en: "Is there a free way to try it?", zh: "能免费试一下吗？" },
        a: {
          en: "New accounts get free credits. A Google sign-up covers one short, low-resolution clip, which is enough to check the idea before buying credits for the final version.",
          zh: "新账号有赠送积分。用 Google 注册送的积分够做一条较短、低清晰度的视频，可以先试效果，再买积分做正式版。",
        },
      },
      {
        q: { en: "Can I use these clips in a holiday ad?", zh: "这些视频能用在节日广告里吗？" },
        a: {
          en: "Yes, for your own products and promotions, as long as you do not use other brands' characters or real people without permission. Check the studio's content rules before publishing.",
          zh: "可以用于你自己的商品和促销，前提是不使用其他品牌的角色，也不未经允许使用真人形象。发布前请看一下工作台的内容规则。",
        },
      },
    ],
  },
];

export const USE_CASE_SLUGS: string[] = USE_CASE_PAGES.map((page) => page.slug);

export function findUseCase(slug: string): UseCasePage | undefined {
  return USE_CASE_PAGES.find((page) => page.slug === slug);
}

export function caseHref(slug: string): string {
  return `/use-cases/${slug}`;
}

export function pick(text: Bi, zh: boolean): string {
  return zh ? text.zh : text.en;
}
