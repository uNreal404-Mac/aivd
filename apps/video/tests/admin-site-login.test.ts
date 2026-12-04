import { afterEach, describe, expect, it, vi } from "vitest";

const getAuthUser = vi.fn();
vi.mock("@/lib/api/auth", () => ({ getAuthUser: (...args: unknown[]) => getAuthUser(...args) }));
import { POST } from "@/app/api/v1/admin/session/site/route";
import { GET, POST as passwordLogin } from "@/app/api/v1/admin/session/route";

const origin = "https://aivd.test";
const adminDb = () => globalThis.__D1_TEST_ADMIN_DB__!;
const post = (requestOrigin = origin) => new Request(`${origin}/api/v1/admin/session/site`, { method: "POST", headers: { Origin: requestOrigin } });

describe("admin sign-in with an allowed site account", () => {
  afterEach(async () => {
    vi.unstubAllEnvs();
    getAuthUser.mockReset();
    await adminDb().prepare("DELETE FROM admin_sessions WHERE username LIKE 'site:%'").run();
    await adminDb().prepare("DELETE FROM admin_accounts WHERE username LIKE 'site:%'").run();
  });

  it("is off unless addresses are listed", async () => {
    getAuthUser.mockResolvedValue({ email: "owner@example.test", emailVerified: true });
    expect((await POST(post())).status).toBe(404);
  });

  it("lets a listed, verified address in and nobody else", async () => {
    vi.stubEnv("ADMIN_GOOGLE_EMAILS", "Owner@example.test, partner@example.test");
    expect((await POST(post("https://evil.test"))).status).toBe(403);

    getAuthUser.mockResolvedValue(null);
    const anonymous = await POST(post());
    expect(anonymous.status).toBe(401);
    expect(await anonymous.json()).toMatchObject({ code: "sign_in_first" });

    getAuthUser.mockResolvedValue({ email: "stranger@example.test", emailVerified: true });
    expect((await POST(post())).status).toBe(403);
    getAuthUser.mockResolvedValue({ email: "owner@example.test", emailVerified: false });
    expect((await POST(post())).status).toBe(403);

    getAuthUser.mockResolvedValue({ email: "OWNER@example.test", emailVerified: true });
    const login = await POST(post());
    expect(login.status).toBe(200);
    const cookie = login.headers.get("set-cookie")?.split(";", 1)[0];
    expect(cookie).toContain("aivd_admin_session=");
    expect(await (await GET(new Request(`${origin}/api/v1/admin/session`, { headers: { Cookie: cookie! } }))).json()).toEqual({ authenticated: true });
  });

  it("the account it creates cannot be used with a password, and a disabled one stays out", async () => {
    vi.stubEnv("ADMIN_GOOGLE_EMAILS", "owner@example.test");
    getAuthUser.mockResolvedValue({ email: "owner@example.test", emailVerified: true });
    expect((await POST(post())).status).toBe(200);
    const byPassword = await passwordLogin(new Request(`${origin}/api/v1/admin/session`, {
      method: "POST", headers: { Origin: origin, "Content-Type": "application/json", "cf-connecting-ip": "site-login-test" },
      body: JSON.stringify({ username: "site:owner@example.test", password: "sso-only" }),
    }));
    expect(byPassword.status).toBe(401);
    await adminDb().prepare("UPDATE admin_accounts SET disabled = 1 WHERE username = 'site:owner@example.test'").run();
    expect((await POST(post())).status).toBe(403);
  });
});
