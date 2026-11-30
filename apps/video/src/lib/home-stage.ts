// Content for the homepage "stage" blocks under the generator: the model
// spotlight with its scattered picture tiles, the launch row, and the two
// studio panels. Every picture here was generated for aivd; the links are the
// same studio routes the earlier homepage sections used.
import { NEW_USER_GIFT } from "@/config/pricing-user";
import { navModelHref } from "@/lib/nav-models";
import { CREATIVE_SKILLS } from "@/lib/creative-skills";
import type { Bi } from "@/lib/home-showcase";

const stage = (name: string) => `/home/stage/${name}.webp`;

/** A tilted picture tile around the spotlight copy. Position is in % of its side's box. */
export type SpotlightTile = { src: string; x: number; y: number; size: number; tilt: number };

/** Six tiles per side, arranged like a loose pile of prints. */
export const SPOTLIGHT_TILES: { left: SpotlightTile[]; right: SpotlightTile[] } = {
  left: [
    { src: stage("tile-01"), x: 2, y: 14, size: 32, tilt: -5 },
    { src: stage("tile-02"), x: 36, y: 0, size: 28, tilt: 4 },
    { src: stage("tile-03"), x: 72, y: 10, size: 24, tilt: 6 },
    { src: stage("tile-04"), x: 6, y: 60, size: 28, tilt: 3 },
    { src: stage("tile-05"), x: 37, y: 42, size: 36, tilt: -4 },
    { src: stage("tile-06"), x: 74, y: 64, size: 23, tilt: -6 },
  ],
  right: [
    { src: stage("tile-07"), x: 2, y: 12, size: 24, tilt: -6 },
    { src: stage("tile-08"), x: 38, y: 0, size: 28, tilt: 3 },
    { src: stage("tile-09"), x: 72, y: 14, size: 28, tilt: 5 },
    { src: stage("tile-10"), x: 0, y: 66, size: 22, tilt: 5 },
    { src: stage("tile-11"), x: 30, y: 44, size: 36, tilt: -4 },
    { src: stage("tile-12"), x: 70, y: 62, size: 28, tilt: 4 },
  ],
};

export const SPOTLIGHT = {
  kicker: { zh: "现已上线 aivd", en: "Now on aivd" },
  title: "GPT Image 2.6",
  body: { zh: "一句话，出一张能直接用的高清图", en: "One line in, a polished picture out" },
  cta: { zh: "立即体验", en: "Try now" },
  href: navModelHref("image", "gpt-image-2-6-sunburst"),
} as const;

/** Left poster of the launch row. */
export const LAUNCH_POSTER = {
  image: stage("poster-seedance"),
  kicker: { zh: "现已上线 aivd", en: "Now on aivd" },
  title: "SEEDANCE",
  version: "2.5",
  cta: { zh: "立即体验", en: "Try now" },
  href: navModelHref("video", "bytedance/seedance-2-5"),
} as const;

/** Right column of the launch row: quick ways into the studios. */
export const LAUNCH_ENTRIES: { title: Bi; image: string; href: string }[] = [
  { title: { zh: "导演分镜 Agent", en: "Director Agent" }, image: stage("entry-agent"), href: "/creative-space" },
  { title: { zh: "无限画布", en: "Infinite Canvas" }, image: stage("entry-canvas"), href: "/creative-space/canvas" },
  { title: { zh: "一键视频特效", en: "One-tap Effects" }, image: stage("entry-effects"), href: "/effects" },
  { title: { zh: "爆款模板", en: "Viral Templates" }, image: stage("entry-templates"), href: "/templates" },
];

/** Comic template stage. The title is the site's own wordmark, so it is not translated. */
export const TEMPLATE_STAGE = {
  art: stage("comic-splash"),
  title: ["AIVD", "REMIX"],
  body: { zh: "挑一个爆款画面，提示词和画幅自动填进生成器。", en: "Pick a hit; its prompt and shape drop into the generator." },
  cta: { zh: "浏览全部模板", en: "Explore all templates" },
} as const;

export type StudioCard = { title: Bi; body: Bi; image: string; href: string };
export type StudioPanel = {
  id: string;
  /** Campaign palette: "lilac" (studio) or "mono" (canvas). */
  tone: "lilac" | "mono";
  title: Bi;
  /** Campaign artwork with the panel's lettering. */
  art: string;
  cta: { label: Bi; href: string };
  cards: StudioCard[];
};

