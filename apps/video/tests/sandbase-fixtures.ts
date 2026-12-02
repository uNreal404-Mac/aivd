// Shared SandBase wire fixtures: the Run API takes a flat JSON body
// ({ model, ...fields, webhook_url }) at POST /v1/run, answers { id }, and
// reports a run at GET /v1/run/{id}.
import type { Mock } from "vitest";

export const SANDBASE_RUN_URL = "https://api.sandbase.ai/v1/run";

export type SandbaseRunState = {
  id?: string;
  status: "pending" | "running" | "completed" | "failed" | "timeout";
  outputs?: Array<{ url: string }>;
  error?: { message: string };
};

export function jsonReply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status });
}

export const completedRun = (id: string, urls: string[]): SandbaseRunState => ({
  id,
  status: "completed",
  outputs: urls.map((url) => ({ url })),
});
export const failedRun = (id: string, message = "generation failed"): SandbaseRunState => ({
  id,
  status: "failed",
  error: { message },
});

/** Split a submitted Run body back into the { model, input } task it came from. */
export function sentTask(body: unknown): { model: string; input: Record<string, unknown>; webhookUrl?: string } {
  const { model, webhook_url, ...input } = JSON.parse(String(body));
  return { model, input, webhookUrl: webhook_url };
}

type FetchCall = [input: string | URL | Request, init?: RequestInit];

/** Every POST /v1/run the mock received, oldest first. */
export function submittedRuns(mock: Mock<typeof fetch>) {
  return (mock.mock.calls as FetchCall[])
    .filter(([url, init]) => String(url) === SANDBASE_RUN_URL && (init?.method ?? "GET") === "POST")
    .map(([, init]) => sentTask(init?.body));
}

/** The most recent POST /v1/run the mock received. */
export function lastRun(mock: Mock<typeof fetch>) {
  const runs = submittedRuns(mock);
  return runs[runs.length - 1];
}

/**
 * A fetch stand-in that creates runs (ids from `nextId`) and answers status
 * reads from `runs`, a map the test fills before each callback or poll.
 */
export function sandbaseFetch(state: { nextId: () => string; runs: Map<string, SandbaseRunState> }) {
  return async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = String(input);
    if (url === SANDBASE_RUN_URL && init?.method === "POST") return jsonReply({ id: state.nextId() });
    if (url.startsWith(SANDBASE_RUN_URL + "/")) {
      const id = decodeURIComponent(url.slice(SANDBASE_RUN_URL.length + 1));
      return jsonReply(state.runs.get(id) ?? { id, status: "running" });
    }
    throw new Error("Unexpected upstream " + url);
  };
}
