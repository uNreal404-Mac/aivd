import { ProviderRejectedError, type AIVideoProvider, type VideoGenerationParams, type VideoTaskResponse } from "../types";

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
 * Only market models with `provider: "sandbase"` use this (Midjourney today);
 * they are submitted through createSandbaseRun(), not createTask().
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

/** Submit a run and return its id. Throws ProviderRejectedError when nothing was created. */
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

  async createTask(_params: VideoGenerationParams): Promise<VideoTaskResponse> {
    throw new Error("SandBase models are submitted through createSandbaseRun()");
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
