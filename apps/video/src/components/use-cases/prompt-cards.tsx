import Link from "next/link";

import { CopyPrompt } from "@/components/use-cases/copy-prompt";
import { localizedHref } from "@/lib/locale-path";
import { findNavModel } from "@/lib/nav-models";
import { pick, studioPromptHref, type StudioPrompt } from "@/lib/use-case-pages";

/**
 * Prompt cards: the prompt in full, the model and ratio it opens with, and a
 * button that opens the studio filled in. Studio links are nofollow, like the
 * other ?prompt= links on the site, since robots.txt keeps them uncrawled.
 */
export function PromptCards({ prompts, lang }: { prompts: StudioPrompt[]; lang: string }) {
  const zh = lang === "zh";
  return (
    <ol className="uc-prompts">
      {prompts.map((item) => {
        const model = findNavModel(item.kind, item.modelId);
        const meta = [model?.name, item.aspect, item.audio ? (zh ? "带声音" : "with sound") : null].filter(Boolean).join(" · ");
        return (
          <li key={item.prompt} className="uc-prompt">
            <div className="uc-prompt-head">
              <h3>{pick(item.title, zh)}</h3>
              {meta ? <span className="uc-prompt-meta">{meta}</span> : null}
            </div>
            <p className="uc-prompt-text">{item.prompt}</p>
            {item.note ? <p className="uc-prompt-note">{pick(item.note, zh)}</p> : null}
            <div className="uc-prompt-actions">
              <Link className="uc-try" href={localizedHref(lang, studioPromptHref(item))} rel="nofollow" prefetch={false}>
                {zh ? "用这条提示词生成" : "Use this prompt"}
              </Link>
              <CopyPrompt prompt={item.prompt} zh={zh} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
