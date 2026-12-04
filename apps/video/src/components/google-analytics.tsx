import Script from "next/script";

import { Ga4Bridge } from "@/components/ga4-bridge";
import { isPreviewSite } from "@/config/site";

const GA_ID_PATTERN = /^G-[A-Z0-9]+$/i;

/**
 * Optional Google Analytics 4 tag.
 * Renders nothing on preview deploys or when NEXT_PUBLIC_GA_MEASUREMENT_ID is unset.
 */
export function GoogleAnalytics() {
  const measurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim();
  if (isPreviewSite || !measurementId || !GA_ID_PATTERN.test(measurementId)) {
    return null;
  }

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`}
        strategy="afterInteractive"
      />
      <Script id="google-analytics" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${measurementId}', { anonymize_ip: true });`}
      </Script>
      <Ga4Bridge />
    </>
  );
}
