import { analyticsEvents, db } from "@/db";
import { ApiError } from "@/lib/api/error";
import { getCloudflareContext } from "@opennextjs/cloudflare";

export type GenerationDiagnostic = {
  source: "server" | "browser";
  route: "media" | "video";
  stage: string;
  userId?: string | null;
  claimedAccountId?: string | null;
  requestKey?: string | null;
  model?: string | null;
  status?: number | null;
  code?: string | null;
  reason?: string | null;
  errorName?: string | null;
  cfRay?: string | null;
  clientAt?: number | null;
  reportId?: string | null;
};

const safeIdentifier = (value: string | null | undefined, pattern: RegExp, limit = 80) =>
  typeof value === "string" && value.length <= limit && pattern.test(value) ? value : undefined;

/** Only operational metadata is stored; never prompts, media URLs or exception messages. */
export async function recordGenerationDiagnostic(input: GenerationDiagnostic): Promise<boolean> {
  const properties = {
    source: input.source,
    route: input.route,
    stage: safeIdentifier(input.stage, /^[a-z_]{1,40}$/),
    requestKey: /^[0-9a-f-]{36}$/i.test(input.requestKey ?? "") ? input.requestKey : undefined,
    model: safeIdentifier(input.model, /^[a-zA-Z0-9._/-]{1,80}$/),
    status: input.status ?? undefined,
    code: safeIdentifier(input.code, /^[A-Z0-9_]{1,80}$/),
    reason: safeIdentifier(input.reason, /^[a-z_]{1,80}$/),
    errorName: safeIdentifier(input.errorName, /^[a-zA-Z0-9_]{1,80}$/),
    cfRay: safeIdentifier(input.cfRay, /^[a-zA-Z0-9-]{1,80}$/),
    claimedAccountId: safeIdentifier(input.claimedAccountId, /^[a-zA-Z0-9_-]{1,128}$/, 128),
    clientAt: input.clientAt ?? undefined,
  };
  try {
    await db.insert(analyticsEvents).values({
      eventName: "generation_diagnostic",
      userId: input.userId ?? null,
      eventKey: input.reportId && /^[0-9a-f-]{36}$/i.test(input.reportId) ? `generation-diagnostic:${input.reportId}` : null,
      properties: JSON.stringify(properties),
    }).onConflictDoNothing();
    return true;
  } catch (error) {
    // If D1 is the failed dependency, preserve the same metadata in Worker logs.
    console.error("[generation-diagnostic] D1 write failed", properties, error);
    return false;
  }
}

/** A failed diagnostic write must not make an already failed generation slower. */
export function recordGenerationDiagnosticInBackground(input: GenerationDiagnostic): void {
  const task = recordGenerationDiagnostic(input);
  try {
    getCloudflareContext().ctx.waitUntil(task);
  } catch {
    // Tests and non-Worker runtimes have no request context; task still runs.
    void task;
  }
}

export function generationErrorCode(error: unknown): string | undefined {
  if (!(error instanceof ApiError) || !error.details || typeof error.details !== "object") return undefined;
  const code = (error.details as { code?: unknown }).code;
  return typeof code === "string" ? code : undefined;
}
