import assert from "node:assert/strict";
import test from "node:test";
import {
  buildAlerts,
  buildSeoGeoCard,
  collectSeoGeoStats,
  isAiSource,
  isOrganicSearchSource,
  planDaily,
  sampleStats,
} from "./seo-geo-report.mjs";
import { loadInternalAudience } from "./internal-audience.mjs";

test("classifies AI and organic search sources cleanly", () => {
  assert.equal(isAiSource("chatgpt"), true);
  assert.equal(isAiSource("perplexity.ai"), true);
  assert.equal(isAiSource("claude"), true);
  assert.equal(isAiSource("google"), false);

  assert.equal(isOrganicSearchSource("google"), true);
  assert.equal(isOrganicSearchSource("www.bing.com"), true);
  assert.equal(isOrganicSearchSource("chatgpt"), false);
  // A Google sign-in return and other Google properties are not search.
  assert.equal(isOrganicSearchSource("accounts.google.com"), false);
  assert.equal(isOrganicSearchSource("mail.google.com"), false);
  assert.equal(isOrganicSearchSource("www.google.co.jp"), true);
});

test("collects traffic, excludes admin browsers, and aggregates bot crawls", async () => {
  const mockQuery = async (sql) => {
    if (sql.includes("admin_opened")) return [{ id: "admin-browser" }];
    if (sql.includes("event_name='page_view'")) {
      return [
        { anonymousId: "admin-browser", userId: null, properties: JSON.stringify({ path: "/", utm_source: "google" }) },
        { anonymousId: "u1", userId: null, properties: JSON.stringify({ path: "/models/seedance-2-5", utm_source: "google" }) },
        { anonymousId: "u1", userId: null, properties: JSON.stringify({ path: "/pricing" }) },
        { anonymousId: "u2", userId: null, properties: JSON.stringify({ path: "/alternatives/higgsfield", utm_source: "chatgpt" }) },
      ];
    }
    if (sql.includes("GROUP BY bot")) {
      return [
        { bot: "Googlebot", hits: 20, uniquePaths: 12 },
        { bot: "OAI-SearchBot", hits: 8, uniquePaths: 6 },
      ];
    }
    if (sql.includes("GROUP BY path")) {
      return [{ path: "/models/seedance-2-5", hits: 10, bots: 2 }];
    }
    if (sql.includes("FROM user")) return [{ total: 2 }];
    if (sql.includes("FROM credit_transactions")) return [{ paidUsers: 1, orders: 1 }];
    return [];
  };

  const stats = await collectSeoGeoStats(mockQuery, 1000, 2000, await loadInternalAudience(mockQuery, {}));
  assert.equal(stats.visitors, 2);
  assert.equal(stats.pageViews, 3);
  assert.equal(stats.organicVisitors, 1);
  assert.equal(stats.aiVisitors, 1);
  assert.equal(stats.totalBotHits, 28);
  assert.equal(stats.aiBotHits, 8);
  assert.equal(stats.signups, 2);
  assert.equal(stats.orders, 1);
});

test("builds interactive Feishu card and actionable alerts", () => {
  const day = sampleStats(1);
  const prev = sampleStats(0.8);
  const card = buildSeoGeoCard({ date: "2026-12-01", day, prev, siteUrl: "https://aivd.ai" });
  assert.equal(card.msg_type, "interactive");
  assert.equal(card.card.header.title.content, "SEO & GEO 流量与爬虫日报");
  const text = JSON.stringify(card);
  assert.match(text, /Googlebot/);
  assert.match(text, /OAI-SearchBot/);
  assert.match(text, /AI 搜索（GEO）/);

  const zeroBotAlerts = buildAlerts({ ...day, totalBotHits: 0, bots: [], aiVisitors: 0 }, "https://aivd.ai");
  assert.ok(zeroBotAlerts.some((line) => line.includes("verify_geo.py")));
});

test("plans daily send once after 09:00 Beijing time", () => {
  // 2026-12-02 09:30 Beijing = 2026-12-02 01:30 UTC
  const ts = Math.floor(Date.parse("2026-12-02T01:30:00Z") / 1000);
  const due = planDaily(ts, {}, 9);
  assert.equal(due?.date, "2026-12-01");
  assert.equal(planDaily(ts, { lastDailyDate: "2026-12-01" }, 9), null);
});
