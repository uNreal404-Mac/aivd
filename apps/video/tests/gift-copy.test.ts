import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { NEW_USER_GIFT } from "@/config/pricing-user";
import { FEATURE_SLIDES } from "@/lib/home-showcase";
import { giftVideoUnit } from "@/lib/pricing-offers";

const covers = Boolean(giftVideoUnit(NEW_USER_GIFT.enabled ? NEW_USER_GIFT.credits : 0));

describe("sign-up gift copy", () => {
  it("promises a free video only when the gift pays for one", () => {
    const text = JSON.stringify(FEATURE_SLIDES);
    if (covers) return;
    expect(text).not.toMatch(/first video free|免费生成你的第一条视频/);
    expect(text).toMatch(/Try image generation free/);
  });

  it("gates every 'first video free' line on the gift covering a clip", () => {
    for (const file of ["src/components/hf/home-showcase.tsx", "src/components/hf/top-nav.tsx", "src/components/model-landing/model-landing.tsx"]) {
      expect(readFileSync(file, "utf8")).toContain("giftVideoUnit(");
    }
  });

  it("does not show Chinese in the English canvas example", () => {
    expect(readFileSync("src/components/hf/home-showcase.tsx", "utf8")).toContain('zh ? "@画布" : "@Canvas"');
  });
});
