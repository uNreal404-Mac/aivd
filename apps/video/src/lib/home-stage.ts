// Content for the homepage "stage" blocks under the generator: the model
// spotlight with its scattered picture tiles, the launch row, and the two
// studio panels. Every picture here was generated for aivd; the links are the
// same studio routes the earlier homepage sections used.
import { NEW_USER_GIFT } from "@/config/pricing-user";
import { navModelHref } from "@/lib/nav-models";
import { CREATIVE_SKILLS } from "@/lib/creative-skills";
import { MEDIA, type Bi } from "@/lib/home-showcase";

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

/** "精选推荐": three wide campaign cards in a scrolling row. */
export type FeaturedCard = { title: Bi; body: Bi; image: string; href: string };
export const FEATURED_CARDS: FeaturedCard[] = [
  {
    title: { zh: "aivd 短片展映：看看大家用 AI 拍了什么", en: "aivd Shorts: see what people are filming with AI" },
    body: { zh: "挑一部喜欢的，一键做同款", en: "Pick one you like and make your own" },
    image: stage("featured-shorts"),
    href: "/gallery",
  },
  {
    title: { zh: "Seedance 2.5 正式上线", en: "Seedance 2.5 is live" },
    body: { zh: "1080P 画面配同步声音，动作更稳更流畅", en: "1080p picture with synced sound and steadier motion" },
    image: stage("featured-seedance"),
    href: navModelHref("video", "bytedance/seedance-2-5"),
  },
  {
    title: { zh: "导演分镜 Agent", en: "Director Agent" },
    body: { zh: "说出你的想法，它帮你拆好分镜和提示词", en: "Describe the idea; it plans the shots and prompts" },
    image: stage("featured-agent"),
    href: "/creative-space",
  },
];

/** "aivd 放映厅": short-film key art; each one opens its look in the generator. */
export type FilmCard = { id: string; title: Bi; genre: Bi; image: string; prompt: Bi };
const film = (id: string, title: [string, string], genre: [string, string], prompt: [string, string]): FilmCard => ({
  id,
  title: { zh: title[0], en: title[1] },
  genre: { zh: genre[0], en: genre[1] },
  image: stage(`film-${id}`),
  prompt: { zh: prompt[0], en: prompt[1] },
});
export const FILM_CARDS: FilmCard[] = [
  film("rain-alley", ["雨巷", "Rain Alley"], ["水墨悬疑", "Ink noir"], ["黑白水墨风，雨夜江南小巷，撑油纸伞的女子缓缓走远，镜头慢推，雨丝清晰", "Black-and-white ink-wash noir: a woman with an oil-paper umbrella walks away down a rainy Jiangnan alley at night, slow push-in, crisp rain"]),
  film("paper-moon", ["纸月亮", "Paper Moon"], ["定格动画", "Stop motion"], ["纸艺定格动画，纸做的男孩划着纸船驶向剪纸月亮，层层纸浪起伏，暖光", "Paper-craft stop motion: a paper boy rows a paper boat toward a cut-paper moon over layered paper waves, warm light"]),
  film("last-train", ["末班车", "Last Train"], ["都市夜色", "City night"], ["写实电影感，深夜空荡的霓虹地铁站台，拖着行李箱的旅人等待末班车，青红色调", "Photoreal and cinematic: a traveller with a suitcase waits on an empty neon subway platform late at night, teal and red light"]),
  film("grandpa-robot", ["爷爷的机器人", "Grandpa's Robot"], ["温情动画", "Warm 3D"], ["温暖的 3D 动画风，夕阳下老人和一个生锈的小方块机器人坐在门廊上，机器人递给他一杯茶", "Warm stylised 3D: at sunset an old man and a small rusty boxy robot sit on a porch; the robot hands him a cup of tea"]),
  film("desert-signal", ["沙漠信号", "Desert Signal"], ["科幻", "Sci-fi"], ["科幻大片，宇航员跪在橙色沙丘中一根发光的奇异天线旁，天上两个月亮，广角缓慢环绕", "Sci-fi epic: an astronaut kneels beside a strange glowing antenna in orange dunes under two moons, slow wide orbit"]),
  film("whale-fall", ["鲸落", "Whale Fall"], ["深海奇观", "Deep sea"], ["空灵的深海，巨大的鲸鱼骨架在海底微微发光，小鱼环绕，潜水员的手电光束扫过", "Ethereal deep sea: a giant whale skeleton glows on the seabed, small fish circle, a diver's torch beam sweeps across"]),
  film("night-market", ["夜市", "Night Market"], ["赛博街头", "Cyber street"], ["赛博风雨夜小吃街，蒸汽升腾，灯笼和霓虹交错，手持跟拍穿过人群", "Cyberpunk street-food market on a rainy night, rising steam, lanterns and neon, handheld follow shot through the crowd"]),
  film("keeper", ["守灯人", "The Keeper"], ["油画质感", "Painterly"], ["油画质感，暴风雨中守灯人提着灯站在悬崖上，巨浪拍岸，镜头缓慢拉远", "Oil-painting look: a lighthouse keeper holds a lantern on a cliff in a storm as huge waves crash, slow pull-back"]),
];

