import { sanitizeClientError } from "@/lib/client-error";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 8_000;

/**
 * Receives error reports from the browser (see lib/client-error.ts) and writes
 * one line to the Worker's logs, so "the page showed an error" can be looked up
 * afterwards. It stores nothing and always answers 204.
 */
export async function POST(request: Request) {
  try {
    const text = await request.text();
    if (text.length <= MAX_BODY_BYTES) {
      const report = sanitizeClientError(JSON.parse(text));
      if (report) {
        console.error(
          "[client-error]",
          JSON.stringify({
            ...report,
            signedIn: (request.headers.get("cookie") ?? "").includes("session_token"),
            country: request.headers.get("cf-ipcountry") ?? undefined,
            userAgent: (request.headers.get("user-agent") ?? "").slice(0, 200),
          }),
        );
      }
    }
  } catch {
    // Malformed report: nothing to log.
  }
  return new Response(null, { status: 204 });
}
