import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { selectMock, updateMock } = vi.hoisted(() => ({
  selectMock: vi.fn(),
  updateMock: vi.fn(),
}));

vi.mock("@/db", () => ({ db: { select: selectMock, update: updateMock } }));
vi.mock("@/lib/storage", () => ({
  signMediaRef: (ref: string | null) => (ref ? `https://signed.example/${ref}` : null),
}));
vi.mock("@/config/credits", () => ({ getAvailableModels: async () => [] }));

import {
  creationDescription,
  creationMediaPath,
  creationPath,
  creationRobots,
  creationVideoObject,
  isCreationId,
  isoDuration,
  shareRefFor,
  withShareRef,
} from "@/lib/public-creation";
import { galleryService } from "@/services/gallery";

const read = (path: string) => readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), "utf8");

/** Drizzle-like chain whose awaited end resolves to `result`; records `.set()` and `.where()`. */
function chain(result: unknown, calls: { set?: unknown; where?: unknown } = {}) {
  const c: Record<string, unknown> = {};
  const self = () => c;
  for (const key of ["select", "from", "innerJoin", "orderBy"]) c[key] = self;
  c.where = (value: unknown) => { calls.where = value; return c; };
  c.set = (value: unknown) => { calls.set = value; return c; };
  c.limit = () => Promise.resolve(result);
  c.returning = () => Promise.resolve(result);
  // biome-ignore lint/suspicious/noThenProperty: mocks the thenable drizzle query builder
  c.then = (resolve: (v: unknown) => unknown) => Promise.resolve(result).then(resolve);
  return c;
}

describe("creation paths and ids", () => {
  it("accepts generated uuids and rejects anything with a path or query", () => {
    expect(isCreationId("0f8fad5b-d9cb-469f-a165-70867728950e")).toBe(true);
    expect(isCreationId("../admin")).toBe(false);
    expect(isCreationId("abc?x=1")).toBe(false);
    expect(isCreationId("short")).toBe(false);
  });

  it("builds stable page and media paths outside /api/", () => {
    expect(creationPath("abcdefgh-1")).toBe("/v/abcdefgh-1");
    expect(creationMediaPath("abcdefgh-1", "video")).toBe("/v/abcdefgh-1/video");
    expect(creationMediaPath("abcdefgh-1", "poster")).toBe("/v/abcdefgh-1/poster");
  });
});

describe("creationRobots", () => {
  it("is noindex (links still followed) until an admin features the work", () => {
    expect(creationRobots(false, false)).toEqual({ index: false, follow: true });
    expect(creationRobots(true, false)).toEqual({ index: true, follow: true });
  });

  it("never indexes anything on a preview deployment", () => {
    expect(creationRobots(true, true)).toEqual({ index: false, follow: false });
  });
});

describe("share ref", () => {
  it("is stable per user, differs between users and does not contain the account id", async () => {
    const a = await shareRefFor("user_abc123");
    expect(a).toMatch(/^u[0-9a-f]{12}$/);
    expect(await shareRefFor("user_abc123")).toBe(a);
    expect(await shareRefFor("user_other")).not.toBe(a);
    expect(a).not.toContain("abc123");
  });

  it("adds ?ref to absolute and relative links, and leaves them alone without one", () => {
    expect(withShareRef("https://aivd.ai/v/abcdefgh", "u123")).toBe("https://aivd.ai/v/abcdefgh?ref=u123");
    expect(withShareRef("/zh/v/abcdefgh?x=1", "u123")).toBe("/zh/v/abcdefgh?x=1&ref=u123");
    expect(withShareRef("https://aivd.ai/v/abcdefgh", null)).toBe("https://aivd.ai/v/abcdefgh");
  });

  it("is a parameter the attribution cookie already records", () => {
    expect(read("src/lib/attribution.ts")).toMatch(/"ref",/);
  });
});

