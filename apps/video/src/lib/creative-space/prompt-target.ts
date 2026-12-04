export type PromptKind = "image" | "video";

export function resolvePromptKind(kind: unknown, request: string): PromptKind {
  if (kind === "image" || kind === "video") return kind;
  if (/视频|影片|短片|动画|film|video|clip|animation|motion/i.test(request)) return "video";
  if (/图片|图像|照片|海报|插画|画面|image|picture|photo|poster|illustration/i.test(request)) return "image";
  return "video";
}

export function promptStudioPath(kind: PromptKind): string {
  return kind === "image" ? "/ai/image" : "/ai/video";
}
