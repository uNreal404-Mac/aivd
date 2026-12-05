import { eq } from "drizzle-orm";
import { localizedHref } from "@/lib/locale-path";
import Link from "next/link";

import { SignOutButton } from "@/components/dashboard/sign-out-button";
import { UserAvatar } from "@/components/user-avatar";
import { CopyPromptButton } from "@/components/hf/studio-results";
import { ManageSubscriptionButton } from "@/components/account/manage-subscription-button";
import { SubscriptionActions } from "@/components/account/subscription-actions";
import { customers, db } from "@/db";
import { copyFor, planLabel, showManageSubscription } from "@/lib/account-view";
import { getCurrentUser } from "@/lib/auth";
import { siteConfig } from "@/config/site";
import {
  REFERRAL_REWARD_CREDITS,
  referralStatsFor,
} from "@/lib/growth/referral";
import { isPaymentsConfigured } from "@/lib/payments";
import { getUserPlanTier } from "@/lib/plan-limits";
import { createStripeClient, getUsableStripeKey } from "@/payment/stripe-checkout";
import {
  loadOwnSubscription,
  subscriptionViewOf,
  type SubscriptionView,
} from "@/payment/stripe-customer";
import { creditService } from "@/services/credit";

function toDate(value: unknown): Date | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === "string" || typeof value === "number") {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return { title: locale === "zh" ? "账户" : "Account" };
}

