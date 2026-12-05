"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, Copy, ImageIcon, Sparkles } from "lucide-react";

import { localizedHref } from "@/lib/du-home";
import {
  DEFAULT_IMAGE_INPUT,
  IMAGE_ASPECTS,
  IMAGE_CAMERAS,
  IMAGE_LIGHTING,
  IMAGE_MOTIONS,
  IMAGE_STYLES,
  IMAGE_TO_PROMPT_META,
  buildImageToPrompt,
  imageToPromptFaqs,
  type ImagePromptInput,
} from "@/lib/free-tools/image-to-prompt";
import { pickBi, studioGenerateHref } from "@/lib/free-tools/prompt-builder";
import { VIDEO_TO_PROMPT_PATH } from "@/lib/free-tools/video-to-prompt";
import "./prompt-tool.css";

export function ImageToPromptTool({ lang }: { lang: string }) {
  const zh = lang.toLowerCase().startsWith("zh");
  const [input, setInput] = useState<ImagePromptInput>(DEFAULT_IMAGE_INPUT);
  const [copied, setCopied] = useState(false);

  const prompt = useMemo(() => buildImageToPrompt(input, zh), [input, zh]);
  const faqs = useMemo(() => imageToPromptFaqs(zh), [zh]);
  const href = (path: string) => localizedHref(lang, path);
  const studioHref = studioGenerateHref(prompt, input.aspect);

  const set = <K extends keyof ImagePromptInput>(key: K, value: ImagePromptInput[K]) => {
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
          <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{zh ? "免费免登录 · 图片转视频提示词" : "FREE TOOL · IMAGE TO VIDEO PROMPT"}</span>
        </span>
        <h1 className="ftp-title">{pickBi(IMAGE_TO_PROMPT_META.h1, zh)}</h1>
        <p className="ftp-sub">
          {zh
            ? "描述一张图里的主体、场景和光影，马上得到可生成的 AI 视频提示词，再一键打开工作室成片。"
            : "Describe the subject, setting and light in any image, get a cinematic AI video prompt, then open the studio and generate the clip."}
        </p>
      </header>

      <section className="ftp-grid" aria-label={zh ? "图片转提示词" : "Image to prompt builder"}>
        <div className="ftp-card">
          <label className="ftp-label" htmlFor="ftp-subject">
            {zh ? "1. 图片里的主体" : "1. Subject in the image"}
          </label>
          <input
            id="ftp-subject"
            className="ftp-field"
            value={input.subject}
            onChange={(e) => set("subject", e.target.value)}
            placeholder={zh ? "例如：穿红大衣的年轻女子，侧脸看向窗外" : "e.g. young woman in a red coat, looking out a rainy window"}
          />

          <label className="ftp-label" htmlFor="ftp-setting">
            {zh ? "2. 场景 / 背景" : "2. Setting / background"}
          </label>
          <input
            id="ftp-setting"
            className="ftp-field"
            value={input.setting}
            onChange={(e) => set("setting", e.target.value)}
            placeholder={zh ? "例如：东京夜雨街头，霓虹倒影" : "e.g. rainy Tokyo street at night, neon reflections"}
          />

          <span className="ftp-label">{zh ? "3. 风格" : "3. Style"}</span>
          <div className="ftp-pills" role="radiogroup" aria-label={zh ? "风格" : "Style"}>
            {IMAGE_STYLES.map((item) => (
              <button
                key={item.id}
                type="button"
                className="ftp-pill"
                data-active={input.styleId === item.id || undefined}
                onClick={() => set("styleId", item.id)}
              >
                {pickBi(item.label, zh)}
              </button>
            ))}
          </div>

          <span className="ftp-label">{zh ? "4. 机位" : "4. Camera"}</span>
          <div className="ftp-pills" role="radiogroup" aria-label={zh ? "机位" : "Camera"}>
            {IMAGE_CAMERAS.map((item) => (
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

          <span className="ftp-label">{zh ? "5. 运镜" : "5. Motion"}</span>
          <div className="ftp-pills" role="radiogroup" aria-label={zh ? "运镜" : "Motion"}>
            {IMAGE_MOTIONS.map((item) => (
              <button
                key={item.id}
                type="button"
                className="ftp-pill"
                data-active={input.motionId === item.id || undefined}
                onClick={() => set("motionId", item.id)}
              >
                {pickBi(item.label, zh)}
              </button>
            ))}
          </div>

          <span className="ftp-label">{zh ? "6. 光线" : "6. Lighting"}</span>
          <div className="ftp-pills" role="radiogroup" aria-label={zh ? "光线" : "Lighting"}>
            {IMAGE_LIGHTING.map((item) => (
              <button
                key={item.id}
                type="button"
                className="ftp-pill"
                data-active={input.lightingId === item.id || undefined}
                onClick={() => set("lightingId", item.id)}
              >
                {pickBi(item.label, zh)}
              </button>
            ))}
          </div>

          <span className="ftp-label">{zh ? "7. 画幅" : "7. Aspect ratio"}</span>
          <div className="ftp-pills" role="radiogroup" aria-label={zh ? "画幅" : "Aspect ratio"}>
            {IMAGE_ASPECTS.map((item) => (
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

          <label className="ftp-label" htmlFor="ftp-extras">
            {zh ? "8. 补充细节（可选）" : "8. Extra details (optional)"}
          </label>
          <textarea
            id="ftp-extras"
            className="ftp-area"
            value={input.extras}
            onChange={(e) => set("extras", e.target.value)}
            placeholder={zh ? "例如：发丝被风吹起，玻璃上有雨滴" : "e.g. hair blowing in the wind, raindrops on the glass"}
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
              ? "提示词在本地拼装，无需登录。生成视频时按模型计积分。"
              : "Built locally in your browser—no sign-up. Rendering a clip spends model credits."}
          </p>
        </aside>
      </section>

      <section className="ftp-section" aria-labelledby="ftp-faq-title">
        <h2 id="ftp-faq-title" className="ftp-section-title">
          {zh ? "图片转提示词常见问题" : "Image to prompt FAQ"}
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
          <Link href={href(VIDEO_TO_PROMPT_PATH)} className="ftp-link-chip">
            {zh ? "视频转提示词工具" : "Video to prompt tool"}
          </Link>
          <Link href={href("/video-cost-calculator")} className="ftp-link-chip">
            {zh ? "AI 视频成本计算器" : "AI video cost calculator"}
          </Link>
          <Link href={href("/text-to-video")} className="ftp-link-chip">
            {zh ? "文字生成视频" : "Text to video"}
          </Link>
          <Link href={href("/image-to-video")} className="ftp-link-chip">
            {zh ? "图片生成视频" : "Image to video"}
          </Link>
        </div>
      </section>
    </main>
  );
}
