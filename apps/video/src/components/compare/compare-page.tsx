import Link from "next/link";

import { FactTable } from "@/components/facts/fact-table";
import { CONTENT_UPDATED, formatUpdated } from "@/config/content-dates";
import type { ComparePage } from "@/lib/compare-pages";
import { factsVerified } from "@/lib/model-facts";
import { localizedHref } from "@/lib/locale-path";
import { landingHref } from "@/lib/model-landing";
import { subscriptionsEnabled } from "@/lib/subscriptions";
import "@/styles/legal-tokens.css";
import "@/components/help/help.css";
import "./compare.css";

/**
 * A model comparison, server-rendered: the answer first, then the table, when
 * to pick each, the questions (native <details>) and the links on. Laid out
 * like the help centre, whose styles it shares.
 */
export function ComparePageView({ page, lang }: { page: ComparePage; lang: string }) {
  const zh = lang === "zh";
  const href = (path: string) => localizedHref(lang, path);
  const image = page.kind === "image";
  const audio = page.kind === "audio";
  // Video pairs show the fact table and the day it was verified; image and
  // audio pairs keep the models' last-updated date.
  const verified = page.facts ? factsVerified(zh) : { iso: CONTENT_UPDATED.models, text: formatUpdated(CONTENT_UPDATED.models, zh) };
  return (
    <div className="help">
      <article className="help-inner cmp-inner">
        <nav className="help-crumbs" aria-label={zh ? "面包屑" : "Breadcrumb"}>
          <Link href={href("/")}>{zh ? "首页" : "Home"}</Link>
          <span aria-hidden="true">/</span>
          <Link href={href("/compare")}>{zh ? "模型对比" : "Compare"}</Link>
        </nav>
        <h1 className="help-title">{page.h1}</h1>
        <p className="help-updated">
          {page.facts ? (zh ? "最后核对：" : "Last verified: ") : zh ? "最后更新：" : "Last updated: "}
          <time dateTime={verified.iso}>{verified.text}</time>
        </p>
        <p className="help-answer">{page.answer}</p>

        {page.facts ? <FactTable models={page.facts} lang={lang} title={zh ? `${page.a.name} 和 ${page.b.name} 关键数据` : `${page.a.name} vs ${page.b.name}: key facts`} /> : null}

        <section className="help-section" aria-labelledby="cmp-table">
          <h2 id="cmp-table">{zh ? "全部参数对比" : "All specs side by side"}</h2>
          <div className="cmp-scroll">
            <table className="cmp-table">
              <thead>
                <tr>
                  {page.columns.map((column, index) => (
                    <th key={column} scope="col" className={index === 0 ? "cmp-label" : undefined}>
                      {index === 0 ? column : <Link href={href(landingHref(index === 1 ? page.a.slug : page.b.slug))}>{column}</Link>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {page.rows.map((row) => (
                  <tr key={row.label}>
                    <th scope="row" className="cmp-label">
                      {row.label}
                    </th>
                    <td>{row.a}</td>
                    <td>{row.b}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="cmp-note">
            {subscriptionsEnabled()
              ? zh
                ? "“约合美元”按各订阅套餐的积分单价换算，从最便宜的年付大套餐到最贵的月付入门套餐。实际积分以生成按钮上显示的为准。"
                : "“Cost in US$” uses the credit price of each subscription, from the largest yearly plan to the smallest monthly one. The generate button shows the exact cost."
              : zh
                ? "“约合美元”按各积分包的积分单价换算，从最大的积分包到最小的积分包。实际积分以生成按钮上显示的为准。"
                : "“Cost in US$” uses the credit price of each credit pack, from the largest pack to the smallest. The generate button shows the exact cost."}{" "}
            {zh
              ? "我们如何对比：参数与积分全部直读站内实时配置（核验日期见文首），不含任何第三方联盟推广链接。"
              : "How we compare: every spec and credit figure reads live from our generator and billing config (verified on the date above), with zero affiliate links."}{" "}
            {image || audio ? (
              <Link className="cmp-more" href={href("/pricing")}>
                {zh ? "查看积分包和价格 →" : "See credit packs and pricing →"}
              </Link>
            ) : (
              <Link className="cmp-more" href={href("/video-cost-calculator")}>
                {zh ? "用免费 AI 视频成本计算器估算月度预算 →" : "Estimate your monthly budget with our free AI Video Cost Calculator →"}
              </Link>
            )}
          </p>
        </section>

        <div className="cmp-picks">
          {[
            { model: page.a, items: page.pickA },
            { model: page.b, items: page.pickB },
          ].map(({ model, items }) => (
            <section key={model.slug} className="help-section cmp-pick">
              <h2>{page.pickTitle(model.name)}</h2>
              <ul>
                {items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <Link className="cmp-more" href={href(landingHref(model.slug))}>
                {zh ? `${model.name} 详细介绍和价格` : `${model.name}: details and pricing`}
              </Link>
            </section>
          ))}
        </div>

        <section className="help-section" aria-labelledby="cmp-test">
          <h2 id="cmp-test">{zh ? `如何用同一句提示词实测 ${page.a.name} 和 ${page.b.name}` : `How to test ${page.a.name} and ${page.b.name} side by side`}</h2>
          <ul>
            <li>
              {image
                ? zh
                  ? `固定同一句提示词和画面比例：保持主体、构图和光线描述完全一致，先用 ${page.a.name} 出一张，再切换到 ${page.b.name} 出同一张，只对比细节、文字渲染和风格。`
                  : `Keep one prompt and aspect ratio fixed: make an image on ${page.a.name}, then switch to ${page.b.name} on the same credit balance so you compare detail, text rendering and style fairly.`
                : audio
                  ? zh
                    ? `固定同一段脚本和语气说明：先用 ${page.a.name} 生成一段，再切换到 ${page.b.name} 生成相同内容，只对比情绪、停顿和发音清晰度。`
                    : `Keep one script and delivery instruction fixed: run it on ${page.a.name}, then switch to ${page.b.name} so you compare emotion, pacing and clarity fairly.`
                  : zh
                ? `固定同一句提示词和画面比例（如 16:9 或 9:16）：保持主体、动作、镜头运动和光线描述完全一致，先用 ${page.a.name} 生成一条，再切换到 ${page.b.name} 跑同一条，只对比画质、动作自然度和声音表现。`
                : `Keep one prompt and aspect ratio (16:9 or 9:16) fixed: run a clip on ${page.a.name}, then switch to ${page.b.name} on the same credit balance so you compare motion, look and sound fairly.`}
            </li>
            <li>
              {image
                ? zh
                  ? "先从最低画质开始测：在生成器里调整画质和分辨率时，按钮会实时显示准确积分；确认风格对路后再升到更高分辨率，不浪费额度。"
                  : "Start on each model's lowest quality: the generate button updates exact credits live as you change quality or resolution, so you only spend more once the prompt works."
                : audio
                  ? zh
                    ? "先从短脚本和起步音色开始测：生成器会按文本长度显示准确积分，确认声音方向后再处理完整旁白。"
                    : "Start with a short script and a default voice: the generator shows exact credits from text length, so you can approve the delivery before a full voiceover."
                  : zh
                ? "先从起步档位开始测：在生成器里调整时长和画质时，按钮会实时显示准确积分；确认风格对路后再升级到更高分辨率或更长时长，不浪费额度。"
                : "Start on each model's lowest settings: the generate button updates exact credits live as you change length or resolution, so you only spend more once the prompt works."}
            </li>
            <li>
              {zh
                ? "同一个积分余额按需切换，失败自动退回：无需为两个模型分别开通月付订阅，支持 US$4.9 起一次性积分包（365 天有效），任意一次上游失败都会自动退回所占积分。"
                : "One shared wallet with automatic refunds: you do not need two separate subscriptions — pay-as-you-go packs start at US$4.9 (365-day validity) and any failed run refunds automatically."}
            </li>
            <li>
              {image
                ? zh
                  ? "从 3 个实战维度做最终取舍：人物脸部和商品细节是否准确、画面里的文字是否清晰可读、多张参考图时主体是否保持一致。"
                  : "Judge the two images on three practical checks: accuracy of faces and product detail, legibility of any text in the picture, and how well the subject holds across reference images."
                : audio
                  ? zh
                    ? "从 3 个实战维度做最终取舍：语气情绪、停顿节奏和关键词发音是否符合脚本要求。"
                    : "Judge the two voice tracks on three practical checks: emotional tone, pacing and pronunciation of the words your script needs to land."
                  : zh
                ? "从 3 个实战维度做最终取舍：重点看主体脸部与商品细节是否稳定、镜头运动是否顺滑自然，以及声音与画面节奏是否合拍；确认胜出模型后再批量生成商业交付版本，付费方案均支持无水印导出。"
                : "Judge the two clips on three practical checks: subject stability, camera motion smoothness, and audio-visual timing — then scale up to full commercial watermark-free exports on the winning model."}
            </li>
          </ul>
        </section>

        <section className="help-section" aria-labelledby="cmp-faq">
          <h2 id="cmp-faq">{zh ? "常见问题" : "Questions"}</h2>
          <div className="cmp-faq">
            {page.faqs.map((faq, index) => (
              <details key={faq.q} open={index === 0}>
                <summary>{faq.q}</summary>
                <p>{faq.a}</p>
              </details>
            ))}
          </div>
        </section>

        <aside className="help-more">
          <h2>{zh ? "相关页面" : "Related pages"}</h2>
          <ul>
            <li>
              <Link href={href(landingHref(page.a.slug))}>{page.a.name}</Link>
            </li>
            <li>
              <Link href={href(landingHref(page.b.slug))}>{page.b.name}</Link>
            </li>
            <li>
              <Link href={href("/pricing")}>{zh ? "价格" : "Pricing"}</Link>
            </li>
            <li>
              {image ? <Link href={href("/image")}>{zh ? "AI 图片生成" : "AI image generator"}</Link> : audio ? <Link href={href("/audio")}>{zh ? "AI 配音与语音" : "AI voice generator"}</Link> : <Link href={href("/text-to-video")}>{zh ? "AI 文字生成视频" : "Text to video AI"}</Link>}
            </li>
          </ul>
        </aside>
      </article>
    </div>
  );
}
