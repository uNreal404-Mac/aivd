import { StandaloneAgent } from "@/components/creative-space/standalone-agent";
import { SectionSeoFooter, type SectionSeoContent } from "@/components/section/section-seo-footer";
import { buildAlternates } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

function creativeSpaceSeoContent(zh: boolean): SectionSeoContent {
  return zh
    ? {
        heading: "用 AI 创意助手 AGENT 把想法拆成可拍分镜与提示词",
        intro:
          "不知道怎么写专业镜头提示词？aivd.ai 的 AGENT 创意助手能陪你从一句模糊想法出发，拆出完整分镜脚本、画面光线、运镜指令和音频描述，并直接衔接站内画布与 Veo 3.1、Seedance 2.5、Kling 4.0、Wan 3.0、Nano Banana Pro 等多款模型出片。",
        points: [
          "从故事梗概到逐镜提示词：把 30 秒广告、产品演示或短剧拆成独立镜头，每一镜给出可直接生成的结构化提示词与比例建议。",
          "自动匹配最合适的模型：需要同步原声推荐 Veo 3.1 / Seedance 2.5，需要多图人物一致推荐 Kling 4.0，需要快速试镜推荐 Wan 3.0 / Grok Imagine。",
          "无缝衔接无限画布（Canvas）：一键把分镜方案带入节点画布并行生图、生视频与配音，全程共用一个积分钱包，失败自动退积分。",
        ],
        faqs: [
          {
            q: "使用 AGENT 整理创意和分镜要扣很多积分吗？",
            a: "与助手沟通脚本和打磨提示词非常轻量，实际视频和图片生成前都会明确标出对应模型的准确积分消耗，绝无隐性扣费。",
          },
          {
            q: "AGENT 支持哪些视频和图片模型的工作流？",
            a: "覆盖站内全部上线模型，包括 Veo 3.1、Seedance 2.5、Kling 4.0、Wan 3.0、MiniMax H3、Grok Imagine、Nano Banana Pro、Seedream 5.5 与 ElevenLabs / Suno。",
          },
          {
            q: "适合没有影视分镜经验的新手吗？",
            a: "非常适合。只要用大白话告诉助手你想宣传什么产品或讲什么故事，它会自动补全景别、光线、镜头运动和声音提示。",
          },
          {
            q: "生成出来的短片和分镜素材可以商用吗？",
            a: "可以，aivd.ai 全站产出的视频、图片和配音均允许商用，付费方案导出无水印，支持 US$4.9 起一次性积分包。",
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
        heading: "Turn rough ideas into shot-by-shot AI video prompts with AGENT",
        intro:
          "Staring at a blank prompt box slows down production. aivd.ai's AGENT creative assistant turns a one-line brief into structured storyboards, camera directions, lighting notes and audio cues — ready to send straight into our node canvas and live models including Veo 3.1, Seedance 2.5, Kling 4.0, Wan 3.0 and Nano Banana Pro.",
        points: [
          "Break a 15–60 second ad, explainer or short story into clean single-shot prompts tuned for AI video models.",
          "Match every shot to the right engine on one shared credit balance: Veo 3.1 or Seedance 2.5 for synced sound, Kling 4.0 for multi-reference character consistency, Wan 3.0 or Grok Imagine for fast drafts.",
          "Move directly into the Infinite Canvas to generate frames, videos and voiceovers side by side, with upfront credit pricing and automatic refunds on failed runs.",
        ],
        faqs: [
          {
            q: "What can I build with aivd.ai AGENT?",
            a: "You can develop ad concepts, shot-by-shot storyboards, character sheets, and model-ready prompts for video, image and audio generation in one conversation.",
          },
          {
            q: "Which generative models work with AGENT workflows?",
            a: "Every live model on aivd.ai — including Veo 3.1, Seedance 2.5, Kling 4.0, Wan 3.0, MiniMax H3, Grok Imagine, Nano Banana Pro, Seedream 5.5, ElevenLabs and Suno V6.",
          },
          {
            q: "Do I need filmmaking experience to get usable prompts?",
            a: "No. Describe your product or story in plain language and AGENT adds clear shot framing, camera movement, lighting and audio cues automatically.",
          },
          {
            q: "Can I pay as I go without a monthly subscription?",
            a: "Yes. New accounts start with 75 free credits (valid 7 days), and one-time credit packs start at US$4.9 with 365-day validity.",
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
  const alternates = buildAlternates("/creative-space", locale as never);
  return {
    title: zh ? "今天想创作什么？AI 创作助手 AGENT" : "Create with AGENT: AI Storyboard Assistant",
    description: zh
      ? "与 aivd.ai 创意助手 AGENT 对话，快速梳理视频创意、分镜脚本与镜头提示词，直连多款 AI 视频与图像模型。"
      : "Chat with aivd.ai AGENT to turn ideas into shot-by-shot storyboards, camera prompts and multi-model AI video workflows.",
    alternates: { canonical: alternates.canonical, languages: alternates.languages },
  };
}

export default async function CreativeSpacePage({ params }: Props) {
  const { locale } = await params;
  const zh = locale.startsWith("zh");
  return (
    <>
      <StandaloneAgent lang={locale} />
      <SectionSeoFooter content={creativeSpaceSeoContent(zh)} lang={locale} />
    </>
  );
}
