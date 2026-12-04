"use client";

type BrowserGenerationDiagnostic = {
  accountId: string;
  route: "media" | "video";
  stage: string;
  requestKey?: string;
  model?: string;
  status?: number;
  code?: string;
  reason?: string;
  clientAt?: number;
  reportId?: string;
};

const STORAGE_KEY = "aivd:generation-diagnostics";
let flushing = false;
let memoryQueue: BrowserGenerationDiagnostic[] = [];

function readQueue(): BrowserGenerationDiagnostic[] {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(value) ? value.slice(-10) as BrowserGenerationDiagnostic[] : memoryQueue;
  } catch { return memoryQueue; }
}

function saveQueue(queue: BrowserGenerationDiagnostic[]): void {
  memoryQueue = queue.slice(-10);
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(queue.slice(-10))); } catch { /* Browser storage may be disabled. */ }
}

/** Keeps a failed report until the next online attempt, without storing prompt or media. */
export function reportGenerationFailure(input: BrowserGenerationDiagnostic): void {
  if (typeof window === "undefined" || !input.accountId) return;
  const report = { ...input, clientAt: input.clientAt ?? Date.now(), reportId: input.reportId ?? crypto.randomUUID() };
  saveQueue([...readQueue(), report]);
  void flushGenerationFailures();
  window.addEventListener("online", () => { void flushGenerationFailures(); }, { once: true });
}

export async function flushGenerationFailures(): Promise<void> {
  if (typeof window === "undefined" || flushing) return;
  flushing = true;
  try {
    let queue = readQueue();
    while (queue.length) {
      let response: Response;
      try {
        response = await fetch("/api/v1/generation/diagnostic", {
          method: "POST", headers: { "Content-Type": "application/json" },
          credentials: "same-origin", body: JSON.stringify(queue[0]), keepalive: true,
        });
      } catch { break; }
      if (response.status !== 204 && response.status !== 400 && response.status !== 409) break;
      queue = readQueue().filter((item) => item.reportId !== queue[0].reportId);
      saveQueue(queue);
    }
  } finally { flushing = false; }
}
