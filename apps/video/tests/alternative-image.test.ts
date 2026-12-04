import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AlternativePageView } from "@/components/alternatives/alternative-page";
import { CREDIT_PACKAGES } from "@/config/pricing-user";
import { alternativePage } from "@/lib/alternative-pages";
import { LANDING_MODELS, landingPriceRows } from "@/lib/model-landing";

describe("Midjourney alternative (image page)", () => {
  const model = LANDING_MODELS.find((item) => item.slug === "midjourney-v8-1");
  const credits = model ? landingPriceRows(model)[0]?.credits : undefined;

  it("is an image page that leads with the Midjourney model we carry, priced from the config", () => {
    for (const zh of [false, true]) {
      const page = alternativePage("midjourney", zh);
      if (!page || !credits) throw new Error("missing page");
      expect(page.kind).toBe("image");
      expect(page.featuredModels[0].slug).toBe("midjourney-v8-1");
      expect(page.featuredModels[0].credits).toBe(credits);
      for (const item of page.featuredModels) expect(LANDING_MODELS.find((m) => m.slug === item.slug)?.kind).toBe("image");
      const pack = CREDIT_PACKAGES.filter((item) => item.enabled !== false).sort((a, b) => a.priceUsd - b.priceUsd)[0];
      expect(page.answer).toContain(`US$${pack.priceUsd}`);
      expect(page.answer).toContain(String(credits));
      // It must say plainly that this is not Midjourney itself.
      expect(page.answer).toMatch(/is not Midjourney|不是 Midjourney/);
      expect(page.rows.map((row) => row.label).join(" ")).not.toMatch(/sound|声音/i);
    }
  });

  it("links to the image generator, not the video one", () => {
    const page = alternativePage("midjourney", false);
    if (!page) throw new Error("missing page");
    const html = renderToStaticMarkup(createElement(AlternativePageView, { page, lang: "en" }));
    expect(html).toContain("Try the image generator");
    expect(html).toContain("Image models live on aivd.ai");
    expect(html).not.toContain("Try the video generator");
  });

  it("leaves the video pages as they were", () => {
    const page = alternativePage("runway", false);
    if (!page) throw new Error("missing page");
    expect(page.kind).toBe("video");
    const html = renderToStaticMarkup(createElement(AlternativePageView, { page, lang: "en" }));
    expect(html).toContain("Try the video generator");
    expect(html).toContain("Flagship video models live on aivd.ai");
  });
});
