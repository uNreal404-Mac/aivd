"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth/client";
import { localizedHref } from "@/lib/locale-path";

// A full page load, not a client-side route change: the router may still hold the
// "not signed in" redirect for /admin from before login and send the user back here.
function enterAdmin(locale: string) {
  window.location.replace(localizedHref(locale, "/admin"));
}

export function AdminLoginForm({ locale }: { locale: string }) {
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
      enterAdmin(locale);
    } catch {
      setError("网络异常，请稍后重试");
    } finally {
      setBusy(false);
    }
  }

  // Signs in with the site account (Google). The server decides whether that account may enter.
  const siteLogin = useCallback(async (afterGoogle: boolean) => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/v1/admin/session/site", { method: "POST" });
      const body = await response.json().catch(() => ({})) as { error?: string; code?: string };
      if (response.ok) {
        enterAdmin(locale);
        return;
      }
      if (body.code === "sign_in_first" && !afterGoogle) {
        await authClient.signIn.social({ provider: "google", callbackURL: `${localizedHref(locale, "/admin-login")}?site=1` });
        return;
      }
      setError(body.error || "登录失败");
    } catch {
      setError("网络异常，请稍后重试");
    } finally {
      setBusy(false);
    }
  }, [locale]);

  // Back from Google: finish the admin sign-in without another click.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("site") === "1") void siteLogin(true);
  }, [siteLogin]);

  return <form onSubmit={submit} className="space-y-5">
    <button className="w-full rounded-xl border border-border bg-background px-4 py-3 font-semibold disabled:opacity-50" type="button" disabled={busy} onClick={() => void siteLogin(false)}>用 Google 账号登录</button>
    <p className="text-center text-xs text-muted-foreground">仅限已授权的邮箱；或使用管理员账号和密码：</p>
    <label className="block space-y-2 text-sm"><span>管理员账号</span><input className="w-full rounded-xl border border-border bg-background px-4 py-3 outline-none focus:border-primary" autoComplete="username" value={username} onChange={event => setUsername(event.target.value)} required /></label>
    <label className="block space-y-2 text-sm"><span>密码</span><input className="w-full rounded-xl border border-border bg-background px-4 py-3 outline-none focus:border-primary" type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required /></label>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <button className="w-full rounded-xl bg-primary px-4 py-3 font-semibold text-primary-foreground disabled:opacity-50" type="submit" disabled={busy}>{busy ? "正在验证…" : "登录管理后台"}</button>
    <p className="text-center text-xs text-muted-foreground">独立管理员会话，8 小时后自动失效。</p>
  </form>;
}
