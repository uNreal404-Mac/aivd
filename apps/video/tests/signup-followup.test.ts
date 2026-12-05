import { describe, expect, it, vi } from "vitest";

import {
  buildSignupFollowupEmail,
  runSignupFollowups,
  type FollowupCandidate,
} from "@/lib/growth/signup-followup";

function mockDb(candidates: FollowupCandidate[]) {
  return {
    prepare: () => ({
      bind: () => ({
        all: async () => ({ results: candidates }),
      }),
    }),
  } as unknown as CloudflareEnv["DB"];
}

describe("24h unpaid signup follow-up", () => {
  it("skips quietly when RESEND_API_KEY or RESEND_FROM is unset", async () => {
    const result = await runSignupFollowups({
      db: mockDb([{ id: "u1", email: "user@example.com", name: "Alex", createdAt: 1000 }]),
      env: { RESEND_FROM: "noreply@aivd.ai", SIGNUP_FOLLOWUP_ENABLED: "true" },
    });
    expect(result).toEqual({
      skipped: true,
      reason: "resend_not_configured",
      checked: 0,
      sent: 0,
      failed: 0,
    });
  });

  it("stays off until SIGNUP_FOLLOWUP_ENABLED is true, even with Resend configured", async () => {
    const sendEmail = vi.fn(async () => ({ ok: true as const }));
    const result = await runSignupFollowups({
      db: mockDb([{ id: "u1", email: "user@example.com", name: "Alex", createdAt: 1000 }]),
      env: { RESEND_API_KEY: "re_test_123", RESEND_FROM: "noreply@aivd.ai" },
      sendEmail,
    });
    expect(result).toEqual({ skipped: true, reason: "followup_disabled", checked: 0, sent: 0, failed: 0 });
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("builds a clean email with UTM-tracked pricing and calculator links", () => {
    const email = buildSignupFollowupEmail({ name: "Alex", origin: "https://aivd.ai/" });
    expect(email.subject).toContain("free credits");
    expect(email.html).toContain("Hi Alex,");
    expect(email.html).toContain("https://aivd.ai/pricing?utm_source=email&amp;utm_medium=email&amp;utm_campaign=signup_24h#packs");
    expect(email.text).toContain("https://aivd.ai/video-cost-calculator?utm_source=email&utm_medium=email&utm_campaign=signup_24h");
  });

  it("sends follow-up emails and records idempotent event keys", async () => {
    const sentTo: string[] = [];
    const recorded: Array<{ name: string; userId?: string | null; eventKey?: string | null }> = [];

    const result = await runSignupFollowups({
      db: mockDb([
        { id: "u1", email: "alice@example.com", name: "Alice", createdAt: 1_700_000_000 },
        { id: "u2", email: "bob@example.com", name: null, createdAt: 1_700_000_100 },
      ]),
      env: {
        RESEND_API_KEY: "re_test_123",
        RESEND_FROM: "aivd.ai <hello@aivd.ai>",
        APP_URL: "https://aivd.ai",
        SIGNUP_FOLLOWUP_ENABLED: "true",
      },
      sendEmail: async (payload) => {
        sentTo.push(payload.to);
        return payload.to === "alice@example.com" ? { ok: true } : { ok: false, error: "rate_limit" };
      },
      recordEvent: vi.fn(async (input) => {
        recorded.push({ name: input.name, userId: input.userId, eventKey: input.eventKey });
      }),
    });

    expect(result).toEqual({ skipped: false, checked: 2, sent: 1, failed: 1 });
    expect(sentTo).toEqual(["alice@example.com", "bob@example.com"]);
    expect(recorded).toEqual([
      { name: "signup_followup_sent", userId: "u1", eventKey: "followup_24h:u1" },
    ]);
  });
});
