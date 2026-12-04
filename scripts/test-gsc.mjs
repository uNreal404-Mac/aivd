import assert from "node:assert/strict";
import crypto from "node:crypto";
import test from "node:test";
import { fetchGscSummary, parseGscAccount, sumGscTotals } from "./gsc.mjs";
import { gscRows } from "./feishu-table-sync.mjs";
import { buildSeoGeoCard, sampleStats } from "./seo-geo-report.mjs";

const { privateKey } = crypto.generateKeyPairSync("rsa", {
  modulusLength: 2048,
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
});

const SAMPLE_ACCOUNT = JSON.stringify({
  client_email: "gsc-reader@aivd-test.iam.gserviceaccount.com",
  private_key: privateKey,
});

test("parseGscAccount handles missing or invalid JSON safely", () => {
  assert.equal(parseGscAccount(undefined), null);
  assert.equal(parseGscAccount("not-json"), null);
  assert.equal(parseGscAccount(JSON.stringify({ client_email: "only@email" })), null);
  assert.equal(parseGscAccount(SAMPLE_ACCOUNT)?.client_email, "gsc-reader@aivd-test.iam.gserviceaccount.com");
});

test("fetchGscSummary returns not_configured when secret is absent", async () => {
  const result = await fetchGscSummary({ env: {} });
  assert.deepEqual(result, { status: "not_configured" });
});

test("fetchGscSummary signs JWT, queries date/query/page, and computes weighted position", async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url: String(url), body: init?.body });
    if (String(url).includes("oauth2.googleapis.com")) {
      return new Response(JSON.stringify({ access_token: "tok_test_123" }), { status: 200 });
    }
    const payload = JSON.parse(String(init?.body || "{}"));
    const dim = payload.dimensions?.[0];
    const rowsByDim = {
      date: [
        { keys: ["2026-12-02"], clicks: 4, impressions: 100, ctr: 0.04, position: 10 },
        { keys: ["2026-12-03"], clicks: 6, impressions: 300, ctr: 0.02, position: 6 },
      ],
      query: [{ keys: ["veo 3.1 pricing"], clicks: 5, impressions: 120, ctr: 0.0416, position: 5.2 }],
      page: [{ keys: ["https://aivd.ai/models/veo-3-1"], clicks: 6, impressions: 200, ctr: 0.03, position: 6.1 }],
    };
    return new Response(JSON.stringify({ rows: rowsByDim[dim] ?? [] }), { status: 200 });
  };

  const result = await fetchGscSummary({
    env: { GSC_SERVICE_ACCOUNT_JSON: SAMPLE_ACCOUNT, GSC_SITE_URL: "sc-domain:aivd.ai" },
    days: 28,
    now: 1796342400, // 2026-12-04T00:00:00Z
    fetchImpl,
  });

  assert.equal(result.status, "ok");
  assert.equal(result.site, "sc-domain:aivd.ai");
  assert.equal(result.totals.clicks, 10);
  assert.equal(result.totals.impressions, 400);
  // Weighted average position: (10*100 + 6*300) / 400 = 7.0
  assert.equal(result.totals.position, 7);
  assert.equal(result.days[0].key, "2026-12-03");
  assert.equal(calls.length, 4);

  const rows = gscRows(result, 1796342400);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].日期, "2026-12-03");
  assert.match(rows[0].近28天热门词, /veo 3\.1 pricing/);
  assert.match(rows[0].近28天热门页, /\/models\/veo-3-1/);
  assert.equal(rows[1].近28天热门词, undefined);

  const card = buildSeoGeoCard({
    date: "2026-12-03",
    day: sampleStats(1),
    prev: null,
    siteUrl: "https://aivd.ai",
    gsc: result,
  });
  const text = JSON.stringify(card);
  assert.match(text, /Google Search Console/);
  assert.match(text, /veo 3\.1 pricing/);
  assert.match(text, /\/models\/veo-3-1/);
});

test("sumGscTotals handles empty arrays cleanly", () => {
  assert.deepEqual(sumGscTotals([]), { clicks: 0, impressions: 0, ctr: 0, position: 0 });
});
