/**
 * 现在的问题和建议 for the growth dashboard: the same rules as scripts/growth-insights.mjs
 * (Feishu daily report), so the dashboard and Feishu say the same thing.
 */
import { CHANNEL_LABELS } from "@/lib/admin/channels";

export type Insight = { level: "red" | "yellow" | "green" | "info"; text: string; basis: string; action: string };

type FunnelRow = { label: string; visitors: number; registered: number; topSources: string };
type DropStep = { label: string; count: number; lost: number; previous: number };

const DROP_ADVICE: Record<string, string> = {
  停留或多看了几页: "多数人看一眼就走：查首页首屏的加载速度和手机排版，首屏要一眼看懂能做什么。",
  看了生成器或定价: "人留下了但没去试：把「免费试一次」的入口放到首屏，示例视频点了能直接进生成器。",
  注册: "看了生成器或定价却不注册：写清注册送多少积分，注册这一步尽量只点一下 Google。",
  生成过: "注册了却没生成：注册后直接落到生成器，并提示赠送的积分够做什么。",
  付费: "生成过但没付费：看赠送积分用完时的提示和首档价格。",
};

export type PricingFunnelStats = {
  paywallHits: number;
  pricingViewed: number;
  planClicks: number;
  authGates: number;
  checkoutStarted: number;
  checkoutAbandoned: number;
  checkoutErrors: number;
  paid: number;
};

export function growthInsights({ channelFunnel, dropOff, days, userGrowth, pricingFunnel }: {
  channelFunnel: FunnelRow[];
  dropOff: DropStep[];
  days: number;
  userGrowth?: { today: number; last7: number; previous7: number; total: number };
  pricingFunnel?: PricingFunnelStats;
}): Insight[] {
  const out: Insight[] = [];
  const add = (level: Insight["level"], text: string, basis: string, action: string) => out.push({ level, text, basis, action });
  const period = `近 ${days} 天`;
  const channels = channelFunnel.filter(row => row.label !== "合计");
  const total = channels.reduce((n, row) => n + row.visitors, 0);
  const direct = channels.find(row => row.label === CHANNEL_LABELS.直接访问)?.visitors ?? 0;
  const outside = channels.filter(row => row.label !== CHANNEL_LABELS.直接访问 && row.visitors > 0);

  if (total >= 5 && direct === total) {
    add("red", "访客全部是直接打开网址，没有一个渠道在带人", `${period}访客 ${total} 人，搜索、AI 搜索、社媒、外链、广告都是 0`,
      "先做目录站提交、外链和社媒发帖，链接带上来源标记；各站提交到哪一步看飞书「外链进度」表。");
  } else if (total >= 10 && direct / total >= 0.8) {
    add("yellow", "大部分访客还是直接打开网址", `${period}访客 ${total} 人，直接访问 ${direct}/${total}`,
      `已经带来人的渠道：${outside.map(row => `${row.label} ${row.visitors}`).join("、")}，照这个方向多做几条。`);
  }
  if (total > 0 && total < 30) {
    add("yellow", "流量太少，还谈不上转化", `${period}团队以外的访客只有 ${total} 人`, "这一阶段只看一件事：每天有多少新访客，来自哪个渠道。访客过 30 再看注册率。");
  }
  if (total === 0) {
    add("red", "没有任何团队以外的访客", `${period}访客 0 人`, "现在缺的是曝光：目录提交、外链、社媒发帖先做起来。");
  }
  for (const row of outside) {
    if (row.registered > 0) add("green", `渠道「${row.label}」带来了注册`, `${period}访客 ${row.visitors} 人，注册 ${row.registered} 人（${row.topSources}）`, "这条路走得通，同类的来源再多做几个。");
  }

  let worst: DropStep | null = null;
  for (const step of dropOff.slice(1)) {
    if (step.previous >= 4 && (!worst || step.lost / step.previous > worst.lost / worst.previous)) worst = step;
  }
  if (worst && worst.lost / worst.previous >= 0.5) {
    const before = dropOff[dropOff.indexOf(worst) - 1];
    add(total >= 30 ? "yellow" : "info", `流失最多的一步：「${before.label}」到「${worst.label}」`,
      `${period} ${worst.previous} 人里只剩 ${worst.count} 人${total < 30 ? "；人数还少，只当线索看" : ""}`, DROP_ADVICE[worst.label] ?? "看这一步的页面和按钮。");
  }

  if (userGrowth) {
    if (userGrowth.previous7 >= 5 && userGrowth.last7 < userGrowth.previous7 * 0.5) {
      add("yellow", "新增用户比上一周少了一半以上", `近 7 天新增 ${userGrowth.last7} 人，前 7 天 ${userGrowth.previous7} 人`, "看「渠道来源」里哪个渠道的访客掉了。");
    } else if (userGrowth.last7 > userGrowth.previous7 && userGrowth.previous7 > 0) {
      add("green", "新增用户比上一周多", `近 7 天新增 ${userGrowth.last7} 人，前 7 天 ${userGrowth.previous7} 人`, "看是哪个渠道带来的，继续加码。");
    }
  }

  if (pricingFunnel) {
    if (pricingFunnel.checkoutErrors > 0) {
      add("red", "有用户点击购买但结账报错", `${period}发生 ${pricingFunnel.checkoutErrors} 次 checkout_error`,
        "立刻排查 Stripe 密钥、商品 ID 与 /api/payments/checkout 服务端日志，用真实卡跑通 1 笔测试。");
    }
    if (pricingFunnel.pricingViewed >= 3 && pricingFunnel.planClicks === 0) {
      add("yellow", "有人看了定价页但没人点购买按钮", `${period} ${pricingFunnel.pricingViewed} 人看过定价页，点击套餐 0 人`,
        "检查首屏价格锚点、每档积分可生成条数说明以及 $4.9 体验包是否够生成主力模型。");
    }
    if (pricingFunnel.authGates >= 2 && pricingFunnel.checkoutStarted < pricingFunnel.authGates) {
      add("yellow", "用户在点击购买后的登录弹窗流失", `${period} ${pricingFunnel.authGates} 人点购买被要求登录，仅 ${pricingFunnel.checkoutStarted} 人进入结账`,
        "确保 Google 一键登录顺畅，且登录后自动拉起刚才选中的套餐结账。");
    }
    if (pricingFunnel.checkoutAbandoned >= 2 && pricingFunnel.paid === 0) {
      add("yellow", "有用户进入 Stripe 付款页后取消返回", `${period}发起结账 ${pricingFunnel.checkoutStarted} 人、取消 ${pricingFunnel.checkoutAbandoned} 人、成交 0 单`,
        "核对 Stripe 收银台显示的币种、支付方式（开启 Apple Pay / Google Pay）及退款保障文案。");
    }
  }

  const order = { red: 0, yellow: 1, green: 2, info: 3 };
  return out.sort((a, b) => order[a.level] - order[b.level]);
}
