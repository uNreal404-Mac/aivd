"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useSigninModal } from "@/hooks/use-signin-modal";
import { useUpgradeModal } from "@/hooks/use-upgrade-modal";
import { useMounted } from "@/hooks/use-mounted";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { useLocale } from "next-intl";
import { trackClientEvent } from "@/lib/analytics-client";

// The two dialogs (and the auth client the sign-in one needs) are not part of
// any page's first paint, so they stay out of the scripts every page has to
// download before it can respond. They are fetched when the browser goes idle
// after load, so they are already there by the time someone clicks, and again
// on demand if a click comes first. One retry covers a dropped request.
const withRetry = <T,>(load: () => Promise<T>) => () => load().catch(() => load());
const loadSignIn = withRetry(() => import("@/components/sign-in-modal"));
const loadUpgrade = withRetry(() => import("@/components/upgrade/credits-upgrade-modal"));

const SignInModalContent = dynamic(() => loadSignIn().then((mod) => mod.SignInModalContent), {
  ssr: false,
  loading: () => <div className="h-[420px]" aria-busy="true" />,
});
const CreditsUpgradeModal = dynamic(() => loadUpgrade().then((mod) => mod.CreditsUpgradeModal), { ssr: false });

export const ModalProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const mounted = useMounted();
  const signInModal = useSigninModal();
  const locale = useLocale();
  const upgradeOpen = useUpgradeModal((state) => state.isOpen);
  // Once opened, the upgrade dialog stays mounted so it can animate closed.
  const [upgradeUsed, setUpgradeUsed] = useState(false);
  useEffect(() => {
    if (upgradeOpen) setUpgradeUsed(true);
  }, [upgradeOpen]);

  useEffect(() => {
    if (signInModal.isOpen) {
      trackClientEvent("auth_modal_opened", { path: window.location.pathname, reason: "auth_modal" });
    }
  }, [signInModal.isOpen]);

  useEffect(() => {
    const warm = () => {
      void loadSignIn().catch(() => undefined);
      void loadUpgrade().catch(() => undefined);
    };
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(warm, { timeout: 5000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(warm, 2500);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    const handleLoginLink = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest("a[href]");
      if (!anchor || anchor.hasAttribute("download") || (anchor.getAttribute("target") && anchor.getAttribute("target") !== "_self")) return;
      const url = new URL(anchor.getAttribute("href")!, window.location.href);
      if (url.origin !== window.location.origin || !/^\/(?:[a-z]{2}\/)?(?:login|register)\/?$/.test(url.pathname)) return;
      event.preventDefault();
      event.stopPropagation();
      signInModal.onOpenWithRedirect(url.searchParams.get("callbackURL") ?? `${window.location.pathname}${window.location.search}`);
    };
    document.addEventListener("click", handleLoginLink, true);
    return () => document.removeEventListener("click", handleLoginLink, true);
  }, [signInModal]);

  return (
    <>
      {children}
      {mounted && (
        <Dialog open={signInModal.isOpen} onOpenChange={(open) => {
          if (open) {
            signInModal.onOpen();
          } else {
            signInModal.onClose();
          }
        }}>
          <DialogContent className="inset-0 m-auto h-fit max-h-[calc(100svh-2rem)] w-[min(92vw,640px)] max-w-[640px] gap-0 overflow-y-auto rounded-2xl p-0 md:max-w-[640px]">
            {/* Hidden title for accessibility */}
            <DialogTitle className="sr-only">
              {locale.startsWith("zh") ? "登录" : "Sign in"}
            </DialogTitle>
            <SignInModalContent lang={locale} />
          </DialogContent>
        </Dialog>
      )}
      {mounted && (upgradeOpen || upgradeUsed) && <CreditsUpgradeModal lang={locale} />}
    </>
  );
};
