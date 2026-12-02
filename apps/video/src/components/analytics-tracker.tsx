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
    let source = "直接访问";
    try {
      if (document.referrer) {
        const host = new URL(document.referrer).hostname;
        if (host && host !== window.location.hostname) source = host;
      }
    } catch { /* An invalid referrer is treated as unknown direct traffic. */ }
    trackClientEvent("page_view", { path: pathname,
      source: attribution?.utm_source || source,
      ...(attribution?.utm_source ? { utm_source: attribution.utm_source } : {}),
      ...(attribution?.utm_medium ? { utm_medium: attribution.utm_medium } : {}),
      ...(attribution?.utm_campaign ? { utm_campaign: attribution.utm_campaign } : {}),
    });
    if (/\/pricing\/?$/.test(pathname)) trackClientEvent("pricing_viewed", { path: pathname });
    const mediaType = /\/(?:video|text-to-video|reference-to-video)\/?$/.test(pathname) ? "video"
      : /\/(?:image|images)\/?$/.test(pathname) ? "image"
      : /\/(?:canvas|creative-space)\/?$/.test(pathname) ? "canvas" : null;
    if (mediaType) trackClientEvent("generator_opened", { path: pathname, media_type: mediaType });
    const timer = window.setTimeout(() => trackClientEvent("stayed_15s", { path: pathname }), 15_000);
    return () => window.clearTimeout(timer);
  }, [pathname]);
  useEffect(() => {
    const click = (event: MouseEvent) => {
      const element = event.target instanceof Element ? event.target.closest("a[download]") : null;
      if (element) trackClientEvent("result_downloaded", { path: window.location.pathname });
      const video = event.target instanceof Element ? event.target.closest("video") : null;
      if (video) trackClientEvent("preview_opened", { path: window.location.pathname });
    };
    document.addEventListener("click", click, true);
    return () => document.removeEventListener("click", click, true);
  }, []);
  return null;
}
