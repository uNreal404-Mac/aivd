import { describe, expect, it } from "vitest";

import {
  DIRECTORY_BADGE_EMBEDS,
  DIRECTORY_BADGE_FOOTER_HTML,
  DIRECTORY_BADGE_PAGE_HTML,
} from "@/config/directory-badge-embeds";

const HOME_DIRECTORIES = ["aixlist.com", "aiinno.com", "aitooltrove.com", "saasgrow.app", "smollaunch.com", "shipboost.io"];

describe("directory badge embeds", () => {
  it("lists all 13 directory embeds on /featured without nofollow", () => {
    expect(DIRECTORY_BADGE_EMBEDS).toHaveLength(13);
    expect(DIRECTORY_BADGE_PAGE_HTML.match(/<a /g)).toHaveLength(14);
    expect(DIRECTORY_BADGE_PAGE_HTML).toContain("tools.launchllama.co");
    expect(DIRECTORY_BADGE_PAGE_HTML).toContain("launchmcp.co");
    expect(DIRECTORY_BADGE_PAGE_HTML.startsWith('<div class="featured-badges">')).toBe(true);
    expect(DIRECTORY_BADGE_PAGE_HTML.toLowerCase()).not.toContain("nofollow");
  });

  it("repeats exactly the six home-page directories in the footer", () => {
    expect(DIRECTORY_BADGE_FOOTER_HTML.match(/<a /g)).toHaveLength(6);
    for (const domain of HOME_DIRECTORIES) expect(DIRECTORY_BADGE_FOOTER_HTML).toContain(domain);
    expect(DIRECTORY_BADGE_FOOTER_HTML.toLowerCase()).not.toContain("nofollow");
  });
});
