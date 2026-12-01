"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { localizedHref } from "@/lib/locale-path";

export function AdminLoginForm({ locale }: { locale: string }) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/v1/admin/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const body = await response.json() as { error?: string };
      if (!response.ok) { setError(body.error || "登录失败"); return; }
      setPassword("");
      router.replace(localizedHref(locale, "/admin"));
      router.refresh();
    } catch {
      setError("网络异常，请稍后重试");
    } finally {
      setBusy(false);
    }
  }

  return <form onSubmit={submit} className="space-y-5">
    <label className="block space-y-2 text-sm"><span>管理员账号</span><input className="w-full rounded-xl border border-border bg-background px-4 py-3 outline-none focus:border-primary" autoComplete="username" value={username} onChange={event => setUsername(event.target.value)} required /></label>
    <label className="block space-y-2 text-sm"><span>密码</span><input className="w-full rounded-xl border border-border bg-background px-4 py-3 outline-none focus:border-primary" type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required /></label>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <button className="w-full rounded-xl bg-primary px-4 py-3 font-semibold text-primary-foreground disabled:opacity-50" type="submit" disabled={busy}>{busy ? "正在验证…" : "登录管理后台"}</button>
    <p className="text-center text-xs text-muted-foreground">独立管理员会话，8 小时后自动失效。</p>
  </form>;
}
