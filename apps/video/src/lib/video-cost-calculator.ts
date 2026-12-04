import { CONTENT_UPDATED } from "@/config/content-dates";
import { NEW_USER_GIFT } from "@/config/pricing-user";
import { LANDING_MODELS, landingHref } from "@/lib/model-landing";
import { creditPriceUsd, giftImageCount, packOffers, planOffers } from "@/lib/pricing-offers";
import { PRICING_UNITS, type PricingUnit } from "@/lib/pricing-units";
import { subscriptionsEnabled } from "@/lib/subscriptions";

export type CalculatorPreset = {
  id: string;
  clips: number;
  images: number;
  label: { en: string; zh: string };
  note: { en: string; zh: string };
};

export const CALCULATOR_PRESETS: CalculatorPreset[] = [
  {
    id: "test",
    clips: 5,
    images: 10,
    label: { en: "Quick test", zh: "轻度试水" },
    note: { en: "5 videos · 10 frames", zh: "5 条视频 · 10 张图" },
  },
  {
    id: "creator",
    clips: 15,
    images: 30,
    label: { en: "Weekly creator", zh: "周更创作者" },
    note: { en: "15 videos · 30 frames", zh: "15 条视频 · 30 张图" },
  },
  {
    id: "shorts",
    clips: 30,
    images: 60,
    label: { en: "Daily Shorts / Reels", zh: "日更短视频" },
    note: { en: "30 videos · 60 frames", zh: "30 条视频 · 60 张图" },
  },
  {
    id: "agency",
    clips: 100,
    images: 150,
    label: { en: "E-commerce / Agency", zh: "跨境电商 / 团队" },
    note: { en: "100 videos · 150 frames", zh: "100 条视频 · 150 张图" },
  },
];

export const RETAKE_BUFFER_RATE = 0.25;

export type BenchmarkRow = {
  id: string;
  name: string;
  spec: { en: string; zh: string };
  credits: number;
  packLowUsd: number;
  packHighUsd: number;
  monthlyUsd: number;
  yearlyUsd: number;
  modelHref: string | null;
};

export type ProductionEstimate = {
  model: PricingUnit;
  clips: number;
  images: number;
  includeRetakes: boolean;
  baseCredits: number;
  totalCredits: number;
  recommendedPack: {
    name: string;
    priceUsd: number;
    credits: number;
    packsNeeded: number;
    totalUsd: number;
    perClipUsd: number;
  };
  recommendedPlan: {
    name: string;
    monthlyUsd: number;
    yearlyPerMonthUsd: number;
    creditsPerMonth: number;
    perClipMonthlyUsd: number;
    perClipYearlyUsd: number;
  } | null;
};

export function videoCalculatorUnits(): PricingUnit[] {
  return PRICING_UNITS.filter((u) => u.kind === "video" && u.credits > 0);
}

export function defaultImageUnit(): PricingUnit {
  return PRICING_UNITS.find((u) => u.id === "nano-banana-2-1") ?? PRICING_UNITS.find((u) => u.kind === "image") ?? PRICING_UNITS[0];
}

const PLAN_NAMES: Record<"basic" | "pro" | "ultimate", string> = {
  basic: "Basic Plan",
  pro: "Pro Plan",
  ultimate: "Ultimate Plan",
};

function landingPathForUnit(unitId: string): string | null {
  const match = LANDING_MODELS.find((m) => m.live && m.id === unitId);
  return match ? landingHref(match.slug) : null;
}

export function benchmarkTableRows(): BenchmarkRow[] {
  const packs = packOffers();
  const plans = planOffers();
  const packRates = packs.map((p) => p.priceUsd / p.credits);
  const packLowRate = Math.min(...packRates);
  const packHighRate = Math.max(...packRates);
  const proPlan = plans.find((p) => p.tier === "pro") ?? plans[0];
  const monthlyRate = creditPriceUsd(proPlan, "month");
  const yearlyRate = creditPriceUsd(proPlan, "year");

  return videoCalculatorUnits().map((unit) => ({
    id: unit.id,
    name: unit.name,
    spec: unit.spec,
    credits: unit.credits,
    packLowUsd: unit.credits * packLowRate,
    packHighUsd: unit.credits * packHighRate,
    monthlyUsd: unit.credits * monthlyRate,
    yearlyUsd: unit.credits * yearlyRate,
    modelHref: landingPathForUnit(unit.id),
  }));
}

