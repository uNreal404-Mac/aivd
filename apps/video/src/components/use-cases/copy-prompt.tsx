"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

/** Copies a prompt; small on purpose so these static pages stay light. */
export function CopyPrompt({ prompt, zh }: { prompt: string; zh: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="uc-copy"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(prompt);
          setCopied(true);
          setTimeout(() => setCopied(false), 1400);
        } catch {
          setCopied(false);
        }
      }}
    >
      {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      {copied ? (zh ? "已复制" : "Copied") : zh ? "复制" : "Copy"}
    </button>
  );
}
