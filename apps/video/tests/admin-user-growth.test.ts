import { describe, expect, it } from "vitest";
import { summarizeUserGrowth } from "@/lib/admin/growth";

const DAY = 86400;
// 2026-12-04 12:00 Beijing time.
const now = Date.UTC(2026, 11, 4, 4, 0, 0) / 1000;
const at = (daysAgo: number, hourBeijing = 12) => Date.UTC(2026, 11, 4 - daysAgo, hourBeijing - 8, 0, 0) / 1000;

describe("admin user growth", () => {
  const result = summarizeUserGrowth({
    users: [
      { id: "a", createdAt: at(0, 1) }, // today 01:00 Beijing = yesterday in UTC
      { id: "b", createdAt: at(1) },
      { id: "c", createdAt: at(1, 23) },
      { id: "d", createdAt: at(8) },
    ],
    generations: [
      { userId: "b", firstAt: at(1), lastAt: at(0) },
      { userId: "c", firstAt: at(1, 23), lastAt: at(1, 23) },
      { userId: "team", firstAt: at(1), lastAt: at(0) },
    ],
    payers: ["b", "team"],
    visitorsByDay: new Map([["2026-12-03", 10]]),
    now,
    days: 7,
  });

  it("counts sign-ups by Beijing day", () => {
    expect(result.today).toBe(1);
    expect(result.yesterday).toBe(2);
    expect(result.last7).toBe(3);
    expect(result.previous7).toBe(1);
    expect(result.total).toBe(4);
    expect(result.daily[0]).toMatchObject({ day: "2026-12-04", newUsers: 1, totalUsers: 4, visitors: 0 });
    expect(result.daily[1]).toMatchObject({ day: "2026-12-03", newUsers: 2, totalUsers: 3, visitors: 10, generated: 2, paid: 1 });
    expect(result.daily).toHaveLength(7);
  });

  it("ignores generations and payments of accounts that are not in the user list", () => {
    expect(result.everGenerated).toBe(2);
    expect(result.everPaid).toBe(1);
    expect(result.returned).toBe(1);
  });
});

import { channelFunnel, dropOffFunnel, referralSources, siteLanguage, summarizeVisitor } from "@/lib/admin/growth";
import { describeClient } from "@/lib/analytics-events";
import { channelOf } from "@/lib/admin/channels";

