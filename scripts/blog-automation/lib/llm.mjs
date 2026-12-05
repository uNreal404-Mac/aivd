/**
 * Text generation. Default provider: SandBase through the installed `sandbase`
 * CLI, which holds the key itself (nothing here reads or prints it). Default
 * model: Gemini 2.5 Flash-Lite, US$0.10 / US$0.40 per 1M input / output tokens
 * (`sandbase inspect`, 2026-12-04). BLOG_LLM_PROVIDER=openai keeps the
 * OpenAI-compatible path.
 *
 * Every call is reserved against the spend ledger before it is made.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const DEFAULT_MODEL = "sandbase_google_gemini_2_5_flash_lite";
/** US$ per 1M tokens. Used for reservations and when a run reports no cost. */
export const PRICES = {
  sandbase_google_gemini_2_5_flash_lite: { input: 0.1, output: 0.4 },
  sandbase_deepseek_deepseek_v3_2: { input: 0.252, output: 0.378 },
  sandbase_openai_gpt_4_1_nano: { input: 0.1, output: 0.4 },
  sandbase_alibaba_qwen3_7_flash: { input: 0.03, output: 0.13 },
};
const MAX_TOKENS = 3000;

/** Pessimistic: 3 characters per token. */
export const tokensIn = (text) => Math.ceil(String(text).length / 3);

export function priceOf(model, inputTokens, outputTokens) {
  const price = PRICES[model];
  if (!price) throw new Error(`no price on file for ${model}; add it to PRICES so the spend cap holds`);
  return (inputTokens * price.input + outputTokens * price.output) / 1_000_000;
}

function sandbaseCli(args) {
  return new Promise((resolve, reject) => {
    const child = spawn("sandbase", args, { env: { ...process.env, NODE_USE_ENV_PROXY: "1" } });
    let stdout = "";
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.resume();
    const timer = setTimeout(() => child.kill("SIGKILL"), 240_000);
    child.on("error", reject);
    child.on("close", (code) => {
      clearTimeout(timer);
      const start = stdout.indexOf("{");
      if (code !== 0 || start < 0) return reject(new Error(`sandbase_exit_${code}`));
      try {
        resolve(JSON.parse(stdout.slice(start)));
      } catch {
        reject(new Error("sandbase_bad_json"));
      }
    });
  });
}

async function sandbaseChat(prompt, model, runCli) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "aivd-blog-"));
  const input = path.join(dir, "input.json");
  try {
    fs.writeFileSync(input, JSON.stringify({ messages: [{ role: "user", content: prompt }], max_tokens: MAX_TOKENS, temperature: 0.7 }));
    const data = await runCli(["run", model, "-f", input, "-w", "--timeout", "180", "-j"]);
    const text = (data.output ?? []).map((part) => part?.value ?? "").join("");
    if (data.status !== "completed" || !text.trim()) throw new Error(`sandbase_${data.status || "empty_output"}`);
    return { text, cost: Number(data.cost) > 0 ? Number(data.cost) : null };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function openaiCompatibleChat(prompt, model) {
  const apiKey = process.env.BLOG_LLM_API_KEY?.trim();
  if (!apiKey) throw new Error("missing_llm_api_key");
  const base = (process.env.BLOG_LLM_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
    body: JSON.stringify({ model, messages: [{ role: "user", content: prompt }], max_tokens: MAX_TOKENS, temperature: 0.7 }),
  });
  if (!res.ok) throw new Error(`openai_http_${res.status}`);
  const text = (await res.json())?.choices?.[0]?.message?.content;
  if (!text) throw new Error("openai_empty_output");
  return { text, cost: null };
}

/** Returns { text, cost }. Throws SpendCapError without calling when a cap would be passed. */
export async function generate(prompt, { ledger, model = process.env.BLOG_LLM_MODEL?.trim() || DEFAULT_MODEL, runCli = sandbaseCli } = {}) {
  const provider = (process.env.BLOG_LLM_PROVIDER || "sandbase").toLowerCase();
  const worst = priceOf(model, tokensIn(prompt), MAX_TOKENS);
  const reservation = ledger.reserve(worst);
  let result;
  try {
    result = provider === "sandbase" ? await sandbaseChat(prompt, model, runCli) : await openaiCompatibleChat(prompt, model);
  } catch (error) {
    // A failed run may still have been billed: count it at the worst case.
    ledger.settle(reservation, worst, { model, failed: true });
    throw error;
  }
  const cost = result.cost ?? priceOf(model, tokensIn(prompt), tokensIn(result.text));
  ledger.settle(reservation, cost, { model });
  return { text: result.text, cost };
}
