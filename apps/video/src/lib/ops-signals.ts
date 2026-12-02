// Signals for the Feishu 「用户报错同步」 card (scripts/site-ops-report.mjs in the
// repository root reads them from D1 and posts them to the group).
//
// - api_error: any /api/ response with status >= 500, recorded by the Worker
//   entry (custom-worker.ts) so no route has to change.
// - generation_blocked: a generation request turned away before it started
//   (not signed in, not enough credits, content check, generation switched off).
// - The Worker's 10-minute cron wakes the report workflow on GitHub when there
//   is something new, because GitHub's own schedule is often hours late.
//
// Nothing here stores a user id, an email, a prompt or a URL query string.
// Kept free of "@/..." imports: custom-worker.ts bundles it directly.

export type OpsEvent = {
  name: "api_error" | "generation_blocked";
  properties: Record<string, string>;
};

type D1Like = {
  prepare(sql: string): { bind(...values: unknown[]): { run(): Promise<unknown>; first<T = unknown>(): Promise<T | null> } };
};

export const GENERATION_ENDPOINTS = ["/api/v1/video/generate", "/api/v1/media/generate", "/api/v1/creative-space/agent"];

const BLOCK_REASONS: Record<string, string> = {
  INSUFFICIENT_CREDITS: "积分不足",
  UNAUTHORIZED: "未登录",
  CONTENT_BLOCKED: "内容审核拦下",
  GENERATION_DISABLED: "预览站未开放生成",
  IMAGE_URL_NOT_ALLOWED: "参考图地址不允许",
  INVALID_REQUEST: "参数不合规",
  PROMPT_TOO_LONG: "提示词太长",
};

function clip(value: unknown, max = 200): string {
  return String(value ?? "")
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "[邮箱]")
    .replace(/https?:\/\/\S+/g, "[链接]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function errorBody(text: string): { message?: string; code?: string } {
  try {
    const body = JSON.parse(text);
    const error = body?.error;
    if (typeof error === "string") return { message: error };
    return { message: error?.message, code: error?.details?.code ?? error?.code };
  } catch {
    return { message: text };
  }
}

/** Which /api/ responses become an event. `requestJson` is the generation request body, if read. */
export function opsEventFor(input: {
  method: string;
  path: string;
  status: number;
  responseText: string;
  requestJson?: Record<string, unknown> | null;
}): OpsEvent | null {
  const { method, path, status } = input;
  if (!path.startsWith("/api/")) return null;
  // Provider callbacks and the cron's own reconcile call report through the failed generation instead.
  if (path.startsWith("/api/v1/video/callback") || path === "/api/v1/video/reconcile") return null;
  const { message, code } = errorBody(input.responseText);
  const model = typeof input.requestJson?.model === "string" ? clip(input.requestJson.model, 60) : "";
  const feature = typeof input.requestJson?.mediaType === "string" ? clip(input.requestJson.mediaType, 20)
    : path === "/api/v1/video/generate" ? "video" : path === "/api/v1/creative-space/agent" ? "canvas" : "";
  const common = { endpoint: path, status: String(status), ...(model ? { model } : {}), ...(feature ? { feature } : {}) };

  if (status >= 500 && code !== "GENERATION_DISABLED") {
    return { name: "api_error", properties: { ...common, message: clip(message) } };
  }
  if (method === "POST" && GENERATION_ENDPOINTS.includes(path) && status >= 400) {
    const key = code || (status === 401 ? "UNAUTHORIZED" : "");
    return { name: "generation_blocked", properties: { ...common, reason: BLOCK_REASONS[key] ?? (key || `HTTP ${status}`) } };
  }
  return null;
}

export async function recordOpsEvent(db: D1Like | undefined, event: OpsEvent): Promise<void> {
  if (!db) return;
  await db
    .prepare("INSERT INTO analytics_events (event_name, properties) VALUES (?, ?)")
    .bind(event.name, JSON.stringify(event.properties))
    .run();
}

/** New failures or site errors since `since` (unix seconds). */
export async function hasNewProblems(db: D1Like, since: number): Promise<boolean> {
  const failed = await db
    .prepare("SELECT 1 AS hit FROM videos WHERE status = 'FAILED' AND updated_at >= ? LIMIT 1")
    .bind(since)
    .first();
  if (failed) return true;
  const events = await db
    .prepare("SELECT 1 AS hit FROM analytics_events WHERE event_name IN ('client_error','api_error') AND occurred_at >= ? LIMIT 1")
    .bind(since)
    .first()
    .catch(() => null);
  return Boolean(events);
}

/** The cron run just after 09:00 Beijing (01:00 UTC) also wakes the report for the daily card. */
export function isDailyReportSlot(now: Date): boolean {
  return now.getUTCHours() === 1 && now.getUTCMinutes() < 10;
}

/**
 * Starts .github/workflows/site-ops-report.yml. OPS_GITHUB_TOKEN: a fine-grained token for
 * this repository with "Actions: Read and write" only. OPS_GITHUB_REPO defaults to uNreal404-Mac/aivd.
 */
export async function dispatchOpsReport(
  env: { OPS_GITHUB_TOKEN?: string; OPS_GITHUB_REPO?: string },
  fetchImpl: typeof fetch = fetch,
): Promise<number> {
  const repo = env.OPS_GITHUB_REPO || "uNreal404-Mac/aivd";
  const response = await fetchImpl(`https://api.github.com/repos/${repo}/actions/workflows/site-ops-report.yml/dispatches`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${env.OPS_GITHUB_TOKEN}`,
      accept: "application/vnd.github+json",
      "user-agent": "aivd-ops-cron",
      "content-type": "application/json",
    },
    body: JSON.stringify({ ref: "main" }),
  });
  return response.status;
}
