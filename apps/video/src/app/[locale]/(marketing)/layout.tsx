import { getCurrentUser } from "@/lib/auth";

import { HfTopNav } from "@/components/hf/top-nav";
import { LandingFooter } from "@/components/landing/footer";

export default async function MarketingLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  // These are public pages: if the sign-in lookup fails (database hiccup, a
  // version switch), show them signed out rather than an error page.
  const user = await getCurrentUser().catch((error) => {
    console.error("[marketing-layout] session lookup failed", error);
    return null;
  });

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <HfTopNav
        user={
          user
            ? { name: user.name, email: user.email, image: user.image }
            : null
        }
        lang={locale}
      />

      <main className="flex-1">{children}</main>

      <LandingFooter />
    </div>
  );
}
