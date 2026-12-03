import { DRAFT_ROBOTS } from "@/lib/indexing";
import { ImageSectionPage } from "@/components/section/section-pages";
import { getConfiguredAIProvider } from "@/ai/provider-config";
import { getAvailableModels } from "@/config/credits";
import { LANDING_MODELS } from "@/lib/model-landing";
import { buildAlternates } from "@/lib/seo";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const zh = locale.startsWith("zh");
  const alternates = buildAlternates("/image", locale as never);
  // Name the image models that can generate now, from the same list as /models.
  const names = LANDING_MODELS.filter((model) => model.live && model.kind === "image").slice(0, 2).map((model) => model.name);
  const named = names.length ? names.join(zh ? "、" : ", ") : null;
  return {
    title: zh ? "AI 图片生成器 - 文字生成图片" : "AI Image Generator - Text to Image",
    description: zh
      ? `根据文字或参考图生成 AI 图片${named ? `，可选 ${named} 等模型` : ""}，生成的图片可以直接作为视频的起始帧。`
      : `Generate AI images from text or a reference image${named ? ` with ${named} and more` : ""}, then use them as the start frame of a video.`,
    robots: DRAFT_ROBOTS,
    alternates: { canonical: alternates.canonical, languages: alternates.languages },
  };
}

export default async function ImagePage({ params, searchParams }: Props) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  const models = getAvailableModels({ provider: getConfiguredAIProvider() ?? "kie", mode: "text-to-video" }).map(
    ({ id, name, durations, aspectRatios }) => ({
      id,
      name,
      durations: durations.filter((duration) => duration >= 4 && duration <= 15),
      aspects: aspectRatios.filter((aspect) => aspect !== "Auto"),
    }),
  );
  const prompt = typeof query.prompt === "string" ? query.prompt : "";
  return <ImageSectionPage lang={locale} models={models} initialPrompt={prompt} />;
}
