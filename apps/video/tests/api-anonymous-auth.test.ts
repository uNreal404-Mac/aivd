import { beforeEach, describe, expect, it, vi } from "vitest";

const getSession = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession } } }));

import { getAuthUser, requireAuth } from "@/lib/api/auth";

describe("API authentication for anonymous requests", () => {
  beforeEach(() => getSession.mockReset());

  it("returns 401 without calling the session service when no credential is present", async () => {
    const request = new Request("https://aivd.ai/api/v1/media/generate");
    await expect(requireAuth(request)).rejects.toMatchObject({ status: 401 });
    expect(getSession).not.toHaveBeenCalled();
  });

  it("still checks sessions for cookie and authorization credentials", async () => {
    const user = { id: "user-1" };
    getSession.mockResolvedValue({ user });
    await expect(getAuthUser(new Request("https://aivd.ai/api/v1/media/generate", {
      headers: { cookie: "better-auth.session_token=test" },
    }))).resolves.toEqual(user);
    await expect(getAuthUser(new Request("https://aivd.ai/api/v1/media/generate", {
      headers: { authorization: "Bearer test" },
    }))).resolves.toEqual(user);
    expect(getSession).toHaveBeenCalledTimes(2);
  });
});
