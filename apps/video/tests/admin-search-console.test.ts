import { generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";

import { getSearchConsoleData, parseServiceAccount, totalsOf } from "@/lib/admin/search-console";

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
const account = JSON.stringify({ client_email: "reader@example.iam.gserviceaccount.com", private_key: privateKey });
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("search console", () => {
  it("is not configured without a usable key", async () => {
    expect(parseServiceAccount("not json")).toBeNull();
    expect(await getSearchConsoleData(7, { account: "" })).toEqual({ status: "not_configured" });
  });

  it("weights average position by impressions", () => {
    const row = (impressions: number, clicks: number, position: number) => ({ key: "", impressions, clicks, position, ctr: 0 });
    expect(totalsOf([row(90, 9, 10), row(10, 1, 20)])).toEqual({ clicks: 10, impressions: 100, ctr: 0.1, position: 11 });
    expect(totalsOf([])).toEqual({ clicks: 0, impressions: 0, ctr: 0, position: 0 });
  });

  it("signs in with the service account and reads days, queries and pages", async () => {
    const calls: { url: string; body: string }[] = [];
    const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push({ url, body: String(init?.body) });
      if (url.includes("oauth2")) return json({ access_token: "token-1" });
      const dimension = JSON.parse(String(init?.body)).dimensions[0];
      if (dimension === "date") return json({ rows: [{ keys: ["2026-12-03"], clicks: 1, impressions: 40, ctr: 0.025, position: 18.44 }, { keys: ["2026-12-04"], clicks: 3, impressions: 60, ctr: 0.05, position: 12 }] });
      if (dimension === "query") return json({ rows: [{ keys: ["ai video generator"], clicks: 2, impressions: 50, ctr: 0.04, position: 15 }] });
      return json({});
    }) as typeof fetch;
    const data = await getSearchConsoleData(7, { account, fetchImpl, now: Date.UTC(2026, 11, 4, 6) / 1000 });
    expect(data.status).toBe("ok");
    if (data.status !== "ok") return;
    expect(data).toMatchObject({ site: "sc-domain:aivd.ai", from: "2026-11-28", to: "2026-12-04" });
    expect(data.days.map(row => row.key)).toEqual(["2026-12-04", "2026-12-03"]);
    expect(data.totals).toMatchObject({ clicks: 4, impressions: 100, ctr: 0.04 });
    expect(data.queries[0].key).toBe("ai video generator");
    expect(data.pages).toEqual([]);
    expect(calls[0].body).toContain("jwt-bearer");
    expect(calls[1].url).toContain("sites/sc-domain%3Aaivd.ai/searchAnalytics/query");
  });

  it("explains a missing permission instead of throwing", async () => {
    const fetchImpl = (async (input: RequestInfo | URL) => String(input).includes("oauth2") ? json({ access_token: "t" }) : json({ error: { message: "forbidden" } }, 403)) as typeof fetch;
    const data = await getSearchConsoleData(7, { account, fetchImpl });
    expect(data).toMatchObject({ status: "error" });
    if (data.status === "error") expect(data.message).toContain("用户和权限");
  });
});
