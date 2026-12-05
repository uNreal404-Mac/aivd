"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { trackClientEvent } from "@/lib/analytics-client";
import { useSession } from "@/lib/auth/client";
import { goToPacksForCredits, goToPricingForCredits } from "@/lib/credit-return";
import { localizedHref } from "@/lib/locale-path";
import { usd } from "@/lib/pricing-offers";
import { type CreditsGap, clipStudioHref, creditsGap, signedOutCredits, starterPack } from "@/lib/signup-gift";
import { useCreditsStore } from "@/stores/credits-store";
import "./credits-upgrade-modal.css";

/**
 * A credit shortfall is shown where it happened: the notice says what the
 * clip costs and what is left, the studio can offer a model the balance does
 * cover, and "Buy credits" saves the draft and opens pricing, from where the
 * customer returns to the same generator. Nothing navigates away on its own:
 * the person decides whether to switch model or buy.
 */
export function useCreditsShortfall(zh: boolean) {
  const [shortfall, setShortfall] = useState<{ notice: string; requiredCredits?: number } | null>(null);

  const report = useCallback((notice: string, requiredCredits?: number) => {
    setShortfall({ notice, requiredCredits });
    trackClientEvent("paywall_hit", {
      ...(typeof window !== "undefined" ? { path: window.location.pathname } : {}),
      reason: requiredCredits ? `need_${requiredCredits}` : "insufficient_credits",
    });
  }, []);

  const note = useCallback((notice: string, requiredCredits?: number) => {
    setShortfall({ notice, requiredCredits });
    trackClientEvent("paywall_hit", {
      ...(typeof window !== "undefined" ? { path: window.location.pathname } : {}),
      reason: requiredCredits ? `need_${requiredCredits}` : "insufficient_credits",
    });
  }, []);

  const isShortfall = (notice: string | null) => Boolean(notice && shortfall?.notice === notice);

  const action = (notice: string | null) =>
    notice && shortfall?.notice === notice ? (
      <button
        type="button"
        className="cu-get"
        onClick={goToPricingForCredits}
      >
        {zh ? "购买积分" : "Buy credits"}
      </button>
    ) : null;

  return { report, note, isShortfall, action };
}

/**
 * Said before anyone clicks Generate: the chosen model's cheapest clip costs
 * more than the credits in hand (the balance, or the sign-up gift for a
 * signed-out visitor). Offers the cheapest clip those credits do cover on
 * another model, and the smallest credit pack.
 */
export function CreditsGapNote({
  gap,
  zh,
  signedIn,
  onTry,
  tryHref,
  className = "vst-notice",
}: {
  gap: CreditsGap;
  zh: boolean;
  signedIn: boolean;
  /** Studio: switch in place. */
  onTry?: () => void;
  /** Model page: open the studio on the fallback clip. */
  tryHref?: string;
  className?: string;
}) {
  const num = (value: number) => value.toLocaleString(zh ? "zh-CN" : "en-US");
  const pack = starterPack();
  const { clip, credits, fallback } = gap;
  const have = signedIn
    ? zh ? `你现在有 ${num(credits)} 积分` : `you have ${num(credits)}`
    : zh ? `新账号注册最多送 ${num(credits)} 积分` : `a new account gets up to ${num(credits)} free credits`;
  const tryLabel = fallback
    ? zh
      ? `先试试 ${fallback.name}（${num(fallback.credits)} 积分）`
      : `Try ${fallback.name} first (${num(fallback.credits)} credits)`
    : "";
  const packLabel = pack
    ? zh
      ? `${usd(pack.priceUsd)} 体验包（${num(pack.credits)} 积分）`
      : `${usd(pack.priceUsd)} starter pack (${num(pack.credits)} credits)`
    : zh ? "购买积分" : "Buy credits";
  return (
    <output className={className} aria-live="polite" data-credits-gap="">
      {zh
        ? `${clip.name} 每条约 ${num(clip.credits)} 积分，${have}。`
        : `${clip.name} costs about ${num(clip.credits)} credits per clip; ${have}.`}
      <span className="vst-notice-actions">
        {fallback && onTry ? (
          <button type="button" className="cu-get cu-get-alt" onClick={onTry}>
            {tryLabel}
          </button>
        ) : fallback && tryHref ? (
          <Link href={tryHref} className="cu-get cu-get-alt">
            {tryLabel}
          </Link>
        ) : null}
        <a
          href={zh ? "/zh/pricing#packs" : "/pricing#packs"}
          className="cu-get"
          onClick={(event) => {
            event.preventDefault();
            goToPacksForCredits();
          }}
        >
          {packLabel}
        </a>
      </span>
    </output>
  );
}

/**
 * The model page's version: reads the session and balance in the browser
 * (the page itself is static), and says nothing while either is loading or
 * when the cheapest clip fits.
 */
export function ModelCreditsGap({ modelId, lang }: { modelId: string; lang: string }) {
  const zh = lang.toLowerCase().startsWith("zh");
  const { data: session, isPending } = useSession();
  const balance = useCreditsStore((state) => state.balance);
  const fetchBalance = useCreditsStore((state) => state.fetchBalance);
  useEffect(() => {
    if (session) void fetchBalance();
  }, [session, fetchBalance]);
  if (isPending || session?.user?.isSuperAccount) return null;
  if (session && !balance) return null;
  const credits = session && balance ? Math.max(0, balance.availableCredits) : signedOutCredits();
  const gap = creditsGap(modelId, credits);
  if (!gap) return null;
  return (
    <CreditsGapNote
      gap={gap}
      zh={zh}
      signedIn={Boolean(session)}
      tryHref={gap.fallback ? localizedHref(lang, clipStudioHref(gap.fallback)) : undefined}
      className="vst-notice ml-credits-gap"
    />
  );
}
