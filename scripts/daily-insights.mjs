// 「诊断与建议」 for the 后台数据日报: what got worse, what to do about it, and what to push next.
// Rules only, no model call: every line can be traced to the numbers printed beside it.
//
// The site is small, so the rules are built for small samples:
//   - faults (stuck tasks, a model that keeps failing, payments that never complete) fire on counts;
//   - conversion rules look at the last 7 days together and need a minimum sample before they speak;
//   - a single day is compared with the days before it only when those days had enough traffic;
//   - every rate is printed with its numerator and denominator.
// All inputs already leave the team's own browsers and accounts out.

import { PUBLIC_EVENT, audienceParams, collectCrawls, publicUser } from "./internal-audience.mjs";

const DAY = 86400;
const BEIJING = 8 * 3600;
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const ratio = (a, b) => `${a}/${b}（${pct(a, b)}%）`;

/** Per Beijing day in [from, to): visitors, sign-ups and real crawler hits, oldest first. */
export async function collectTrend(query, from, to, audience) {
  const days = [];
  for (let start = from; start < to; start += DAY) days.push({ from: start, to: Math.min(start + DAY, to), visitors: 0, signups: 0, crawls: 0, searchCrawls: 0 });
  const slot = (day) => days.find((d) => new Date((d.from + BEIJING) * 1000).toISOString().slice(0, 10) === day);
  const safe = async (sql, params) => {
    try {
      return await query(sql, params);
    } catch (error) {
      if (/no such (?:table|column)/i.test(String(error?.message || error))) return [];
      throw error;
    }
  };
  const visitors = await safe(`SELECT date(occurred_at + ${BEIJING},'unixepoch') day, count(DISTINCT coalesce(anonymous_id,user_id)) total
    FROM analytics_events WHERE event_name='page_view' AND occurred_at>=? AND occurred_at<? AND ${PUBLIC_EVENT} GROUP BY day`, [from, to, ...audienceParams(audience)]);
  for (const row of visitors) if (slot(row.day)) slot(row.day).visitors = Number(row.total);
  const signups = await safe(`SELECT date(createdAt + ${BEIJING},'unixepoch') day, count(*) total
    FROM user WHERE createdAt>=? AND createdAt<? AND ${publicUser("id")} GROUP BY day`, [from, to, audience.usersJson]);
  for (const row of signups) if (slot(row.day)) slot(row.day).signups = Number(row.total);
  for (const d of days) {
    const crawls = await collectCrawls(query, d.from, d.to);
    d.crawls = crawls.bots.reduce((n, b) => n + b.hits, 0);
    d.searchCrawls = crawls.bots.filter((b) => /^(?:Googlebot|Bingbot)$/i.test(b.bot)).reduce((n, b) => n + b.hits, 0);
  }
  return days;
}

/** How many of the latest days in a row satisfy `test` (newest last in `days`). */
const streak = (days, test) => {
  let n = 0;
  for (let i = days.length - 1; i >= 0 && test(days[i]); i -= 1) n += 1;
  return n;
};

/**
 * → [{ level: "red" | "yellow" | "green" | "info", text, basis, action }], most urgent first.
 *   day    collectDailyStats for the report day        week   the same for the 7 days ending that day
 *   growth collectGrowthStats for the report day       trend  collectTrend for those 7 days
 */
