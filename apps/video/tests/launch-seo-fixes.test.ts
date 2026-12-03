import { existsSync } from "node:fs";
import { resolve } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { generateMetadata as imageMetadata } from "@/app/[locale]/(marketing)/image/page";
import { GET as llms } from "@/app/llms.txt/route";
import * as llmsRoute from "@/app/llms.txt/route";
import { LANDING_MODELS } from "@/lib/model-landing";
import { LIMITS, displayWidth } from "@/lib/site-check";
import { siteGraph } from "@/lib/structured-data";

afterEach(() => vi.unstubAllEnvs());

describe("llms.txt", () => {
  it("is read per request, so the preview site's noindex setting applies", () => {
    expect(llmsRoute.dynamic).toBe("force-dynamic");
  });

  it("is not served on a noindex (preview) deploy", async () => {
    vi.stubEnv("NEXT_PUBLIC_NOINDEX", "true");
    expect(llms().status).toBe(404);
  });

  it("is served on the live site", async () => {
    vi.stubEnv("NEXT_PUBLIC_NOINDEX", "false");
    const response = llms();
    expect(response.status).toBe(200);
    expect(await response.text()).toContain("## Models");
  });
});

describe("Organization logo", () => {
  it("is a PNG that exists, since Google ignores SVG logos", () => {
    const graph = siteGraph() as { "@graph": { "@type": string; logo?: { url: string } }[] };
    const organization = graph["@graph"].find((node) => node["@type"] === "Organization");
    const url = organization?.logo?.url ?? "";
    expect(url).toMatch(/\.png$/);
    expect(existsSync(resolve(__dirname, "../public", url.split("/").pop() ?? ""))).toBe(true);
  });
});

describe("/image description", () => {
  it("no longer says image models are coming soon, and names live image models", async () => {
    const live = LANDING_MODELS.filter((model) => model.live && model.kind === "image");
    for (const locale of ["en", "zh"]) {
      const meta = await imageMetadata({ params: Promise.resolve({ locale }), searchParams: Promise.resolve({}) });
      const description = String(meta.description);
      expect(description).not.toMatch(/coming soon|即将上线/i);
      if (live.length) expect(description).toContain(live[0].name);
      const width = displayWidth(description);
      expect(width).toBeGreaterThanOrEqual(LIMITS.description[0]);
      expect(width).toBeLessThanOrEqual(LIMITS.description[1]);
    }
  });
});
