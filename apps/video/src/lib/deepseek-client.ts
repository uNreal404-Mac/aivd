import { ApiError } from "@/lib/api/error";

const DEEPSEEK_ENDPOINT = "https://api.deepseek.com/chat/completions";
const DEEPSEEK_MODEL = "deepseek-flash";
const REQUEST_TIMEOUT_MS = 45_000;

export type DeepSeekContentPart =
  | { type: "text"; text: string }
  | {
      type: "image_url";
      image_url: { url: string; detail?: "low" | "original" };
    };

interface DeepSeekJsonOptions {
  system: string;
  content: DeepSeekContentPart[];
  maxTokens?: number;
  signal?: AbortSignal;
}

function readApiKey(): string {
  const key = process.env.DEEPSEEK_API_KEY?.trim();
  if (!key) {
    throw new ApiError("Content safety service is not configured.", 503, {
      code: "CONTENT_SAFETY_UNAVAILABLE",
    });
  }
  return key;
}

function parseJsonContent(content: unknown): unknown {
  if (typeof content !== "string" || content.trim() === "") {
    throw new Error("DeepSeek returned an empty response");
  }

  const trimmed = content.trim();
  const withoutFence = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "");
  return JSON.parse(withoutFence);
}

/** Output budget for the one retry after a reply that was cut off or empty. */
const RETRY_MAX_TOKENS = 8000;

class IncompleteReplyError extends Error {}

async function requestJson(
  { system, content }: DeepSeekJsonOptions,
  maxTokens: number,
  signal: AbortSignal,
): Promise<unknown> {
  const response = await fetch(DEEPSEEK_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${readApiKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: DEEPSEEK_MODEL,
      temperature: 0,
      max_tokens: maxTokens,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content },
      ],
    }),
    signal,
  });

  if (!response.ok) {
    throw new Error(`DeepSeek request failed with status ${response.status}`);
  }

  const payload = (await response.json()) as {
    choices?: Array<{
      finish_reason?: string;
      message?: { content?: unknown };
    }>;
    usage?: unknown;
  };
  const choice = payload.choices?.[0];
  try {
    return parseJsonContent(choice?.message?.content);
  } catch (error) {
    // A reply that ran out of output budget arrives empty or as half a JSON
    // object. Say so in the log, and let the caller retry with more room.
    throw new IncompleteReplyError(
      `DeepSeek reply was not usable JSON (finish_reason=${choice?.finish_reason ?? "unknown"}, max_tokens=${maxTokens}, usage=${JSON.stringify(payload.usage ?? null)}): ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

export async function callDeepSeekJson(options: DeepSeekJsonOptions): Promise<unknown> {
  const { maxTokens = 1200, signal } = options;
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) abort();
  else signal?.addEventListener("abort", abort, { once: true });
  let timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    try {
      return await requestJson(options, maxTokens, controller.signal);
    } catch (error) {
      if (!(error instanceof IncompleteReplyError) || maxTokens >= RETRY_MAX_TOKENS) throw error;
      console.warn("DeepSeek reply incomplete, retrying with a larger budget", error.message);
      clearTimeout(timeout);
      timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
      return await requestJson(options, RETRY_MAX_TOKENS, controller.signal);
    }
  } catch (error) {
    if (error instanceof ApiError) throw error;
    console.error("DeepSeek safety request failed", error);
    throw new ApiError(
      "Safety review is temporarily unavailable. Please try again later.",
      503,
      { code: "CONTENT_SAFETY_UNAVAILABLE" },
    );
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", abort);
  }
}
