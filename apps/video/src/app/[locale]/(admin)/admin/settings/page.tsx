import { headers } from "next/headers";
import { getAdminPrincipal } from "@/lib/admin/session";

export default async function AdminSettingsPage() {
  const admin = await getAdminPrincipal(await headers());
  return <div className="space-y-6"><div><h1 className="text-3xl font-bold">后台设置</h1><p className="mt-2 text-sm text-muted-foreground">独立管理员数据与当前网站数据</p></div>
    <div className="grid gap-5 md:grid-cols-2"><section className="rounded-2xl border border-border bg-card p-6"><h2 className="font-semibold">管理员会话</h2><dl className="mt-5 space-y-3 text-sm"><div className="flex justify-between gap-4"><dt className="text-muted-foreground">当前账号</dt><dd>{admin?.username ?? "未登录"}</dd></div><div className="flex justify-between gap-4"><dt className="text-muted-foreground">会话有效期</dt><dd>8 小时</dd></div><div className="flex justify-between gap-4"><dt className="text-muted-foreground">登录方式</dt><dd>独立管理员账号</dd></div></dl></section>
    <section className="rounded-2xl border border-border bg-card p-6"><h2 className="font-semibold">数据来源</h2><p className="mt-4 text-sm leading-6 text-muted-foreground">管理员账号、会话与审计事件保存在新的独立 D1 数据库。用户、生成记录、画布与积分数据实时读取当前网站数据库。旧后台数据不会导入或用于本后台。</p></section></div>
  </div>;
}
