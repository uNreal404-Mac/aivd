import { ProviderBusyError, ProviderRejectedError, type AIVideoProvider, type VideoGenerationParams, type VideoTaskResponse } from "../types";
import { getProviderConfig, getProviderModelId, transformParamsForProvider } from "../model-mapping";

/**
 * SandBase unified Run API (https://www.sandbase.ai/openapi.json).
 *
 * POST /v1/run  { model, ...fields, webhook_url? } -> 202 { id, status, model }
 * GET  /v1/run/{id}                                -> { id, status, outputs?: [{ url, content_type }], error? }
 *
 * status is one of pending | running | completed | failed | timeout. A
 * completed run can briefly report `running` while its files are still being
 * copied, and a completed response without `outputs` means "not transferred
 * yet", so both stay pending here. Failed runs are not charged by SandBase.
 *
 * Market models with `provider: "sandbase"` are submitted through
 * createSandbaseRun(); the legacy-mapped Veo 3.1 and Wan 2.6 use createTask().
 */
export const SANDBASE_BASE_URL = "https://api.sandbase.ai";

type SandbaseRun = {
  id?: string;
  status?: string;
  outputs?: Array<{ url?: unknown }>;
  error?: { type?: string; message?: string } | string;
};

/** A 4xx other than 408/429 means SandBase created nothing. */
function isDefiniteRejection(status: number): boolean {
  return status >= 400 && status < 500 && status !== 408 && status !== 429;
}

async function readJson(response: Response): Promise<any> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function errorText(body: any, status: number): string {
  if (typeof body?.error === "string") return body.error;
  if (typeof body?.error?.message === "string") return body.error.message;
  return `SandBase API error: ${status}`;
}

/**
 * Submit a run and return its id. Throws ProviderRejectedError when nothing was
 * created, or its ProviderBusyError subclass when SandBase is at its limit.
 */
export async function createSandbaseRun(
  task: { model: string; input: Record<string, unknown> },
  webhookUrl: string | undefined,
  apiKey: string,
): Promise<string> {
  const response = await fetch(`${SANDBASE_BASE_URL}/v1/run`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      ...task.input,
      model: task.model,
      ...(webhookUrl && /^https:\/\//i.test(webhookUrl) ? { webhook_url: webhookUrl } : {}),
    }),
  });
  const body = await readJson(response);
  if (!response.ok) {
    const message = errorText(body, response.status);
    // 429 (rate or concurrency limit) creates nothing: the run can be retried.
    if (response.status === 429) throw new ProviderBusyError(message);
    if (isDefiniteRejection(response.status)) throw new ProviderRejectedError(message, response.status);
    throw new Error(message);
  }
  const id = typeof body?.id === "string" ? body.id : "";
  if (!id) throw new Error("SandBase returned no run id");
  return id;
}

/** Map a SandBase run body to the shared task shape. Exported for tests. */
export function mapSandbaseRun(run: SandbaseRun, fallbackId = ""): VideoTaskResponse {
  const taskId = typeof run?.id === "string" && run.id ? run.id : fallbackId;
  const urls = Array.isArray(run?.outputs)
    ? run.outputs.map((item) => item?.url).filter((url): url is string => typeof url === "string" && url.length > 0)
    : [];
  const status = run?.status;
  if (status === "completed" && urls.length > 0) {
    return { taskId, provider: "sandbase", status: "completed", videoUrl: urls[0], resultUrls: urls, raw: run };
  }
  if (status === "failed" || status === "timeout") {
    const message =
      typeof run.error === "string" ? run.error : run.error?.message || (status === "timeout" ? "Generation timed out" : "Generation failed");
    return { taskId, provider: "sandbase", status: "failed", error: { code: status, message }, raw: run };
  }
  return { taskId, provider: "sandbase", status: status === "running" ? "processing" : "pending", raw: run };
}

export class SandbaseProvider implements AIVideoProvider {
  name = "sandbase";
  supportImageToVideo = false;

  constructor(private apiKey: string) {}

