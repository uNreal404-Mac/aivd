// Palette, style and camera-move choices for canvas video nodes. A choice is
// stored on the node and turned into an English direction that is appended
// to the prompt when the request is built, so it works with every model.

import { VIDEO_PRESETS, type VideoPreset } from "@/lib/video-presets";

export interface VideoLookPalette {
  /** Preset id, or "custom" for a palette taken from the user's image. */
  id: string;
  name: string;
  colors: string[];
}

export interface VideoLook {
  palette?: VideoLookPalette;
  style?: string;
  camera?: string;
}

export type PalettePreset = { id: string; zh: string; en: string; colors: string[] };

export const PALETTE_PRESETS: PalettePreset[] = [
  { id: "teal-orange", zh: "青橙电影", en: "Teal & orange", colors: ["#0f3b4c", "#1f6f7a", "#e0a45a", "#f2c48d", "#2b1d14"] },
  { id: "golden-hour", zh: "黄金时刻", en: "Golden hour", colors: ["#3d2314", "#9c4a1a", "#e8872e", "#f6c35b", "#fbe7b5"] },
  { id: "neon-night", zh: "霓虹夜色", en: "Neon night", colors: ["#0b0820", "#2a0e5c", "#ff2e88", "#19d3ff", "#9b5cff"] },
  { id: "misty-forest", zh: "雾林", en: "Misty forest", colors: ["#1d2b24", "#3e5a48", "#7c9a84", "#c6d3c4", "#eef1ea"] },
  { id: "pastel-dream", zh: "粉彩梦境", en: "Pastel dream", colors: ["#f7d6e0", "#f2b5d4", "#b8e0d2", "#d6eadf", "#eac4d5"] },
  { id: "noir", zh: "黑白高反差", en: "High-contrast noir", colors: ["#0a0a0a", "#2e2e2e", "#6b6b6b", "#bdbdbd", "#f4f4f4"] },
  { id: "desert", zh: "沙漠暖调", en: "Desert warmth", colors: ["#5a3a22", "#a86b3c", "#d9a066", "#ecd2a8", "#7d9bb0"] },
  { id: "arctic", zh: "冰川冷调", en: "Arctic cool", colors: ["#0e2236", "#24507a", "#5b9bd5", "#b4d6ef", "#f1f7fc"] },
  { id: "vintage-film", zh: "复古胶片", en: "Vintage film", colors: ["#3b302a", "#7a5c45", "#b89b72", "#d8c9a7", "#5f7468"] },
  { id: "candy-pop", zh: "糖果撞色", en: "Candy pop", colors: ["#ff5d8f", "#ffd23f", "#3bceac", "#0ead69", "#540d6e"] },
  { id: "moody-wine", zh: "酒红暗调", en: "Moody wine", colors: ["#1a0b10", "#4a1426", "#8c2a3c", "#c96b6b", "#e9c3a3"] },
];

export type StylePreset = {
  id: string;
  zh: string;
  en: string;
  prompt: string;
  /** Placeholder cover: one of the site's own sample stills with a CSS filter. */
  image: string;
  filter?: string;
};

const S = (name: string) => `/home/samples/${name}.webp`;

export const STYLE_PRESETS: StylePreset[] = [
  { id: "cinematic", zh: "电影写实", en: "Cinematic realism", prompt: "cinematic live-action realism, anamorphic lens, shallow depth of field, film grain", image: S("rain-couple") },
  { id: "anime", zh: "日系动画", en: "Anime", prompt: "Japanese 2D anime style, clean line art, cel shading, vivid sky", image: S("dreaming"), filter: "saturate(1.6) contrast(1.1)" },
  { id: "3d-cartoon", zh: "3D 卡通", en: "3D cartoon", prompt: "stylized 3D animated feature look, soft global illumination, rounded shapes", image: S("boy-and-dog"), filter: "saturate(1.4) brightness(1.08)" },
  { id: "noir", zh: "黑白胶片", en: "Black & white film", prompt: "black and white film noir, hard key light, deep shadows, heavy grain", image: S("tomb-light"), filter: "grayscale(1) contrast(1.35)" },
  { id: "cyberpunk", zh: "赛博朋克", en: "Cyberpunk", prompt: "cyberpunk city aesthetic, neon signage, rain-soaked reflections, magenta and cyan light", image: S("mech-warrior"), filter: "hue-rotate(250deg) saturate(1.6)" },
  { id: "watercolor", zh: "水彩", en: "Watercolor", prompt: "hand-painted watercolor animation, soft bleeding edges, paper texture", image: S("mountain-valley"), filter: "saturate(.75) brightness(1.15) contrast(.9)" },
  { id: "vintage", zh: "复古 VHS", en: "Retro VHS", prompt: "1990s VHS home video look, chromatic aberration, scan lines, washed colors", image: S("autumn-walk"), filter: "sepia(.55) saturate(1.3) contrast(.9)" },
  { id: "documentary", zh: "纪录片", en: "Documentary", prompt: "observational documentary style, natural light, handheld realism", image: S("studio-room"), filter: "saturate(.85)" },
  { id: "fantasy", zh: "奇幻史诗", en: "Epic fantasy", prompt: "epic fantasy film look, volumetric god rays, painterly atmosphere", image: S("cosmic-bloom") },
  { id: "claymation", zh: "黏土定格", en: "Claymation", prompt: "stop-motion claymation, handmade clay textures, slightly jittery frame rate", image: S("dancer"), filter: "saturate(1.3) contrast(1.15) blur(.4px)" },
];