/** The engines panel: the six product tiles as picture cards. */
export const STUDIO_PANEL: StudioPanel = {
  id: "studio",
  tone: "lilac",
  title: { zh: "aivd studio：不止生成，开始创作", en: "aivd studio: more than generating, start creating" },
  art: stage("lead-studio"),
  cta: {
    label: { zh: `免费开始 · 送 ${NEW_USER_GIFT.credits} 积分`, en: `Start free · ${NEW_USER_GIFT.credits} credits` },
    href: "/pricing",
  },
  cards: [
    { title: { zh: "Seedance 2.5", en: "Seedance 2.5" }, body: { zh: "新一代视频模型，1080P 画面配同步声音。", en: "The new video model: 1080p picture with synced sound." }, image: stage("card-video"), href: navModelHref("video", "bytedance/seedance-2-5") },
    { title: { zh: "Kling 4.0", en: "Kling 4.0" }, body: { zh: "参考图生成，同一个角色每个镜头都一致。", en: "Reference-driven: the same character in every shot." }, image: stage("card-character"), href: navModelHref("video", "kling/v4-reference-to-video") },
    { title: { zh: "AGENT", en: "AGENT" }, body: { zh: "对话构思创意，自动拆好分镜和提示词。", en: "Chat through the idea; it plans shots and prompts." }, image: stage("card-agent"), href: "/creative-space" },
    { title: { zh: "Nano Banana Pro", en: "Nano Banana Pro" }, body: { zh: "出色的 4K 图像模型，细节和文字都清楚。", en: "A 4K image model with crisp detail and text." }, image: stage("card-image"), href: navModelHref("image", "nano-banana-pro") },
    { title: { zh: "Eleven v3", en: "Eleven v3" }, body: { zh: "富有表现力的 AI 配音，多种音色可选。", en: "Expressive AI voiceover in many voices." }, image: stage("card-voice"), href: navModelHref("audio", "elevenlabs-v3") },
    { title: { zh: "GPT Image 2.6", en: "GPT Image 2.6" }, body: { zh: "品质出众，局部编辑精准。", en: "Outstanding quality with precise edits." }, image: stage("card-edit"), href: navModelHref("image", "gpt-image-2-6-sunburst") },
  ],
};

const canvasBrief = (brief: string) => `/creative-space/canvas?prompt=${encodeURIComponent(brief)}`;

/** The canvas panel: agent briefs that open on the canvas, plus two starter boards. */
export function canvasPanel(zh: boolean): StudioPanel {
  const briefs = CREATIVE_SKILLS.slice(0, 4);
  const images = [stage("mono-story"), stage("mono-love"), stage("mono-adventure"), stage("mono-scifi")];
  return {
    id: "canvas",
    tone: "mono",
    title: { zh: "无限画布：一块画布，串联所有工作流", en: "Infinite canvas: one canvas, every workflow" },
    art: stage("lead-canvas"),
    cta: { label: { zh: "打开无限画布", en: "Open the canvas" }, href: "/creative-space/canvas" },
    cards: [
      ...briefs.map((skill, index) => ({
        title: skill.title,
        body: skill.description,
        image: images[index],
        href: canvasBrief(zh ? skill.brief.zh : skill.brief.en),
      })),
      { title: { zh: "角色设定板", en: "Character board" }, body: { zh: "同一角色多角度出图，保持一致。", en: "One character from every angle, kept consistent." }, image: stage("mono-character"), href: "/creative-space/canvas" },
      { title: { zh: "三幕短片模板", en: "Three-act short" }, body: { zh: "开场、冲突、结尾三段分镜。", en: "Opening, conflict and ending boards." }, image: stage("mono-threeact"), href: "/templates" },
    ],
  };
}

/** Names that run along the bottom of the template stage. */
export const TICKER_WORDS: Bi[] = [
  { zh: "雨夜街角", en: "RAINY STREET" },
  { zh: "星云绽放", en: "COSMIC BLOOM" },
  { zh: "机甲战士", en: "MECH WARRIOR" },
  { zh: "秋日同行", en: "AUTUMN WALK" },
  { zh: "风暴之海", en: "STORM SEA" },
  { zh: "古墓之光", en: "TOMB LIGHT" },
  { zh: "山顶的风", en: "SUMMIT WIND" },
  { zh: "星球撞击", en: "PLANET IMPACT" },
];
