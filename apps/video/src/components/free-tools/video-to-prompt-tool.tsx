"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, Clapperboard, Copy, Sparkles } from "lucide-react";

import { localizedHref } from "@/lib/du-home";
import { IMAGE_TO_PROMPT_PATH } from "@/lib/free-tools/image-to-prompt";
import { pickBi, studioGenerateHref } from "@/lib/free-tools/prompt-builder";
import {
  DEFAULT_VIDEO_INPUT,
  VIDEO_ASPECTS,
  VIDEO_AUDIO,
  VIDEO_CAMERAS,
  VIDEO_GENRES,
  VIDEO_PACING,
  VIDEO_TO_PROMPT_META,
  buildVideoToPrompt,
  videoToPromptFaqs,
  type VideoPromptInput,
} from "@/lib/free-tools/video-to-prompt";
import "./prompt-tool.css";

export function VideoToPromptTool({ lang }: { lang: string }) {
  const zh = lang.toLowerCase().startsWith("zh");
  const [input, setInput] = useState<VideoPromptInput>(DEFAULT_VIDEO_INPUT);
  const [copied, setCopied] = useState(false);

  const prompt = useMemo(() => buildVideoToPrompt(input, zh), [input, zh]);
  const faqs = useMemo(() => videoToPromptFaqs(zh), [zh]);
  const href = (path: string) => localizedHref(lang, path);
  const studioHref = studioGenerateHref(prompt, input.aspect);

  const set = <K extends keyof VideoPromptInput>(key: K, value: VideoPromptInput[K]) => {
    setInput((prev) => ({ ...prev, [key]: value }));
  };

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <main className="ftp">
      <header className="ftp-hero">
        <span className="ftp-kicker">
          <Clapperboard className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{zh ? "免费免登录 · 视频镜头转提示词" : "FREE TOOL · VIDEO TO PROMPT"}</span>
        </span>
        <h1 className="ftp-title">{pickBi(VIDEO_TO_PROMPT_META.h1, zh)}</h1>
        <p className="ftp-sub">
          {zh
            ? "把喜欢的短视频、广告或电影节拍写成可生成的 AI 提示词，再一键打开工作室拍出新的一条。"
            : "Turn a short you like—an ad, film beat or TikTok—into a generation-ready AI prompt, then open the studio and make a new take."}
        </p>
      </header>

      <section className="ftp-grid" aria-label={zh ? "视频转提示词" : "Video to prompt builder"}>
        <div className="ftp-card">
          <label className="ftp-label" htmlFor="ftp-action">
            {zh ? "1. 画面里发生了什么" : "1. What happens on screen"}
          </label>
          <textarea
            id="ftp-action"
            className="ftp-area"
            value={input.whatHappens}
            onChange={(e) => set("whatHappens", e.target.value)}
            placeholder={
              zh
                ? "例如：咖啡师拉花完成后把杯子推向镜头，热气升起"
                : "e.g. a barista finishes latte art and slides the cup toward camera as steam rises"
            }
          />

          <label className="ftp-label" htmlFor="ftp-vsubject">
            {zh ? "2. 主体（可选）" : "2. Subject (optional)"}
          </label>
          <input
            id="ftp-vsubject"
            className="ftp-field"
            value={input.subject}
            onChange={(e) => set("subject", e.target.value)}
            placeholder={zh ? "例如：穿围裙的年轻咖啡师" : "e.g. young barista in an apron"}
          />

          <label className="ftp-label" htmlFor="ftp-env">
            {zh ? "3. 环境（可选）" : "3. Environment (optional)"}
          </label>
          <input
            id="ftp-env"
            className="ftp-field"
            value={input.environment}
            onChange={(e) => set("environment", e.target.value)}
            placeholder={zh ? "例如：日系小咖啡馆，午后窗光" : "e.g. small Japanese café, afternoon window light"}
          />

          <span className="ftp-label">{zh ? "4. 类型气质" : "4. Genre"}</span>
          <div className="ftp-pills" role="radiogroup" aria-label={zh ? "类型" : "Genre"}>
            {VIDEO_GENRES.map((item) => (
              <button
                key={item.id}
                type="button"
                className="ftp-pill"
                data-active={input.genreId === item.id || undefined}
                onClick={() => set("genreId", item.id)}
              >
                {pickBi(item.label, zh)}
              </button>
            ))}
          </div>

          <span className="ftp-label">{zh ? "5. 节奏" : "5. Pacing"}</span>
          <div className="ftp-pills" role="radiogroup" aria-label={zh ? "节奏" : "Pacing"}>
            {VIDEO_PACING.map((item) => (
              <button
                key={item.id}
                type="button"
                className="ftp-pill"
                data-active={input.pacingId === item.id || undefined}
                onClick={() => set("pacingId", item.id)}
              >
                {pickBi(item.label, zh)}
              </button>
            ))}
          </div>

          <span className="ftp-label">{zh ? "6. 运镜" : "6. Camera move"}</span>
          <div className="ftp-pills" role="radiogroup" aria-label={zh ? "运镜" : "Camera move"}>
            {VIDEO_CAMERAS.map((item) => (
              <button
                key={item.id}
                type="button"
                className="ftp-pill"
                data-active={input.cameraId === item.id || undefined}
                onClick={() => set("cameraId", item.id)}
              >
                {pickBi(item.label, zh)}
              </button>
            ))}
          </div>

          <span className="ftp-label">{zh ? "7. 声音" : "7. Audio"}</span>
          <div className="ftp-pills" role="radiogroup" aria-label={zh ? "声音" : "Audio"}>
            {VIDEO_AUDIO.map((item) => (
              <button
                key={item.id}
                type="button"
                className="ftp-pill"
                data-active={input.audioId === item.id || undefined}
                onClick={() => set("audioId", item.id)}
              >
                {pickBi(item.label, zh)}
              </button>
            ))}
          </div>

          <span className="ftp-label">{zh ? "8. 画幅" : "8. Aspect ratio"}</span>
          <div className="ftp-pills" role="radiogroup" aria-label={zh ? "画幅" : "Aspect ratio"}>
            {VIDEO_ASPECTS.map((item) => (
              <button
                key={item.id}
                type="button"
                className="ftp-pill"
                data-active={input.aspect === item.id || undefined}
                onClick={() => set("aspect", item.id)}
              >
                {pickBi(item.label, zh)}
              </button>
            ))}
          </div>

          <label className="ftp-label" htmlFor="ftp-vextras">
            {zh ? "9. 补充细节（可选）" : "9. Extra details (optional)"}
          </label>
          <textarea
            id="ftp-vextras"
            className="ftp-area"
            value={input.extras}
            onChange={(e) => set("extras", e.target.value)}
            placeholder={zh ? "例如：杯子边缘有泡沫溢出" : "e.g. foam crests over the rim of the cup"}
          />
        </div>

        <aside className="ftp-card ftp-card-result">
          <span className="ftp-result-label">{zh ? "生成的视频提示词" : "Generated video prompt"}</span>
          <p className="ftp-prompt">{prompt}</p>
          <div className="ftp-actions">
            <Link href={href(studioHref)} className="ftp-btn-primary" rel="nofollow" prefetch={false}>
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>{zh ? "立刻用这条生成视频" : "Generate this video now"}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <button type="button" className="ftp-btn-secondary" onClick={copyPrompt}>
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span>{copied ? (zh ? "已复制" : "Copied") : zh ? "复制提示词" : "Copy prompt"}</span>
            </button>
          </div>
          <p className="ftp-note">
            {zh
              ? "只需文字描述，无需上传视频文件。提示词本地拼装，生成视频才计积分。"
              : "Text only—no video upload. Prompts are built locally; credits are spent only when you render."}
          </p>
        </aside>
      </section>

      <section className="ftp-section" aria-labelledby="ftp-vfaq-title">
        <h2 id="ftp-vfaq-title" className="ftp-section-title">
          {zh ? "视频转提示词常见问题" : "Video to prompt FAQ"}
        </h2>
        <div className="ftp-faqs">
          {faqs.map((item, idx) => (
            <details key={item.q} className="ftp-faq" open={idx === 0 ? true : undefined}>
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
        <div className="ftp-links">
          <Link href={href(IMAGE_TO_PROMPT_PATH)} className="ftp-link-chip">
            {zh ? "图片转提示词工具" : "Image to prompt tool"}
          </Link>
          <Link href={href("/video-cost-calculator")} className="ftp-link-chip">
            {zh ? "AI 视频成本计算器" : "AI video cost calculator"}
          </Link>
          <Link href={href("/prompts")} className="ftp-link-chip">
            {zh ? "提示词合集" : "Prompt library"}
          </Link>
          <Link href={href("/use-cases")} className="ftp-link-chip">
            {zh ? "使用场景" : "Use cases"}
          </Link>
        </div>
      </section>
    </main>
  );
}
