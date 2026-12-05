/** Shared helpers for free prompt tools that funnel into the video studio. */

export type Bi = { en: string; zh: string };

export type PromptFaq = { q: string; a: string };

export type AspectOption = "16:9" | "9:16" | "1:1";

export type Choice = { id: string; label: Bi; prompt: string };

export const ASPECT_OPTIONS: Array<{ id: AspectOption; label: Bi }> = [
  { id: "16:9", label: { en: "16:9 Landscape", zh: "16:9 横屏" } },
  { id: "9:16", label: { en: "9:16 Vertical", zh: "9:16 竖屏" } },
  { id: "1:1", label: { en: "1:1 Square", zh: "1:1 方形" } },
];


export function pickBi(value: Bi, zh: boolean): string {
  return zh ? value.zh : value.en;
}

/** Studio link that opens with the prompt and aspect filled in. */
export function studioGenerateHref(prompt: string, aspect: AspectOption, modelId = "veo-3.1"): string {
  const params = new URLSearchParams();
  params.set("model", modelId);
  params.set("prompt", prompt);
  params.set("aspect", aspect);
  return `/ai/video?${params.toString()}`;
}

export function joinPromptParts(parts: Array<string | null | undefined>): string {
  return parts
    .map((part) => (part ?? "").replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join(" ");
}
