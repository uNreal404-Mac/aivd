"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSegmentIndicator } from "@/hooks/use-segment-indicator";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Coins,
  Flame,
  Gift,
  Image as ImageIcon,
  Layers,
  Lock,
  Music,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Video,
  X,
  Zap,
} from "lucide-react";

import { ScrollReveal } from "@/components/scroll-reveal";
import {
  CREDIT_EXPIRATION,
  FIRST_MONTH_OFFER,
  LAUNCH_OFFER,
  GOOGLE_SIGNUP_GIFT_CREDITS,
  NEW_USER_GIFT,
  REFUND_POLICY,
  isLaunchOfferActive,
} from "@/config/pricing-user";
import { googleGiftClip } from "@/lib/signup-gift";
import { useFirstPurchase } from "@/hooks/use-first-purchase";
import { useSigninModal } from "@/hooks/use-signin-modal";
import { localizedHref } from "@/lib/du-home";
import { prefersReducedMotion, scrollMotion } from "@/lib/reduced-motion";
import {
  CARD_IMAGE_UNIT_ID,
  CARD_VIDEO_UNIT_IDS,
  FREE_VIDEO_UNIT_ID,
  type PaidTier,
  type PlanOffer,
  creditPriceUsd,
  generationsFor,
  packOffers,
  planOffers,
  pricingUnit,
  usd,
} from "@/lib/pricing-offers";
import { marketModelsOf } from "@/ai/kie-market";
import { PackCards, PlanCards } from "@/components/hf/pricing-cards";
import { ALL_PRICING_UNITS as UNITS, type PricingKind as Kind } from "@/lib/pricing-units";
import { trackClientEvent } from "@/lib/analytics-client";
import { startStripeCheckout } from "@/lib/stripe-checkout-client";
import { subscriptionsEnabled } from "@/lib/subscriptions";
import "./home-pricing.css";

type Period = "month" | "year";
type TableFilter = "all" | Kind;

const unit = (id: string) => UNITS.find((item) => item.id === id) ?? UNITS[0];

/** Theme colours the hero dashes are drawn in, read from CSS so the palette stays in theme.css. */
const PARTICLE_COLOR_VARS = ["--du-accent", "--du-violet", "--du-danger", "--du-tier-ultimate"];

type Dash = { angle: number; radius: number; speed: number; length: number; width: number; color: string; alpha: number };

/**
 * A light field of short coloured dashes drifting out from the centre of the
 * pricing hero. One canvas, no libraries: it pauses when the hero is off
 * screen or the tab is hidden, uses fewer dashes on phones, and draws a single
 * still frame for visitors who asked for reduced motion.
 */
function PricingParticles() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const styles = getComputedStyle(canvas);
    const colors = PARTICLE_COLOR_VARS.map((name) => styles.getPropertyValue(name).trim()).filter(Boolean);
    if (colors.length === 0) return;

    let width = 0;
    let height = 0;
    let maxRadius = 1;
    let dashes: Dash[] = [];
    let frame = 0;
    let visible = true;
    const still = prefersReducedMotion();

    const spawn = (anywhere: boolean): Dash => {
      const angle = Math.random() * Math.PI * 2;
      // Colour follows the angle, so each hue fans out on its own side.
      const sector = Math.floor(((angle + Math.PI / 4) % (Math.PI * 2)) / ((Math.PI * 2) / colors.length));
      return {
        angle,
        radius: anywhere ? Math.random() * maxRadius : maxRadius * (0.04 + Math.random() * 0.12),
        speed: 0.08 + Math.random() * 0.22,
        length: 3 + Math.random() * 7,
        width: 1.4 + Math.random() * 1.6,
        color: colors[sector % colors.length],
        alpha: 0.35 + Math.random() * 0.5,
      };
    };

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      maxRadius = Math.max(1, Math.hypot(width, height) / 2);
      dashes = Array.from({ length: width < 768 ? 46 : 110 }, () => spawn(true));
    };

    const draw = () => {
      context.clearRect(0, 0, width, height);
      const cx = width / 2;
      const cy = height * 0.42;
      context.lineCap = "round";
      for (const dash of dashes) {
        const x = cx + Math.cos(dash.angle) * dash.radius;
        const y = cy + Math.sin(dash.angle) * dash.radius;
        // Fade in from the centre and out towards the edges.
        const t = dash.radius / maxRadius;
        context.globalAlpha = dash.alpha * Math.min(1, t * 6) * Math.max(0, 1 - t * 1.1);
        context.strokeStyle = dash.color;
        context.lineWidth = dash.width;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x + Math.cos(dash.angle) * dash.length, y + Math.sin(dash.angle) * dash.length);
        context.stroke();
      }
      context.globalAlpha = 1;
    };

    const tick = () => {
      for (let index = 0; index < dashes.length; index += 1) {
        const dash = dashes[index];
        dash.radius += dash.speed * (1 + dash.radius / maxRadius);
        if (dash.radius > maxRadius) dashes[index] = spawn(false);
      }
      draw();
      frame = requestAnimationFrame(tick);
    };

    const start = () => {
      cancelAnimationFrame(frame);
      if (still) draw();
      else if (visible && !document.hidden) frame = requestAnimationFrame(tick);
    };

    resize();
    start();

    const resizeObserver = new ResizeObserver(() => {
      resize();
      start();
    });
    resizeObserver.observe(canvas);
    const viewObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
      else cancelAnimationFrame(frame);
    });
    viewObserver.observe(canvas);
    const onVisibility = () => (document.hidden ? cancelAnimationFrame(frame) : start());
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      viewObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return <canvas ref={ref} className="hp-particles" aria-hidden="true" />;
}

/** Sample posters for the strip on /pricing (the homepage's own examples). */
const REEL_POSTERS = [
  "/home/example-japan-6s-poster.webp",
  "/home/example-dragon-full-poster.webp",
  "/home/example-whale-origami-7s-poster.webp",
  "/home/example-samurai-cat-7s-poster.webp",
  "/home/example-dress-10-20-poster.webp",
  "/home/example-fried-chicken-22-29-poster.webp",
];

/** Extra credits to allow for takes that do not make the cut. */
const RETAKE_BUFFER = 0.25;

/**
 * High-conversion dark studio pricing block inspired by the top-converting
 * AI video leaders (Mitte.ai, Krea.ai, OpenArt.ai, Swagga.ai):
 * - Defaults to Annual billing (strikethrough monthly anchor + explicit savings)
 * - Value-first card anatomy: inset credit & output box ABOVE the price
 * - Clear 3-tier color identity: crisp white (Basic), electric sky-mint crown (Pro),
 *   warm champagne gold accent (Ultimate)
 * - High-contrast solid CTAs with attached savings bar underneath
 * - Honest tier differentiation (concurrency & unit credit discount)
 *
 * Every price, credit count, saving and offer rule is computed live from
 * `pricing-user.ts` via `pricing-offers.ts`.
 */
