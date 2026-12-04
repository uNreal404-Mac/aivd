/**
 * Google Search Console data for the growth dashboard: how often aivd.ai was shown in Google,
 * how often it was clicked, and for which searches. Read-only, through a Google service account
 * whose JSON key lives in the Worker secret GSC_SERVICE_ACCOUNT_JSON. Without the secret the
 * dashboard says how to connect it instead of failing.
 */
import { getCloudflareContext } from "@opennextjs/cloudflare";

export type SearchTotals = { clicks: number; impressions: number; ctr: number; position: number };
export type SearchRow = SearchTotals & { key: string };
export type SearchConsoleData =
  | { status: "not_configured" }
  | { status: "error"; message: string }
  | { status: "ok"; site: string; from: string; to: string; totals: SearchTotals; days: SearchRow[]; queries: SearchRow[]; pages: SearchRow[] };

type ServiceAccount = { client_email: string; private_key: string };
type ApiRow = { keys?: string[]; clicks?: number; impressions?: number; ctr?: number; position?: number };
type Fetch = typeof fetch;

const SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";
const TOKEN_URL = "https://oauth2.googleapis.com/token";

function secret(name: "GSC_SERVICE_ACCOUNT_JSON" | "GSC_SITE_URL"): string | undefined {
  try {
    const value = (getCloudflareContext().env as unknown as Record<string, string | undefined>)[name];
    if (value) return value;
  } catch { /* outside a Worker request (tests, build) */ }
  return process.env[name] || undefined;
}

const base64url = (input: ArrayBuffer | string) => {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : new Uint8Array(input);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

export function parseServiceAccount(raw: string | undefined): ServiceAccount | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ServiceAccount>;
    return parsed.client_email && parsed.private_key ? { client_email: parsed.client_email, private_key: parsed.private_key } : null;
  } catch { return null; }
}

async function accessToken(account: ServiceAccount, now: number, fetchImpl: Fetch): Promise<string> {
  const pem = account.private_key.replace(/-----[A-Z ]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(pem), char => char.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const unsigned = `${base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }))}.${base64url(JSON.stringify({ iss: account.client_email, scope: SCOPE, aud: TOKEN_URL, iat: now, exp: now + 3600 }))}`;
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(unsigned));
  const response = await fetchImpl(TOKEN_URL, {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${base64url(signature)}` }),
  });
  const body = await response.json() as { access_token?: string; error_description?: string };
  if (!response.ok || !body.access_token) throw new Error(`Google 没有发放访问凭证：${body.error_description ?? response.status}`);
  return body.access_token;
}

const toRow = (row: ApiRow): SearchRow => ({
  key: row.keys?.[0] ?? "", clicks: row.clicks ?? 0, impressions: row.impressions ?? 0,
  ctr: row.ctr ?? 0, position: Math.round((row.position ?? 0) * 10) / 10,
});

/** Sum daily rows into totals; average position is weighted by impressions, as Search Console does. */
export function totalsOf(rows: SearchRow[]): SearchTotals {
  const clicks = rows.reduce((n, row) => n + row.clicks, 0);
  const impressions = rows.reduce((n, row) => n + row.impressions, 0);
  const weighted = rows.reduce((n, row) => n + row.position * row.impressions, 0);
  return { clicks, impressions, ctr: impressions ? clicks / impressions : 0, position: impressions ? Math.round((weighted / impressions) * 10) / 10 : 0 };
}

const day = (seconds: number) => new Date(seconds * 1000).toISOString().slice(0, 10);

export async function getSearchConsoleData(days: number, options: { now?: number; fetchImpl?: Fetch; account?: string; site?: string } = {}): Promise<SearchConsoleData> {
  const account = parseServiceAccount(options.account ?? secret("GSC_SERVICE_ACCOUNT_JSON"));
  if (!account) return { status: "not_configured" };
  const site = options.site ?? secret("GSC_SITE_URL") ?? "sc-domain:aivd.ai";
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? Math.floor(Date.now() / 1000);
  const to = day(now);
  const from = day(now - (days - 1) * 86400);
  try {
    const token = await accessToken(account, now, fetchImpl);
    const query = async (dimension: "date" | "query" | "page", rowLimit: number) => {
      const response = await fetchImpl(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}/searchAnalytics/query`, {
        method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: JSON.stringify({ startDate: from, endDate: to, dimensions: [dimension], rowLimit, dataState: "all" }),
        signal: AbortSignal.timeout(8000),
      });
      const body = await response.json() as { rows?: ApiRow[]; error?: { message?: string } };
      if (response.status === 403) throw new Error("这个 Google 服务账号还没有被加到 Search Console 的用户里（设置 → 用户和权限 → 添加用户，权限选「受限」即可）。");
      if (!response.ok) throw new Error(body.error?.message ?? `Search Console 返回 ${response.status}`);
      return (body.rows ?? []).map(toRow);
    };
    const [daily, queries, pages] = await Promise.all([query("date", 100), query("query", 25), query("page", 25)]);
    const byDay = daily.sort((a, b) => b.key.localeCompare(a.key));
    return { status: "ok", site, from, to, totals: totalsOf(byDay), days: byDay, queries, pages };
  } catch (error) {
    return { status: "error", message: error instanceof Error ? error.message : "读取 Search Console 失败" };
  }
}
