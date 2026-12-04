import { ImageSectionPage } from "@/components/section/section-pages";
import { SectionSeoFooter, type SectionSeoContent } from "@/components/section/section-seo-footer";
import { getConfiguredAIProvider } from "@/ai/provider-config";
import { CONTENT_UPDATED } from "@/config/content-dates";
import { getAvailableModels } from "@/config/credits";
import { NEW_USER_GIFT } from "@/config/pricing-user";
import { LANDING_MODELS } from "@/lib/model-landing";
import { packOffers, usd } from "@/lib/pricing-offers";
import { buildAlternates } from "@/lib/seo";
import { featurePageGraph, jsonLd } from "@/lib/structured-data";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function imageSeoContent(zh: boolean): SectionSeoContent {
  const liveImages = LANDING_MODELS.filter((model) => model.live && model.kind === "image");
  const packFrom = usd(Math.min(...packOffers().map((pack) => pack.priceUsd)));
  const gift = NEW_USER_GIFT.enabled ? NEW_USER_GIFT.credits : 0;
  const featuredNames = liveImages
    .slice(0, 6)
    .map((m) => m.name)
    .join(zh ? "、" : ", ");

  return zh
    ? {
        heading: `一站切换 ${liveImages.length} 款在线 AI 图片模型，直连图生视频`,
        intro: `输入一句文字描述或上传参考图，在同一份积分余额里自由切换 ${featuredNames} 等 ${liveImages.length} 款在线图像模型。每张图的积分消耗会在点击生成前直接显示在按钮上，上游失败自动退回；生成满意的画面后，还能一键带入图生视频或 Kling 4.0 参考生视频继续制作短片。`,
        points: [
          "多模型同余额对比：人像、海报排版、透明背景素材与概念分镜各选所长，无需为每个出图工具分别开通订阅。",
          "直通视频起始帧工作流：先用 Nano Banana Pro 或 Seedream 5.5 锁定清晰构图、人物服装与商品包装，再一键扩展成带运镜和声音的 AI 视频。",
          `按量积分包不绑订阅：${gift ? `新注册账号送 ${gift} 免费积分可直接试生成图片；` : ""}一次性积分包 ${packFrom} 起（365 天有效，无自动续费），已购积分产出无水印且支持商用。`,
        ],
        faqs: [
          {
            q: "目前有哪些 AI 图片模型可以直接在线生成？",
            a: `aivd.ai 当前共上线 ${liveImages.length} 款图片模型，涵盖 ${liveImages.map((m) => m.name).join("、")}，全部共用同一个积分钱包。`,
          },
          {
            q: "生成的 AI 图片可以直接拿来做视频吗？",
            a: "可以。你可以把生成的图片直接作为起始帧送入 Veo 3.1、Seedance 2.5、Wan 3.0，或上传多张角色/商品图到 Kling 4.0 保持跨镜头一致。",
          },
          {
            q: "用 AI 图片生成器需要按月订阅吗？",
            a: `不需要。支持 ${packFrom} 起的一次性积分包（365 天有效，不自动续费），生成前明码显示积分，失败自动退回余额。`,
          },
          {
            q: "生成的图片可以商用、有没有水印？",
            a: "全站产出的图片均支持商业用途，使用已购积分生成的作品无水印导出；使用参考素材时请确保不侵犯第三方权利。",
          },
        ],
        links: [
          { href: "/models", label: "全部在线模型总览" },
          { href: "/models/nano-banana-pro", label: "Nano Banana Pro" },
          { href: "/models/seedream-5-5", label: "Seedream 5.5" },
          { href: "/image-to-video", label: "AI 图生视频" },
          { href: "/pricing", label: "积分包与价格" },
        ],
      }
    : {
        heading: `Create AI images across ${liveImages.length} live models on one credit balance`,
        intro: `Turn a text prompt or reference image into crisp visuals using ${featuredNames} and ${Math.max(liveImages.length - 6, 0) ? `${liveImages.length - 6} more` : "all"} live image models under one shared credit wallet. Exact credits always appear on the generate button before you start, failed runs refund automatically, and any generated image can be sent straight into image-to-video or reference-to-video.`,
        points: [
          "Compare flagship image engines side by side: switch between photorealism, 4K commercial renders, posters and transparent-background assets without separate subscriptions.",
          "Built for AI video start frames: lock character faces, outfits and product packaging in Nano Banana Pro or Seedream 5.5, then animate them in Veo 3.1, Seedance 2.5 or Kling 4.0.",
          `Pay as you go with no monthly lock-in: ${gift ? `new accounts start with ${gift} free credits to test image generation; ` : ""}one-time credit packs start at ${packFrom} (valid 365 days), with watermark-free commercial exports on purchased credits.`,
        ],
        faqs: [
          {
            q: "Which AI image models are live on aivd.ai today?",
            a: `You can generate today with ${liveImages.length} live image models — ${liveImages.map((m) => m.name).join(", ")} — all sharing one credit balance.`,
          },
          {
            q: "Can I animate my generated images into AI videos?",
            a: "Yes. Use any generated image as a start frame in Veo 3.1, Seedance 2.5 or Wan 3.0, or upload multiple consistent frames to Kling 4.0 reference-to-video.",
          },
          {
            q: "Do I need a monthly subscription to generate AI images?",
            a: `No. One-time credit packs start at ${packFrom} and remain valid for 365 days with no auto-renewal. Exact credits show before every run, and failed runs auto-refund.`,
          },
          {
            q: "Are generated images cleared for commercial use?",
            a: "Yes. Outputs created on aivd.ai are cleared for commercial use, and generations made with purchased credits export without watermarks.",
          },
        ],
        links: [
          { href: "/models", label: "All live AI models" },
          { href: "/models/nano-banana-pro", label: "Nano Banana Pro" },
          { href: "/models/seedream-5-5", label: "Seedream 5.5" },
          { href: "/image-to-video", label: "Image to video AI" },
          { href: "/pricing", label: "Pricing & credit packs" },
        ],
      };
}

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const zh = locale.startsWith("zh");
  const alternates = buildAlternates("/image", locale as never);
  // Name the image models that can generate now, from the same list as /models.
  const names = LANDING_MODELS.filter((model) => model.live && model.kind === "image").slice(0, 2).map((model) => model.name);
  const named = names.length ? names.join(zh ? "、" : ", ") : null;
  return {
    title: zh ? "AI 图片生成器：打造你梦寐以求的每一个画面" : "AI Image Generator: Create Every Image",
    description: zh
      ? `根据文字或参考图生成 AI 图片${named ? `，可选 ${named} 等模型` : ""}，生成的图片可以直接作为视频的起始帧。`
      : `Generate AI images from text or a reference image${named ? ` with ${named} and more` : ""}, then use them as the start frame of a video.`,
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
  const zh = locale.startsWith("zh");
  const seoContent = imageSeoContent(zh);
  const graph = featurePageGraph({
    path: "/image",
    name: zh ? "AI 图片生成器" : "AI Image Generator",
    description: seoContent.intro,
    locale,
    faqs: seoContent.faqs,
    dateModified: CONTENT_UPDATED.models,
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(graph) }} />
      <ImageSectionPage lang={locale} models={models} initialPrompt={prompt} />
      <SectionSeoFooter content={seoContent} lang={locale} omitSchema />
    </>
  );
}
