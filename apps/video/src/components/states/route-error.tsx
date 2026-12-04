"use client";

import { startTransition, useEffect, useState } from "react";
import { localizedHref } from "@/lib/locale-path";
import { useParams, useRouter } from "next/navigation";
import { Home, RotateCcw, TriangleAlert } from "lucide-react";
import { StateBlock } from "@/components/states/state-block";
import { isAssetLoadError, reloadOnceForAssets, reportClientError } from "@/lib/client-error";

/** What a route shows when rendering it throws: a retry and a way home. */
export function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const params = useParams<{ locale?: string }>();
  const router = useRouter();
  const locale = params?.locale ?? "en";
  const zh = locale.toLowerCase().startsWith("zh");
  // A build file that did not load is fixed by loading the page again, so do
  // that once on its own before showing anything.
  const assetError = isAssetLoadError(error);
  const [reloading, setReloading] = useState(assetError);

  useEffect(() => {
    console.error(error);
    reportClientError({
      kind: "boundary",
      where: "route",
      name: error.name,
      message: error.message,
      digest: error.digest,
      stack: error.stack,
    });
    if (assetError) setReloading(reloadOnceForAssets());
  }, [error, assetError]);

  if (reloading) return <div className="min-h-[60vh]" aria-busy="true" />;

  const retry = () => {
    // Stale or missing files need a full page load; anything else asks the
    // server for the page again, which `reset` alone does not do.
    if (assetError) {
      window.location.reload();
      return;
    }
    startTransition(() => {
      router.refresh();
      reset();
    });
  };

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-6 py-16">
      <StateBlock
        tone="error"
        icon={TriangleAlert}
        title={zh ? "页面出了点问题" : "Something went wrong"}
        body={
          zh
            ? "这个页面没能正常加载。你的积分和作品不受影响，重试一下通常就好了。"
            : "This page did not load properly. Your credits and creations are safe; trying again usually fixes it."
        }
        detail={error.digest ? `${zh ? "错误编号" : "Reference"}: ${error.digest}` : undefined}
        actions={[
          { label: zh ? "重试" : "Try again", onClick: retry, icon: RotateCcw, primary: true },
          { label: zh ? "回到首页" : "Go home", href: localizedHref(locale, "/"), icon: Home },
        ]}
      />
    </div>
  );
}
