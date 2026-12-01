"use client";

import { useRouter } from "next/navigation";
import { localizedHref } from "@/lib/locale-path";

export function AdminLogoutButton({ locale }: { locale: string }) {
  const router = useRouter();
  return <button type="button" className="rounded-lg border border-border px-3 py-2 text-sm hover:bg-muted" onClick={async () => {
    await fetch("/api/v1/admin/session", { method: "DELETE" });
    router.replace(localizedHref(locale, "/admin-login"));
    router.refresh();
  }}>退出管理后台</button>;
}
