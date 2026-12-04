/**
 * Read-only Google Search Console client for Feishu sync & daily SEO/GEO reports.
 * Mirrors apps/video/src/lib/admin/search-console.ts using Node's built-in crypto
 * (zero extra dependencies). Skips cleanly when GSC_SERVICE_ACCOUNT_JSON is unset.
 */
import crypto from "node:crypto";

const SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const DEFAULT_SITE = "sc-domain:aivd.ai";

const base64url = (input) =>
  Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

export function parseGscAccount(raw) {
  if (!raw || typeof raw !== "string") return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.client_email && parsed?.private_key) {
      return {
        client_email: String(parsed.client_email),
        private_key: String(parsed.private_key),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function buildServiceAccountJwt(account, nowSeconds) {
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = base64url(
    JSON.stringify({
      iss: account.client_email,
      scope: SCOPE,
      aud: TOKEN_URL,
      iat: nowSeconds,
      exp: nowSeconds + 3600,
    }),
  );
  const unsigned = `${header}.${claim}`;
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(unsigned);
  signer.end();
  const signature = signer.sign(account.private_key);
  return `${unsigned}.${base64url(signature)}`;
}

async function fetchAccessToken(account, nowSeconds, fetchImpl) {
  const assertion = buildServiceAccountJwt(account, nowSeconds);
  const response = await fetchImpl(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || !body?.access_token) {
    throw new Error(`Google OAuth 凭证获取失败：${body?.error_description || response.status}`);
  }
  return body.access_token;
}

const toRow = (row) => ({
  key: row?.keys?.[0] ?? "",
  clicks: Number(row?.clicks ?? 0),
  impressions: Number(row?.impressions ?? 0),
  ctr: Number(row?.ctr ?? 0),
  position: Math.round(Number(row?.position ?? 0) * 10) / 10,
});

export function sumGscTotals(rows) {
  const clicks = rows.reduce((n, r) => n + r.clicks, 0);
  const impressions = rows.reduce((n, r) => n + r.impressions, 0);
  const weighted = rows.reduce((n, r) => n + r.position * r.impressions, 0);
  return {
    clicks,
    impressions,
    ctr: impressions ? clicks / impressions : 0,
    position: impressions ? Math.round((weighted / impressions) * 10) / 10 : 0,
  };
}

const isoDate = (seconds) => new Date(seconds * 1000).toISOString().slice(0, 10);

export async function fetchGscSummary({
  env = process.env,
  days = 28,
  now = Math.floor(Date.now() / 1000),
  fetchImpl = fetch,
} = {}) {
  const account = parseGscAccount(env.GSC_SERVICE_ACCOUNT_JSON);
  if (!account) return { status: "not_configured" };
  const site = env.GSC_SITE_URL?.trim() || DEFAULT_SITE;
  const to = isoDate(now);
  const from = isoDate(now - Math.max(1, days - 1) * 86400);
  try {
    const token = await fetchAccessToken(account, now, fetchImpl);
    const query = async (dimension, rowLimit) => {
      const url = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}/searchAnalytics/query`;
      const response = await fetchImpl(url, {
        method: "POST",
        headers: {
          authorization: `Bearer ${token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          startDate: from,
          endDate: to,
          dimensions: [dimension],
          rowLimit,
          dataState: "all",
        }),
      });
      const body = await response.json().catch(() => ({}));
      if (response.status === 403) {
        throw new Error("服务账号尚未加入 Search Console 权限列表（受限权限即可）");
      }
      if (!response.ok) {
        throw new Error(body?.error?.message || `Search Console HTTP ${response.status}`);
      }
      return (body?.rows ?? []).map(toRow);
    };
    const [daily, queries, pages] = await Promise.all([
      query("date", 100),
      query("query", 25),
      query("page", 25),
    ]);
    const sortedDays = [...daily].sort((a, b) => b.key.localeCompare(a.key));
    return {
      status: "ok",
      site,
      from,
      to,
      totals: sumGscTotals(sortedDays),
      days: sortedDays,
      queries,
      pages,
    };
  } catch (error) {
    return {
      status: "error",
      message: error instanceof Error ? error.message : String(error),
    };
  }
}
