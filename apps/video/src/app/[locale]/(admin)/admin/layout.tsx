import type { Metadata } from "next";
import { localizedHref } from "@/lib/locale-path";
import { redirect } from "next/navigation";
import { headers } from "next/headers";

import { getAdminPrincipal } from "@/lib/admin/session";
import { AdminLogoutButton } from "@/components/admin/admin-logout-button";
import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { NOINDEX_ROBOTS } from "@/lib/indexing";

interface AdminLayoutProps {
  children?: React.ReactNode;
  params: Promise<{
    locale: string;
  }>;
}

export const metadata: Metadata = {
  robots: NOINDEX_ROBOTS,
};

export default async function AdminLayout({
  children,
  params,
}: AdminLayoutProps) {
  const { locale } = await params;

  const admin = await getAdminPrincipal(await headers());
  if (!admin) redirect(localizedHref(locale, "/admin-login"));

  return (
    <div className="min-h-screen bg-background">
      <header className="flex h-16 items-center justify-between border-b border-border px-6"><span className="text-lg font-bold">AIVD 管理后台</span><div className="flex items-center gap-4"><span className="text-sm text-muted-foreground">{admin.username}</span><AdminLogoutButton locale={locale} /></div></header>

      <div className="flex h-[calc(100vh-64px)]">
        {/* Admin Sidebar */}
        <AdminSidebar locale={locale} />

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto">
          <div className="p-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
