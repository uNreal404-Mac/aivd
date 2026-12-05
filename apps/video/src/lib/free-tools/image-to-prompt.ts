import {
  ASPECT_OPTIONS,
  joinPromptParts,
  type AspectOption,
  type Choice,
  type PromptFaq,
} from "@/lib/free-tools/prompt-builder";

export const IMAGE_TO_PROMPT_PATH = "/image-to-prompt";

export type ImagePromptInput = {
  subject: string;
  setting: string;
  styleId: string;
  cameraId: string;
  motionId: string;
  lightingId: string;
  aspect: AspectOption;
  extras: string;
};


export const IMAGE_STYLES: Choice[] = [
  { id: "cinematic", label: { en: "Cinematic", zh: "电影感" }, prompt: "cinematic still, film grain, shallow depth of field" },
  { id: "photoreal", label: { en: "Photoreal", zh: "写实摄影" }, prompt: "photorealistic, natural skin texture, high detail" },
  { id: "anime", label: { en: "Anime", zh: "动漫" }, prompt: "anime style, clean linework, vibrant color" },
  { id: "product", label: { en: "Product ad", zh: "产品广告" }, prompt: "commercial product photography, crisp edges, studio polish" },
  { id: "noir", label: { en: "Noir", zh: "黑色电影" }, prompt: "neo-noir mood, high contrast shadows, muted palette" },
  { id: "dreamy", label: { en: "Dreamy", zh: "梦幻" }, prompt: "soft dreamlike glow, pastel haze, gentle bloom" },
];

export const IMAGE_CAMERAS: Choice[] = [
  { id: "wide", label: { en: "Wide establishing", zh: "广角全景" }, prompt: "wide establishing shot" },
  { id: "medium", label: { en: "Medium shot", zh: "中景" }, prompt: "medium shot, eye-level framing" },
  { id: "close", label: { en: "Close-up", zh: "特写" }, prompt: "intimate close-up, sharp focus on the subject" },
  { id: "low", label: { en: "Low angle", zh: "仰拍" }, prompt: "low-angle heroic framing" },
  { id: "overhead", label: { en: "Overhead", zh: "俯拍" }, prompt: "top-down overhead composition" },
  { id: "macro", label: { en: "Macro detail", zh: "微距细节" }, prompt: "macro detail shot with creamy bokeh" },
];

export const IMAGE_MOTIONS: Choice[] = [
  { id: "slow-push", label: { en: "Slow push-in", zh: "缓慢推进" }, prompt: "slow cinematic push-in toward the subject" },
  { id: "orbit", label: { en: "Gentle orbit", zh: "轻环绕" }, prompt: "gentle orbital camera move around the subject" },
  { id: "parallax", label: { en: "Parallax drift", zh: "视差漂移" }, prompt: "subtle parallax drift with layered depth" },
  { id: "handheld", label: { en: "Handheld energy", zh: "手持动感" }, prompt: "light handheld energy, lived-in motion" },
  { id: "static", label: { en: "Locked static", zh: "固定机位" }, prompt: "locked-off static camera, stillness with living detail" },
  { id: "crane", label: { en: "Crane rise", zh: "升镜头" }, prompt: "smooth crane rise revealing the scene" },
];

export const IMAGE_LIGHTING: Choice[] = [
  { id: "golden", label: { en: "Golden hour", zh: "黄金时刻" }, prompt: "warm golden-hour backlight" },
  { id: "soft", label: { en: "Soft window", zh: "柔和窗光" }, prompt: "soft window light from camera left" },
  { id: "neon", label: { en: "Neon night", zh: "霓虹夜色" }, prompt: "neon night reflections, cyan and magenta rim light" },
  { id: "studio", label: { en: "Clean studio", zh: "影棚光" }, prompt: "clean three-point studio lighting" },
  { id: "overcast", label: { en: "Overcast soft", zh: "阴天柔光" }, prompt: "soft overcast daylight, even shadows" },
  { id: "candle", label: { en: "Warm practicals", zh: "暖色实景光" }, prompt: "warm practical lamps and candle glow" },
];

