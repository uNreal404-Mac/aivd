import localFont from "next/font/local";
import { getLocale, getMessages } from "next-intl/server";

import "@/styles/theme.css";
import "@/styles/globals.css";
import "@/styles/hf-theme.css";
import "@/styles/hf-video-tokens.css";
import "@/styles/hf-home-tokens.css";
import "@/styles/ds.css";
import "@/styles/typography.css";
import "@/styles/motion.css";
import "@/styles/states.css";
import "@/styles/touch.css";

import { NextIntlClientProvider } from "next-intl";

import { cn } from "@/components/ui";
import { Toaster } from "@/components/ui/sonner";
import { QueryProvider } from "@/components/query-provider";
import { ModalProvider } from "@/components/modal-provider";

import { TailwindIndicator } from "@/components/tailwind-indicator";
import { ThemeProvider } from "@/components/theme-provider";
import { PlausibleAnalytics } from "@/components/plausible-provider";
import { GoogleAnalytics } from "@/components/google-analytics";
import { AttributionCapture } from "@/components/attribution-capture";
import { AnalyticsTracker } from "@/components/analytics-tracker";
import { RouteProgress } from "@/components/route-progress";
import { i18n } from "@/config/i18n-config";
import { getSiteTitle, siteConfig } from "@/config/site";
import { isNoIndexEnvironment, NOINDEX_ROBOTS } from "@/lib/indexing";
import { defaultShareImages, openGraphLocale } from "@/lib/seo";
import { jsonLd, siteGraph } from "@/lib/structured-data";
import { ASSET_RECOVERY_SCRIPT } from "@/lib/client-error";

// Self-hosted variable fonts (latin subset) so every build gets the real
// faces without fetching Google Fonts. Chinese falls back to the system font.
const fontSans = localFont({
  src: "../styles/fonts/Inter-Variable-latin.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--font-sans",
});

const fontDisplay = localFont({
  src: "../styles/fonts/SpaceGrotesk-Variable-latin.woff2",
  weight: "300 700",
  display: "swap",
  variable: "--font-display",
});

// Only a few older pages use this face (not the homepage or pricing), so it
// is not preloaded: preloading made every page fetch 40 KB it never showed.
const fontHeading = localFont({
  src: "../styles/fonts/CalSans-SemiBold.woff2",
  variable: "--font-heading",
  display: "swap",
  preload: false,
});

const defaultSiteTitle = getSiteTitle();

export function generateStaticParams() {
  return i18n.locales.map((locale) => ({ locale }));
}

const baseMetadata = {
  title: {
    default: defaultSiteTitle,
    template: `%s | ${defaultSiteTitle}`,
  },
  description: siteConfig.description,
  // No site-wide meta keywords: search engines ignore them, and one English
  // list on every Chinese page reads as a mismatch in SEO audits.
  authors: [
    {
      name: siteConfig.name,
    },
  ],
  creator: siteConfig.name,
  // No og:url here: a page without its own openGraph would otherwise share
  // the homepage's address. Pages that set openGraph give their own url.
  openGraph: {
    type: "website",
    title: defaultSiteTitle,
    description: siteConfig.description,
    siteName: defaultSiteTitle,
    images: defaultShareImages(),
  },
  twitter: {
    card: "summary_large_image",
    title: defaultSiteTitle,
    description: siteConfig.description,
    images: defaultShareImages(),
  },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "32x32" },
    ],
    apple: "/apple-touch-icon.png",
  },
  verification: {
    other: {
      "msvalidate.01": "6EE1B38A6ACD5F58A7C9F5CBE810183F",
      "yandex-verification": "e8174cc7826d45ac",
    },
  },
  metadataBase: new URL(siteConfig.url),
};

export async function generateMetadata() {
  const locale = await getLocale();
  const siteTitle = getSiteTitle(locale);

  return {
    ...baseMetadata,
    title: {
      default: siteTitle,
      template: `%s | ${siteTitle}`,
    },
    openGraph: {
      ...baseMetadata.openGraph,
      ...openGraphLocale(locale),
      title: siteTitle,
      siteName: siteTitle,
    },
    twitter: {
      ...baseMetadata.twitter,
      title: siteTitle,
    },
    robots: isNoIndexEnvironment()
      ? NOINDEX_ROBOTS
      : { index: true, follow: true },
  };
}

interface RootLayoutProps {
  children: React.ReactNode;
}

export default async function RootLayout({
  children,
}: RootLayoutProps) {
  const locale = await getLocale();
  const messages = await getMessages();

  // zh-CN, the same code the hreflang links use.
  return (
    <html lang={locale === "zh" ? "zh-CN" : locale} suppressHydrationWarning>
      <head>
        {/* First in <head>: recovers when a build file fails to load (lib/client-error.ts). */}
        <script dangerouslySetInnerHTML={{ __html: ASSET_RECOVERY_SCRIPT }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLd(siteGraph()),
          }}
        />
      </head>
      <body
        className={cn(
          "min-h-screen bg-background font-sans antialiased",
          fontSans.variable,
          fontDisplay.variable,
          fontHeading.variable,
        )}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          forcedTheme="dark"
          enableSystem={false}
          disableTransitionOnChange
        >
          <NextIntlClientProvider messages={messages}>
            <QueryProvider>
              <PlausibleAnalytics />
              <GoogleAnalytics />
              <AttributionCapture />
              <AnalyticsTracker />
              <RouteProgress />
              <ModalProvider>{children}</ModalProvider>
              <Toaster richColors position="top-right" offset={{ top: 64, right: 16 }} />
              <TailwindIndicator />
            </QueryProvider>
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