describe("VideoObject", () => {
  const item = {
    uuid: "abcdefgh-1",
    title: "Neon koi",
    publicPrompt: "Koi swimming through neon rain",
    description: null,
    modelLabel: "Kling V1",
    duration: 5,
    publishedAt: new Date("2026-12-01T00:00:00.000Z"),
    authorName: "Mia",
  };

  it("has the fields Google requires, pointing at stable URLs", () => {
    const data = creationVideoObject({ item, pageUrl: "https://aivd.ai/v/abcdefgh-1", zh: false });
    expect(data).toMatchObject({
      "@type": "VideoObject",
      name: "Neon koi",
      description: "Koi swimming through neon rain",
      thumbnailUrl: ["https://aivd.ai/v/abcdefgh-1/poster"],
      contentUrl: "https://aivd.ai/v/abcdefgh-1/video",
      uploadDate: "2026-12-01T00:00:00.000Z",
      duration: "PT5S",
    });
  });

  it("falls back to a plain description when the prompt is protected", () => {
    expect(creationDescription({ ...item, publicPrompt: null }, false)).toContain("Kling V1");
    expect(isoDuration(null)).toBeUndefined();
  });
});

describe("GalleryService featured creations", () => {
  beforeEach(() => {
    selectMock.mockReset();
    updateMock.mockReset();
  });

  it("features only public, completed works", async () => {
    const calls: { set?: unknown; where?: unknown } = {};
    updateMock.mockReturnValue(chain([], calls));
    await expect(galleryService.setFeatured("abcdefgh-1", true)).resolves.toBe(false);
    expect((calls.set as { featuredAt: unknown }).featuredAt).toBeInstanceOf(Date);
    expect(read("src/services/gallery.ts")).toMatch(/async setFeatured[\s\S]*?eq\(videos\.visibility, "public"\)/);
  });

  it("unfeaturing clears the timestamp", async () => {
    const calls: { set?: unknown } = {};
    updateMock.mockReturnValue(chain([{ uuid: "abcdefgh-1" }], calls));
    await expect(galleryService.setFeatured("abcdefgh-1", false)).resolves.toBe(true);
    expect(calls.set).toMatchObject({ featuredAt: null });
  });

  it("taking a work out of the gallery also takes it out of search", async () => {
    const calls: { set?: unknown } = {};
    updateMock.mockReturnValue(chain([{ uuid: "abcdefgh-1" }], calls));
    await galleryService.unpublish("owner", "abcdefgh-1");
    expect(calls.set).toMatchObject({ visibility: "private", featuredAt: null });
  });

  it("serves no media for a work that is not public", async () => {
    selectMock.mockReturnValue(chain([]));
    await expect(galleryService.getPublicMediaUrl("abcdefgh-1", "video")).resolves.toBeNull();
    expect(read("src/services/gallery.ts")).toMatch(/async getPublicMediaUrl[\s\S]*?eq\(videos\.visibility, "public"\)/);
  });

  it("signs the video, and uses an image creation as its own poster", async () => {
    selectMock.mockReturnValue(chain([{ videoUrl: "v/1.mp4", thumbnailUrl: "v/1.jpg", mediaType: "video" }]));
    await expect(galleryService.getPublicMediaUrl("abcdefgh-1", "video")).resolves.toBe("https://signed.example/v/1.mp4");
    selectMock.mockReturnValue(chain([{ videoUrl: "i/1.png", thumbnailUrl: null, mediaType: "image" }]));
    await expect(galleryService.getPublicMediaUrl("abcdefgh-1", "poster")).resolves.toBe("https://signed.example/i/1.png");
    selectMock.mockReturnValue(chain([{ videoUrl: "i/1.png", thumbnailUrl: null, mediaType: "image" }]));
    await expect(galleryService.getPublicMediaUrl("abcdefgh-1", "video")).resolves.toBeNull();
  });
});

describe("page wiring", () => {
  it("loads the page through the public-only gallery lookup", () => {
    const page = read("src/app/[locale]/(marketing)/v/[id]/page.tsx");
    expect(page).toContain("galleryService.getPublic(id)");
    expect(page).toContain("creationRobots(Boolean(item.featured)");
    expect(page).toContain("creationVideoObject(");
  });

  it("only lets a signed-in admin change the feature flag", () => {
    const action = read("src/app/[locale]/(admin)/admin/creations/actions.ts");
    expect(action).toMatch(/getAdminPrincipal\(await headers\(\)\)\) throw/);
  });

  it("lists the creations sitemap in robots.txt", () => {
    expect(read("src/app/robots.ts")).toContain("/sitemap-creations.xml");
  });
});