/** Path of the downloadable copy of the benchmark table. */
export const BENCHMARK_CSV_PATH = "/video-model-costs.csv";

/**
 * The benchmark table as CSV: one row per video model, prices in USD per
 * clip. `verified` is the date the figures were last checked by hand.
 */
export function benchmarkCsv(siteUrl: string, verified: string): string {
  const cell = (value: string) => (/[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);
  const header = [
    "model",
    "spec",
    "credits_per_clip",
    "pack_cost_low_usd",
    "pack_cost_high_usd",
    "pro_monthly_usd",
    "pro_yearly_usd",
    "verified_date",
    "model_url",
  ];
  const rows = benchmarkTableRows().map((row) =>
    [
      row.name,
      row.spec.en,
      String(row.credits),
      row.packLowUsd.toFixed(2),
      row.packHighUsd.toFixed(2),
      row.monthlyUsd.toFixed(2),
      row.yearlyUsd.toFixed(2),
      verified,
      row.modelHref ? `${siteUrl}${row.modelHref}` : "",
    ]
      .map(cell)
      .join(","),
  );
  return `${[header.join(","), ...rows].join("\n")}\n`;
}

export function estimateProductionCost({
  modelId,
  clips,
  images = 0,
  includeRetakes = true,
  plansOn = subscriptionsEnabled(),
}: {
  modelId: string;
  clips: number;
  images?: number;
  includeRetakes?: boolean;
  plansOn?: boolean;
}): ProductionEstimate {
  const videos = videoCalculatorUnits();
  const model = videos.find((u) => u.id === modelId) ?? videos[0];
  const imgUnit = defaultImageUnit();
  const safeClips = Math.max(1, Math.min(500, Math.round(clips)));
  const safeImages = Math.max(0, Math.min(1000, Math.round(images)));

  const baseCredits = safeClips * model.credits + safeImages * imgUnit.credits;
  const totalCredits = Math.ceil(baseCredits * (includeRetakes ? 1 + RETAKE_BUFFER_RATE : 1));

  const packs = packOffers().slice().sort((a, b) => a.credits - b.credits);
  const exactPack = packs.find((p) => p.credits >= totalCredits);
  const chosenPack = exactPack ?? packs[packs.length - 1];
  const packsNeeded = exactPack ? 1 : Math.ceil(totalCredits / chosenPack.credits);
  const packTotalUsd = packsNeeded * chosenPack.priceUsd;
  const packRate = chosenPack.priceUsd / chosenPack.credits;

  const plans = planOffers().slice().sort((a, b) => a.creditsPerMonth - b.creditsPerMonth);
  const chosenPlan = plansOn ? (plans.find((p) => p.creditsPerMonth >= totalCredits) ?? plans[plans.length - 1]) : null;

  return {
    model,
    clips: safeClips,
    images: safeImages,
    includeRetakes,
    baseCredits,
    totalCredits,
    recommendedPack: {
      name: chosenPack.name,
      priceUsd: chosenPack.priceUsd,
      credits: chosenPack.credits,
      packsNeeded,
      totalUsd: packTotalUsd,
      perClipUsd: model.credits * packRate,
    },
    recommendedPlan: chosenPlan
      ? {
          name: PLAN_NAMES[chosenPlan.tier],
          monthlyUsd: chosenPlan.monthlyPriceUsd,
          yearlyPerMonthUsd: chosenPlan.yearlyPerMonthUsd,
          creditsPerMonth: chosenPlan.creditsPerMonth,
          perClipMonthlyUsd: model.credits * creditPriceUsd(chosenPlan, "month"),
          perClipYearlyUsd: model.credits * creditPriceUsd(chosenPlan, "year"),
        }
      : null,
  };
}

export function calculatorFaqs(zh: boolean): Array<{ q: string; a: string }> {
  const rows = benchmarkTableRows();
  const veo = rows.find((r) => r.id === "veo-3.1") ?? rows[0];
  const kling = rows.find((r) => r.id === "kling/v4-reference-to-video") ?? rows[0];
  const seedance = rows.find((r) => r.id === "bytedance/seedance-2-5") ?? rows[0];
  const cheapest = rows.slice().sort((a, b) => a.credits - b.credits)[0];
  const fmt = (n: number) => `$${n.toFixed(2)}`;

  if (zh) {
    return [
      {
        q: "生成一条 AI 视频实际要花多少钱？",
        a: `取决于模型和购买方式。按当前 aivd.ai 公开积分价计算，最经济的主力视频模型 ${cheapest.name}（${cheapest.spec.zh}）单条约 ${fmt(cheapest.packLowUsd)}–${fmt(cheapest.packHighUsd)}；${veo.name}（${veo.spec.zh}）单条约 ${fmt(veo.packLowUsd)}–${fmt(veo.packHighUsd)}；${kling.name} 约 ${fmt(kling.packLowUsd)}–${fmt(kling.packHighUsd)}；${seedance.name} 约 ${fmt(seedance.packLowUsd)}–${fmt(seedance.packHighUsd)}。`,
      },
      {
        q: "为什么要勾选 25% 返工余量？",
        a: "真实创作中，一条满意的成片往往需要抽卡或微调 1–2 次。预留 25% 积分缓冲能让你的预算更贴近真实月度花费，不会在项目中途断档。生成系统报错失败时会自动 100% 退还积分。",
      },
      {
        q: "免订阅积分包和月付/年付套餐怎么选？",
        a: "如果每月出片量不固定，或者只想临时测试多个模型，选一次性积分包最划算（$4.9 起，1 年有效、不自动续费）；如果每周稳定出片，订阅套餐每千积分单价更低。",
      },
      {
        q: "这些价格数据多久更新一次？是否包含推广佣金？",
        a: `本页所有数字直接由本站真实计费配置自动生成（最近核对日期 ${CONTENT_UPDATED.models}），与工作台实际扣费完全一致，零联盟推广链接。新账号注册即送 ${NEW_USER_GIFT.credits} 免费积分，够先免费试 ${giftImageCount(NEW_USER_GIFT.credits)} 张图片。`,
      },
    ];
  }

  return [
    {
      q: "How much does one AI video clip actually cost?",
      a: `It varies by model and billing tier. Using live aivd.ai credit rates, ${cheapest.name} (${cheapest.spec.en}) runs ${fmt(cheapest.packLowUsd)}–${fmt(cheapest.packHighUsd)} per clip on credit packs, ${veo.name} (${veo.spec.en}) runs ${fmt(veo.packLowUsd)}–${fmt(veo.packHighUsd)}, ${kling.name} runs ${fmt(kling.packLowUsd)}–${fmt(kling.packHighUsd)}, and ${seedance.name} runs ${fmt(seedance.packLowUsd)}–${fmt(seedance.packHighUsd)}.`,
    },
    {
      q: "Why include a 25% retake buffer in the calculator?",
      a: "In real creative workflows, getting the exact camera motion or prompt timing often takes an extra take. Adding 25% gives a realistic production budget. Technical generation failures are automatically refunded 100%.",
    },
    {
      q: "Should I buy a one-time credit pack or a subscription?",
      a: "Pick a one-time credit pack (starting at $4.9, valid for 1 year, no auto-renewal) if your output varies month to month or you want to benchmark multiple models without commitment. Choose a monthly or yearly plan if you publish videos every week for a lower cost per credit.",
    },
    {
      q: "Where do these rates come from and how often are they updated?",
      a: `Every figure on this page is computed directly from the live aivd.ai billing config (last verified ${CONTENT_UPDATED.models}), matching what the studio actually charges—with zero affiliate links. New accounts also include ${NEW_USER_GIFT.credits} free credits, enough to test ${giftImageCount(NEW_USER_GIFT.credits)} images before buying.`,
    },
  ];
}