  /** Legacy-mapped models (Veo 3.1, Wan 2.6); market models use createSandbaseRun(). */
  async createTask(params: VideoGenerationParams): Promise<VideoTaskResponse> {
    const internalModelId = params.model ?? "";
    if (!getProviderConfig(internalModelId, "sandbase")?.supported) {
      throw new ProviderRejectedError(`Model ${internalModelId} is not available on SandBase`);
    }
    const model = getProviderModelId(internalModelId, "sandbase", params);
    const input = transformParamsForProvider(internalModelId, "sandbase", params);
    const taskId = await createSandbaseRun({ model, input }, params.callbackUrl, this.apiKey);
    return { taskId, provider: "sandbase", status: "pending" };
  }

  async getTaskStatus(taskId: string): Promise<VideoTaskResponse> {
    const response = await fetch(`${SANDBASE_BASE_URL}/v1/run/${encodeURIComponent(taskId)}`, {
      headers: { Authorization: `Bearer ${this.apiKey}` },
    });
    const body = await readJson(response);
    if (!response.ok) throw new Error(errorText(body, response.status));
    return mapSandbaseRun(body, taskId);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  parseCallback(payload: any): VideoTaskResponse {
    // The webhook carries the same run object as GET /v1/run/{id}.
    return mapSandbaseRun(payload?.data && typeof payload.data === "object" ? payload.data : payload);
  }
}

// ---------------------------------------------------------------------------
// Account money, for the admin: balance, spend and per-task cost. All amounts
// are USD. Every call returns null instead of throwing, so the admin page
// still renders when SandBase is slow or the key is missing.
// ---------------------------------------------------------------------------

const usd = (value: unknown): number | null => {
  const amount = typeof value === "string" || typeof value === "number" ? Number(value) : Number.NaN;
  return Number.isFinite(amount) ? amount : null;
};

async function sandbaseGet(path: string, apiKey: string): Promise<any> {
  try {
    const response = await fetch(`${SANDBASE_BASE_URL}${path}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(8_000),
    });
    return response.ok ? await readJson(response) : null;
  } catch {
    return null;
  }
}

/** GET /v1/account/balance: what is left on the account. */
export async function getSandbaseBalance(apiKey: string): Promise<{ balance: number; creditLimit: number | null; alertThreshold: number | null } | null> {
  const body = await sandbaseGet("/v1/account/balance", apiKey);
  const balance = usd(body?.balance);
  if (balance === null) return null;
  return { balance, creditLimit: usd(body?.credit_limit), alertThreshold: usd(body?.alert_threshold) };
}

/** GET /v1/tasks/{id}/cost: what one generation cost; `settled` false means the amount is still an estimate. */
export async function getSandbaseTaskCost(taskId: string, apiKey: string): Promise<{ cost: number; settled: boolean } | null> {
  const body = await sandbaseGet(`/v1/tasks/${encodeURIComponent(taskId)}/cost`, apiKey);
  const cost = usd(body?.settled ? body?.cost : body?.estimated_cost ?? body?.cost);
  return cost === null ? null : { cost, settled: Boolean(body?.settled) };
}

export type SandbaseSpendRange = "24h" | "7d" | "30d";

/** Sum of user_cost over GET /v1/account/history for a rolling range; `complete` is false when paging stopped early. */
export async function getSandbaseSpend(apiKey: string, range: SandbaseSpendRange, maxPages = 30): Promise<{ total: number; runs: number; complete: boolean } | null> {
  let total = 0;
  let runs = 0;
  for (let page = 1; page <= maxPages; page++) {
    const body = await sandbaseGet(`/v1/account/history?range=${range}&page=${page}&page_size=100`, apiKey);
    if (!body || !Array.isArray(body.items)) return page === 1 ? null : { total, runs, complete: false };
    for (const item of body.items) {
      total += usd(item?.user_cost) ?? 0;
      runs++;
    }
    if (body.items.length < 100 || runs >= Number(body.total ?? 0)) return { total, runs, complete: true };
  }
  return { total, runs, complete: false };
}
