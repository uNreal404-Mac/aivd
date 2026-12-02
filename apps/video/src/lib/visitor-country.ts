import { getCloudflareContext } from "@opennextjs/cloudflare";

/** Keep only usable Cloudflare country codes; XX and T1 are not countries. */
export function normalizeCountry(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const code = value.toUpperCase();
  return /^[A-Z]{2}$/.test(code) && code !== "XX" && code !== "T1" ? code : undefined;
}

/** Read trusted edge metadata, never a country value supplied by the browser. */
export function requestCountry(request?: Request): string | undefined {
  try {
    const country = normalizeCountry(getCloudflareContext().cf?.country);
    if (country) return country;
  } catch { /* Cloudflare context is unavailable outside a Worker request. */ }
  return normalizeCountry((request as (Request & { cf?: { country?: string | null } }) | undefined)?.cf?.country);
}

export function countryName(code?: string | null): string {
  const country = normalizeCountry(code);
  if (!country) return "未知";
  try { return new Intl.DisplayNames(["zh-CN"], { type: "region" }).of(country) || country; }
  catch { return country; }
}
