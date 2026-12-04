import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nanoid } from "nanoid";

const auth = vi.hoisted(() => vi.fn());
const moderate = vi.hoisted(() => vi.fn());
const agent = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/auth", () => ({ requireAuth: auth }));
vi.mock("@/lib/content-safety", () => ({
  moderateContent: moderate,
  isSafetyApproved: (v: { allowed: boolean }) => v.allowed,
  safetyMessage: () => "blocked",
  fileToDataUrl: async () => "data:image/png;base64,AA==",
}));
vi.mock("@/lib/creative-space/agent", () => ({ runCreativeAgent: agent }));
vi.mock("@/lib/storage", () => ({
  SIGNED_URL_DEFAULT_TTL: 3600,
  getStorage: () => ({
    uploadFile: async () => undefined,
    getSignedUrl: (key: string) => `https://test-files.invalid/${key}`,
  }),
  isStorageConfigured: () => true,
}));

import { db, mediaAssets } from "@/db";
import { POST as upload } from "@/app/api/v1/upload/route";
import { POST as agentPost } from "@/app/api/v1/creative-space/agent/route";
import { UPLOADS_PER_DAY, UPLOADS_PER_MINUTE, resetUploadBurstLimiter } from "@/lib/upload-guard";
import { uniqueUserId } from "./helpers";

function uploadRequest(): Request {
  const form = new FormData();
  form.set("file", new File([new Uint8Array([1, 2, 3])], "a.png", { type: "image/png" }));
  return new Request("https://site.test/api/v1/upload", { method: "POST", body: form });
}

let userId: string;
beforeEach(() => {
  userId = uniqueUserId();
  auth.mockResolvedValue({ id: userId });
  moderate.mockReset().mockResolvedValue({ allowed: true });
  resetUploadBurstLimiter();
});
afterEach(() => vi.unstubAllEnvs());

describe("upload guard", () => {
  it("refuses uploads and Agent requests while generation is closed, before any DeepSeek call", async () => {
    vi.stubEnv("VIDEO_GENERATION_ENABLED", "false");
    const res = await upload(uploadRequest());
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ error: { details: { code: "GENERATION_DISABLED" } } });
    const agentRes = await agentPost(new Request("https://site.test/api/v1/creative-space/agent", { method: "POST", body: new FormData() }));
    expect(agentRes.status).toBe(503);
    expect(moderate).not.toHaveBeenCalled();
    expect(agent).not.toHaveBeenCalled();
  });

  it("accepts an upload when generation is open", async () => {
    vi.stubEnv("VIDEO_GENERATION_ENABLED", "true");
    const res = await upload(uploadRequest());
    expect(res.status).toBe(200);
    expect(moderate).toHaveBeenCalledTimes(1);
  });

  it("stops a burst of uploads from one account", async () => {
    vi.stubEnv("VIDEO_GENERATION_ENABLED", "true");
    for (let i = 0; i < UPLOADS_PER_MINUTE; i++) expect((await upload(uploadRequest())).status).toBe(200);
    const res = await upload(uploadRequest());
    expect(res.status).toBe(429);
    expect(await res.json()).toMatchObject({ error: { details: { code: "UPLOAD_RATE_LIMITED" } } });
    expect(moderate).toHaveBeenCalledTimes(UPLOADS_PER_MINUTE);
  });

  it("enforces the daily cap from the database", async () => {
    vi.stubEnv("VIDEO_GENERATION_ENABLED", "true");
    const rows = Array.from({ length: UPLOADS_PER_DAY }, () => ({
      id: nanoid(), userId, key: `uploads/${userId}/${nanoid()}.png`, name: "a.png", mimeType: "image/png", size: 3,
    }));
    for (let i = 0; i < rows.length; i += 10) await db.insert(mediaAssets).values(rows.slice(i, i + 10));
    const res = await upload(uploadRequest());
    expect(res.status).toBe(429);
    expect(await res.json()).toMatchObject({ error: { details: { code: "UPLOAD_DAILY_LIMIT" } } });
    expect(moderate).not.toHaveBeenCalled();
  });
});
