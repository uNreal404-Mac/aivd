"use client";

import { useEffect } from "react";
import { isAssetLoadError, reloadOnceForAssets, reportClientError } from "@/lib/client-error";

// Last-resort page when the root layout itself fails. It cannot rely on the
// site's styles, so it carries its own minimal ones.
export default function GlobalError({ error }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    reportClientError({
      kind: "boundary",
      where: "global",
      name: error?.name,
      message: error?.message,
      digest: error?.digest,
      stack: error?.stack,
    });
    if (isAssetLoadError(error)) reloadOnceForAssets();
  }, [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "black", color: "white", fontFamily: "system-ui, sans-serif" }}>
        <div style={{ textAlign: "center", padding: 24 }}>
          <h1 style={{ fontSize: 22, margin: "0 0 8px" }}>Something went wrong · 页面出了点问题</h1>
          <p style={{ color: "gray", margin: "0 0 20px" }}>Please try again. 请重试。</p>
          {error?.digest ? <p style={{ color: "gray", fontSize: 12, margin: "0 0 20px" }}>Reference · 错误编号: {error.digest}</p> : null}
          {/* The root layout failed, so load the whole page again rather than re-render it. */}
          <button type="button" onClick={() => window.location.reload()} style={{ padding: "10px 18px", borderRadius: 12, border: 0, cursor: "pointer", fontSize: 14 }}>
            Try again · 重试
          </button>
        </div>
      </body>
    </html>
  );
}
