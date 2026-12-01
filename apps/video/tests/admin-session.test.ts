import { pbkdf2Sync, randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DELETE, GET, POST } from "@/app/api/v1/admin/session/route";
import { adminLoginAllowed, clearFailedAdminLogin, recordFailedAdminLogin } from "@/lib/admin/session";

const origin = "https://aivd.test";
const username = "test-admin";
const password = "testing-password";
const adminDb = () => globalThis.__D1_TEST_ADMIN_DB__!;

const request = (method: string, body?: unknown, cookie?: string, requestOrigin = origin) => new Request(`${origin}/api/v1/admin/session`, {
  method,
  headers: { ...(method !== "GET" ? { Origin: requestOrigin } : {}), ...(cookie ? { Cookie: cookie } : {}), ...(body ? { "Content-Type": "application/json" } : {}) },
  ...(body ? { body: JSON.stringify(body) } : {}),
});

describe("independent admin login", () => {
  beforeEach(async () => {
    const salt = randomBytes(24);
    const hash = `pbkdf2-sha256$250000$${salt.toString("base64url")}$${pbkdf2Sync(password, salt, 250_000, 32, "sha256").toString("base64url")}`;
    await adminDb().prepare("INSERT INTO admin_accounts (username, password_hash) VALUES (?, ?)").bind(username, hash).run();
  });

  afterEach(async () => {
    await adminDb().prepare("DELETE FROM admin_sessions WHERE username = ?").bind(username).run();
    await adminDb().prepare("DELETE FROM admin_accounts WHERE username = ?").bind(username).run();
    await clearFailedAdminLogin("test-client");
  });

  it("stores a hash, authenticates, and revokes the session on logout", async () => {
    const stored = await adminDb().prepare("SELECT password_hash FROM admin_accounts WHERE username = ?").bind(username).first() as { password_hash: string } | null;
    expect(stored?.password_hash).not.toContain(password);
    const login = await POST(request("POST", { username, password }));
    expect(login.status).toBe(200);
    const cookie = login.headers.get("set-cookie")?.split(";", 1)[0];
    expect(cookie).toContain("aivd_admin_session=");
    expect(await (await GET(request("GET", undefined, cookie))).json()).toEqual({ authenticated: true });
    expect((await DELETE(request("DELETE", undefined, cookie))).status).toBe(200);
    expect(await (await GET(request("GET", undefined, cookie))).json()).toEqual({ authenticated: false });
  });

  it("rejects wrong credentials and cross-origin login", async () => {
    expect((await POST(request("POST", { username, password: "wrong-password" }))).status).toBe(401);
    expect((await POST(request("POST", { username, password }, undefined, "https://elsewhere.test"))).status).toBe(403);
  });

  it("locks repeated failures across requests in D1", async () => {
    for (let index = 0; index < 5; index += 1) await recordFailedAdminLogin("test-client");
    expect(await adminLoginAllowed("test-client")).toBe(false);
    await clearFailedAdminLogin("test-client");
    expect(await adminLoginAllowed("test-client")).toBe(true);
  });
});
