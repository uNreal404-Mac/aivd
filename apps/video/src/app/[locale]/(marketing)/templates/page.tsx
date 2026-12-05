import { TemplatesSectionPage } from "@/components/section/section-pages";
import { SectionSeoFooter, type SectionSeoContent } from "@/components/section/section-seo-footer";
import { NEW_USER_GIFT } from "@/config/pricing-user";
import { buildAlternates } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

function templatesSeoContent(zh: boolean): SectionSeoContent {
  return zh
    ? {
        heading: "怎么高效套用 AI 视频模板出片",
        intro:
          "aivd.ai 的视频模板把成熟的镜头语言、光线设定与动作节奏整理成可直接复用的结构化提示词。你只需点选喜欢的风格，一键带入生成器并替换成自己的主角、商品或场景，就能用 Veo 3.1、Seedance 2.5、Kling 4.0、Wan 3.0 等在线模型快速生成成品视频。",
        points: [
          "一键载入后再微调主体：保留模板里的镜头推进、光线氛围和节奏描述，只把人物、产品或地点换成你的素材，出片最稳定。",
          "同一模板跨模型横评：把带入后的提示词分别在 Veo 3.1（同步原声）、Seedance 2.5（1080p 动效）或 Wan 3.0（低积分试镜）上对比测试，全部共用一个积分余额。",
          "生成前明码显示积分，失败自动退回：支持 US$4.9 起的一次性积分包（365 天有效，无需订阅），所有作品均可商用。",
        ],
        faqs: [
          {
            q: "套用视频模板要额外付费吗？",
            a: "模板本身完全免费使用，点击后会把提示词填入生成器，只有实际发起视频生成时才按所选模型和画质扣除积分。",
          },
          {
            q: "模板生成的视频支持带声音吗？",
            a: "支持。载入模板后选择 Veo 3.1、Seedance 2.5 或 Wan 3.0 并开启声音开关，即可同时生成画面与环境音效或台词。",
          },
          {
            q: "可以把自己的商品图或人物照放进模板里吗？",
            a: "可以。进入生成器后上传一张起始帧（图生视频）或多张参考图（Kling 4.0 参考生视频），再结合模板动作提示词即可。",
          },
          {
            q: "新注册的免费积分能用在模板上吗？",
            a: `新账号赠送 ${NEW_USER_GIFT.credits} 免费积分（${NEW_USER_GIFT.validDays} 天有效），可以先用来生成图片；用模板生成视频需要购买积分包，每次生成前会显示要用多少积分。`,
          },
        ],
        links: [
          { href: "/prompts", label: "AI 视频提示词库" },
          { href: "/use-cases", label: "按用途找做法" },
          { href: "/models", label: "全部在线模型总览" },
          { href: "/compare", label: "AI 视频模型对比" },
          { href: "/text-to-video", label: "AI 文生视频" },
          { href: "/pricing", label: "价格与积分包" },
        ],
      }
    : {
        heading: "How to get the best results from AI video templates",
        intro:
          "Every template on aivd.ai packages proven camera motion, lighting cues and pacing into a ready-to-run prompt. Click any style to load it straight into the video generator, swap in your own subject, product or setting, and render with live models including Veo 3.1, Seedance 2.5, Kling 4.0 and Wan 3.0 on one credit balance.",
        points: [
          "Keep the camera and lighting structure intact while swapping the subject or product — that preserves the cinematic rhythm without starting from scratch.",
          "Test the same template across models: preview cheaply on Wan 3.0 or Grok Imagine, then render final synced-sound clips on Veo 3.1 or Seedance 2.5.",
          "Every run shows exact credits upfront before submitting, failed generations refund automatically, and one-time credit packs start at US$4.9 with no subscription.",
        ],
        faqs: [
          {
            q: "Do AI video templates cost extra credits?",
            a: "No. Loading and editing any template prompt is free; you only spend the normal model credits shown on the generate button when you submit a clip.",
          },
          {
            q: "Can template videos include synchronized sound?",
            a: "Yes. Load the prompt, pick Veo 3.1, Seedance 2.5 or Wan 3.0, and turn audio on before generating.",
          },
          {
            q: "Can I use my own product photo or character with a template?",
            a: "Yes. Upload a start frame for image-to-video or multiple reference images on Kling 4.0 to keep your subject consistent while keeping the template motion.",
          },
          {
            q: "What do the free sign-up credits cover on templates?",
            a: `New accounts get ${NEW_USER_GIFT.credits} free credits (valid ${NEW_USER_GIFT.validDays} days, no card required), which cover images. Video templates need a credit pack, and the cost shows before every run.`,
          },
        ],
        links: [
          { href: "/prompts", label: "AI video prompt library" },
          { href: "/use-cases", label: "AI video use cases" },
          { href: "/models", label: "All live AI models" },
          { href: "/compare", label: "Model comparisons" },
          { href: "/text-to-video", label: "Text to video AI" },
          { href: "/pricing", label: "Pricing & credit packs" },
        ],
      };
}

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const zh = locale.startsWith("zh");
  const alternates = buildAlternates("/templates", locale as never);
  return {
    title: zh ? "AI 视频模板 - 一键套用提示词" : "AI Video Templates - Ready-to-use Prompts",
    description: zh
      ? "浏览故事视频、动态创作和创意重构模板，一键把提示词带入 AI 视频生成器。"
      : "Browse story, motion and recast templates and load their prompts into the AI video generator in one click.",
    alternates: { canonical: alternates.canonical, languages: alternates.languages },
  };
}

export default async function TemplatesPage({ params }: Props) {
  const { locale } = await params;
  const zh = locale.startsWith("zh");
  return (
    <>
      <TemplatesSectionPage lang={locale} />
      <SectionSeoFooter content={templatesSeoContent(zh)} lang={locale} />
    </>
  );
}
