"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { trackClientEvent } from "@/lib/analytics-client";
import { readAttributionCookie } from "@/lib/attribution";

export function AnalyticsTracker() {
  const pathname = usePathname();
  useEffect(() => {
    if (!pathname || /\/admin(?:\/|$|-login)/.test(pathname)) return;
    const attribution = readAttributionCookie();
    trackClientEvent("page_view", { path: pathname,
      ...(attribution?.utm_source ? { utm_source: attribution.utm_source } : {}),
      ...(attribution?.utm_medium ? { utm_medium: attribution.utm_medium } : {}),
      ...(attribution?.utm_campaign ? { utm_campaign: attribution.utm_campaign } : {}),
    });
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
  useEffect(() => {
    // Page errors for the Feishu error sync: at most 5 per page load, each message once.
    const seen = new Set<string>();
    const report = (raw: unknown) => {
      const message = (raw instanceof Error ? `${raw.name}: ${raw.message}` : String(raw ?? "")).slice(0, 300);
      // Browser extensions and cross-origin scripts only say "Script error." and are not ours to fix.
      if (!message || /^Script error\.?$/i.test(message) || seen.has(message) || seen.size >= 5) return;
      if (/\/admin(?:\/|$|-login)/.test(window.location.pathname)) return;
      seen.add(message);
      trackClientEvent("client_error", { path: window.location.pathname, message });
    };
    const onError = (event: ErrorEvent) => report(event.error ?? event.message);
    const onRejection = (event: PromiseRejectionEvent) => report(event.reason);
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
