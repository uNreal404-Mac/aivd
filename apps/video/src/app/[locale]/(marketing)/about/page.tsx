import type { Metadata } from "next";

import { LegalPage } from "@/components/legal/legal-page";
import { CONTENT_UPDATED } from "@/config/content-dates";
import type { Locale } from "@/config/i18n-config";
import { LEGAL_CONFIG, legalSupportEmail } from "@/config/legal";
import { aboutDoc } from "@/lib/about-content";
import { buildAlternates } from "@/lib/seo";
import { aboutPageGraph, jsonLd } from "@/lib/structured-data";
import "@/styles/legal-tokens.css";

const ROUTE = "/about";

function doc(locale: Locale) {
  return aboutDoc(locale === "zh" ? "zh" : "en", { email: legalSupportEmail(), companyName: LEGAL_CONFIG.companyName });
}

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const alternates = buildAlternates(ROUTE, locale);
  const { title, description } = doc(locale);
  return {
    title,
    description,
    alternates: { canonical: alternates.canonical, languages: alternates.languages },
  };
}

export default async function AboutPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const about = doc(locale);
  const graph = aboutPageGraph({ path: ROUTE, name: about.title, description: about.description, locale, dateModified: CONTENT_UPDATED.models });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(graph) }} />
      <LegalPage doc={about} locale={locale === "zh" ? "zh" : "en"} lastUpdated={CONTENT_UPDATED.models} email={legalSupportEmail()} />
    </>
  );
}
