"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function SuperAccountButton({ userId, enabled }: { userId: string; enabled: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function update() {
    const next = !enabled;
    if (!window.confirm(next ? "授予后，此用户的图片、视频和画布生成将免积分。确定授予？" : "确定撤销此用户的超级账号权限？")) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/v1/admin/users/${encodeURIComponent(userId)}/super-account`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled: next }),
      });
      const body = await response.json() as { error?: string };
      if (!response.ok) throw new Error(body.error || "操作失败");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "操作失败");
    } finally {
      setBusy(false);
    }
  }
  return <span className="inline-flex flex-col gap-1"><button type="button" disabled={busy} onClick={update} className="whitespace-nowrap rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-muted disabled:opacity-50">{busy ? "处理中…" : enabled ? "撤销超级账号" : "设为超级账号"}</button>{error && <span role="alert" className="text-xs text-destructive">{error}</span>}</span>;
}