export default async function AccountPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  const user = await getCurrentUser();
  if (!user) {
    return null;
  }

  const copy = copyFor(locale);
  // The tier comes from the account's live subscription credit grants, the
  // same source the concurrency limit uses; Customer.plan is never written.
  const [balance, tier, [customer], referral] = await Promise.all([
    creditService.getBalance(user.id),
    getUserPlanTier(user.id),
    db
      .select({
        stripeCustomerId: customers.stripeCustomerId,
        stripeSubscriptionId: customers.stripeSubscriptionId,
        stripeCurrentPeriodEnd: customers.stripeCurrentPeriodEnd,
      })
      .from(customers)
      .where(eq(customers.authUserId, user.id))
      .limit(1),
    referralStatsFor(user.id),
  ]);
  const inviteUrl = `${siteConfig.url}/?ref=${encodeURIComponent(referral.code)}`;

  const paymentsEnabled = isPaymentsConfigured();

  // The subscription's live state (renewing, or cancelled at period end)
  // comes from Stripe, so it is right even when a webhook was missed. Only
  // accounts with a paid tier or a stored subscription ask. If Stripe cannot
  // be reached, the stored renewal date is shown and no cancel/resume offered.
  let live: SubscriptionView | null = null;
  const keyResult = getUsableStripeKey();
  if (paymentsEnabled && keyResult.ok && (tier !== "free" || customer?.stripeSubscriptionId)) {
    try {
      const subscription = await loadOwnSubscription(createStripeClient(keyResult.key), user.id);
      if (subscription) live = subscriptionViewOf(subscription);
    } catch (error) {
      console.error("[account] subscription lookup failed", error instanceof Error ? error.message : error);
    }
  }

  // Only a future date counts; a past one is a subscription that ended.
  const storedEnd = toDate(customer?.stripeCurrentPeriodEnd ?? null);
  const fallbackEnd = storedEnd && storedEnd.getTime() > Date.now() ? storedEnd : null;
  const periodEnd = live && live.state !== "ended" ? live.date : live ? null : fallbackEnd;
  const ending = live?.state === "ending";
  const formatPeriodEnd = periodEnd
    ? new Intl.DateTimeFormat(locale === "zh" ? "zh-CN" : "en-US", { dateStyle: "medium" }).format(periodEnd)
    : null;

  const zh = locale.toLowerCase().startsWith("zh");
  const joined = toDate(user.createdAt ?? null);
  const formatDate = (date: Date) =>
    new Intl.DateTimeFormat(zh ? "zh-CN" : "en-US", { dateStyle: "medium" }).format(date);

  return (
    <div className="db-page">
      <header className="db-head">
        <div>
          <h1 className="db-title">{copy.title}</h1>
          <p className="db-sub">{zh ? "个人资料、套餐和偏好设置" : "Profile, plan and preferences"}</p>
        </div>
      </header>

      <section className="db-card">
        <div className="db-profile">
          <UserAvatar user={{ name: user.name ?? null, image: user.image ?? null }} className="h-16 w-16 text-xl" />
          <div>
            <p className="db-profile-name">{user.name || user.email}</p>
            <p className="db-sub">{user.email}</p>
          </div>
        </div>
        <dl className="db-fields" style={{ marginTop: "var(--ds-space-5)" }}>
          <div>
            <dt>{zh ? "邮箱" : "Email"}</dt>
            <dd>{user.email}</dd>
          </div>
          <div>
            <dt>{zh ? "加入时间" : "Joined"}</dt>
            <dd>{joined ? formatDate(joined) : "—"}</dd>
          </div>
          <div>
            <dt>{zh ? "用户 ID" : "User ID"}</dt>
            <dd className="db-mono db-copyable">
              {user.id}
              <CopyPromptButton prompt={user.id} zh={zh} className="db-copy" label={zh ? "复制用户 ID" : "Copy user ID"} />
            </dd>
          </div>
        </dl>
      </section>

      <div className="db-two">
        <section className="db-card">
          <p className="db-stat-label">{copy.planHeading}</p>
          <p className="db-plan-name">{planLabel(tier, copy)}</p>
          {formatPeriodEnd ? (
            <p className="db-sub">
              {ending ? `${copy.endsOn} ${formatPeriodEnd}${zh ? "，" : ", "}${copy.notRenewing}` : `${copy.renewsOn} ${formatPeriodEnd}`}
            </p>
          ) : tier === "free" ? (
            <p className="db-sub">{zh ? "升级后每月积分更多，单价更低。" : "Upgrade for more credits each month at a lower price."}</p>
          ) : null}
          <div className="db-actions">
            <Link className="db-btn db-btn-accent" href={localizedHref(locale, "/pricing")}>
              {zh ? "查看套餐" : "See plans"}
            </Link>
            {/* Subscribers cancel, change card and see invoices in the Stripe billing portal. */}
            {showManageSubscription(tier, customer?.stripeCustomerId) ? (
              <ManageSubscriptionButton enabled={paymentsEnabled} copy={copy} />
            ) : null}
            {live && live.state !== "ended" ? (
              <SubscriptionActions state={live.state} periodEnd={formatPeriodEnd} copy={copy} />
            ) : null}
          </div>
        </section>

        <section className="db-card">
          <p className="db-stat-label">{zh ? "可用积分" : "Available credits"}</p>
          <p className="db-plan-name">{balance.availableCredits.toLocaleString(zh ? "zh-CN" : "en-US")}</p>
          <p className="db-sub">
            {balance.expiringSoon > 0
              ? zh
                ? `其中 ${balance.expiringSoon} 积分将在 7 天内过期`
                : `${balance.expiringSoon} of these expire within 7 days`
              : zh
                ? "生成失败的积分会自动退回"
                : "Credits from failed runs come back automatically"}
          </p>
          <div className="db-actions">
            <Link className="db-btn" href={localizedHref(locale, "/credits")}>
              {zh ? "积分明细" : "Credit history"}
            </Link>
            <Link className="db-btn" href={localizedHref(locale, "/pricing")}>
              {copy.buyCredits}
            </Link>
          </div>
        </section>
      </div>

      <section className="db-card">
        <h2 className="db-h2" style={{ marginBottom: "var(--ds-space-2)" }}>
          {zh ? "邀请好友" : "Invite friends"}
        </h2>
        <p className="db-sub" style={{ marginBottom: "var(--ds-space-4)" }}>
          {zh
            ? `好友通过你的链接注册，并完成首次付费后，你们各得 ${REFERRAL_REWARD_CREDITS} 积分。`
            : `When a friend signs up with your link and makes their first paid purchase, you each get ${REFERRAL_REWARD_CREDITS} credits.`}
        </p>
        <dl className="db-fields">
          <div>
            <dt>{zh ? "邀请链接" : "Invite link"}</dt>
            <dd className="db-mono db-copyable">
              <span style={{ overflowWrap: "anywhere" }}>{inviteUrl}</span>
              <CopyPromptButton
                prompt={inviteUrl}
                zh={zh}
                className="db-copy"
                label={zh ? "复制邀请链接" : "Copy invite link"}
              />
            </dd>
          </div>
          <div>
            <dt>{zh ? "已邀请" : "Friends invited"}</dt>
            <dd>{referral.inviteCount.toLocaleString(zh ? "zh-CN" : "en-US")}</dd>
          </div>
          <div>
            <dt>{zh ? "已获得积分" : "Credits earned"}</dt>
            <dd>{referral.creditsEarned.toLocaleString(zh ? "zh-CN" : "en-US")}</dd>
          </div>
        </dl>
      </section>

      <section className="db-card">
        <h2 className="db-h2" style={{ marginBottom: "var(--ds-space-2)" }}>{zh ? "偏好" : "Preferences"}</h2>
        <div className="db-pref">
          <span className="db-pref-label">
            {zh ? "界面语言" : "Language"}
            <span>{zh ? "网站文字和生成器提示使用的语言" : "Used for the site and the studio"}</span>
          </span>
          <span className="db-seg">
            <Link href="/zh/account" aria-current={zh ? "true" : undefined}>
              简体中文
            </Link>
            <Link href="/account" aria-current={zh ? undefined : "true"}>
              English
            </Link>
          </span>
        </div>
        <div className="db-pref">
          <span className="db-pref-label">
            {zh ? "退出登录" : "Sign out"}
            <span>{zh ? "在这台设备上退出当前账户" : "Sign out of this account on this device"}</span>
          </span>
          <SignOutButton lang={locale} label={zh ? "退出登录" : "Sign out"} />
        </div>
      </section>
    </div>
  );
}