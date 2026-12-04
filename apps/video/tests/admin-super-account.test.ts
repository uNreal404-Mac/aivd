import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { PATCH } from "@/app/api/v1/admin/users/[userId]/super-account/route";
import { createAdminSession } from "@/lib/admin/session";
import { canGenerateInPreview, isFreeGenerationAccount } from "@/lib/internal-test-account";

const userId = "super-account-test-user";
const origin = "https://aivd.test";
const adminDb = () => globalThis.__D1_TEST_ADMIN_DB__!;
const request = (enabled: boolean, cookie?: string, requestOrigin = origin) => new Request(`${origin}/api/v1/admin/users/${userId}/super-account`, {
  method: "PATCH",
  headers: { Origin: requestOrigin, "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
  body: JSON.stringify({ enabled }),
});
const params = { params: Promise.resolve({ userId }) };

describe("admin super account permission", () => {
  beforeEach(async () => {
    vi.stubEnv("NEXT_PUBLIC_IS_PREVIEW", "false");
    await db.insert(users).values({ id: userId, name: "Test user", email: "super-account-test@example.test" });
    await adminDb().prepare("INSERT INTO admin_accounts (username, password_hash, can_grant_super_account) VALUES ('admin001', 'test-hash', 0), ('another-admin', 'test-hash', 0), ('delegated-admin', 'test-hash', 1)").run();
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await db.delete(users).where(eq(users.id, userId));
    await adminDb().prepare("DELETE FROM admin_sessions WHERE username IN ('admin001', 'another-admin', 'delegated-admin')").run();
    await adminDb().prepare("DELETE FROM admin_accounts WHERE username IN ('admin001', 'another-admin', 'delegated-admin')").run();
  });

  it("allows admin001 to grant and revoke image/video/canvas free generation", async () => {
    expect(await isFreeGenerationAccount(userId, "video")).toBe(false);
    expect((await PATCH(request(true), params)).status).toBe(401);
    const otherCookie = `aivd_admin_session=${await createAdminSession("another-admin")}`;
    expect((await PATCH(request(true, otherCookie), params)).status).toBe(403);
    const cookie = `aivd_admin_session=${await createAdminSession("admin001")}`;
    expect((await PATCH(request(true, cookie, "https://elsewhere.test"), params)).status).toBe(403);
    expect((await PATCH(request(true, cookie), params)).status).toBe(200);
    expect(await isFreeGenerationAccount(userId, "image")).toBe(true);
    expect(await isFreeGenerationAccount(userId, "video")).toBe(true);
    expect(await isFreeGenerationAccount(userId, "audio")).toBe(false);
    expect((await PATCH(request(false, cookie), params)).status).toBe(200);
    expect(await isFreeGenerationAccount(userId, "video")).toBe(false);
    const events = await adminDb().prepare("SELECT action FROM admin_events WHERE username = 'admin001' AND action LIKE '%super_account:%' ORDER BY id DESC LIMIT 2").all();
    expect(events.results.map((row: { action: string }) => row.action)).toEqual([`revoke_super_account:${userId}`, `grant_super_account:${userId}`]);
  });

  it("allows a delegated admin to grant and revoke, then stops access when permission is removed", async () => {
    const cookie = `aivd_admin_session=${await createAdminSession("delegated-admin")}`;
    expect((await PATCH(request(true, cookie), params)).status).toBe(200);
    expect(await isFreeGenerationAccount(userId, "video")).toBe(true);
    expect((await PATCH(request(false, cookie), params)).status).toBe(200);
    await adminDb().prepare("UPDATE admin_accounts SET can_grant_super_account = 0 WHERE username = 'delegated-admin'").run();
    expect((await PATCH(request(true, cookie), params)).status).toBe(403);
    expect(await isFreeGenerationAccount(userId, "video")).toBe(false);
  });

  it("keeps the preview internal account behavior", async () => {
    vi.stubEnv("NEXT_PUBLIC_IS_PREVIEW", "true");
    vi.stubEnv("VIDEO_GENERATION_ENABLED", "false");
    await db.update(users).set({ isAdmin: true, isSuperAccount: true }).where(eq(users.id, userId));
    expect(await isFreeGenerationAccount(userId, "audio")).toBe(true);
    expect(canGenerateInPreview({ isAdmin: false, isSuperAccount: true })).toBe(true);
  });
});