export const IMAGE_ASPECTS = ASPECT_OPTIONS;


export const DEFAULT_IMAGE_INPUT: ImagePromptInput = {
  subject: "",
  setting: "",
  styleId: "cinematic",
  cameraId: "medium",
  motionId: "slow-push",
  lightingId: "golden",
  aspect: "16:9",
  extras: "",
};

function findChoice(list: Choice[], id: string): Choice {
  return list.find((item) => item.id === id) ?? list[0];
}

/** Build a video-ready prompt from an image description and look controls. */
export function buildImageToPrompt(input: ImagePromptInput, zh = false): string {
  const subject = input.subject.trim() || (zh ? "画面中的主体" : "the main subject in the image");
  const setting = input.setting.trim();
  const style = findChoice(IMAGE_STYLES, input.styleId);
  const camera = findChoice(IMAGE_CAMERAS, input.cameraId);
  const motion = findChoice(IMAGE_MOTIONS, input.motionId);
  const lighting = findChoice(IMAGE_LIGHTING, input.lightingId);
  const extras = input.extras.trim();

  return joinPromptParts([
    `${subject}${setting ? `, set in ${setting}` : ""}.`,
    `${camera.prompt}, ${style.prompt}.`,
    `${lighting.prompt}.`,
    `${motion.prompt}.`,
    extras || null,
    "Keep identity, wardrobe and composition faithful to the reference look. No watermark, no text overlay.",
  ]);
}

export function imageToPromptFaqs(zh: boolean): PromptFaq[] {
  if (zh) {
    return [
      {
        q: "图片转提示词怎么用？需要登录吗？",
        a: "不用登录。描述图片里的主体与场景，再选风格、机位、运镜和光线，工具会立刻拼出一条可直接生成视频的英文提示词。点「立刻用这条生成视频」会打开工作室并预填提示词。",
      },
      {
        q: "为什么输出是英文提示词？",
        a: "Veo、Kling、Seedance 等模型对英文提示词更稳。你可以用中文填写主体和场景，生成结果仍是英文视频提示词，方便直接开生成。",
      },
      {
        q: "这和 Midjourney 的 image to prompt 有什么不同？",
        a: "这里专门面向 AI 视频：除了画面描述，还会写入运镜、光线和构图，方便一键转到 aivd.ai 视频工作室生成短片。",
      },
      {
        q: "生成视频要花积分吗？",
        a: "提示词工具本身免费。真正生成视频时按所选模型计积分；新账号有试用积分，失败会自动退回。",
      },
    ];
  }
  return [
    {
      q: "How does this image to prompt tool work? Do I need an account?",
      a: "No sign-up for the free tool. Describe the subject and setting, pick style, camera, motion and lighting, and you get a video-ready English prompt instantly. \"Generate this video now\" opens the studio with the prompt pre-filled.",
    },
    {
      q: "Why is the prompt in English?",
      a: "Models like Veo, Kling and Seedance follow English prompts most reliably. You can describe the image in any language in the form fields; the builder still outputs a clean English video prompt.",
    },
    {
      q: "Is this different from Midjourney image-to-prompt?",
      a: "Yes. This tool is tuned for AI video: it adds camera move, lighting and framing so you can send the result straight into aivd.ai's video studio.",
    },
    {
      q: "Does generating the video cost credits?",
      a: "The prompt builder is free. Rendering a clip spends credits for the model you pick. New accounts get starter credits, and failed runs are refunded automatically.",
    },
  ];
}

export const IMAGE_TO_PROMPT_META = {
  title: {
    en: "Free Image to Prompt Generator for AI Video",
    zh: "免费图片转提示词：一键生成 AI 视频提示词",
  },
  description: {
    en: "Turn any image description into a cinematic AI video prompt. Free image to prompt tool—no sign-up—then generate the clip on Veo, Kling or Seedance.",
    zh: "把图片内容转成电影级 AI 视频提示词。免费免登录的图片转提示词工具，再一键用 Veo、Kling 或 Seedance 生成短片。",
  },
  h1: {
    en: "Image to prompt generator",
    zh: "图片转提示词生成器",
  },
} as const;
