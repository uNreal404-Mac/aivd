"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { LayoutDashboard, Users, Clapperboard, Layers3, BarChart3, TrendingUp, CreditCard, Settings, ArrowLeft } from "lucide-react";
import { localizedHref } from "@/lib/locale-path";
import { trackClientEvent } from "@/lib/analytics-client";

const items = [
  { label: "概览", href: "/admin", icon: LayoutDashboard },
  { label: "用户", href: "/admin/users", icon: Users },
  { label: "生成记录", href: "/admin/creations", icon: Clapperboard },
  { label: "画布", href: "/admin/canvases", icon: Layers3 },
  { label: "数据分析", href: "/admin/analytics", icon: BarChart3 },
  { label: "增长看板", href: "/admin/growth", icon: TrendingUp },
  { label: "Stripe", href: "/admin/stripe", icon: CreditCard },
  { label: "设置", href: "/admin/settings", icon: Settings },
];

export function AdminSidebar({ locale }: { locale: string }) {
  const pathname = usePathname().replace(/\/$/, "");
  useEffect(() => { trackClientEvent("admin_opened", { path: pathname }); }, [pathname]);
  return <aside className="flex w-56 shrink-0 flex-col border-r border-border bg-card max-md:w-16">
    <div className="flex h-16 items-center border-b border-border px-5 font-bold max-md:justify-center max-md:px-0"><span className="max-md:hidden">AIVD Admin</span><span className="md:hidden">A</span></div>
    <nav className="flex-1 space-y-1 p-3">{items.map(item => {
      const href = localizedHref(locale, item.href);
      const active = item.href === "/admin" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
      const Icon = item.icon;
      return <Link key={item.href} href={href} title={item.label} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm ${active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}><Icon size={18} /><span className="max-md:hidden">{item.label}</span></Link>;
    })}</nav>
    <Link href={localizedHref(locale, "/")} className="m-3 flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-muted-foreground hover:bg-muted"><ArrowLeft size={18}/><span className="max-md:hidden">返回网站</span></Link>
  </aside>;
}
