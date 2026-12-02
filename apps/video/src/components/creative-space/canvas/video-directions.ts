import type { GenerateData } from "@/lib/creative-space/canvas-graph";

export type VideoDirectionField = "palette" | "visualStyle" | "rhythm" | "cameraMotion";

export const VIDEO_DIRECTIONS: {
  key: VideoDirectionField;
  zh: string;
  en: string;
  choices: { id: string; zh: string; en: string; prompt: string }[];
}[] = [
  { key: "palette", zh: "配色", en: "Palette", choices: [
    { id: "warm", zh: "暖色调", en: "Warm", prompt: "warm amber and cream color palette" },
    { id: "cool", zh: "冷色调", en: "Cool", prompt: "cool blue and teal color palette" },
    { id: "pastel", zh: "柔和粉彩", en: "Pastel", prompt: "soft pastel color palette" },
    { id: "contrast", zh: "高对比", en: "High contrast", prompt: "high contrast color palette" },
    { id: "mono", zh: "黑白", en: "Monochrome", prompt: "monochrome black and white palette" },
  ] },
  { key: "visualStyle", zh: "风格", en: "Style", choices: [
    { id: "cinematic", zh: "电影写实", en: "Cinematic", prompt: "cinematic photorealistic style" },
    { id: "film", zh: "复古胶片", en: "Vintage film", prompt: "vintage analog film style" },
    { id: "animation", zh: "动画", en: "Animation", prompt: "stylized animation" },
    { id: "documentary", zh: "纪实", en: "Documentary", prompt: "natural documentary style" },
    { id: "dreamy", zh: "梦幻", en: "Dreamlike", prompt: "dreamlike visual style" },
  ] },
  { key: "rhythm", zh: "节奏", en: "Pacing", choices: [
    { id: "slow", zh: "舒缓", en: "Slow", prompt: "slow, unhurried pacing" },
    { id: "steady", zh: "平稳", en: "Steady", prompt: "steady, even pacing" },
    { id: "lively", zh: "明快", en: "Lively", prompt: "lively, upbeat pacing" },
    { id: "fast", zh: "紧凑", en: "Fast", prompt: "fast, energetic pacing" },
  ] },
  { key: "cameraMotion", zh: "运镜", en: "Camera", choices: [
    { id: "static", zh: "固定镜头", en: "Static", prompt: "static camera" },
    { id: "push", zh: "缓慢推近", en: "Push in", prompt: "slow camera push in" },
    { id: "pull", zh: "缓慢拉远", en: "Pull back", prompt: "slow camera pull back" },
    { id: "pan", zh: "横向平移", en: "Pan", prompt: "smooth lateral camera pan" },
    { id: "orbit", zh: "环绕", en: "Orbit", prompt: "smooth orbiting camera move" },
    { id: "follow", zh: "跟拍", en: "Follow", prompt: "smooth tracking shot following the subject" },
  ] },
];

export function applyVideoDirections(data: GenerateData, prompt: string): string {
  if (data.kind !== "video") return prompt;
  const directions = VIDEO_DIRECTIONS.flatMap(({ key, choices }) => {
    const choice = choices.find((item) => item.id === data[key]);
    return choice ? [choice.prompt] : [];
  });
  return directions.length ? `${prompt}\nVisual direction: ${directions.join("; ")}.` : prompt;
}
