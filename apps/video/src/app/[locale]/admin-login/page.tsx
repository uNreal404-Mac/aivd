import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AdminLoginForm } from "@/components/admin/admin-login-form";
import { getAdminPrincipal } from "@/lib/admin/session";
import { localizedHref } from "@/lib/locale-path";
import { NOINDEX_ROBOTS } from "@/lib/indexing";

export const metadata: Metadata = { title: "AIVD 管理后台登录", robots: NOINDEX_ROBOTS };

export default async function AdminLoginPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (await getAdminPrincipal(await headers())) redirect(localizedHref(locale, "/admin"));
  return <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
    <section className="w-full max-w-md rounded-3xl border border-border bg-card p-8 shadow-2xl">
      <div className="mb-8 text-center"><span className="inline-grid h-12 w-12 place-items-center rounded-2xl bg-primary text-xl font-black text-primary-foreground">A</span><h1 className="mt-4 text-2xl font-bold">AIVD 管理后台</h1><p className="mt-2 text-sm text-muted-foreground">管理账号与普通网站账号独立</p></div>
      <AdminLoginForm locale={locale} />
    </section>
  </main>;
}
