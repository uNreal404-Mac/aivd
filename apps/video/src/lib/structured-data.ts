/**
 * schema.org data (JSON-LD) shared by the layout and pages. Prices and FAQ
 * answers are read from the same config the pages render, so the data can
 * never say something the page does not.
 */
import { CONTENT_UPDATED } from "@/config/content-dates";
import { i18n, localeConfig } from "@/config/i18n-config";
import { NEW_USER_GIFT, SUBSCRIPTION_PRODUCTS } from "@/config/pricing-user";
import { signupGiftSentence } from "@/lib/signup-gift";
import { SUPPORT_EMAIL, siteConfig } from "@/config/site";
import { packOffers } from "@/lib/pricing-offers";
import { subscriptionsEnabled } from "@/lib/subscriptions";
import { getLocaleUrl } from "@/lib/seo";

type Json = Record<string, unknown>;

export const ORGANIZATION_ID = `${siteConfig.url}/#organization`;
export const WEBSITE_ID = `${siteConfig.url}/#website`;

/** What the organization is not: the AIVD, the Dutch intelligence service (aivd.nl). */
export const ORGANIZATION_DISAMBIGUATION =
  "aivd.ai is an AI video and image generation platform. It is not related to the AIVD (Algemene Inlichtingen- en Veiligheidsdienst), the Dutch General Intelligence and Security Service at aivd.nl.";

/**
 * The /about page: AboutPage whose main entity is the Organization from the
 * site graph, repeated here with sameAs so the page stands on its own.
 */
export function aboutPageGraph(input: { path: string; name: string; description: string; locale: string; dateModified: string }): Json {
  const zh = isZh(input.locale);
  const url = getLocaleUrl(input.path, input.locale as (typeof i18n.locales)[number]);
  const sameAs = sameAsLinks();
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "AboutPage",
        "@id": `${url}#webpage`,
        url,
        name: input.name,
        description: input.description,
        inLanguage: zh ? "zh-CN" : "en",
        dateModified: input.dateModified,
        isPartOf: { "@id": WEBSITE_ID },
        mainEntity: { "@id": ORGANIZATION_ID },
      },
      {
        "@type": "Organization",
        "@id": ORGANIZATION_ID,
        name: siteConfig.name,
        url: siteConfig.url,
        description: siteConfig.description,
        disambiguatingDescription: ORGANIZATION_DISAMBIGUATION,
        logo: { "@type": "ImageObject", url: `${siteConfig.url}/icon-512.png`, width: 512, height: 512 },
        ...(sameAs.length ? { sameAs } : {}),
      },
    ],
  };
}

/** JSON for a <script type="application/ld+json">, with "<" escaped so it can never close the element. */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

function isZh(locale: string): boolean {
  return locale.toLowerCase().startsWith("zh");
}

/** The official profiles that are filled in, for sameAs. */
export function sameAsLinks(links: Record<string, string | undefined> = siteConfig.links): string[] {
  return Object.values(links).filter((link): link is string => Boolean(link?.trim()));
}

/** Organization and WebSite, linked by @id; rendered once in the root layout. */
export function siteGraph(): Json {
  const sameAs = sameAsLinks();
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": ORGANIZATION_ID,
        name: siteConfig.name,
        url: siteConfig.url,
        description: siteConfig.description,
        // AI assistants mix the site up with the Dutch intelligence service.
        disambiguatingDescription: ORGANIZATION_DISAMBIGUATION,
        // Google reads raster logos only (no SVG), at least 112px square.
        logo: { "@type": "ImageObject", url: `${siteConfig.url}/icon-512.png`, width: 512, height: 512 },
        ...(SUPPORT_EMAIL
          ? {
              email: SUPPORT_EMAIL,
              contactPoint: { "@type": "ContactPoint", contactType: "customer support", email: SUPPORT_EMAIL, availableLanguage: ["English", "Chinese"] },
            }
          : {}),
        ...(sameAs.length ? { sameAs } : {}),
      },
      {
        "@type": "WebSite",
        "@id": WEBSITE_ID,
        name: siteConfig.name,
        url: siteConfig.url,
        description: siteConfig.description,
        inLanguage: i18n.locales.map((locale) => localeConfig[locale].hreflang),
        publisher: { "@id": ORGANIZATION_ID },
      },
    ],
  };
}

/** FAQPage from question/answer pairs. */
export function faqPage(faqs: { q: string; a: string }[], locale: string): Json {
  return {
    "@type": "FAQPage",
    inLanguage: isZh(locale) ? "zh-CN" : "en",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.q,
      acceptedAnswer: { "@type": "Answer", text: faq.a },
    })),
  };
}

/** BreadcrumbList from (name, path) pairs; paths are without the locale prefix. */
export function breadcrumbList(items: { name: string; path: string }[], locale: string): Json {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: getLocaleUrl(item.path, locale as (typeof i18n.locales)[number]),
    })),
  };
}

/** A sample clip shown on a model landing page. */
export function videoObject(input: {
  name: string;
  description: string;
  contentUrl: string;
  thumbnailUrl?: string;
  uploadDate?: string;
  pageUrl?: string;
}): Json {
  return {
    "@type": "VideoObject",
    name: input.name,
    description: input.description,
    contentUrl: input.contentUrl,
    ...(input.thumbnailUrl ? { thumbnailUrl: input.thumbnailUrl } : {}),
    uploadDate: input.uploadDate ?? CONTENT_UPDATED.models,
    ...(input.pageUrl ? { mainEntityOfPage: input.pageUrl } : {}),
  };
}

function planLabel(name: string): string {
  return name.replace(/\s*\((?:yearly|annual|year)\)\s*$/i, "").replace(/\s*plan$/i, "").trim();
}

