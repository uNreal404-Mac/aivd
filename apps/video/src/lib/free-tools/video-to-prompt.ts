import {
  ASPECT_OPTIONS,
  joinPromptParts,
  type AspectOption,
  type Choice,
  type PromptFaq,
} from "@/lib/free-tools/prompt-builder";

export const VIDEO_TO_PROMPT_PATH = "/video-to-prompt";


export type VideoPromptInput = {
  whatHappens: string;
  subject: string;
  environment: string;
  genreId: string;
  pacingId: string;
  cameraId: string;
  audioId: string;
  aspect: AspectOption;
  extras: string;
};

export const VIDEO_GENRES: Choice[] = [
  { id: "cinematic", label: { en: "Cinematic drama", zh: "电影剧情" }, prompt: "cinematic drama look, filmic contrast" },
  { id: "ugc", label: { en: "UGC / social", zh: "UGC 短视频" }, prompt: "authentic UGC social-video energy, natural imperfections" },
  { id: "ads", label: { en: "Product ad", zh: "产品广告" }, prompt: "polished product-ad storytelling, crisp commercial finish" },
  { id: "action", label: { en: "Action", zh: "动作" }, prompt: "high-energy action blocking, dynamic beats" },
  { id: "horror", label: { en: "Suspense / horror", zh: "悬疑恐怖" }, prompt: "suspenseful horror atmosphere, tense negative space" },
  { id: "fantasy", label: { en: "Fantasy / sci-fi", zh: "奇幻科幻" }, prompt: "fantasy sci-fi worldbuilding with vivid spectacle" },
];

export const VIDEO_PACING: Choice[] = [
  { id: "slow", label: { en: "Slow & lyrical", zh: "缓慢抒情" }, prompt: "slow lyrical pacing with lingering holds" },
  { id: "steady", label: { en: "Steady narrative", zh: "稳健叙事" }, prompt: "steady narrative pacing, clear beat changes" },
  { id: "fast", label: { en: "Fast cuts energy", zh: "快节奏" }, prompt: "fast-cut energy with snappy transitions" },
  { id: "one-take", label: { en: "One-take feel", zh: "一镜到底感" }, prompt: "continuous one-take feel without jump cuts" },
];

export const VIDEO_CAMERAS: Choice[] = [
  { id: "follow", label: { en: "Tracking follow", zh: "跟随跟拍" }, prompt: "smooth tracking shot following the subject" },
  { id: "push", label: { en: "Dramatic push-in", zh: "戏剧性推进" }, prompt: "dramatic push-in on the emotional beat" },
  { id: "whip", label: { en: "Whip pan", zh: "甩镜头" }, prompt: "whip-pan accents between beats" },
  { id: "pov", label: { en: "POV", zh: "主观视角" }, prompt: "subjective POV framing" },
  { id: "documentary", label: { en: "Documentary handycam", zh: "纪录片手持" }, prompt: "documentary handycam coverage" },
  { id: "drone", label: { en: "Aerial rise", zh: "航拍升起" }, prompt: "aerial drone rise over the scene" },
];

export const VIDEO_AUDIO: Choice[] = [
  { id: "ambient", label: { en: "Natural ambience", zh: "自然环境声" }, prompt: "natural ambient soundscape matching the location" },
  { id: "score", label: { en: "Emotional score", zh: "情绪配乐" }, prompt: "subtle emotional score under the action" },
  { id: "dialogue", label: { en: "Clear dialogue", zh: "清晰对白" }, prompt: "clear spoken dialogue with room tone" },
  { id: "sfx", label: { en: "Foley / SFX heavy", zh: "拟音特效" }, prompt: "rich foley and sound effects synced to motion" },
  { id: "silent", label: { en: "Picture only", zh: "仅画面" }, prompt: "picture-led, no prominent score" },
];

export const VIDEO_ASPECTS = ASPECT_OPTIONS;


export const DEFAULT_VIDEO_INPUT: VideoPromptInput = {
  whatHappens: "",
  subject: "",
  environment: "",
  genreId: "cinematic",
  pacingId: "steady",
  cameraId: "follow",
  audioId: "ambient",
  aspect: "9:16",
  extras: "",
};

