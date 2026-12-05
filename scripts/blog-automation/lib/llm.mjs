/**
 * Pluggable LLM provider for article writing.
 * Configure via env only: BLOG_LLM_PROVIDER, BLOG_LLM_MODEL, BLOG_LLM_API_KEY (or named key).
 * Keys are never logged.
 *
 * SandBase offers LLM tools via its catalog (type=llm). Default provider is
 * "sandbase" when BLOG_LLM_PROVIDER is unset. Network/auth must work for live calls.
 */

function readKey() {
  const named = process.env.BLOG_LLM_KEY_ENV?.trim();
  if (named && process.env[named]) return process.env[named].trim();
  return (
    process.env.BLOG_LLM_API_KEY?.trim() ||
    process.env.SANDBASE_API_KEY?.trim() ||
    ""
  );
}

async function sandbaseChat(prompt, { model, apiKey }) {
  const tool = model || process.env.BLOG_LLM_MODEL || "sandbase_openai_gpt_4o_mini";
  const res = await fetch("https://api.sandbase.ai/v1/run", {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
      "user-agent": "aivd-blog-automation/1.0",
    },
    body: JSON.stringify({
      name: tool,
      arguments: { messages: [{ role: "user", content: prompt }] },
    }),
  });
  if (!res.ok) {
    throw new Error(`sandbase_http_${res.status}`);
  }
  const data = await res.json();
  const text =
    data?.output?.choices?.[0]?.message?.content ||
    data?.output?.text ||
    data?.output ||
    data?.result ||
    "";
  if (typeof text !== "string" || !text.trim()) {
    throw new Error("sandbase_empty_output");
  }
  return text;
}

async function openaiCompatibleChat(prompt, { model, apiKey, baseUrl }) {
  const res = await fetch(`${baseUrl.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: model || "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.4,
    }),
  });
  if (!res.ok) throw new Error(`openai_http_${res.status}`);
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (!text) throw new Error("openai_empty_output");
  return text;
}

export async function generateArticleMarkdown(prompt) {
  const provider = (process.env.BLOG_LLM_PROVIDER || "sandbase").toLowerCase();
  const apiKey = readKey();
  if (!apiKey) {
    throw new Error("missing_llm_api_key");
  }
  const model = process.env.BLOG_LLM_MODEL?.trim();

  if (provider === "sandbase") {
    return sandbaseChat(prompt, { model, apiKey });
  }
  if (provider === "openai" || provider === "compatible") {
    const baseUrl = process.env.BLOG_LLM_BASE_URL || "https://api.openai.com/v1";
    return openaiCompatibleChat(prompt, { model, apiKey, baseUrl });
  }
  throw new Error(`unknown_provider_${provider}`);
}

export function providerStatus() {
  return {
    provider: process.env.BLOG_LLM_PROVIDER || "sandbase",
    model: process.env.BLOG_LLM_MODEL || "(default)",
    hasKey: Boolean(readKey()),
  };
}