/**
 * The offers shown on /pricing: the free sign-up credits and every enabled
 * plan, monthly and yearly, at its list price. Checkout-only discounts (the
 * first-month offer) are left out because the list price is what is promised.
 */
export function pricingOffers(locale: string): Json[] {
  const zh = isZh(locale);
  const url = getLocaleUrl("/pricing", locale as (typeof i18n.locales)[number]);
  const offers: Json[] = [];

  if (NEW_USER_GIFT.enabled) {
    offers.push({
      "@type": "Offer",
      name: zh ? "免费试用" : "Free trial",
      description: signupGiftSentence(zh),
      price: "0",
      priceCurrency: "USD",
      availability: "https://schema.org/InStock",
      url,
    });
  }

  for (const plan of SUBSCRIPTION_PRODUCTS) {
    if (!plan.enabled || !subscriptionsEnabled()) continue;
    const label = planLabel(plan.name);
    const yearly = plan.period === "year";
    offers.push({
      "@type": "Offer",
      name: zh ? `${label} ${yearly ? "年付" : "月付"}` : `${label} ${yearly ? "yearly" : "monthly"}`,
      description: zh
        ? `每${yearly ? "年" : "月"} ${plan.credits.toLocaleString("en-US")} 积分`
        : `${plan.credits.toLocaleString("en-US")} credits per ${yearly ? "year" : "month"}`,
      price: plan.priceUsd.toFixed(2),
      priceCurrency: "USD",
      availability: "https://schema.org/InStock",
      url,
      priceSpecification: {
        "@type": "UnitPriceSpecification",
        price: plan.priceUsd.toFixed(2),
        priceCurrency: "USD",
        billingDuration: 1,
        unitCode: yearly ? "ANN" : "MON",
      },
    });
  }

  for (const pack of packOffers()) {
    offers.push({
      "@type": "Offer",
      name: zh ? `${pack.credits.toLocaleString("en-US")} 积分包` : `${pack.credits.toLocaleString("en-US")} credit pack`,
      description: zh ? "一次性购买，不用订阅" : "One-time purchase, no subscription",
      price: pack.priceUsd.toFixed(2),
      priceCurrency: "USD",
      availability: "https://schema.org/InStock",
      url,
    });
  }

  return offers;
}

/** SoftwareApplication with the pricing offers, plus the page's FAQ, for /pricing. */
export function pricingGraph(locale: string, faqs: { q: string; a: string }[]): Json {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: siteConfig.name,
        url: siteConfig.url,
        description: siteConfig.description,
        applicationCategory: "MultimediaApplication",
        operatingSystem: "Web",
        publisher: { "@id": ORGANIZATION_ID },
        dateModified: CONTENT_UPDATED.pricing,
        offers: pricingOffers(locale),
      },
      breadcrumbList(
        [
          { name: siteConfig.name, path: "/" },
          { name: isZh(locale) ? "定价" : "Pricing", path: "/pricing" },
        ],
        locale,
      ),
      faqPage(faqs, locale),
    ],
  };
}

/** SoftwareApplication with live pricing offers for the homepage. */
export function homeAppGraph(locale: string): Json {
  const zh = isZh(locale);
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "@id": `${siteConfig.url}/#software`,
    name: siteConfig.name,
    url: getLocaleUrl("/", locale as (typeof i18n.locales)[number]),
    description: siteConfig.description,
    applicationCategory: "MultimediaApplication",
    operatingSystem: "Web",
    inLanguage: zh ? "zh-CN" : "en",
    publisher: { "@id": ORGANIZATION_ID },
    dateModified: CONTENT_UPDATED.models,
    offers: pricingOffers(locale),
  };
}

/**
 * A feature page (/text-to-video and the like): where it sits in the site,
 * when its facts were last checked, and its questions.
 */
export function featurePageGraph(input: {
  path: string;
  name: string;
  description: string;
  locale: string;
  faqs: { q: string; a: string }[];
  dateModified: string;
}): Json {
  const zh = isZh(input.locale);
  const url = getLocaleUrl(input.path, input.locale as (typeof i18n.locales)[number]);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: input.name,
        description: input.description,
        inLanguage: zh ? "zh-CN" : "en",
        dateModified: input.dateModified,
        isPartOf: { "@id": WEBSITE_ID },
        publisher: { "@id": ORGANIZATION_ID },
      },
      breadcrumbList(
        [
          { name: siteConfig.name, path: "/" },
          { name: input.name, path: input.path },
        ],
        input.locale,
      ),
      faqPage(input.faqs, input.locale),
    ],
  };
}

/**
 * A help page: WebPage, breadcrumb (home > help > question) and the question
 * itself as FAQPage. The index passes every question; an article passes one.
 */
export function helpPageGraph(input: {
  path: string;
  name: string;
  description: string;
  locale: string;
  faqs: { q: string; a: string }[];
  dateModified: string;
}): Json {
  const zh = isZh(input.locale);
  const url = getLocaleUrl(input.path, input.locale as (typeof i18n.locales)[number]);
  const crumbs = [
    { name: siteConfig.name, path: "/" },
    { name: zh ? "帮助中心" : "Help center", path: "/help" },
    ...(input.path === "/help" ? [] : [{ name: input.name, path: input.path }]),
  ];
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: input.name,
        description: input.description,
        inLanguage: zh ? "zh-CN" : "en",
        dateModified: input.dateModified,
        isPartOf: { "@id": WEBSITE_ID },
        publisher: { "@id": ORGANIZATION_ID },
      },
      breadcrumbList(crumbs, input.locale),
      faqPage(input.faqs, input.locale),
    ],
  };
}