/** Poster wall for the image model: graphic posters in a masonry grid. */
export type PosterCard = { id: string; ratio: string; prompt: Bi };
const poster = (id: string, ratio: string, prompt: [string, string]): PosterCard => ({ id, ratio, prompt: { zh: prompt[0], en: prompt[1] } });
export const POSTER_IMAGE = (id: string) => stage(`poster-${id}`);
export const POSTER_MODEL_HREF = navModelHref("image", "gpt-image-2-6-sunburst");
export const POSTER_CARDS: PosterCard[] = [
  poster("noodle", "2 / 3", ["潮牌新品海报：穿宽大钴蓝卫衣的少年吸面条，黄色贴纸星星，超大立体黄色标题，底部一行小字", "Streetwear drop poster: a teen in an oversized cobalt hoodie slurping noodles, yellow sticker stars, huge chunky 3D yellow headline and a small line underneath"]),
  poster("coffee", "2 / 3", ["极简咖啡品牌广告：暖米色背景上的玻璃手冲壶，硬朗的窗影，优雅衬线标题", "Minimal coffee ad: a glass pour-over on warm beige with hard window shadows and an elegant serif headline"]),
  poster("jazz", "2 / 3", ["孔版印刷风爵士音乐会海报：荧光粉蓝网点的萨克斯手剪影，高窄字体", "Risograph jazz poster: a saxophonist silhouette in fluorescent pink and blue halftone with tall condensed type"]),
  poster("runner", "1 / 1", ["跑鞋广告：浅紫背景上，一只马卡龙色跑鞋漂浮在柔软泡沫云上，圆润大标题", "Sneaker ad: a pastel running shoe floating above soft foam on lilac, big rounded headline"]),
  poster("koi", "2 / 3", ["日漫风运动海报：排球少女腾空扣球，速度线，红白配色，竖排标题", "Manga sports poster: a volleyball spiker mid-air with speed lines, red and white, vertical lettering"]),
  poster("luna", "2 / 3", ["奢华香水广告：黑色水面上的水晶香水瓶，弯月和银色雾气，细衬线字", "Luxury perfume ad: a crystal bottle on black water under a crescent moon, silver mist, thin serif type"]),
  poster("tea", "1 / 1", ["中式茶饮海报：宣纸上的红山茶与青瓷茶杯，书法标题和印章，大量留白", "Chinese tea poster: a red camellia and a celadon cup on rice paper, calligraphy title and a seal, lots of space"]),
  poster("summit", "2 / 3", ["复古旅行海报：扁平插画雪山，红色缆车，日出渐变，粗体复古字", "Retro travel poster: flat snowy peaks, a red cable car, sunrise gradient, bold retro type"]),
];

/** "核心创作引擎": the poster art behind the new-user credits banner. */
export const ENGINE_PROMO_ART = stage("engine-promo");

/** The Seedance wall: two vertical clips around a wide one (none repeat elsewhere on the page). */
export const SEEDANCE_WALL = {
  href: navModelHref("video", "bytedance/seedance-2-5"),
  media: [MEDIA.dragon, MEDIA.showcase3, MEDIA.dress] as const,
};

/** The infinite-canvas banner: two cards floating on the board. */
export const CANVAS_SPOT = {
  href: "/creative-space/canvas",
  frames: [stage("canvas-card-portrait"), stage("canvas-card-product")],
};

/** "不同场景，同一主角": one character in three scenes. */
export const CHARACTER_SPOT = {
  href: navModelHref("video", "kling/v4-reference-to-video"),
  frames: [stage("cast-1"), stage("cast-2"), stage("cast-3")],
};
