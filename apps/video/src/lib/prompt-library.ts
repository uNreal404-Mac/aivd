// The /prompts hub: a prompt library grouped by topic. Each prompt opens the
// image or video studio already filled in. Topics come from
// docs/use-case-keyword-research-2026-12-04.md (section 2).
import type { Bi } from "@/lib/home-showcase";
import type { StudioPrompt } from "@/lib/use-case-pages";

export type PromptTopic = {
  /** Anchor on the hub: /prompts#<id>. */
  id: string;
  title: Bi;
  intro: Bi;
  /** Model landing slugs this topic is written for. */
  models: string[];
  prompts: StudioPrompt[];
};

const NANO_PRO = "nano-banana-pro";
const NANO_21 = "nano-banana-2-1";
const VEO = "veo-3.1";
const SEEDANCE = "bytedance/seedance-2-5";
const KLING = "kling/v4-reference-to-video";

const UPLOAD_PHOTO: Bi = { en: "Upload your photo first.", zh: "先上传你的照片。" };
const UPLOAD_START: Bi = { en: "Upload your start image first.", zh: "先上传首帧图片。" };

export const PROMPT_TOPICS: PromptTopic[] = [
  {
    id: "ai-video-prompts",
    title: { en: "AI video prompts", zh: "AI 视频提示词" },
    intro: {
      en: "A strong video prompt names five things in order: subject, action, setting, camera move and light, then sound if the model has it. These starters follow that order, so you can swap one part at a time.",
      zh: "好的视频提示词按顺序写清五件事：主体、动作、场景、镜头运动和光线，模型支持声音时再加上声音。下面的提示词都按这个顺序写，方便你一次只换一个部分。",
    },
    models: ["veo-3-1", "seedance-2-5", "wan-3-0"],
    prompts: [
      {
        title: { en: "Slow push-in portrait", zh: "缓慢推近的人像" },
        prompt:
          "An old fisherman mends a net on a wooden pier at dawn, gulls calling, slow push-in from medium shot to close-up, soft golden backlight, gentle waves and wind.",
        kind: "video",
        modelId: VEO,
        aspect: "16:9",
        audio: true,
      },
      {
        title: { en: "Drone reveal", zh: "航拍揭示镜头" },
        prompt:
          "Aerial drone shot rising over a misty pine forest to reveal a lone cabin with smoke from the chimney, slow upward crane, cool morning light, quiet ambient wind.",
        kind: "video",
        modelId: SEEDANCE,
        aspect: "16:9",
        audio: true,
      },
      {
        title: { en: "Vertical street-food clip", zh: "竖屏街头小吃" },
        prompt:
          "Close-up of a street vendor flipping dumplings in a sizzling pan at a night market, steam rising, handheld camera, warm neon light, crowd chatter and sizzling sound, 9:16.",
        kind: "video",
        modelId: SEEDANCE,
        aspect: "9:16",
        audio: true,
      },
    ],
  },
  {
    id: "json-video-prompt",
    title: { en: "JSON video prompts", zh: "JSON 结构化视频提示词" },
    intro: {
      en: "A JSON prompt splits a shot into labelled fields. Models read it like any prompt, but it is easier to edit one field (the camera, say) without touching the rest, and to keep a series of shots consistent.",
      zh: "JSON 提示词把一个镜头拆成带标签的字段。模型读它和读普通提示词一样，但你可以只改其中一个字段（比如镜头）而不动其他部分，一组镜头也更容易保持一致。",
    },
    models: ["veo-3-1", "seedance-2-5"],
    prompts: [
      {
        title: { en: "Single shot in JSON", zh: "单镜头 JSON" },
        prompt:
          '{"subject": "a red vintage scooter parked on a cobblestone street", "action": "a woman in a yellow raincoat walks up and starts the engine", "setting": "narrow European alley after rain", "camera": "low-angle tracking shot, 35mm", "lighting": "overcast, wet reflections", "audio": "engine starting, distant church bells", "style": "cinematic, natural color"}',
        kind: "video",
        modelId: VEO,
        aspect: "16:9",
        audio: true,
      },
      {
        title: { en: "Product shot in JSON", zh: "产品镜头 JSON" },
        prompt:
          '{"subject": "a matte black wireless headphone", "action": "rotates slowly as light ripples across the surface", "setting": "dark studio with a soft gradient backdrop", "camera": "macro orbit, shallow depth of field", "lighting": "single moving rim light", "audio": "deep soft bass hum", "duration": "5s"}',
        kind: "video",
        modelId: SEEDANCE,
        aspect: "1:1",
        audio: true,
      },
      {
        title: { en: "Dialogue scene in JSON", zh: "对白场景 JSON" },
        prompt:
          '{"characters": "two coworkers at a coffee machine", "dialogue": "A: \\"Did you see the new release?\\" B: \\"I shipped it last night.\\"", "setting": "bright modern office kitchen", "camera": "static medium two-shot", "lighting": "soft daylight", "audio": "office ambience, coffee machine hiss"}',
        kind: "video",
        modelId: VEO,
        aspect: "16:9",
        audio: true,
      },
    ],
  },
  {
    id: "image-to-video",
    title: { en: "Image to video prompts", zh: "图生视频提示词" },
    intro: {
      en: "When you start from an image, the picture already sets the subject and style. The prompt should describe only what moves and how the camera behaves; repeating what is in the picture tends to make the model redraw it.",
      zh: "从图片开始时，画面已经决定了主体和风格。提示词只需要描述什么在动、镜头怎么动；重复描述画面内容，反而容易让模型重画一遍。",
    },
    models: ["kling-4-0", "seedance-2-5", "grok-imagine-1-5"],
    prompts: [
      {
        title: { en: "Bring a landscape to life", zh: "让风景照动起来" },
        prompt: "Clouds drift slowly across the sky, grass and trees sway in a light breeze, water ripples, camera holds still, keep the original colors.",
        kind: "video",
        modelId: SEEDANCE,
        audio: true,
        note: UPLOAD_START,
      },
      {
        title: { en: "Portrait micro-motion", zh: "人像微动态" },
        prompt: "The person blinks, breathes gently and gives a small smile, hair moves slightly in the wind, very slow push-in, natural and subtle.",
        kind: "video",
        modelId: KLING,
        note: UPLOAD_START,
      },
      {
        title: { en: "Parallax depth move", zh: "视差纵深运镜" },
        prompt: "Slow lateral dolly to the right creating parallax between foreground and background, light dust in the air, keep the subject sharp.",
        kind: "video",
        modelId: SEEDANCE,
        note: UPLOAD_START,
      },
    ],
  },
  {
    id: "1980s-photo",
    title: { en: "1980s photo prompts", zh: "1980 年代照片风格提示词" },
    intro: {
      en: "The 1980s look comes from film stock and flash, not from costumes alone: warm colour cast, soft grain, direct on-camera flash and slightly faded blacks. Upload a photo to restyle it, or generate a new scene from text.",
      zh: "80 年代的感觉来自胶片和闪光灯，而不只是服装：偏暖的色调、柔和的颗粒、机顶直闪和略微发灰的黑色。可以上传照片改成这种风格，也可以直接用文字生成新画面。",
    },
    models: ["nano-banana-2-1", "nano-banana-pro"],
    prompts: [
      {
        title: { en: "1980s yearbook portrait", zh: "80 年代毕业照" },
        prompt:
          "Restyle this photo as a 1980s school yearbook portrait: laser-blue backdrop, soft focus, big feathered hair, warm film colors, light grain, keep the person's face and identity.",
        kind: "image",
        modelId: NANO_21,
        aspect: "3:4",
        note: UPLOAD_PHOTO,
      },
      {
        title: { en: "Flash snapshot at a party", zh: "派对闪光灯快照" },
        prompt:
          "A candid 1980s house-party snapshot, direct on-camera flash, friends laughing on a patterned couch, wood-paneled walls, slightly faded film print with a date stamp in the corner.",
        kind: "image",
        modelId: NANO_PRO,
        aspect: "4:3",
      },
      {
        title: { en: "Mall photo booth", zh: "商场大头贴" },
        prompt:
          "Turn this photo into a 1980s shopping-mall photo-booth strip of four frames, different poses, neon pastel outfits, slight color bleed and grain, keep the faces recognizable.",
        kind: "image",
        modelId: NANO_21,
        aspect: "3:4",
        note: UPLOAD_PHOTO,
      },
    ],
  },
  {
    id: "character-sheet",
    title: { en: "Character sheet prompts", zh: "角色设定图提示词" },
    intro: {
      en: "A character sheet shows one character from several angles on one canvas. Make it once with an image model, then use it as the reference image for every video so the character keeps the same face and outfit across shots.",
      zh: "角色设定图把同一个角色的多个角度放在一张图上。先用图片模型做一次，然后在每条视频里都把它作为参考图，角色在不同镜头里就能保持同一张脸和同一套衣服。",
    },
    models: ["nano-banana-pro", "kling-4-0"],
    prompts: [
      {
        title: { en: "Turnaround sheet", zh: "三视图设定" },
        prompt:
          "Character turnaround sheet of an original young explorer with a green scarf and leather satchel: front, three-quarter, side and back views, neutral pose, plain light-grey background, consistent proportions, clean labels.",
        kind: "image",
        modelId: NANO_PRO,
        aspect: "16:9",
      },
      {
        title: { en: "Expression sheet", zh: "表情设定" },
        prompt:
          "Expression sheet for the same character: six head shots in a grid showing happy, angry, surprised, sad, thinking and laughing, identical hairstyle and outfit, flat lighting, white background.",
        kind: "image",
        modelId: NANO_PRO,
        aspect: "3:2",
      },
      {
        title: { en: "Sheet to video", zh: "用设定图生成视频" },
        prompt:
          "The character from the reference sheet walks through a busy market, turns to the camera and smiles, keep the face, scarf and satchel exactly as in the reference, steady tracking shot.",
        kind: "video",
        modelId: KLING,
        aspect: "16:9",
        note: { en: "Upload your character sheet as the reference first.", zh: "先把角色设定图上传为参考图。" },
      },
    ],
  },
  {
    id: "nano-banana",
    title: { en: "Nano Banana prompts", zh: "Nano Banana 提示词" },
    intro: {
      en: "Nano Banana models are best at edits that keep the original photo intact: change one thing, keep the rest. Say what to keep as clearly as what to change.",
      zh: "Nano Banana 系列最擅长在保留原图的基础上修改：只改一处，其余不动。提示词里写清要保留什么，和写清要改什么一样重要。",
    },
    models: ["nano-banana-pro", "nano-banana-2-1"],
    prompts: [
      {
        title: { en: "Swap the background", zh: "换背景" },
        prompt: "Replace the background with a sunny Mediterranean terrace, keep the person, their pose, clothing and lighting direction unchanged, match the shadows.",
        kind: "image",
        modelId: NANO_PRO,
        note: UPLOAD_PHOTO,
      },
      {
        title: { en: "Product on a new set", zh: "产品换场景" },
        prompt: "Place this product on a wet black slate surface with soft morning light and a few water droplets, keep the label text and colors exactly as in the photo.",
        kind: "image",
        modelId: NANO_PRO,
        aspect: "1:1",
        note: UPLOAD_PHOTO,
      },
      {
        title: { en: "Figurine on a desk", zh: "桌面手办" },
        prompt:
          "Turn the person in this photo into a 1/7 scale collectible figurine standing on a round clear base on a computer desk, the figure's packaging box with original artwork behind it, realistic product photo.",
        kind: "image",
        modelId: NANO_21,
        aspect: "3:4",
        note: UPLOAD_PHOTO,
      },
    ],
  },
];

export const PROMPT_COUNT = PROMPT_TOPICS.reduce((sum, topic) => sum + topic.prompts.length, 0);