export function dailyInsights({ day, week, growth, trend = [], siteLabel = "预览站" }) {
  const out = [];
  const add = (level, text, basis, action) => out.push({ level, text, basis, action });
  const isProd = siteLabel !== "预览站";

  // ---- Faults: one is enough ----
  if (day.stuck > 0) {
    add("red", `有 ${day.stuck} 个生成任务超过 30 分钟还没结束`, `卡住任务 ${day.stuck} 个（含团队自己提交的）`,
      "到后台「生成记录」看这几条卡在哪个模型和上游；用户的积分已经扣了，卡死的要退。");
  }
  for (const model of day.byModel ?? []) {
    if (model.failed >= 2 && model.failed / model.total >= 0.3) {
      add("red", `模型 ${model.label} 失败偏多`, `当天 ${ratio(model.failed, model.total)} 失败`,
        "先看下面「失败原因」是不是上游余额或鉴权；如果是模型本身不稳，把它从默认推荐位换下来。");
    }
  }
  const balance = (day.failureReasons ?? []).find((r) => /余额|欠费|额度|鉴权|密钥|401|403/.test(r.label));
  if (balance) {
    add("red", "有生成因为上游余额或鉴权失败", `${balance.label}：${balance.total} 次`, "给上游充值或检查密钥，这类失败不处理会一直发生。");
  }
  const dayDone = day.completed + day.failed;
  if (dayDone >= 5 && day.failed / dayDone >= 0.3 && !out.some((i) => i.text.startsWith("模型 "))) {
    add("red", "生成成功率偏低", `当天 ${ratio(day.failed, dayDone)} 失败`, "对照「失败原因」逐条处理，失败最多的那一类先修。");
  }
  if (week.checkoutUsers >= 3 && week.paidUsers === 0) {
    add("red", "有人点了购买但没有一笔付成功", `近 7 天发起支付 ${week.checkoutUsers} 人，付费 0 人`,
      "自己走一遍真实付款：看 Stripe 是不是正式模式、回调有没有到、支持的卡种够不够。");
  }

  // ---- Conversion: 7 days together, with a minimum sample ----
  if (week.trafficAvailable) {
    if (week.visitors >= 30 && week.signups === 0) {
      add("yellow", "有人来但没人注册", `近 7 天访客 ${week.visitors} 人，注册 0 人`,
        "看落地页首屏：能不能一眼看懂是做什么的、注册送多少积分；生成器入口是不是要先登录才看得到。");
    }
    if (week.visitors >= 20 && week.engaged / week.visitors < 0.2) {
      add("yellow", "大多数访客没停留就走了", `近 7 天停留超过 15 秒 ${ratio(week.engaged, week.visitors)}`,
        "优先查访客最多的落地页：首屏加载速度、手机上的排版、首屏有没有可点的示例。");
    }
    if (week.pricingVisitors >= 10 && week.checkoutUsers === 0) {
      add("yellow", "看了定价的人没有一个去下单", `近 7 天看定价 ${week.pricingVisitors} 人，发起支付 0 人`,
        "对照竞品看首档价格和赠送积分的写法；确认定价页的购买按钮在手机上点得到。");
    }
  }
  if (week.signups >= 5 && week.signupsGenerated / week.signups < 0.4) {
    add("yellow", "注册后多数人没有生成过任何东西", `近 7 天注册当天就生成的 ${ratio(week.signupsGenerated, week.signups)}`,
      "看注册完跳到哪一页、赠送积分有没有提示；如果「被拦下没提交」里有积分不足或要登录，先修那一条。");
  }

  // ---- Trend: only against days that had enough traffic ----
  const before = trend.slice(0, -1);
  const today = trend.at(-1);
  if (today && before.length >= 3) {
    const average = before.reduce((n, d) => n + d.visitors, 0) / before.length;
    if (average >= 30 && today.visitors < average * 0.5) {
      add("yellow", "访客比前几天少了一半以上", `当天 ${today.visitors} 人，此前 ${before.length} 天日均 ${Math.round(average)} 人`,
        "看「来源 Top」里哪个渠道掉了：搜索掉了查 Search Console 有没有收录或排名变化，外链掉了查那条链接还在不在。");
    }
  }
  if (isProd && trend.length >= 3) {
    const quiet = streak(trend, (d) => d.visitors === 0);
    if (quiet >= 3) {
      add("yellow", `已经连续 ${quiet} 天没有团队以外的访客`, "访客数已剔除团队自己的浏览器和账号",
        "现在缺的是曝光不是转化：先做目录提交、外链和社媒发帖，转化率等有流量再看。");
    }
    const noCrawl = streak(trend, (d) => d.crawls === 0);
    if (noCrawl >= 2) {
      add("yellow", `已经连续 ${noCrawl} 天没有任何搜索或 AI 爬虫来抓`, "抓取数已剔除冒充爬虫的扫描请求",
        "检查 robots.txt 和 Cloudflare 防护有没有把爬虫拦掉；在 Search Console 和 Bing 站长工具里重新提交 sitemap。");
    } else if (streak(trend, (d) => d.searchCrawls === 0) >= 3) {
      add("yellow", "已经连续 3 天没有 Googlebot / Bingbot 来抓", "AI 爬虫有来，搜索引擎爬虫没有",
        "到 Search Console 看抓取统计和 sitemap 状态，用网址检查工具手动请求收录几个重点页面。");
    }
  }

  // ---- What to push next ----
  const weekDone = week.completed + week.failed;
  if (growth?.available) {
    const best = (growth.sources ?? []).find((s) => s.label !== "直接访问" && s.signups > 0);
    if (best) add("green", `来源「${best.label}」带来了注册`, `当天访客 ${best.visitors} 人，注册 ${best.signups} 人`, "这个渠道值得加码：同类的帖子、目录或外链再做几条。");
    const landing = (growth.landings ?? []).find((l) => l.label !== "/" && l.visitors >= 5);
    if (landing) add("green", `落地页 ${landing.label} 有人在进`, `当天访客 ${landing.visitors} 人，注册 ${landing.signups} 人`, "给这页补内链和外链，标题描述按 Search Console 里的实际搜索词再调一遍。");
  }
  if (day.payments > 0) add("green", `当天有 ${day.payments} 笔付费`, `付费 ${day.paidUsers} 人，购得积分 ${day.creditsBought}`, "看这几位付费前用的是哪个模型、从哪个页面进来的，把这条路径放到更显眼的位置。");

  if (!out.some((i) => i.level === "red" || i.level === "yellow")) {
    const small = week.visitors < 30 && week.signups < 5 && weekDone < 5;
    add("info", small ? "样本还太小，没有可以下结论的变化" : "没有发现变差的指标",
      `近 7 天：访客 ${week.visitors} 人 · 注册 ${week.signups} 人 · 生成 ${week.jobs} 次 · 付费 ${week.paidUsers} 人`,
      small ? "这几天的重点是把人带进来；访客过 30、注册过 5 之后这里才会开始给转化方面的判断。" : "保持现在的节奏。");
  }

  const order = { red: 0, yellow: 1, green: 2, info: 3 };
  return out.sort((a, b) => order[a.level] - order[b.level]);
}

const MARK = { red: "🔴", yellow: "🟡", green: "🟢", info: "ℹ️" };

/** Lines for the card section; at most `max` items so the card stays readable. */
export function insightLines(insights, max = 6) {
  return (insights ?? []).slice(0, max).map((i) => `${MARK[i.level]} **${i.text}**（${i.basis}）\n　建议：${i.action}`);
}
