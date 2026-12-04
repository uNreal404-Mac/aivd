import { describe, expect, it } from "vitest";
import { getAdminAnalytics } from "@/lib/admin/analytics";
import { getGrowthData } from "@/lib/admin/growth";
import { internalEmails, resolveInternalAudience } from "@/lib/admin/internal-audience";
import { analyticsDb } from "@/lib/analytics-events";
import { externalReferrerHost, pickReferrerAttribution } from "@/lib/attribution";
import { crawlerTrust, isProbePath, recordCrawlerHit } from "@/lib/crawler-telemetry";

describe("referrer attribution", () => {
  it("does not count a Google sign-in or a payment return as a traffic source", () => {
    expect(pickReferrerAttribution("https://accounts.google.com/", "aivd.ai")).toBeNull();
    expect(pickReferrerAttribution("https://accounts.google.co.uk/o/oauth2", "aivd.ai")).toBeNull();
    expect(pickReferrerAttribution("https://checkout.stripe.com/c/pay", "aivd.ai")).toBeNull();
    expect(externalReferrerHost("https://accounts.google.com/", "aivd.ai")).toBeNull();
    expect(externalReferrerHost("https://www.aivd.ai/pricing", "aivd.ai")).toBeNull();
  });

  it("still credits real search, AI and community referrers", () => {
    expect(pickReferrerAttribution("https://www.google.com/", "aivd.ai")).toEqual({ utm_source: "google", utm_medium: "organic" });
    expect(pickReferrerAttribution("https://www.google.co.jp/", "aivd.ai")).toEqual({ utm_source: "google", utm_medium: "organic" });
    expect(pickReferrerAttribution("https://gemini.google.com/app", "aivd.ai")).toEqual({ utm_source: "gemini", utm_medium: "ai" });
    expect(pickReferrerAttribution("https://github.com/someone/list", "aivd.ai")).toEqual({ utm_source: "github", utm_medium: "social" });
    // Other Google properties are a referral, not organic search.
    expect(pickReferrerAttribution("https://mail.google.com/", "aivd.ai")).toEqual({ utm_source: "mail.google.com", utm_medium: "referral" });
    expect(externalReferrerHost("https://www.reddit.com/r/x", "aivd.ai")).toBe("www.reddit.com");
  });
});

describe("crawler trust", () => {
  it("drops probes and crawler names sent from the wrong network", () => {
    for (const path of ["/.env.production", "/.git/config", "/wp-login.php", "/wp-admin/", "/index.php", "/backup.sql", "/config.yml"]) {
      expect(isProbePath(path), path).toBe(true);
      expect(crawlerTrust("Googlebot", path, { asn: 15169 })).toBe("fake");
    }
    expect(crawlerTrust("Googlebot", "/pricing", { asn: 14061 })).toBe("fake");
    expect(crawlerTrust("Bingbot", "/", { asn: 15169 })).toBe("fake");
  });

  it("keeps real crawler requests", () => {
    for (const path of ["/", "/robots.txt", "/sitemap.xml", "/llms.txt", "/indexnow-key.txt", "/zh/models/eleven-v3", "/models/kling-4-0", "/.well-known/security.txt", "/help/refund-policy"]) {
      expect(isProbePath(path), path).toBe(false);
    }
    expect(crawlerTrust("Googlebot", "/pricing", { asn: 15169 })).toBe("verified");
    expect(crawlerTrust("Googlebot", "/pricing", { asn: 1, verifiedBotCategory: "Search Engine Crawler" })).toBe("verified");
    expect(crawlerTrust("GPTBot", "/llms.txt", { asn: 8075 })).toBe("unverified");
    expect(crawlerTrust("Googlebot", "/pricing", undefined)).toBe("unverified");
  });
});

describe("internal audience", () => {
  it("spreads from admin browsers to their accounts and those accounts' other browsers", () => {
    const audience = resolveInternalAudience({
      adminBrowsers: ["laptop"],
      flaggedUsers: ["flagged"],
      links: [
        { userId: "owner", anonymousId: "laptop" },
        { userId: "owner", anonymousId: "phone" },
        { userId: "flagged", anonymousId: "tablet" },
        { userId: "stranger", anonymousId: "their-browser" },
      ],
    });
    expect(audience.browsers).toEqual(["laptop", "phone", "tablet"]);
    expect(audience.users).toEqual(["flagged", "owner"]);
  });

  it("reads the optional email list", () => {
    expect(internalEmails(" A@x.com, b@y.com;\nnot-an-email ")).toEqual(["a@x.com", "b@y.com"]);
    expect(internalEmails(undefined)).toEqual([]);
  });
});

describe("admin numbers leave the team out", () => {
  it("counts strangers only, including history from before the browser was marked", async () => {
    const db = analyticsDb();
    const now = Math.floor(Date.now() / 1000);
    const event = (name: string, anon: string | null, user: string | null, props: Record<string, string>, at = now - 60) =>
      db.prepare("INSERT INTO analytics_events (event_name, anonymous_id, user_id, event_key, properties, occurred_at) VALUES (?,?,?,?,?,?)")
        .bind(name, anon, user, null, JSON.stringify(props), at).run();
    const user = (id: string) => db.prepare("INSERT INTO user (id,name,email,emailVerified,createdAt,updatedAt) VALUES (?,?,?,?,?,?)")
      .bind(id, id, `${id}@example.test`, 1, now - 120, now - 120).run();
    const before = await getAdminAnalytics(0);

    await user("tm-owner");
    await user("tm-stranger");
    // The owner browsed and signed in before ever opening the admin.
    await event("page_view", "tm-owner-laptop", null, { path: "/", source: "直接访问" }, now - 300);
    await event("page_view", "tm-owner-laptop", "tm-owner", { path: "/pricing", source: "google", utm_source: "google" }, now - 200);
    await event("page_view", "tm-owner-phone", "tm-owner", { path: "/video" }, now - 150);
    await event("admin_opened", "tm-owner-laptop", null, { path: "/zh/admin" }, now - 100);
    await event("page_view", "tm-visitor", null, { path: "/", source: "直接访问" });
    await event("page_view", "tm-visitor", "tm-stranger", { path: "/image" });

    const after = await getAdminAnalytics(0);
    expect(after.pageViews - before.pageViews).toBe(2);
    expect(after.visitors - before.visitors).toBe(1);
    expect(after.signups - before.signups).toBe(1);
    expect(after.internalExcluded.browsers).toBeGreaterThanOrEqual(2);
    expect(after.sources.find(row => row.label === "google")).toBeUndefined();

    await recordCrawlerHit(db, "Googlebot", "/.env.production", crawlerTrust("Googlebot", "/.env.production", { asn: 15169 }));
    await recordCrawlerHit(db, "Googlebot", "/tm-real-page", "verified");
    await event("bot_crawl", "Googlebot", null, { bot: "Googlebot", path: "/.env.old-row" });
    const growth = await getGrowthData(7);
    expect(growth.botCrawls.find(row => row.bot === "Googlebot")).toMatchObject({ hits: 1, uniquePaths: 1 });
    expect(growth.trafficSources.reduce((n, row) => n + row.visitors, 0)).toBeGreaterThanOrEqual(1);
    expect(growth.trafficSources.find(row => row.label === "google")).toBeUndefined();
    expect(growth.daily[0].day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
