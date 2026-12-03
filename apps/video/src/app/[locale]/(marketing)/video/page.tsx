import { VideoSectionPage } from "@/components/section/section-pages";
import { SectionSeoFooter, type SectionSeoContent } from "@/components/section/section-seo-footer";
import { getConfiguredAIProvider } from "@/ai/provider-config";
import { getAvailableModels } from "@/config/credits";
import { NEW_USER_GIFT } from "@/config/pricing-user";
import { buildAlternates } from "@/lib/seo";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function videoMakerSeoContent(zh: boolean): SectionSeoContent {
  return zh
    ? {
        heading: "一站对比多款 AI 视频模型的制作工作流",
        intro:
          "把文字、静态商品图或多张角色参考图变成成片，不用再分别开通多份会员。在 aivd.ai，你可以用一个积分余额自由切换 Veo 3.1、Seedance 2.5、Kling 4.0、Wan 3.0、MiniMax H3 与 Grok Imagine，生成前明码查看积分，上游失败自动退回。",
        points: [
          "原生有声视频：在 Veo 3.1、Seedance 2.5 与 Wan 3.0 里开启声音开关，画面与环境声、音效或台词同步生成。",
          "人物与商品一致：在 Kling 4.0 上传多张参考图，让同一个角色或产品在连续镜头里保持外观稳定。",
          `灵活按量付费：新账号送 ${NEW_USER_GIFT.credits} 免费积分（${NEW_USER_GIFT.validDays} 天有效），无需订阅也能买 US$4.9 起的一次性积分包（365 天有效）。`,
        ],
        faqs: [
          {
            q: "AI 视频制作支持哪些输入方式？",
            a: "支持纯文字提示词（文生视频）、单张起始帧图片（图生视频），以及多张参考图保持人物/商品一致（参考生视频）。",
          },
          {
            q: "生成一条视频大概需要多少成本？",
            a: "起步档位低至 35 积分（Wan 3.0 带声音）与 65 积分（MiniMax H3），高端电影级档位如 Seedance 2.5 与 Veo 3.1 也会在点击生成前直接把准确积分显示在按钮上。",
          },
          {
            q: "可以在不同模型之间对比同一句提示词吗？",
            a: "可以，所有在线模型共用一个积分余额，随时切换对比画质、动作和原声效果，失败自动退积分。",
          },
        ],
        links: [
          { href: "/models", label: "全部在线模型总览" },
          { href: "/compare", label: "AI 视频模型对比" },
          { href: "/alternatives", label: "平台替代方案" },
          { href: "/pricing", label: "价格与积分包" },
        ],
      }
    : {
        heading: "Make AI videos across flagship models on one credit balance",
        intro:
          "Turn a written script, hero photo or multi-image character sheet into finished video clips without juggling separate subscriptions. aivd.ai puts Veo 3.1, Seedance 2.5, Kling 4.0, Wan 3.0, MiniMax H3 and Grok Imagine in one workspace with upfront credit pricing and automatic failure refunds.",
        points: [
          "Synced sound with video: turn audio on in Veo 3.1, Seedance 2.5 or Wan 3.0 to generate matching ambience, effects and dialogue.",
          "Consistent subjects across shots: upload multiple reference images in Kling 4.0 to keep faces, outfits and products steady.",
          `Flexible pay-as-you-go pricing: new accounts get ${NEW_USER_GIFT.credits} free credits (valid ${NEW_USER_GIFT.validDays} days), and one-time packs start at US$4.9 with 365-day validity.`,
        ],
        faqs: [
          {
            q: "Which video inputs are supported?",
            a: "You can create from text prompts (text-to-video), a starting image (image-to-video), or multiple reference images (reference-to-video on Kling 4.0).",
          },
          {
            q: "How much does one AI video clip cost?",
            a: "Starting options begin at 35 credits on Wan 3.0 with sound and 65 credits on MiniMax H3, up to flagship tiers like Seedance 2.5 and Veo 3.1 — the exact cost always shows on the button first.",
          },
          {
            q: "Can I compare models on the same prompt?",
            a: "Yes — all live video models share one credit balance, and any failed upstream run refunds automatically.",
          },
        ],
        links: [
          { href: "/models", label: "All live AI models" },
          { href: "/compare", label: "Model comparisons" },
          { href: "/alternatives", label: "Platform alternatives" },
          { href: "/pricing", label: "Pricing & credit packs" },
        ],
      };
}

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const zh = locale.startsWith("zh");
  const alternates = buildAlternates("/video", locale as never);
  return {
    // The homepage owns "AI video generator"; this page takes the sibling term,
    // so the two do not compete for one search.
    title: zh ? "AI 视频制作：将任何视频创意变为现实" : "AI Video Maker - Make Videos from Text or Images",
    description: zh
      ? "用文字或图片生成带运镜和声音的 AI 视频，支持 Veo 3.1、Seedance 2.5、Kling 4.0 与 Wan 3.0，生成前显示所需积分。"
      : "Create AI videos with camera moves and sound from text or an image using Veo 3.1, Seedance 2.5, Kling 4.0 & Wan 3.0. See the credit cost before you generate.",
    alternates: { canonical: alternates.canonical, languages: alternates.languages },
  };
}

export default async function VideoPage({ params, searchParams }: Props) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  const models = getAvailableModels({ provider: getConfiguredAIProvider() ?? "kie", mode: "text-to-video" }).map(
    ({ id, name, durations, aspectRatios }) => ({
      id,
      name,
      durations,
      aspects: aspectRatios.filter((aspect) => aspect !== "Auto"),
    }),
  );
  const prompt = typeof query.prompt === "string" ? query.prompt : "";
  const zh = locale.startsWith("zh");
  return (
    <>
      <VideoSectionPage lang={locale} models={models} initialPrompt={prompt} />
      <SectionSeoFooter content={videoMakerSeoContent(zh)} lang={locale} />
    </>
  );
}