describe("admin channel and drop-off funnels", () => {
  const base = { medium: "", campaign: "", landing: "/", country: "US", device: "桌面", firstSeen: 1, lastSeen: 2, stayed: false, openedGenerator: false, sawPricing: false, registered: false, generated: false, paid: false };
  const visitors = [
    summarizeVisitor({ ...base, id: "a", source: "www.google.com", paths: ["/"] }),
    summarizeVisitor({ ...base, id: "b", source: "chatgpt.com", paths: ["/", "/pricing"], sawPricing: true }),
    summarizeVisitor({ ...base, id: "c", source: "futuretools", medium: "directory", paths: ["/", "/ai/video"], openedGenerator: true, registered: true, generated: true, paid: true }),
    summarizeVisitor({ ...base, id: "d", source: "来源未知", paths: ["/"], stayed: true }),
  ];

  it("classifies sources the same way as the Feishu reports", () => {
    expect(channelOf("gemini.google.com")).toBe("AI 引擎");
    expect(channelOf("mail.google.com")).toBe("外链");
    expect(channelOf("accounts.google.com")).toBe("直接访问");
    expect(channelOf("wechat", "group")).toBe("社媒");
    expect(channelOf("google", "cpc")).toBe("广告");
    expect(visitors.map(v => v.channelLabel)).toEqual(["搜索（SEO）", "AI 搜索（GEO）", "外链和导航站", "直接访问"]);
    expect(visitors.map(v => v.stageLabel)).toEqual(["只看了一页就走", "看了生成器或定价", "已付费", "停留或多看了几页"]);
  });

  it("lists every channel and a total", () => {
    const rows = channelFunnel(visitors);
    expect(rows).toHaveLength(7);
    expect(rows.find(r => r.label === "外链和导航站")).toMatchObject({ visitors: 1, registered: 1, generated: 1, paid: 1, topSources: "futuretools 1" });
    expect(rows.find(r => r.label === "社媒")).toMatchObject({ visitors: 0 });
    expect(rows.at(-1)).toMatchObject({ label: "合计", visitors: 4, engaged: 3, interested: 2, registered: 1 });
  });

  it("sets probable bots and instant bounces apart from the channels", () => {
    const linux = summarizeVisitor({ ...base, id: "e", source: "google", medium: "organic", paths: ["/models/x"], stayed: true, os: "Linux" });
    const bounce = summarizeVisitor({ ...base, id: "f", source: "直接访问", paths: ["/"] });
    const linuxSignup = summarizeVisitor({ ...base, id: "g", source: "google", medium: "organic", paths: ["/"], os: "Linux", registered: true });
    expect([linux.suspected !== "", bounce.suspected !== "", linuxSignup.suspected, visitors.map(v => v.suspected)]).toEqual([true, true, "", ["", "", "", ""]]);
    const rows = channelFunnel([...visitors, linux, bounce, linuxSignup]);
    expect(rows.find(r => r.label === "疑似自动或秒退")).toMatchObject({ visitors: 2 });
    expect(rows.find(r => r.label === "搜索（SEO）")).toMatchObject({ visitors: 2, registered: 1 });
    expect(rows.at(-1)).toMatchObject({ label: "合计", visitors: 5 });
  });

  it("does not take a page that sends its own events on load for a person", () => {
    // The sitemap walker: one page each, fresh browser id, landed on the generator or pricing.
    const generator = summarizeVisitor({ ...base, id: "h", source: "直接访问", paths: ["/ai/video"], openedGenerator: true, events: ["page_view", "generator_opened"] });
    const pricingReload = summarizeVisitor({ ...base, id: "i", source: "直接访问", paths: ["/pricing", "/pricing"], sawPricing: true, events: ["page_view", "pricing_viewed"] });
    const linuxGenerator = summarizeVisitor({ ...base, id: "j", source: "google", medium: "organic", paths: ["/zh/ai/video"], openedGenerator: true, stayed: true, os: "Linux", events: ["page_view", "generator_opened", "stayed_15s"] });
    // People: did something on the page, stayed, or went on to another page.
    const picked = summarizeVisitor({ ...base, id: "k", source: "直接访问", paths: ["/ai/video"], openedGenerator: true, events: ["page_view", "generator_opened", "model_selected"] });
    const stayedOnPricing = summarizeVisitor({ ...base, id: "l", source: "直接访问", paths: ["/zh/pricing"], sawPricing: true, stayed: true, events: ["page_view", "pricing_viewed", "stayed_15s"] });
    const clickedPlanOnLinux = summarizeVisitor({ ...base, id: "m", source: "google", paths: ["/pricing"], sawPricing: true, os: "Linux", events: ["page_view", "pricing_viewed", "pricing_plan_clicked"] });
    expect([generator, pricingReload, linuxGenerator].map(v => v.suspected !== "")).toEqual([true, true, true]);
    expect([picked, stayedOnPricing, clickedPlanOnLinux].map(v => v.suspected)).toEqual(["", "", ""]);
    const steps = dropOffFunnel([generator, pricingReload, linuxGenerator, picked, stayedOnPricing, clickedPlanOnLinux].filter(v => !v.suspected));
    expect(steps.map(s => s.count)).toEqual([3, 3, 3, 0, 0, 0]);
  });

  it("shows how many were lost at each step", () => {
    expect(dropOffFunnel(visitors).map(s => [s.count, s.lost])).toEqual([[4, 0], [3, 1], [2, 1], [1, 1], [1, 0], [1, 0]]);
  });

  it("lists outside sources with what they sent, direct visits left out", () => {
    expect(referralSources(visitors).map(r => [r.source, r.channel, r.visitors, r.registered])).toEqual([
      ["chatgpt.com", "AI 搜索（GEO）", 1, 0], ["futuretools", "外链和导航站", 1, 1], ["www.google.com", "搜索（SEO）", 1, 0],
    ]);
  });
});

import { growthInsights } from "@/lib/admin/growth-insights";

describe("admin growth insights", () => {
  const row = (label: string, visitors: number, registered = 0) => ({ label, visitors, registered, topSources: "" });
  it("calls out all-direct traffic, thin traffic and the worst drop-off", () => {
    const out = growthInsights({
      days: 14,
      channelFunnel: [row("搜索（SEO）", 0), row("直接访问", 13, 1), row("合计", 13, 1)],
      dropOff: [
        { label: "来到网站", count: 13, lost: 0, previous: 13 }, { label: "停留或多看了几页", count: 10, lost: 3, previous: 13 },
        { label: "看了生成器或定价", count: 4, lost: 6, previous: 10 }, { label: "注册", count: 1, lost: 3, previous: 4 },
        { label: "生成过", count: 1, lost: 0, previous: 1 }, { label: "付费", count: 0, lost: 1, previous: 1 },
      ],
    });
    expect(out[0]).toMatchObject({ level: "red" });
    expect(out[0].text).toContain("全部是直接打开网址");
    expect(out.some(i => i.text.includes("流量太少"))).toBe(true);
    const drop = out.find(i => i.text.includes("流失最多"));
    expect(drop?.text).toContain("「看了生成器或定价」到「注册」");
    expect(drop?.basis).toContain("4 人里只剩 1 人");
  });
  it("praises a channel that brings sign-ups", () => {
    const out = growthInsights({ days: 7, dropOff: [], channelFunnel: [row("外链和导航站", 20, 3), row("直接访问", 20), row("合计", 40, 3)] });
    expect(out.some(i => i.level === "green" && i.text.includes("外链和导航站"))).toBe(true);
    expect(out.some(i => i.level === "red")).toBe(false);
  });
});