export type CameraMove = Pick<VideoPreset, "id" | "zh" | "en" | "prompt" | "image" | "motion">;

/** The studio's camera presets plus a few more moves for the canvas. */
export const CAMERA_MOVES: CameraMove[] = [
  { id: "front-follow", zh: "迎面跟拍", en: "Leading shot", prompt: "Camera moves backward in front of the subject, keeping them centered as they walk toward it.", image: S("dreaming"), motion: "pull" },
  { id: "truck-left", zh: "镜头左移", en: "Truck left", prompt: "Camera trucks smoothly to the left across the scene.", image: S("mountain-wind"), motion: "pan" },
  { id: "rush-in", zh: "急速推进", en: "Rapid push-in", prompt: "Camera rushes forward fast toward the subject, with a sense of speed.", image: S("planet-impact"), motion: "push" },
  { id: "fpv", zh: "FPV 穿越机", en: "FPV drone", prompt: "FPV drone shot flying fast and low through the scene, banking through gaps.", image: S("cosmic-bloom"), motion: "drift" },
  { id: "one-take", zh: "一镜到底", en: "One continuous take", prompt: "One continuous take with no cuts, the camera gliding from one area to the next.", image: S("red-carpet"), motion: "drift" },
  ...VIDEO_PRESETS.map(({ id, zh, en, prompt, image, motion }) => ({ id, zh, en, prompt, image, motion })),
];

export const findStyle = (id?: string) => (id ? STYLE_PRESETS.find((row) => row.id === id) : undefined);
export const findCamera = (id?: string) => (id ? CAMERA_MOVES.find((row) => row.id === id) : undefined);

const HEX = /^#[0-9a-f]{6}$/i;

/** Keeps only fields that a stored canvas may safely carry. */
export function sanitizeLook(raw: unknown): VideoLook | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const value = raw as Record<string, unknown>;
  const look: VideoLook = {};
  const palette = value.palette as Record<string, unknown> | undefined;
  if (palette && typeof palette === "object" && Array.isArray(palette.colors)) {
    const colors = palette.colors.filter((color): color is string => typeof color === "string" && HEX.test(color)).slice(0, 8);
    if (colors.length) {
      look.palette = {
        id: typeof palette.id === "string" ? palette.id.slice(0, 40) : "custom",
        name: typeof palette.name === "string" ? palette.name.slice(0, 40) : "",
        colors,
      };
    }
  }
  if (typeof value.style === "string" && findStyle(value.style)) look.style = value.style;
  if (typeof value.camera === "string" && findCamera(value.camera)) look.camera = value.camera;
  return look.palette || look.style || look.camera ? look : undefined;
}

/** The English directions a look adds to the prompt, or "" for none. */
export function lookDirections(look?: VideoLook): string {
  if (!look) return "";
  const parts: string[] = [];
  const style = findStyle(look.style);
  if (style) parts.push(`Visual style: ${style.prompt}.`);
  if (look.palette?.colors.length) parts.push(`Color palette: grade the video around ${look.palette.colors.join(", ")}.`);
  const camera = findCamera(look.camera);
  if (camera) parts.push(`Camera: ${camera.prompt}`);
  return parts.join(" ");
}

/** The user's prompt followed by the look's directions. */
export function promptWithLook(prompt: string, look?: VideoLook): string {
  const text = prompt.trim();
  const extra = lookDirections(look);
  if (!extra) return text;
  if (!text) return extra;
  const joiner = /[.!?。！？]$/.test(text) ? " " : ". ";
  return `${text}${joiner}${extra}`;
}

export const rgbToHex = ([r, g, b]: [number, number, number]) =>
  `#${[r, g, b].map((channel) => Math.max(0, Math.min(255, Math.round(channel))).toString(16).padStart(2, "0")).join("")}`;
