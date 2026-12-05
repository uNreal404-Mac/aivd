/**
 * 增长诊断: what the visitor list and the backlink list say right now, in the same shape as
 * dailyInsights ({ level, text, basis, action }). Unlike the conversion rules there, these
 * speak up at small numbers too: "every visitor typed the address" is true at 13 visitors.
 * The admin dashboard has the same rules in apps/video/src/lib/admin/growth-insights.ts.
 */
import { channelLabel, channelSummary } from "./visitor-journeys.mjs";

const ratio = (part, whole) => `${part}/${whole}`;

/**
 * visitors   collectVisitors for the period (7 days in the daily report)
 * backlinks  backlinkProgress(...) or [] when the list is not configured
 */
export function growthInsights({ visitors: everyone = [], backlinks = [], days = 7 }) {
  const out = [];
  const add = (level, text, basis, action) => out.push({ level, text, basis, action });
  // Count people, as the admin dashboard does: probable bots and instant bounces
  // (collectVisitors marks them `suspected`) stay out of every number below.
  const visitors = everyone.filter((v) => !v.suspected);
  const setAside = everyone.length - visitors.length;
  const total = visitors.length;
  const period = `近 ${days} 天`;
  if (setAside > 0) {
    add("info", `另有 ${setAside} 个疑似自动或秒退的访客没算进来`, `${period}共 ${everyone.length} 个访客记录，真人 ${total} 个`,
      "规则和后台增长看板一样：没注册、没在页面上做任何操作，且是 Linux 桌面浏览器只看一两页，或直接访问只看一页、不到 15 秒。");
  }

  const submitted = backlinks.filter((b) => b.progress === "已收录" || b.progress === "已提交待审核");
  const waitingOwner = backlinks.filter((b) => b.progress === "等本人操作");
  const todo = backlinks.filter((b) => b.progress === "待提交");

  // ---- Where visitors come from ----
  const channels = channelSummary(visitors).filter((c) => c.channel !== "合计");
  const direct = channels.find((c) => c.channel === channelLabel("直接访问"))?.visitors ?? 0;
  const outside = channels.filter((c) => c.channel !== channelLabel("直接访问") && c.visitors > 0);
  if (total >= 5 && direct === total) {
    add("red", "访客全部是直接打开网址，没有一个渠道在带人", `${period}访客 ${total} 人，搜索、AI 搜索、社媒、外链、广告都是 0`,
      backlinks.length
        ? `外链库 ${backlinks.length} 个站里只提交了 ${submitted.length} 个，先把「等本人操作」的 ${waitingOwner.length} 个办掉（见「外链进度」表）。`
        : "先做目录站提交、外链和社媒发帖；链接都带上来源标记，这里才看得出是谁带来的。");
  } else if (total >= 10 && direct / total >= 0.8) {
    add("yellow", "大部分访客还是直接打开网址", `${period}访客 ${total} 人，直接访问 ${ratio(direct, total)}`,
      `已经带来人的渠道：${outside.map((c) => `${c.channel} ${c.visitors}`).join("、")}，照这个方向多做几条。`);
  }
  if (total > 0 && total < 30) {
    add("yellow", "流量太少，还谈不上转化", `${period}团队以外的访客只有 ${total} 人`, "这一阶段只看一件事：每天有多少新访客，来自哪个渠道。访客过 30 再看注册率。");
  }
  for (const c of outside) {
    if (c.signups > 0) add("green", `渠道「${c.channel}」带来了注册`, `${period}访客 ${c.visitors} 人，注册 ${c.signups} 人（${c.sources}）`, "这条路走得通，同类的来源再多做几个。");
  }

  // ---- Where they drop off ----
  const steps = [
    ["来到网站", total],
    ["停留或多看了几页", visitors.filter((v) => v.stayed || v.pageViews > 1 || v.userId).length],
    ["看了生成器或定价", visitors.filter((v) => v.openedGenerator || v.sawPricing || v.userId).length],
    ["注册", visitors.filter((v) => v.userId).length],
    ["生成", visitors.filter((v) => v.generations > 0).length],
    ["付费", visitors.filter((v) => v.paid).length],
  ];
  let worst = null;
  for (let i = 1; i < steps.length; i += 1) {
    const [label, count] = steps[i];
    const [prevLabel, prev] = steps[i - 1];
    if (prev >= 4 && (!worst || (prev - count) / prev > worst.rate)) worst = { from: prevLabel, to: label, prev, count, rate: (prev - count) / prev };
  }
  if (worst && worst.rate >= 0.5) {
    const advice = {
      停留或多看了几页: "多数人看一眼就走：查首页首屏的加载速度和手机排版，首屏要一眼看懂能做什么。",
      看了生成器或定价: "人留下了但没去试：把「免费试一次」的入口放到首屏，示例视频点了能直接进生成器。",
      注册: "看了生成器或定价却不注册：写清注册送多少积分，注册这一步尽量只点一下 Google。",
      生成: "注册了却没生成：注册后直接落到生成器，并提示赠送的积分够做什么。",
      付费: "生成过但没付费：看赠送积分用完时的提示和首档价格。",
    }[worst.to];
    add(total >= 30 ? "yellow" : "info", `流失最多的一步：「${worst.from}」到「${worst.to}」`,
      `${period} ${worst.prev} 人里只剩 ${worst.count} 人${total < 30 ? "；人数还少，只当线索看" : ""}`, advice);
  }

  // ---- Pricing & checkout funnel diagnostics (mirrors admin/growth-insights.ts) ----
  const checkoutErrors = visitors.reduce((sum, v) => sum + Number(v.checkoutErrors ?? 0), 0);
  const pricingViewed = visitors.filter((v) => v.sawPricing).length;
  const planClicks = visitors.filter((v) => v.clickedPlan).length;
  const authGates = visitors.filter((v) => v.hitAuthGate).length;
  const startedCheckouts = visitors.filter((v) => v.startedCheckout).length;
  const abandonedCheckouts = visitors.filter((v) => v.abandonedCheckout).length;
  const paidVisitors = visitors.filter((v) => v.paid).length;
  if (checkoutErrors > 0) {
    add("red", "有用户点击购买但结账报错", `${period}发生 ${checkoutErrors} 次 checkout_error`,
      "立刻排查 Stripe 密钥、商品 ID 与 /api/payments/checkout 日志，并用真实卡跑通 1 笔测试。");
  }
  if (pricingViewed >= 3 && planClicks === 0 && visitors.some((v) => v.clickedPlan !== undefined)) {
    add("yellow", "有人看了定价页但没人点购买按钮", `${period} ${pricingViewed} 人看过定价页，点击套餐 0 人`,
      "检查定价页首屏价格锚点、每档积分可生成条数说明以及 $4.9 体验包性价比。");
  }
  if (authGates >= 2 && startedCheckouts < authGates) {
    add("yellow", "用户在点击购买后的登录弹窗流失", `${period} ${authGates} 人点购买被要求登录，仅 ${startedCheckouts} 人进入结账`,
      "确保 Google 一键登录顺畅，且登录后自动续接刚才选中的套餐结账。");
  }
  if (abandonedCheckouts >= 2 && paidVisitors === 0) {
    add("yellow", "有用户进入 Stripe 付款页后取消返回", `${period}发起结账 ${startedCheckouts} 人、取消 ${abandonedCheckouts} 人、成交 0 单`,
      "核对 Stripe 收银台币种、支付方式（Apple Pay / Google Pay）与退款保障说明。");
  }

  // ---- Backlinks ----
  if (backlinks.length) {
    if (waitingOwner.length >= 3) {
      add("yellow", `有 ${waitingOwner.length} 个外链卡在等本人操作`, `外链库 ${backlinks.length} 个站：已提交 ${submitted.length}，等本人 ${waitingOwner.length}，待提交 ${todo.length}`,
        `先办这几个：${waitingOwner.slice(0, 5).map((b) => b.name).join("、")}（注册账号或过人机验证，其余的可以代填）。`);
    }
    const live = backlinks.filter((b) => b.live);
    const silent = live.filter((b) => b.visitors === 0);
    if (live.length && silent.length === live.length) {
      add("info", "已经出链接的外链还没有带来访客", `已出链接 ${live.length} 个，带来访客 0 人`, "目录站的链接主要是给搜索引擎看的，带人少是正常的；带人要靠替代品站、社区帖子和实测文章。");
    }
    for (const b of backlinks.filter((x) => x.visitors > 0).slice(0, 3)) {
      add("green", `外链「${b.name}」带来了访客`, `访客 ${b.visitors} 人，注册 ${b.signups} 人`, "同类型的站优先提交。");
    }
  }

  const order = { red: 0, yellow: 1, green: 2, info: 3 };
  return out.sort((a, b) => order[a.level] - order[b.level]);
}
