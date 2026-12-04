"use client";

import { useEffect, useState } from "react";
import { analyticsId } from "@/lib/analytics-client";

type State = "working" | "done" | "no-key" | "wrong-key" | "failed";
const TEXT: Record<State, string> = {
  working: "正在标记…",
  done: "这台设备已标记为自己人。以后在这台设备、这个浏览器上的访问不再计入后台和飞书的访客数据。换浏览器或清空浏览器数据后要再点一次。",
  "no-key": "链接不完整，请使用完整的标记链接。",
  "wrong-key": "标记口令不对，请找管理员要最新的链接。",
  failed: "没有标记成功，请检查网络后刷新重试。",
};

export function TeamMark() {
  const [state, setState] = useState<State>("working");
  useEffect(() => {
    const key = new URLSearchParams(window.location.search).get("key");
    // Drop the key from the address bar so it does not linger in history or screenshots.
    window.history.replaceState(null, "", window.location.pathname);
    if (!key) { setState("no-key"); return; }
    const anonymousId = analyticsId();
    if (!anonymousId) { setState("failed"); return; }
    fetch("/api/v1/analytics/event", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "team_marked", anonymousId, eventKey: `team:${anonymousId}`, properties: { key } }) })
      .then(response => setState(response.ok ? "done" : response.status === 401 ? "wrong-key" : "failed"))
      .catch(() => setState("failed"));
  }, []);
  return <><h1 className="text-2xl font-bold">标记为自己人</h1><p className="mt-4 text-sm text-muted-foreground">{TEXT[state]}</p></>;
}