describe("visitor list fields", () => {
  const base = { id: "v", source: "www.google.com", medium: "", campaign: "", landing: "/zh/video", country: "CN", device: "桌面", stayed: false, openedGenerator: true, sawPricing: false, registered: false, generated: false, paid: false };
  const day = 86400;
  it("works out time on site, return visits, exit page and what they did", () => {
    const start = 1_800_000_000;
    const v = summarizeVisitor({ ...base, firstSeen: start, lastSeen: start + 2 * day, paths: ["/zh/video", "/zh/pricing", "/zh"],
      pageTimes: [start, start + 90, start + 2 * day], events: ["page_view", "generator_opened", "pricing_viewed", "paywall_hit"], browser: "Chrome", os: "macOS", language: "zh-CN" });
    expect(v).toMatchObject({ activeSeconds: 90, visitDays: 2, returning: true, exitPage: "/zh", siteLanguage: "中文", browser: "Chrome", language: "zh-CN" });
    expect(v.actions).toEqual(["打开生成器", "积分不足被拦", "看了定价"]);
  });
  it("treats a one-day visitor without times as new, at least 15 seconds when they stayed", () => {
    const v = summarizeVisitor({ ...base, firstSeen: 100, lastSeen: 120, paths: ["/"], stayed: true });
    expect(v).toMatchObject({ returning: false, visitDays: 1, activeSeconds: 15, browser: "", actions: [] });
    expect(siteLanguage("/")).toBe("英文");
    expect(siteLanguage("/ja/pricing")).toBe("日文");
  });
  it("records coarse browser, system and language, never the raw agent", () => {
    expect(describeClient("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1", "zh-CN,zh;q=0.9"))
      .toEqual({ browser: "Safari", os: "iOS", lang: "zh-CN" });
    expect(describeClient("Mozilla/5.0 (Windows NT 10.0) Chrome/130.0 Safari/537.36 Edg/130.0", null)).toEqual({ browser: "Edge", os: "Windows" });
  });
});

import { pricingEntryAttribution } from "@/lib/admin/growth";
import { worstStep } from "@/components/admin/growth/console";

describe("admin pricing entry attribution", () => {
  it("groups buy clicks by page and button, then follows the clickers to checkout and paid orders", () => {
    const rows = pricingEntryAttribution({
      clicks: [
        { visitor: "a", path: "/pricing", placement: "pricing_card", productId: "pro" },
        { visitor: "a", path: "/pricing", placement: "pricing_card", productId: "pro" },
        { visitor: "b", path: "/pricing", placement: "pricing_card", productId: "starter" },
        { visitor: "c", path: "/ai/video", placement: "credits_modal", productId: "pack" },
        { visitor: "d", path: "/", placement: "", productId: "pro" },
      ],
      viewersByPath: new Map([["/pricing", 9], ["/ai/video", 4]]),
      userOf: visitor => ({ a: "u1", b: "u2", c: null, d: "u4" } as Record<string, string | null>)[visitor] ?? null,
      checkoutUsers: new Set(["u1", "u2"]),
      paidUsers: new Set(["u1"]),
    });
    expect(rows.map(r => [r.path, r.placementLabel, r.viewers, r.visitors, r.clicks, r.checkout, r.paid])).toEqual([
      ["/pricing", "定价卡片", 9, 2, 3, 2, 1],
      ["/", "未标记位置（旧埋点）", 0, 1, 1, 0, 0],
      ["/ai/video", "积分不足弹窗", 4, 1, 1, 0, 0],
    ]);
    expect(rows[0].products).toBe("pro 2、starter 1");
  });

  it("finds the funnel step that loses the largest share", () => {
    const step = (label: string, count: number, previous: number) => ({ label, count, previous, lost: Math.max(0, previous - count), total: 10 });
    expect(worstStep([step("a", 10, 10), step("b", 8, 10), step("c", 2, 8), step("d", 1, 2)])).toBe(2);
    expect(worstStep([step("a", 0, 0), step("b", 0, 0)])).toBe(-1);
  });
});
