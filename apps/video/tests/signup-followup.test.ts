import { describe, expect, it, vi } from "vitest";

import {
  buildUnsubscribeUrl,
  signUnsubscribe,
  unsubscribeSecret,
  verifyUnsubscribe,
} from "@/lib/growth/email-preferences";
import {
  buildSignupFollowupEmail,
  findDueFollowupUsers,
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
      env: { RESEND_FROM: "noreply@aivd.ai" },
    });
    expect(result).toEqual({
      skipped: true,
      reason: "resend_not_configured",
      checked: 0,
      sent: 0,
      failed: 0,
    });
  });

  it("builds a clean email with UTM-tracked pricing and calculator links", () => {
    const email = buildSignupFollowupEmail({
      name: "Alex",
      origin: "https://aivd.ai/",
      unsubscribeUrl: "https://aivd.ai/api/v1/growth/unsubscribe?u=u1&t=abc",
    });
    expect(email.subject).toContain("20 free credits");
    expect(email.html).toContain("Hi Alex,");
    expect(email.html).toContain("https://aivd.ai/pricing?utm_source=email&amp;utm_medium=email&amp;utm_campaign=signup_24h#packs");
    expect(email.text).toContain("https://aivd.ai/video-cost-calculator?utm_source=email&utm_medium=email&utm_campaign=signup_24h");
  });

  it("always carries an unsubscribe link and says why the email was sent", () => {
    const unsubscribeUrl = "https://aivd.ai/api/v1/growth/unsubscribe?u=u1&t=abc";
    const email = buildSignupFollowupEmail({ name: null, origin: "https://aivd.ai", unsubscribeUrl });
    expect(email.text).toContain(`Unsubscribe: ${unsubscribeUrl}`);
    expect(email.html).toContain('href="https://aivd.ai/api/v1/growth/unsubscribe?u=u1&amp;t=abc"');
    expect(email.text).toContain("because you created an aivd.ai account");
  });

  it("makes no claim about how many images the free credits buy, and states the refund conditions", () => {
    const email = buildSignupFollowupEmail({ name: null, origin: "https://aivd.ai", unsubscribeUrl: "https://aivd.ai/u" });
    for (const body of [email.text, email.html]) {
      expect(body).not.toMatch(/3\s*[–-]\s*4/);
      expect(body).not.toMatch(/Nano Banana|FLUX 3|GPT Image/);
      expect(body).not.toContain("guarantee");
      expect(body).toContain("not used any credits from your first purchase");
    }
  });

  it("sends nothing when there is no secret to sign unsubscribe links", async () => {
    const sendEmail = vi.fn(async () => ({ ok: true }));
    const result = await runSignupFollowups({
      db: mockDb([{ id: "u1", email: "user@example.com", name: "Alex", createdAt: 1000 }]),
      env: { RESEND_API_KEY: "re_test_123", RESEND_FROM: "aivd.ai <hello@aivd.ai>" },
      sendEmail,
    });
    expect(result).toEqual({ skipped: true, reason: "unsubscribe_not_configured", checked: 0, sent: 0, failed: 0 });
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("skips users who unsubscribed", async () => {
    let sql = "";
    const db = {
      prepare: (text: string) => {
        sql = text;
        return { bind: () => ({ all: async () => ({ results: [] }) }) };
      },
    } as unknown as CloudflareEnv["DB"];
    await findDueFollowupUsers(db, 1_700_000_000);
    expect(sql).toContain("'email_optout:' || u.id");
  });

  it("signs unsubscribe links so one user's link cannot be reused for another", () => {
    const secret = "test-secret";
    const url = new URL(buildUnsubscribeUrl("https://aivd.ai/", "u1", secret));
    expect(url.pathname).toBe("/api/v1/growth/unsubscribe");
    const token = url.searchParams.get("t") ?? "";
    expect(verifyUnsubscribe("u1", token, secret)).toBe(true);
    expect(verifyUnsubscribe("u2", token, secret)).toBe(false);
    expect(verifyUnsubscribe("u1", token, "other-secret")).toBe(false);
    expect(verifyUnsubscribe("u1", "", secret)).toBe(false);
    expect(signUnsubscribe("u1", secret)).toMatch(/^[0-9a-f]{64}$/);
    expect(unsubscribeSecret({})).toBeUndefined();
    expect(unsubscribeSecret({ BETTER_AUTH_SECRET: " s " })).toBe("s");
  });

  it("sends follow-up emails and records idempotent event keys", async () => {
    const sentTo: string[] = [];
    const sentHeaders: Array<Record<string, string> | undefined> = [];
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
        BETTER_AUTH_SECRET: "test-secret",
      },
      sendEmail: async (payload) => {
        sentTo.push(payload.to);
        sentHeaders.push(payload.headers);
        return payload.to === "alice@example.com" ? { ok: true } : { ok: false, error: "rate_limit" };
      },
      recordEvent: vi.fn(async (input) => {
        recorded.push({ name: input.name, userId: input.userId, eventKey: input.eventKey });
      }),
    });

    expect(result).toEqual({ skipped: false, checked: 2, sent: 1, failed: 1 });
    expect(sentTo).toEqual(["alice@example.com", "bob@example.com"]);
    expect(sentHeaders[0]?.["List-Unsubscribe"]).toBe(`<${buildUnsubscribeUrl("https://aivd.ai", "u1", "test-secret")}>`);
    expect(sentHeaders[0]?.["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    expect(recorded).toEqual([
      { name: "signup_followup_sent", userId: "u1", eventKey: "followup_24h:u1" },
    ]);
  });
});
