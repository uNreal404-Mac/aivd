"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { trackClientEvent } from "@/lib/analytics-client";
import { readAttributionCookie } from "@/lib/attribution";
import { referrerHost } from "@/lib/analytics-attribution";

const SESSION_KEY = "aivd_analytics_session";
const VISIT_PARAMS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "ref"] as const;

/**
 * Source fields for a page_view. The first page of a tab session also sends
 * where this visit came from (referring site, landing page, this visit's own
 * UTM/ref parameters); later pages keep the first-touch UTM cookie as before.
 */
function visitAttribution(pathname: string): Record<string, string> {
  const result: Record<string, string> = {};
  const first = readAttributionCookie();
  for (const key of VISIT_PARAMS) if (first?.[key]) result[key] = first[key];
  let started = true;
  try {
    started = window.sessionStorage.getItem(SESSION_KEY) === "1";
    if (!started) window.sessionStorage.setItem(SESSION_KEY, "1");
  } catch { /* Storage blocked: treat every page as mid-session rather than double-count. */ }
  if (started) return result;
  const params = new URLSearchParams(window.location.search);
  const visit: Record<string, string> = {};
  for (const key of VISIT_PARAMS) {
    const value = params.get(key)?.trim();
    if (value) visit[key] = value.slice(0, 100);
  }
  const host = referrerHost(document.referrer, window.location.hostname);
  // The visit is credited to its own tags and referrer, not to the first-touch cookie of an earlier visit.
  return { ...visit, session_start: "1", landing_path: pathname, ...(host ? { referrer_host: host } : {}) };
}

export function AnalyticsTracker() {
  const pathname = usePathname();
  useEffect(() => {
    if (!pathname || /\/admin(?:\/|$|-login)/.test(pathname)) return;
    trackClientEvent("page_view", { path: pathname, ...visitAttribution(pathname) });
    if (/\/pricing\/?$/.test(pathname)) trackClientEvent("pricing_viewed", { path: pathname });
    const mediaType = /\/(?:video|text-to-video|reference-to-video)\/?$/.test(pathname) ? "video"
      : /\/(?:image|images)\/?$/.test(pathname) ? "image"
      : /\/(?:canvas|creative-space)\/?$/.test(pathname) ? "canvas" : null;
    if (mediaType) trackClientEvent("generator_opened", { path: pathname, media_type: mediaType });
  }, [pathname]);
  useEffect(() => {
    const click = (event: MouseEvent) => {
      const element = event.target instanceof Element ? event.target.closest("a[download]") : null;
      if (element) trackClientEvent("result_downloaded", { path: window.location.pathname });
    };
    document.addEventListener("click", click, true);
    return () => document.removeEventListener("click", click, true);
  }, []);
  return null;
}
