/**
 * Minimal markdown → safe HTML for blog posts.
 * Strips raw HTML/script before rendering; only a small allowlist of constructs.
 */

const HTML_TAG = /<\/?[a-zA-Z][^>]*>/g;
const SCRIPTISH = /javascript\s*:|data\s*:|vbscript\s*:/gi;

/** Strip raw HTML tags and dangerous URL schemes from author markdown. */
export function sanitizeMarkdownSource(source: string): string {
  return source
    .replace(HTML_TAG, "")
    .replace(SCRIPTISH, "")
    .replace(/\u0000/g, "");
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeHref(href: string): string | null {
  const trimmed = href.trim();
  if (!trimmed || SCRIPTISH.test(trimmed)) return null;
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith("/") || trimmed.startsWith("#")) {
    return trimmed;
  }
  return null;
}

function inline(text: string): string {
  let out = escapeHtml(text);
  out = out.replace(
    /\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g,
    (_m, label: string, href: string) => {
      const safe = safeHref(href);
      if (!safe) return escapeHtml(label);
      const rel = safe.startsWith("http") ? ' rel="noopener noreferrer"' : "";
      const target = safe.startsWith("http") ? ' target="_blank"' : "";
      return `<a href="${escapeHtml(safe)}"${target}${rel}>${escapeHtml(label)}</a>`;
    },
  );
  out = out.replace(/`([^`]+)`/g, (_m, code: string) => `<code>${escapeHtml(code)}</code>`);
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  return out;
}

/**
 * Render sanitized markdown to HTML. No raw HTML passthrough.
 * Supports headings, paragraphs, lists, fenced code, horizontal rules, links, bold/italic/code.
 */
export function renderBlogMarkdown(source: string): string {
  const clean = sanitizeMarkdownSource(source).replace(/\r\n/g, "\n");
  const lines = clean.split("\n");
  const html: string[] = [];
  let i = 0;
  let inCode = false;
  let codeBuf: string[] = [];
  let listType: "ul" | "ol" | null = null;
  let listBuf: string[] = [];

  const flushList = () => {
    if (!listType || listBuf.length === 0) {
      listType = null;
      listBuf = [];
      return;
    }
    html.push(`<${listType}>${listBuf.map((item) => `<li>${inline(item)}</li>`).join("")}</${listType}>`);
    listType = null;
    listBuf = [];
  };

  while (i < lines.length) {
    const line = lines[i] ?? "";

    if (line.startsWith("```")) {
      if (inCode) {
        html.push(`<pre><code>${escapeHtml(codeBuf.join("\n"))}</code></pre>`);
        codeBuf = [];
        inCode = false;
      } else {
        flushList();
        inCode = true;
      }
      i += 1;
      continue;
    }
    if (inCode) {
      codeBuf.push(line);
      i += 1;
      continue;
    }

    if (/^---+$/.test(line.trim()) || /^\*\*\*+$/.test(line.trim())) {
      flushList();
      html.push("<hr />");
      i += 1;
      continue;
    }

    const heading = /^(#{1,3})\s+(.+)$/.exec(line);
    if (heading) {
      flushList();
      const level = heading[1]!.length;
      html.push(`<h${level}>${inline(heading[2]!.trim())}</h${level}>`);
      i += 1;
      continue;
    }

    const ul = /^[-*]\s+(.+)$/.exec(line);
    if (ul) {
      if (listType && listType !== "ul") flushList();
      listType = "ul";
      listBuf.push(ul[1]!);
      i += 1;
      continue;
    }

    const ol = /^\d+\.\s+(.+)$/.exec(line);
    if (ol) {
      if (listType && listType !== "ol") flushList();
      listType = "ol";
      listBuf.push(ol[1]!);
      i += 1;
      continue;
    }

    if (line.trim() === "") {
      flushList();
      i += 1;
      continue;
    }

    flushList();
    const para: string[] = [line];
    i += 1;
    while (i < lines.length) {
      const next = lines[i] ?? "";
      if (
        next.trim() === "" ||
        next.startsWith("#") ||
        next.startsWith("```") ||
        /^[-*]\s+/.test(next) ||
        /^\d+\.\s+/.test(next) ||
        /^---+$/.test(next.trim())
      ) {
        break;
      }
      para.push(next);
      i += 1;
    }
    html.push(`<p>${inline(para.join(" "))}</p>`);
  }

  flushList();
  if (inCode) {
    html.push(`<pre><code>${escapeHtml(codeBuf.join("\n"))}</code></pre>`);
  }
  return html.join("\n");
}

/** Word count for QA (rough: whitespace-separated tokens after stripping markdown punctuation). */
export function markdownWordCount(source: string): number {
  const plain = sanitizeMarkdownSource(source)
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[#*`[\]()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!plain) return 0;
  return plain.split(" ").length;
}