function findChoice(list: Choice[], id: string): Choice {
  return list.find((item) => item.id === id) ?? list[0];
}

/** Reverse-engineer a video description into a generation-ready prompt. */
export function buildVideoToPrompt(input: VideoPromptInput, zh = false): string {
  const action = input.whatHappens.trim() || (zh ? "主体完成一个清晰的动作节拍" : "the subject completes one clear action beat");
  const subject = input.subject.trim();
  const environment = input.environment.trim();
  const genre = findChoice(VIDEO_GENRES, input.genreId);
  const pacing = findChoice(VIDEO_PACING, input.pacingId);
  const camera = findChoice(VIDEO_CAMERAS, input.cameraId);
  const audio = findChoice(VIDEO_AUDIO, input.audioId);
  const extras = input.extras.trim();

  return joinPromptParts([
    subject ? `${subject}${environment ? ` in ${environment}` : ""}.` : environment ? `Scene set in ${environment}.` : null,
    `${action}.`,
    `${genre.prompt}.`,
    `${camera.prompt}, ${pacing.prompt}.`,
    `${audio.prompt}.`,
    extras || null,
    "Single coherent shot, consistent character identity, no watermark, no burned-in captions.",
  ]);
}

export function videoToPromptFaqs(zh: boolean): PromptFaq[] {
  if (zh) {
    return [
      {
        q: "视频转提示词适合什么场景？",
        a: "当你看到一条喜欢的短视频、广告或电影镜头，想用 AI 复刻或改拍时：写下画面里发生了什么，再选类型、节奏、机位和声音，就能得到可生成的提示词。",
      },
      {
        q: "需要上传视频文件吗？要不要登录？",
        a: "不用上传，也不用登录。用文字描述节拍即可；免费工具在浏览器本地完成拼装，点按钮才会跳进工作室生成。",
      },
      {
        q: "竖屏和横屏怎么选？",
        a: "TikTok / Reels / Shorts 选 9:16；YouTube 与电影感选 16:9；封面或商品方图选 1:1。按钮会把画幅一并带进工作室。",
      },
      {
        q: "生成时会侵犯原视频版权吗？",
        a: "工具只根据你写的描述生成新提示词，不会复制原片。请避免要求复刻受保护的角色、商标或整段受版权保护的表演。",
      },
    ];
  }
  return [
    {
      q: "When should I use a video to prompt tool?",
      a: "When you see a short you like—an ad, film beat or TikTok—and want AI to recreate or restyle it. Describe what happens, pick genre, pacing, camera and audio, and get a generation-ready prompt.",
    },
    {
      q: "Do I need to upload the video or sign up?",
      a: "No upload and no sign-up. Describe the beats in text; the free tool builds the prompt in your browser. You only enter the studio when you click generate.",
    },
    {
      q: "Which aspect ratio should I pick?",
      a: "Use 9:16 for TikTok / Reels / Shorts, 16:9 for YouTube and cinematic landscape, and 1:1 for square covers. The generate button carries the aspect into the studio.",
    },
    {
      q: "Will this copy a copyrighted video?",
      a: "The tool only builds a new prompt from your description—it does not copy pixels. Avoid asking for protected characters, logos or full copyrighted performances.",
    },
  ];
}

export const VIDEO_TO_PROMPT_META = {
  title: {
    en: "Free Video to Prompt Generator for AI Clips",
    zh: "免费视频转提示词：把镜头写成 AI 视频提示词",
  },
  description: {
    en: "Reverse-engineer any clip into an AI video prompt. Free video to prompt tool—no sign-up—then generate a new take on Veo, Kling or Seedance.",
    zh: "把喜欢的镜头写成 AI 视频提示词。免费免登录的视频转提示词工具，再用 Veo、Kling 或 Seedance 生成新的一条。",
  },
  h1: {
    en: "Video to prompt generator",
    zh: "视频转提示词生成器",
  },
} as const;
