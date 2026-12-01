import { getMarketModel } from "@/ai/kie-market";

export const MAX_HOME_REFERENCES = 12;

export type UploadedVideoReference = { key: string; name: string; url: string; mimeType?: string; sourceId?: string };

// Market models declare their own reference-image limit, subject to the site's
// 12-item UI cap. KIE Veo 3.1 material mode accepts three reference images.
export function maxVideoReferences(modelId: string): number {
  const marketModel = getMarketModel(modelId);
  return marketModel ? (marketModel.options.maxImages ?? 0) : modelId === "veo-3.1" ? 3 : 1;
}

const REFERENCE_TOKEN = /@(图片|image|视频|video)(\d+)(?!\d)/gi;

/** An @ mention is a semantic reference, never a request to use frame one. */
export function hasVideoImageMention(prompt: string): boolean {
  return /@(图片|image)\d+(?!\d)/i.test(prompt);
}

export function prepareVideoReferencePrompt(prompt: string, count: number, kind: "image" | "video" = "image", modelId?: string):
  | { ok: true; prompt: string }
  | { ok: false; index: number } {
  let invalidIndex: number | null = null;
  const seedanceTags = kind === "image" && count > 0 && (modelId?.startsWith("bytedance/seedance-2") || modelId === "seedance-2-5-flash");
  const prepared = prompt.replace(REFERENCE_TOKEN, (_token, label: string, number: string) => {
    const index = Number(number);
    const tokenKind = /^(video|视频)$/i.test(label) ? "video" : "image";
    if ((index < 1 || index > count || tokenKind !== kind) && invalidIndex === null) invalidIndex = index;
    return seedanceTags ? `@Image${index}` : `${kind} ${index}`;
  });
  return invalidIndex !== null ? { ok: false, index: invalidIndex } : { ok: true, prompt: prepared };
}

export function removeVideoReferenceToken(prompt: string, removedIndex: number): string {
  return prompt.replace(REFERENCE_TOKEN, (token, label: string, number: string) => {
    const index = Number(number);
    if (index === removedIndex) return "";
    if (index > removedIndex) return `@${label}${index - 1}`;
    return token;
  });
}