export function HomePricing({
  lang,
  asPage = false,
  checkout,
}: {
  lang: string;
  /** Render the title as the page's h1 and show full pricing sections. */
  asPage?: boolean;
  /** Buy in place. `enabled` is false when payments are not configured. */
  checkout?: { enabled: boolean };
}) {
  const zh = lang.toLowerCase().startsWith("zh");
  const signIn = useSigninModal();
  const firstPurchase = useFirstPurchase();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const resumedBuyRef = useRef(false);
  // Annual by default: matches 8/8 top-converting AI video & model-keyword sites,
  // surfacing discounted monthly-equivalent prices and upfront savings on first view.
  const [period, setPeriod] = useState<Period>("year");
  // Yearly plans first, as on most AI video pricing pages: plans are the way
  // we want people to pay, and packs (dearer per credit) are one tap away for
  // people who make a clip now and then.
  const [showPacks, setShowPacks] = useState(false);
  const periodRef = useSegmentIndicator<HTMLFieldSetElement>(showPacks ? "packs" : period);
  const stageRef = useRef<HTMLDivElement>(null);
  const [pastStage, setPastStage] = useState(false);
  const [tableFilter, setTableFilter] = useState<TableFilter>("all");
  const [showAll, setShowAll] = useState(false);

  // "30 seconds to a plan": the chosen use case seeds the volume sliders.
  const [useCase, setUseCase] = useState("weekly");
  const [videoModel, setVideoModel] = useState<string>(CARD_VIDEO_UNIT_IDS[1]);
  const [imageModel, setImageModel] = useState(CARD_IMAGE_UNIT_ID);
  const [videos, setVideos] = useState(12);
  const [images, setImages] = useState(20);
  const [retakes, setRetakes] = useState(true);

  // Packs-only mode (production launch): no plan cards, toggle or plan table.
  const plansOn = subscriptionsEnabled();
  const plans = useMemo(() => planOffers(), []);
  const packs = useMemo(() => packOffers(), []);
  const sellableModels = useMemo(() => (["video", "image", "audio"] as const).reduce((sum, kind) => sum + marketModelsOf(kind).length, 0), []);
  const maxSaving = Math.max(...plans.map((plan) => plan.yearlySavingPercent));
  const offerOn = isLaunchOfferActive();
  const basicMonthlyPerCredit = creditPriceUsd(plans[0], "month");
  const cheapestPack = packs.reduce((low, pack) => (pack.priceUsd < low.priceUsd ? pack : low), packs[0]);
  const packYears = Math.max(1, Math.round(CREDIT_EXPIRATION.purchaseDays / 365));
  const seedanceUnit = pricingUnit(CARD_VIDEO_UNIT_IDS[0]);
  const klingUnit = pricingUnit(CARD_VIDEO_UNIT_IDS[1]);
  const freeVideo = pricingUnit(FREE_VIDEO_UNIT_ID);

  // Estimator math
  const base = videos * unit(videoModel).credits + images * unit(imageModel).credits;
  const need = Math.ceil(base * (retakes ? 1 + RETAKE_BUFFER : 1));
  const recommended: PaidTier = plans.find((plan) => plan.creditsPerMonth >= need)?.tier ?? "ultimate";
  const overflow = Math.max(0, need - plans[plans.length - 1].creditsPerMonth);
  const packFit = packs.find((pack) => pack.credits >= need) ?? packs[packs.length - 1];
  const packOverflow = Math.max(0, need - packFit.credits);

  // Price of 100 credits on packs and on plans, for the "pack or plan" section.
  const packPerCredit = packs.map((pack) => pack.priceUsd / pack.credits);
  const planPerCredit = plans.flatMap((plan) => [creditPriceUsd(plan, "month"), creditPriceUsd(plan, "year")]);
  const per100 = (values: number[]) => `${usd(Math.min(...values) * 100, 2)}–${usd(Math.max(...values) * 100, 2)}`;
  const planMaxSave = Math.round((1 - Math.min(...planPerCredit) / Math.max(...packPerCredit)) * 100);
  const multiConcurrency = plans.filter((plan) => plan.concurrency > 1).map((plan) => plan.concurrency);
  const concurrencyRange = multiConcurrency.length
    ? `${Math.min(...multiConcurrency)}–${Math.max(...multiConcurrency)}`
    : String(plans[plans.length - 1].concurrency);

  const credits = zh ? "积分" : "credits";
  const offerEnds = LAUNCH_OFFER.endsAt
    ? new Date(LAUNCH_OFFER.endsAt).toLocaleDateString(zh ? "zh-CN" : "en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
        timeZone: "UTC",
      })
    : "";

  const copy = zh
    ? {
        eyebrow: "支持 Veo 3.1 · Kling 4.0 · Seedance 2.5 · Wan\u00A02.6",
        title: plansOn ? "AI 视频定价：积分包按需买，订阅更省" : "AI 视频积分包，按需购买",
        homeTitle: plansOn ? "选择适合你的 AI 视频套餐" : "AI 视频积分包，按需购买",
        sub: "一套积分畅用全部视频、图像与音频模型 · 成片无水印可商用 · 生成失败自动退积分",
        homeNote: "想查看每个模型具体扣多少积分？可以订阅，也可以买一次性积分包。",
        offer: (percent: number, date: string) =>
          `开业优惠：首次购买积分包或年付，额外赠送 ${percent}% 积分（年付按单月积分计），${date} 截止`,
        monthly: "月付订阅",
        yearly: "年付订阅",
        packsTab: "积分包",
        modeHint: {
          packs: (years: number) => `一次付款 · 不自动续费 · 积分 ${years} 年有效`,
          month: "每月到账 · 随时取消",
          year: "按年付更省 · 随时取消续费",
        },
        guarantee: [
          { title: "生成失败自动退积分", body: "模型报错或超时，预留的积分自动退回余额，不用找客服。" },
          { title: `首次购买 ${REFUND_POLICY.days} 天内可退`, body: `第一笔购买 ${REFUND_POLICY.days} 天内提出、积分没用过，全额退款。` },
          { title: "不绑定、不自动续费", body: "积分包一次付款不续费；订阅在账户页一键取消，已付周期照常用。" },
          { title: "Stripe 安全支付", body: "支持信用卡、Apple Pay、Google Pay，卡号由 Stripe 处理，我们不保存。" },
        ],
        chooseKicker: "积分包 还是 订阅",
        chooseTitle: "两种买法，用同一个积分余额",
        chooseSub: "积分包和订阅的积分合在一起，全部模型通用，先扣快到期的。",
        choosePacks: {
          name: "一次性积分包",
          fit: "第一次用、偶尔做几条、按项目买",
          rows: (per100: string, years: number) => [
            `每 100 积分 ${per100}`,
            `一次付款，不自动续费`,
            `积分 ${years} 年内有效`,
            "全部模型 · 无水印 · 可商用",
          ],
          cta: (price: string) => `看积分包（${price} 起）`,
        },
        choosePlans: {
          name: "订阅套餐",
          fit: "每周都在出片、团队和接单",
          rows: (per100: string, maxSave: number, conc: string) => [
            `每 100 积分 ${per100}，比积分包省最多 ${maxSave}%`,
            "每月到账，随时取消",
            `Pro 起同时生成 ${conc} 个视频`,
            "全部模型 · 无水印 · 可商用",
          ],
          cta: (price: string) => `看订阅（${price}/月起）`,
        },
        fitsPack: (name: string) => `建议买 ${name}`,
        overflowPack: (n: number) => `还差 ${n.toLocaleString()} 积分，可以再加一个包或改订阅`,
        stickyBuy: "购买",
        saveBadge: (n: number, upTo: boolean) => (upTo ? `最高省 ${n}%` : `立省 ${n}%`),
        names: { basic: "BASIC", pro: "PRO", ultimate: "ULTIMATE" } as Record<PaidTier, string>,
        ctaNames: { basic: "Basic", pro: "Pro", ultimate: "Ultimate" } as Record<PaidTier, string>,
        blurbs: {
          basic: "轻量试水与个人日常探索",
          pro: "创作者稳定周更的主力之选",
          ultimate: "高频产出、代理商与商业团队",
        } as Record<PaidTier, string>,
        proCrown: "最受欢迎 · 创作者首选",
        ultimateBadge: "团队优选",
        pctOff: (n: number) => `省 ${n}%`,
        firstMonthBadge: `首月省 ${FIRST_MONTH_OFFER.percentOff}%`,
        perMonth: "/月",
        perMonthYearly: "/月（年付折合）",
        billedYearly: (price: string) => `年付 ${price}`,
        billedMonthly: "按月计费",
        saveStripYearly: (amount: string, months: number) => `相比月付立省 ${amount}（相当于送 ${months} 个月）`,
        saveStripFirstMonth: (first: string, then: string) => `新客首月 ${first}，次月起 ${then}/月`,
        saveStripMonthly: "按月灵活续费 · 随时一键取消",
        cta: (name: string) => `立即开通 ${name}`,
        creditsPerMonth: "积分 / 月",
        rateLabel: "每 1,000 积分",
        rateStandard: (price: string) => `${price}（标准）`,
        rateSave: (price: string, pct: number) => `${price}（省 ${pct}%）`,
        veoOutput: (count: string, name: string) => `约 ${count} 条 ${name} 有声视频`,
        proOutput: (sCount: string, sName: string, kCount: string, kName: string) =>
          `约 ${sCount} 条 ${sName} 或 ${kCount} 条 ${kName}`,
        creditsUpFront: (n: string) => `一次到账 ${n} 积分 · 365 天有效`,
        atOnce: (n: number) => `同时生成 ${n} 个视频任务`,
        basicMissing: "多任务并行加速（Pro 起解锁 3–6 并发）",
        priority: "优先生成队列",
        features: [
          "畅用全部视频、图片与音频模型",
          "成片无水印 · 完整商业使用权",
          "生成失败自动秒退积分",
        ],
        trust: [
          "Stripe 安全加密支付（支持信用卡 / Apple Pay / Google Pay）",
          `首次购买 ${REFUND_POLICY.days} 天未用全额退`,
          "账户页随时一键取消",
          "生成失败 100% 自动退还积分",
          `用 Google 注册免绑卡送 ${GOOGLE_SIGNUP_GIFT_CREDITS} 积分（够免费生成一条视频）；邮箱注册送 ${NEW_USER_GIFT.credits} 积分`,
        ],
        freeTryCta: `用 Google 注册领 ${GOOGLE_SIGNUP_GIFT_CREDITS} 积分先试用`,
        packsKicker: "按量付费 · 无需订阅",
        packsTitle: "按次购买积分包",
        packsNote: (years: number, others: number) =>
          `一次性付款，不自动续费 · 积分 ${years} 年有效 · 其余 ${others} 个模型同样可用，按各自积分价扣`,
        packsSub: (years: number) => `一次性付款 · ${years} 年有效 · 零自动续费 · ${plansOn ? "订阅不够用也可随时加购" : "随时加购"}`,
        packNames: {
          "Trial Pack": "体验包",
          "Starter Pack": "入门包",
          "Standard Pack": "标准包",
          "Pro Pack": "大额包",
        } as Record<string, string>,
        packMakes: (veoCount: number, veoName: string, seedCount: number, seedName: string) =>
          seedCount > 0
            ? `约 ${veoCount} 条 ${veoName} / ${seedCount} 条 ${seedName.replace(" ", "\u00A0")}`
            : `约 ${veoCount} 条 ${veoName} 视频`,
        packBuy: "立即购买",
        bestValue: "热门",
        compareKicker: "明码标价",
        compareTitle: "各模型积分消耗与可生成量",
        compareSub: "杜绝暗箱扣分：每个模型单次消耗清晰透明，数字下方为当前周期折合单条价格。",
        filters: { all: "全部", video: "视频", image: "图片", audio: "音频" } as Record<TableFilter, string>,
        model: "模型与规格",
        perUse: "积分/次",
        free: `Google 注册免费 (${GOOGLE_SIGNUP_GIFT_CREDITS})`,
        showMore: (n: number) => `展开全部 ${n} 个模型`,
        showLess: "收起模型列表",
        kinds: { video: "视频模型", image: "图像模型", audio: "音频模型" } as Record<Kind, string>,
        videosLabel: "每月视频",
        imagesLabel: "每月图片",
        perVideo: "积分/条",
        perImage: "积分/张",
        retakes: `预留 ${Math.round(RETAKE_BUFFER * 100)}% 抽卡重拍余量`,
        fits: (name: string) => `建议选择 ${name}`,
        overflow: (n: number) => `超出 ${n.toLocaleString()} 积分，可叠加积分包`,
        viewPricing: "查看完整定价与模型费率",
        comingSoon: "即将开放购买",
        redirecting: "正在跳转…",
        checkoutError: "暂时无法打开支付页面，请稍后再试。",
      }
    : {
        eyebrow: "INCLUDES VEO 3.1 · KLING 4.0 · SEEDANCE 2.5 · WAN 2.6",
        title: plansOn ? "AI Video Pricing: Pay as You Go or Save with a Plan" : "AI Video Pricing: Credit Packs",
        homeTitle: plansOn ? "AI Video Pricing & Plans" : "AI Video Pricing: Credit Packs",
        sub: "One credit balance for every video, image & audio model · No watermark · Commercial rights · Auto-refund on failures",
        homeNote: "Want exact per-model credit rates? Subscribe for recurring credits or buy one-time credit packs.",
        offer: (percent: number, date: string) =>
          `Launch offer: ${percent}% extra credits on your first credit pack or yearly plan (based on 1 month of credits), until ${date}.`,
        monthly: "Monthly",
        yearly: "Annual",
        packsTab: "Credit packs",
        modeHint: {
          packs: (years: number) => `Pay once · No renewal · Credits last ${years} year${years === 1 ? "" : "s"}`,
          month: "Credits every month · Cancel anytime",
          year: "Save with yearly billing · Cancel renewal anytime",
        },
        guarantee: [
          { title: "Failed runs refund themselves", body: "If a model errors or times out, the reserved credits go straight back to your balance." },
          { title: `${REFUND_POLICY.days}-day refund on your first purchase`, body: `Ask within ${REFUND_POLICY.days} days with the credits unused and you get the full amount back.` },
          { title: "No lock-in", body: "Packs are paid once and never renew. Plans cancel in one click from your account." },
          { title: "Secure checkout by Stripe", body: "Card, Apple Pay and Google Pay. Stripe handles your card; we never store it." },
        ],
        chooseKicker: "PACK OR PLAN",
        chooseTitle: "Two ways to buy, one credit balance",
        chooseSub: "Pack and plan credits add up in one balance, work with every model, and the soonest to expire are used first.",
        choosePacks: {
          name: "One-time credit packs",
          fit: "Trying it out, a few clips now and then, one project at a time",
          rows: (per100: string, years: number) => [
            `${per100} per 100 credits`,
            "Paid once, never renews",
            `Credits last ${years} year${years === 1 ? "" : "s"}`,
            "Every model · No watermark · Commercial use",
          ],
          cta: (price: string) => `See packs (from ${price})`,
        },
        choosePlans: {
          name: "Plans",
          fit: "Publishing every week, teams and client work",
          rows: (per100: string, maxSave: number, conc: string) => [
            `${per100} per 100 credits, up to ${maxSave}% less than packs`,
            "Credits every month, cancel anytime",
            `${conc} videos at once from Pro up`,
            "Every model · No watermark · Commercial use",
          ],
          cta: (price: string) => `See plans (from ${price}/mo)`,
        },
        fitsPack: (name: string) => `Best fit: ${name}`,
        overflowPack: (n: number) => `${n.toLocaleString()} credits short: add another pack or pick a plan`,
        stickyBuy: "Buy",
        saveBadge: (n: number, upTo: boolean) => (upTo ? `SAVE UP TO ${n}%` : `SAVE ${n}%`),
        names: { basic: "BASIC", pro: "PRO", ultimate: "ULTIMATE" } as Record<PaidTier, string>,
        ctaNames: { basic: "Basic", pro: "Pro", ultimate: "Ultimate" } as Record<PaidTier, string>,
        blurbs: {
          basic: "For first clips and light creative testing",
          pro: "For creators publishing videos every week",
          ultimate: "For heavy output, agencies & client teams",
        } as Record<PaidTier, string>,
        proCrown: "Most Popular · Best for Creators",
        ultimateBadge: "BEST VALUE",
        pctOff: (n: number) => `${n}% OFF`,
        firstMonthBadge: `${FIRST_MONTH_OFFER.percentOff}% OFF 1ST MO`,
        perMonth: "/mo",
        perMonthYearly: "/mo, billed yearly",
        billedYearly: (price: string) => `${price}/yr`,
        billedMonthly: "Billed monthly",
        saveStripYearly: (amount: string, months: number) => `Save ${amount} vs. monthly (~${months} months free)`,
        saveStripFirstMonth: (first: string, then: string) => `First month ${first}, then ${then}/mo`,
        saveStripMonthly: "Flexible monthly · Cancel anytime",
        cta: (name: string) => `Get ${name}`,
        creditsPerMonth: "credits / mo",
        rateLabel: "Per 1,000 credits",
        rateStandard: (price: string) => `${price} (std)`,
        rateSave: (price: string, pct: number) => `${price} (-${pct}%)`,
        veoOutput: (count: string, name: string) => `~${count} ${name} videos with sound`,
        proOutput: (sCount: string, sName: string, kCount: string, kName: string) =>
          `~${sCount} ${sName} or ${kCount} ${kName} clips`,
        creditsUpFront: (n: string) => `${n} credits upfront · 365 days`,
        atOnce: (n: number) => (n === 1 ? "1 concurrent video task" : `${n} concurrent video tasks`),
        basicMissing: "Parallel video speedup (3–6 concurrent on Pro+)",
        priority: "Priority generation queue",
        features: [
          "Every video, image & audio model unlocked",
          "No watermark · Full commercial rights",
          "Credits auto-refunded on failed runs",
        ],
        trust: [
          "Secure checkout by Stripe (Card, Apple Pay & Google Pay)",
          `${REFUND_POLICY.days}-day refund if unused`,
          "One-click cancel in Account",
          "100% auto-refund on failed runs",
          `${GOOGLE_SIGNUP_GIFT_CREDITS} free credits when you sign up with Google (enough for one video); ${NEW_USER_GIFT.credits} with email`,
        ],
        freeTryCta: `Sign up with Google for ${GOOGLE_SIGNUP_GIFT_CREDITS} free credits`,
        packsKicker: "PAY AS YOU GO · ONE-TIME PACKS",
        packsTitle: "One-Time Credit Packs",
        packsNote: (years: number, others: number) =>
          `One-time payment, no renewal · Credits valid ${years} year${years === 1 ? "" : "s"} · Works with ${others} more models at their own credit price`,
        packsSub: (years: number) =>
          `Single payment · Valid ${years} year${years === 1 ? "" : "s"} · No auto-renewal · Top up anytime`,
        packNames: {
          "Trial Pack": "Trial Pack",
          "Starter Pack": "Starter Pack",
          "Standard Pack": "Standard Pack",
          "Pro Pack": "Max Pack",
        } as Record<string, string>,
        packMakes: (veoCount: number, veoName: string, seedCount: number, seedName: string) =>
          seedCount > 0
            ? `~${veoCount} ${veoName} or ${seedCount} ${seedName}`
            : `~${veoCount} ${veoName} clips`,
        packBuy: "Buy pack",
        bestValue: "POPULAR",
        compareKicker: "TRANSPARENT RATES",
        compareTitle: "Credits per model & monthly output",
        compareSub: "No hidden deductions. Exact credit cost and effective per-clip price on each tier.",
        filters: { all: "All", video: "Video", image: "Image", audio: "Audio" } as Record<TableFilter, string>,
        model: "Model & spec",
        perUse: "cr / run",
        free: `Free with Google (${GOOGLE_SIGNUP_GIFT_CREDITS})`,
        showMore: (n: number) => `Show all ${n} models`,
        showLess: "Show fewer models",
        kinds: { video: "Video models", image: "Image models", audio: "Audio models" } as Record<Kind, string>,
        videosLabel: "Videos / mo",
        imagesLabel: "Images / mo",
        perVideo: "cr each",
        perImage: "cr each",
        retakes: `Include ${Math.round(RETAKE_BUFFER * 100)}% buffer for retakes`,
        fits: (name: string) => `Best fit: ${name}`,
        overflow: (n: number) => `${n.toLocaleString()} credits over — add a credit pack`,
        viewPricing: "See full pricing & model rates",
        comingSoon: "Coming soon",
        redirecting: "Redirecting…",
        checkoutError: "We could not open checkout. Please try again.",
      };

  // Use cases seed step 1 of the chooser with a typical model and volume, so
  // the recommended plan changes with the kind of work, not just a raw count.
  const useCases = [
    {
      key: "social",
      label: zh ? "短视频 / 社交" : "Short social clips",
      note: zh ? "每周 2–3 条" : "2–3 a week",
      videoModel: CARD_VIDEO_UNIT_IDS[0] as string,
      videos: 8,
      images: 10,
    },
    {
      key: "weekly",
      label: zh ? "每周持续更新" : "Weekly publishing",
      note: zh ? "稳定周更" : "One a week, steady",
      videoModel: CARD_VIDEO_UNIT_IDS[1] as string,
      videos: 12,
      images: 20,
    },
    {
      key: "ads",
      label: zh ? "广告 / 电商素材" : "Ads & product",
      note: zh ? "多版本测试" : "Test many versions",
      videoModel: FREE_VIDEO_UNIT_ID,
      videos: 30,
      images: 40,
    },
    {
      key: "team",
      label: zh ? "团队 / 批量出片" : "Teams & batches",
      note: zh ? "多条并行" : "Many in parallel",
      videoModel: CARD_VIDEO_UNIT_IDS[0] as string,
      videos: 80,
      images: 200,
    },
  ];
  const applyUseCase = (item: (typeof useCases)[number]) => {
    setUseCase(item.key);
    setVideoModel(item.videoModel);
    setVideos(item.videos);
    setImages(item.images);
  };
  const modelKinds = {
    video: UNITS.filter((item) => item.kind === "video").length,
    image: UNITS.filter((item) => item.kind === "image").length,
    audio: UNITS.filter((item) => item.kind === "audio").length,
  };

  const href = (path: string) => localizedHref(lang, path);
  const idFor = (plan: PlanOffer) => (period === "year" ? plan.yearlyId : plan.monthlyId);

  const buy = async (productId: string) => {
    if (!checkout?.enabled || pendingId) return;
    setCheckoutError(null);
    setPendingId(productId);
    const path = typeof window === "undefined" ? "/pricing" : window.location.pathname;
    trackClientEvent("pricing_plan_clicked", { path, product_id: productId });
    try {
      const params = new URLSearchParams(window.location.search);
      const result = await startStripeCheckout(productId, { returnTo: params.get("returnTo") });
      if (!result.ok) {
        if (result.error === "unauthorized") {
          params.set("buy", productId);
          const nextSearch = params.toString();
          signIn.onOpenWithRedirect(`${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}`);
        } else {
          trackClientEvent("checkout_error", { path, product_id: productId, reason: result.error });
          setCheckoutError(copy.checkoutError);
        }
      }
    } catch {
      trackClientEvent("checkout_error", { path, product_id: productId, reason: "network_error" });
      setCheckoutError(copy.checkoutError);
    }
    setPendingId(null);
  };

  // Auto-resume the chosen pack/plan checkout right after sign-in redirect (?buy=<productId>).
  useEffect(() => {
    if (!checkout?.enabled || resumedBuyRef.current || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const pendingBuy = params.get("buy");
    if (!pendingBuy) return;
    resumedBuyRef.current = true;
    params.delete("buy");
    const cleaned = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ""}${window.location.hash}`;
    window.history.replaceState(null, "", cleaned);
    void buy(pendingBuy);
  }, [checkout?.enabled]);

  // The phone buy bar shows once the cards have scrolled out above the screen.
  useEffect(() => {
    const stage = stageRef.current;
    if (!asPage || !stage || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      setPastStage(!entry.isIntersecting && entry.boundingClientRect.top < 0);
    });
    observer.observe(stage);
    return () => observer.disconnect();
  }, [asPage]);

  const choose = (packsMode: boolean, nextPeriod?: Period) => {
    setShowPacks(packsMode);
    if (nextPeriod) setPeriod(nextPeriod);
  };
  const chooseAndScroll = (packsMode: boolean) => {
    choose(packsMode);
    stageRef.current?.scrollIntoView({ behavior: scrollMotion(), block: "start" });
  };

  const action = ({
    productId,
    label,
    className,
  }: {
    productId: string;
    label: string;
    className: string;
  }) =>
    checkout ? (
      <button
        type="button"
        className={className}
        disabled={!checkout.enabled || pendingId !== null}
        onClick={() => void buy(productId)}
      >
        {!checkout.enabled ? copy.comingSoon : pendingId === productId ? copy.redirecting : label}
      </button>
    ) : (
      <Link href={href("/pricing")} className={className}>
        {label}
      </Link>
    );

  // The rate table follows the picker: pack columns when packs are shown, plan columns otherwise.
  const columns = showPacks
    ? packs.map((pack) => ({
        key: pack.id,
        name: copy.packNames[pack.name] ?? pack.name,
        price: usd(pack.priceUsd),
        credits: pack.credits,
        perCredit: pack.priceUsd / pack.credits,
        popular: Boolean(pack.popular),
      }))
    : plans.map((plan) => ({
        key: plan.tier,
        name: copy.ctaNames[plan.tier],
        price: `${usd(period === "year" ? plan.yearlyPerMonthUsd : plan.monthlyPriceUsd)}${period === "year" ? copy.perMonthYearly : copy.perMonth}`,
        credits: plan.creditsPerMonth,
        perCredit: creditPriceUsd(plan, period),
        popular: plan.popular,
      }));

  const visibleKinds: Kind[] = tableFilter === "all" ? ["video", "image", "audio"] : [tableFilter];
  const visibleUnits = (kind: Kind) => {
    const items = UNITS.filter((item) => item.kind === kind);
    if (showAll || tableFilter !== "all") return items;
    return items.slice(0, kind === "video" ? 3 : kind === "image" ? 2 : 1);
  };

  const dots = 32;
  const recommendedPlan = plans.find((plan) => plan.tier === recommended) ?? plans[0];
  const fillBase = showPacks ? packFit.credits : recommendedPlan.creditsPerMonth;
  const filled = Math.min(dots, Math.round((need / fillBase) * dots));

  const ctaClass = (tier: PaidTier) =>
    tier === "pro"
      ? "hp-cta hp-cta-pro"
      : tier === "ultimate"
        ? "hp-cta hp-cta-ultimate"
        : "hp-cta hp-cta-white";

  // The credit packs: the whole offer in packs-only mode, where they sit
  // straight under the page title; below the plans otherwise.
  const packsSection =
    asPage || !plansOn ? (
      <section className="hp-section hp-packs-section" aria-labelledby="hp-packs-title">
          {plansOn ? (
          <div className="hp-section-head">
            <div>
              <p className="hp-section-kicker">{copy.packsKicker}</p>
              <h2 id="hp-packs-title" className="hp-h3">
                {copy.packsTitle}
              </h2>
              <p className="hp-sub-sm">{copy.packsSub(packYears)}</p>
            </div>
            <Link href={href("/video")} className="hp-free-link">
              <Gift className="h-4 w-4" aria-hidden="true" />
              <span>{copy.freeTryCta}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          ) : (
            <h2 id="hp-packs-title" className="sr-only">
              {copy.packsTitle}
            </h2>
          )}
          <PackCards zh={zh} packs={packs} action={action} />
          {plansOn ? null : <p className="pc-foot">{copy.packsNote(packYears, Math.max(0, sellableModels - 3))}</p>}
        </section>
    ) : null;

  return (
    <section className={asPage ? "hp hp-page" : "hp hp-home"} aria-labelledby="hp-title">
      <ScrollReveal />
      {asPage ? <PricingParticles /> : null}

      {/* 1. Centered Editorial Hero + Switch-Style Annual Toggle */}
      <header className="hp-hero">
        <p className="hp-eyebrow">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{copy.eyebrow}</span>
        </p>

        {asPage ? (
          <h1 id="hp-title" className="hp-title">
            {(() => {
              // Set the half after the colon in the accent gradient.
              const cut = copy.title.search(/[：:]/);
              if (cut < 0) return copy.title;
              return (
                <>
                  {copy.title.slice(0, cut + 1)}
                  <br className="hp-title-break" />
                  <span className="hp-title-accent">{copy.title.slice(cut + 1).trim()}</span>
                </>
              );
            })()}
          </h1>
        ) : (
          <h2 id="hp-title" className="hp-title">
            {copy.homeTitle}
          </h2>
        )}

        <p className="hp-sub">{copy.sub}</p>
        {asPage && NEW_USER_GIFT.enabled ? (
          <p className="hp-baseline">
            {zh
              ? `用 Google 注册先送 ${GOOGLE_SIGNUP_GIFT_CREDITS} 积分（邮箱注册送 ${NEW_USER_GIFT.credits}），不用绑卡。`
              : `Sign up with Google for ${GOOGLE_SIGNUP_GIFT_CREDITS} free credits (${NEW_USER_GIFT.credits} with email), no card needed.`}
          </p>
        ) : null}

        {plansOn ? (
        <div className="hp-controls">
          <fieldset ref={periodRef} className="hp-toggle du-seg">
            <legend className="sr-only">{zh ? "计费周期" : "Billing period"}</legend>
            <button type="button" aria-pressed={showPacks} onClick={() => choose(true)}>
              {copy.packsTab}
            </button>
            <button type="button" aria-pressed={!showPacks && period === "month"} onClick={() => choose(false, "month")}>
              {copy.monthly}
            </button>
            <button type="button" aria-pressed={!showPacks && period === "year"} onClick={() => choose(false, "year")}>
              <span>{copy.yearly}</span>
              <span className="hp-toggle-save">{copy.saveBadge(maxSaving, plans.some((plan) => plan.yearlySavingPercent !== maxSaving))}</span>
            </button>
          </fieldset>

          <p className="hp-mode-hint">
            {showPacks ? copy.modeHint.packs(packYears) : copy.modeHint[period]}
          </p>
        </div>
        ) : null}
      </header>

      {offerOn ? (
        <p className="hp-offer">
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          {copy.offer(LAUNCH_OFFER.bonusPercent, offerEnds)}
        </p>
      ) : null}

      <div ref={stageRef} className="hp-stage" id="packs">
        {plansOn ? (
          showPacks ? (
            <PackCards zh={zh} packs={packs} action={action} />
          ) : (
            <PlanCards zh={zh} plans={plans} period={period} firstPurchase={firstPurchase} action={action} />
          )
        ) : (
          packsSection
        )}
      </div>

      {asPage ? (
        <ul className="hp-guarantee" aria-label={zh ? "购买保障" : "Buying guarantees"}>
          {copy.guarantee.map((item, index) => {
            const Icon = [RotateCcw, ShieldCheck, Zap, Lock][index] ?? ShieldCheck;
            return (
              <li key={item.title}>
                <Icon className="h-5 w-5" aria-hidden="true" />
                <div>
                  <p className="hp-guarantee-title">{item.title}</p>
                  <p className="hp-guarantee-body">{item.body}</p>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}

      {asPage ? (
        <div className="hp-paybar">
          <p className="hp-paybar-title">
            <Lock className="h-4 w-4" aria-hidden="true" />
            <span>{zh ? "安全支付，由 Stripe 处理" : "Pay safely and securely with Stripe"}</span>
          </p>
          <ul className="hp-paybar-methods" aria-label={zh ? "支持的支付方式" : "Accepted payment methods"}>
            {["Visa", "Mastercard", "American Express", "Apple Pay", "Google Pay"].map((method) => (
              <li key={method}>{method}</li>
            ))}
          </ul>
        </div>
      ) : (
      <ul className="hp-trust">
        {copy.trust.filter((_, index) => plansOn || index !== 2).map((item) => (
          <li key={item}>
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
      )}

      {asPage && plansOn ? (
        <section className="hp-section hp-plans-compare" aria-labelledby="hp-plans-compare-title">
          <div className="hp-plans-compare-head">
            <p className="hp-section-kicker">{zh ? "对比功能" : "COMPARE"}</p>
            <h2 id="hp-plans-compare-title" className="hp-h3">
              {zh ? "三个套餐差在哪" : "What each plan includes"}
            </h2>
            <p className="hp-sub-sm">
              {zh
                ? "价格、积分和权益逐项列清；数字跟着上面的月付 / 年付切换实时计算。"
                : "Prices, credits and perks side by side, recalculated with the billing switch above."}
            </p>
          </div>

          <div className="hp-cp-scroll">
            <table className="hp-cp-table">
              <thead>
                <tr>
                  <th scope="col" className="hp-cp-corner">
                    {zh ? "权益" : "Included"}
                  </th>
                  {plans.map((plan) => (
                    <th key={plan.tier} scope="col" className={plan.popular ? "hp-cp-pick" : undefined}>
                      <span className="hp-cp-name">{copy.ctaNames[plan.tier]}</span>
                      <span className="hp-cp-price">
                        {usd(period === "year" ? plan.yearlyPerMonthUsd : plan.monthlyPriceUsd)}
                        <small>{period === "year" ? copy.perMonthYearly : copy.perMonth}</small>
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                <tr className="hp-cp-group">
                  <th scope="rowgroup" colSpan={1 + plans.length}>
                    {zh ? "适合谁" : "Best for"}
                  </th>
                </tr>
                <tr>
                  <th scope="row">{zh ? "创作节奏" : "Creative pace"}</th>
                  {plans.map((plan) => (
                    <td key={plan.tier} className={plan.popular ? "hp-cp-pick" : undefined}>
                      {copy.blurbs[plan.tier]}
                    </td>
                  ))}
                </tr>
              </tbody>

              <tbody>
                <tr className="hp-cp-group">
                  <th scope="rowgroup" colSpan={1 + plans.length}>
                    {zh ? "套餐与积分" : "Plan & credits"}
                  </th>
                </tr>
                <tr>
                  <th scope="row">{zh ? "每月积分" : "Credits / month"}</th>
                  {plans.map((plan) => (
                    <td key={plan.tier} className={plan.popular ? "hp-cp-pick" : undefined}>
                      {plan.creditsPerMonth.toLocaleString("en-US")}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">{zh ? "年付全年积分" : "Credits / year on annual"}</th>
                  {plans.map((plan) => (
                    <td key={plan.tier} className={plan.popular ? "hp-cp-pick" : undefined}>
                      {plan.creditsPerYear.toLocaleString("en-US")}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">{zh ? "年付立省" : "Yearly saving"}</th>
                  {plans.map((plan) => (
                    <td key={plan.tier} className={plan.popular ? "hp-cp-pick" : undefined}>
                      {plan.yearlySavingPercent}%
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">{zh ? "每 100 积分" : "Per 100 credits"}</th>
                  {plans.map((plan) => (
                    <td key={plan.tier} className={plan.popular ? "hp-cp-pick" : undefined}>
                      {usd(creditPriceUsd(plan, period) * 100, 2)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">{zh ? "同时生成" : "At the same time"}</th>
                  {plans.map((plan) => (
                    <td key={plan.tier} className={plan.popular ? "hp-cp-pick" : undefined}>
                      {zh ? `${plan.concurrency} 个视频` : `${plan.concurrency} video${plan.concurrency === 1 ? "" : "s"}`}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">{zh ? "每批积分有效期" : "Each credit batch valid"}</th>
                  {plans.map((plan) => (
                    <td key={plan.tier} className={plan.popular ? "hp-cp-pick" : undefined}>
                      {zh ? `${CREDIT_EXPIRATION.subscriptionDays} 天` : `${CREDIT_EXPIRATION.subscriptionDays} days`}
                    </td>
                  ))}
                </tr>
              </tbody>

              <tbody>
                <tr className="hp-cp-group">
                  <th scope="rowgroup" colSpan={1 + plans.length}>
                    {zh ? "模型与创作" : "Models & creation"}
                  </th>
                </tr>
                <tr>
                  <th scope="row">
                    {zh
                      ? `可用模型（${modelKinds.video} 视频 / ${modelKinds.image} 图片 / ${modelKinds.audio} 配音）`
                      : `Models (${modelKinds.video} video / ${modelKinds.image} image / ${modelKinds.audio} voice)`}
                  </th>
                  {plans.map((plan) => (
                    <td key={plan.tier} className={plan.popular ? "hp-cp-pick" : undefined}>
                      <Check className="hp-cp-check" aria-hidden="true" />
                      <span className="sr-only">{zh ? "包含" : "Included"}</span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">{zh ? "成片无水印" : "No watermark"}</th>
                  {plans.map((plan) => (
                    <td key={plan.tier} className={plan.popular ? "hp-cp-pick" : undefined}>
                      <Check className="hp-cp-check" aria-hidden="true" />
                      <span className="sr-only">{zh ? "包含" : "Included"}</span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">{zh ? "完整商业使用权" : "Full commercial rights"}</th>
                  {plans.map((plan) => (
                    <td key={plan.tier} className={plan.popular ? "hp-cp-pick" : undefined}>
                      <Check className="hp-cp-check" aria-hidden="true" />
                      <span className="sr-only">{zh ? "包含" : "Included"}</span>
                    </td>
                  ))}
                </tr>
              </tbody>

              <tbody>
                <tr className="hp-cp-group">
                  <th scope="rowgroup" colSpan={1 + plans.length}>
                    {zh ? "保障与支付" : "Guarantees & payment"}
                  </th>
                </tr>
                <tr>
                  <th scope="row">{zh ? "生成失败自动退积分" : "Credits back on failed runs"}</th>
                  {plans.map((plan) => (
                    <td key={plan.tier} className={plan.popular ? "hp-cp-pick" : undefined}>
                      <Check className="hp-cp-check" aria-hidden="true" />
                      <span className="sr-only">{zh ? "包含" : "Included"}</span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">{zh ? "首次购买可退" : "First-purchase refund"}</th>
                  {plans.map((plan) => (
                    <td key={plan.tier} className={plan.popular ? "hp-cp-pick" : undefined}>
                      {zh ? `${REFUND_POLICY.days} 天内未用` : `${REFUND_POLICY.days} days, unused`}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">{zh ? "随时取消" : "Cancel anytime"}</th>
                  {plans.map((plan) => (
                    <td key={plan.tier} className={plan.popular ? "hp-cp-pick" : undefined}>
                      <Check className="hp-cp-check" aria-hidden="true" />
                      <span className="sr-only">{zh ? "包含" : "Included"}</span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">{zh ? "安全支付" : "Secure checkout"}</th>
                  {plans.map((plan) => (
                    <td key={plan.tier} className={plan.popular ? "hp-cp-pick" : undefined}>
                      {zh ? "Stripe · 卡 / Apple Pay / Google Pay" : "Stripe · Card / Apple Pay / Google Pay"}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>

          <p className="hp-cp-note">
            {zh
              ? "三个套餐用同一套模型和同一份积分余额，区别只在每月积分、单价和并发任务数。"
              : "All three plans unlock the same models and share one credit balance; they differ in monthly credits, unit price and concurrent jobs."}
          </p>
        </section>
      ) : null}

      {checkoutError ? (
        <output className="hp-error" aria-live="polite">
          {checkoutError}
        </output>
      ) : null}

      {/* Homepage ends cleanly after the plan stage */}
      {asPage ? null : (
        <div className="hp-home-more">
          <p className="hp-sub-sm">{copy.homeNote}</p>
          <Link href={href("/pricing")} className="hp-cta hp-cta-ghost">
            <span>{copy.viewPricing}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      )}

      {asPage ? (
        <section className="hp-section hp-reel" aria-labelledby="hp-reel-title">
          <div className="hp-reel-head">
            <div>
              <p className="hp-section-kicker">{zh ? "示例作品" : "SAMPLE WORK"}</p>
              <h2 id="hp-reel-title" className="hp-h3">
                {zh ? "一份积分，做视频也做图" : "One balance for video and images"}
              </h2>
            </div>
            <Link href={href("/video")} className="hp-cta hp-cta-ghost">
              <span>{zh ? "先免费试试" : "Try it free"}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <ul className="hp-reel-grid">
            {REEL_POSTERS.map((poster) => (
              <li key={poster}>
                <img src={poster} alt="" loading="lazy" decoding="async" />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {asPage && plansOn ? (
        <section className="hp-section hp-choose" aria-labelledby="hp-choose-title">
          <div className="hp-choose-head">
            <p className="hp-section-kicker">{copy.chooseKicker}</p>
            <h2 id="hp-choose-title" className="hp-h3">
              {copy.chooseTitle}
            </h2>
            <p className="hp-sub-sm">{copy.chooseSub}</p>
          </div>
          <div className="hp-choose-grid">
            {[
              {
                key: "packs",
                on: showPacks,
                name: copy.choosePacks.name,
                fit: copy.choosePacks.fit,
                rows: copy.choosePacks.rows(per100(packPerCredit), packYears),
                cta: copy.choosePacks.cta(usd(cheapestPack.priceUsd)),
                pick: () => chooseAndScroll(true),
              },
              {
                key: "plans",
                on: !showPacks,
                name: copy.choosePlans.name,
                fit: copy.choosePlans.fit,
                rows: copy.choosePlans.rows(per100(planPerCredit), planMaxSave, concurrencyRange),
                cta: copy.choosePlans.cta(usd(Math.min(...plans.map((plan) => plan.yearlyPerMonthUsd)))),
                pick: () => chooseAndScroll(false),
              },
            ].map((option) => (
              <article key={option.key} className="hp-choose-card" data-on={option.on || undefined}>
                <h3 className="hp-choose-name">{option.name}</h3>
                <p className="hp-choose-fit">{option.fit}</p>
                <ul>
                  {option.rows.map((row) => (
                    <li key={row}>
                      <Check className="h-4 w-4" aria-hidden="true" />
                      <span>{row}</span>
                    </li>
                  ))}
                </ul>
                <button type="button" className="hp-cta hp-cta-ghost hp-choose-cta" onClick={option.pick}>
                  <span>{option.cta}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {asPage && plansOn ? (
        <section className="hp-section hp-chooser-section" aria-labelledby="hp-chooser-title">
          <div className="hp-chooser-head">
            <p className="hp-section-kicker">{zh ? "30 秒选套餐" : "30-SECOND PLAN FINDER"}</p>
            <h2 id="hp-chooser-title" className="hp-h3">
              {zh ? "按你的月产量，算最省的一档" : "Match a plan to what you actually make"}
            </h2>
            <p className="hp-sub-sm">
              {zh
                ? "选一个最接近的用途，再拖动数量；右边会实时告诉你哪一档够用、多少钱。"
                : "Pick the closest use case, then drag the volume; the right side updates the plan and price live."}
            </p>
          </div>

          <div className="hp-chooser">
            <div className="hp-chooser-steps">
              <div className="hp-step">
                <p className="hp-step-label">
                  <span>1</span>
                  {zh ? "你想做什么？" : "What are you making?"}
                </p>
                <div className="hp-usecases">
                  {useCases.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      className="hp-usecase"
                      data-on={useCase === item.key || undefined}
                      aria-pressed={useCase === item.key}
                      onClick={() => applyUseCase(item)}
                    >
                      <strong>{item.label}</strong>
                      <span>{item.note}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="hp-step">
                <p className="hp-step-label">
                  <span>2</span>
                  {zh ? "每月做多少？" : "How much each month?"}
                </p>
                <div className="hp-slider">
                  <div className="hp-slider-head">
                    <span className="hp-slider-label">
                      <Video className="h-4 w-4" aria-hidden="true" />
                      {copy.videosLabel}
                      <select
                        value={videoModel}
                        onChange={(event) => setVideoModel(event.target.value)}
                        aria-label={zh ? "视频模型" : "Video model"}
                      >
                        {UNITS.filter((item) => item.kind === "video").map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name}
                          </option>
                        ))}
                      </select>
                    </span>
                    <span className="hp-slider-value">
                      {videos} · {(videos * unit(videoModel).credits).toLocaleString()} {credits}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={200}
                    step={5}
                    value={videos}
                    onChange={(event) => setVideos(Number(event.target.value))}
                    aria-label={copy.videosLabel}
                  />
                  <span className="hp-slider-note">
                    {unit(videoModel).spec[zh ? "zh" : "en"]} · {unit(videoModel).credits} {copy.perVideo}
                  </span>
                </div>
                <div className="hp-slider">
                  <div className="hp-slider-head">
                    <span className="hp-slider-label">
                      <ImageIcon className="h-4 w-4" aria-hidden="true" />
                      {copy.imagesLabel}
                      <select
                        value={imageModel}
                        onChange={(event) => setImageModel(event.target.value)}
                        aria-label={zh ? "图片模型" : "Image model"}
                      >
                        {UNITS.filter((item) => item.kind === "image").map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name}
                          </option>
                        ))}
                      </select>
                    </span>
                    <span className="hp-slider-value">
                      {images} · {(images * unit(imageModel).credits).toLocaleString()} {credits}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1000}
                    step={10}
                    value={images}
                    onChange={(event) => setImages(Number(event.target.value))}
                    aria-label={copy.imagesLabel}
                  />
                  <span className="hp-slider-note">
                    {unit(imageModel).spec[zh ? "zh" : "en"]} · {unit(imageModel).credits} {copy.perImage}
                  </span>
                </div>
                <label className="hp-retakes">
                  <input type="checkbox" checked={retakes} onChange={(event) => setRetakes(event.target.checked)} />
                  <span>{copy.retakes}</span>
                </label>
              </div>
            </div>

            <aside className="hp-pick" aria-live="polite">
              <p className="hp-pick-kicker">{zh ? "推荐" : "RECOMMENDED"}</p>
              <p className="hp-pick-name">
                {showPacks
                  ? (copy.packNames[packFit.name] ?? packFit.name)
                  : copy.ctaNames[recommended]}
              </p>
              <p className="hp-pick-credits">
                {showPacks
                  ? `${packFit.credits.toLocaleString("en-US")} ${credits}`
                  : `${recommendedPlan.creditsPerMonth.toLocaleString("en-US")} ${copy.creditsPerMonth}`}
              </p>
              <p className="hp-pick-need">
                {zh ? "按这个用量，每月约需" : "Your volume needs about"}{" "}
                <strong>{need.toLocaleString("en-US")}</strong> {zh ? "积分" : "credits"}
              </p>
              <div className="hp-dots" aria-hidden="true">
                {Array.from({ length: dots }, (_, index) => (
                  <span key={index} data-on={index < filled || undefined} />
                ))}
              </div>
              <p className="hp-pick-price">
                {showPacks
                  ? `${usd(packFit.priceUsd)} ${zh ? "一次付款" : "one-time"}`
                  : `${usd(period === "year" ? recommendedPlan.yearlyPerMonthUsd : recommendedPlan.monthlyPriceUsd)}${
                      period === "year" ? copy.perMonthYearly : copy.perMonth
                    }`}
              </p>
              {showPacks ? (
                packOverflow > 0 ? (
                  <p className="hp-overflow">{copy.overflowPack(packOverflow)}</p>
                ) : null
              ) : overflow > 0 ? (
                <p className="hp-overflow">{copy.overflow(overflow)}</p>
              ) : null}
              {showPacks
                ? action({
                    productId: packFit.id,
                    label: `${copy.packBuy} · ${usd(packFit.priceUsd)}`,
                    className: "hp-cta hp-cta-pro hp-cta-block",
                  })
                : action({
                    productId: idFor(recommendedPlan),
                    label: copy.cta(copy.ctaNames[recommended]),
                    className: `${ctaClass(recommended)} hp-cta-block`,
                  })}
              <p className="hp-pick-alt">
                {showPacks ? (
                  <button type="button" onClick={() => chooseAndScroll(false)}>
                    {zh ? "也可以按月订阅，单价更低" : "Or subscribe for a lower unit price"}
                  </button>
                ) : (
                  <button type="button" onClick={() => chooseAndScroll(true)}>
                    {zh ? "也可以买积分包，不订阅" : "Or buy a pack without subscribing"}
                  </button>
                )}
              </p>
            </aside>
          </div>
        </section>
      ) : null}

      {/* 3. Transparent Model Credit Matrix (per-plan rates) */}
      {asPage && plansOn ? (
        <section className="hp-section hp-compare" id="rates" aria-labelledby="hp-compare-title">
          <div className="hp-compare-head">
            <div>
              <p className="hp-section-kicker">{copy.compareKicker}</p>
              <h2 id="hp-compare-title" className="hp-h3">
                {copy.compareTitle}
              </h2>
              <p className="hp-sub-sm">{copy.compareSub}</p>
            </div>
            <div className="hp-filter-bar" role="tablist" aria-label={zh ? "模型分类" : "Model category"}>
              {(["all", "video", "image", "audio"] as TableFilter[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={tableFilter === key}
                  className="hp-filter-btn"
                  onClick={() => setTableFilter(key)}
                >
                  {copy.filters[key]}
                </button>
              ))}
            </div>
          </div>

          <div className="hp-table-scroll">
            <table className="hp-table">
              <thead>
                <tr>
                  <th scope="col">{copy.model}</th>
                  <th scope="col" className="hp-col-free">
                    {copy.free}
                  </th>
                  {columns.map((column) => (
                    <th key={column.key} scope="col" className={column.popular ? "hp-col-pick" : undefined}>
                      <span className="hp-th-name">{column.name}</span>
                      <span className="hp-th-price">{column.price}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              {visibleKinds.map((kind) => (
                <tbody key={kind}>
                  {tableFilter === "all" ? (
                    <tr className="hp-table-group">
                      <th scope="rowgroup" colSpan={2 + columns.length}>
                        {kind === "video" ? (
                          <Video className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : kind === "image" ? (
                          <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Music className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{copy.kinds[kind]}</span>
                      </th>
                    </tr>
                  ) : null}
                  {visibleUnits(kind).map((item) => (
                    <tr key={item.id}>
                      <th scope="row">
                        <span className="hp-row-name">{item.name}</span>
                        <span className="hp-row-spec">
                          {item.spec[zh ? "zh" : "en"]} · {item.credits} {copy.perUse}
                        </span>
                      </th>
                      <td className="hp-col-free">
                        {generationsFor(GOOGLE_SIGNUP_GIFT_CREDITS, item.credits) > 0
                          ? generationsFor(GOOGLE_SIGNUP_GIFT_CREDITS, item.credits)
                          : "—"}
                      </td>
                      {columns.map((column) => (
                        <td key={column.key} className={column.popular ? "hp-col-pick" : undefined}>
                          <span className="hp-cell-count">
                            {generationsFor(column.credits, item.credits).toLocaleString()}
                          </span>
                          <span className="hp-cell-price">{usd(item.credits * column.perCredit, 2)}</span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </div>

          {tableFilter === "all" ? (
            <button
              type="button"
              className="hp-more"
              onClick={() => setShowAll((value) => !value)}
              aria-expanded={showAll}
            >
              <span>{showAll ? copy.showLess : copy.showMore(UNITS.length)}</span>
              <ChevronDown className={showAll ? "h-4 w-4 rotate-180" : "h-4 w-4"} aria-hidden="true" />
            </button>
          ) : null}

        </section>
      ) : null}

      {asPage && plansOn
        ? (() => {
            const plan = plans.find((item) => item.popular) ?? plans[1];
            const pack = packs.find((item) => item.popular) ?? packs[0];
            const name = showPacks
              ? `${copy.packNames[pack.name] ?? pack.name} · ${pack.credits.toLocaleString("en-US")} ${credits}`
              : `${copy.ctaNames[plan.tier]} · ${plan.creditsPerMonth.toLocaleString("en-US")} ${copy.creditsPerMonth}`;
            const price = showPacks
              ? usd(pack.priceUsd)
              : `${usd(period === "year" ? plan.yearlyPerMonthUsd : plan.monthlyPriceUsd)}${copy.perMonth}`;
            return (
              <div className="hp-sticky" data-show={pastStage || undefined} inert={!pastStage}>
                <div className="hp-sticky-text">
                  <span className="hp-sticky-name">{name}</span>
                  <strong className="hp-sticky-price">{price}</strong>
                </div>
                {action({
                  productId: showPacks ? pack.id : idFor(plan),
                  label: copy.stickyBuy,
                  className: "hp-cta hp-cta-pro hp-sticky-btn",
                })}
              </div>
            );
          })()
        : null}
    </section>
  );
}

/** Closing studio CTA banner placed after the FAQ on /pricing. */
export function PricingClosingBanner({
  lang,
  checkout,
}: {
  lang: string;
  checkout?: { enabled: boolean };
}) {
  const zh = lang.toLowerCase().startsWith("zh");
  const signIn = useSigninModal();
  const [pending, setPending] = useState(false);
  const plans = useMemo(() => planOffers(), []);
  const pro = plans.find((plan) => plan.popular) ?? plans[1];
  // Only name a clip the sign-up credits can really make.
  const giftVideo = NEW_USER_GIFT.enabled ? googleGiftClip() : null;
  const href = (path: string) => localizedHref(lang, path);

  const plansOn = subscriptionsEnabled();
  const buyPro = async () => {
    if (!checkout?.enabled || pending) return;
    setPending(true);
    try {
      const result = await startStripeCheckout(pro.yearlyId, {
        returnTo: new URLSearchParams(window.location.search).get("returnTo"),
      });
      if (!result.ok && result.error === "unauthorized") {
        signIn.onOpenWithRedirect(`${window.location.pathname}${window.location.search}`);
      }
    } catch {
      // handled cleanly by re-enabling button
    }
    setPending(false);
  };

  return (
    <div className="hp-closing-wrap">
      <div className="hp-bottom hp-bottom-art">
        <div>
          <p className="hp-h3">{giftVideo ? (zh ? "先免费生成你的第一条 AI 视频" : "Create your first AI video free") : zh ? "先用免费积分开始创作" : "Start creating with free credits"}</p>
          <p className="hp-sub-sm">
            {zh
              ? `用 Google 注册即送 ${GOOGLE_SIGNUP_GIFT_CREDITS} 积分，免绑卡${giftVideo ? `即可用 ${giftVideo.name} 生成一条视频` : "先试图片生成"}（邮箱注册送 ${NEW_USER_GIFT.credits} 积分），满意再购买。`
              : `Sign up with Google for ${GOOGLE_SIGNUP_GIFT_CREDITS} free credits — no card needed${giftVideo ? ` to make one ${giftVideo.name} video` : " to try image generation"} (email sign-ups get ${NEW_USER_GIFT.credits}). Buy credits when ready.`}
          </p>
        </div>
        <div className="hp-bottom-actions">
          <Link href={href("/video")} className="hp-cta hp-cta-white">
            <span>{zh ? "免费开始体验" : "Try it free"}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          {plansOn ? (
          <button
            type="button"
            className="hp-cta hp-cta-pro"
            disabled={!checkout?.enabled || pending}
            onClick={() => void buyPro()}
          >
            {!checkout?.enabled
              ? zh
                ? "即将开放购买"
                : "Coming soon"
              : pending
                ? zh
                  ? "正在跳转…"
                  : "Redirecting…"
                : zh
                  ? "立即开通 Pro"
                  : "Get Pro"}
          </button>
          ) : (
            <a href="#packs" className="hp-cta hp-cta-pro">
              {zh ? "购买积分包" : "Buy credits"}
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
