// KIE usage report for the Feishu group: who generated what, the KIE credits
// and USD behind it, and the site credits charged. Pure functions only; the
// script in scripts/kie-usage-report.ts reads D1 and KIE and posts the card.
//
// Where the numbers come from:
// - Site credits: videos.credits_used of each finished generation (failed
//   ones are refunded and not counted).
// - KIE cost in USD: the same KIE list price the site charges from
//   (src/ai/kie-market.ts costUsd, src/config/kie-pricing.ts). It is an
//   estimate of the list price, not KIE's invoice.
// - KIE credits: that USD divided by the USD one KIE credit costs
//   (kie.ai/pricing: "1 credit ≈ $0.005"; override with KIE_USD_PER_CREDIT).
// - KIE balance: GET https://api.kie.ai/api/v1/chat/credit. Its drop between
//   two daily reports is the real KIE spend, including anything the estimate
//   misses (tasks KIE finished but the site failed to save, other callers of
//   the same key).

import { getMarketModel, imageResolution, type MarketRequest } from "@/ai/kie-market";
import { CREDIT_LIST_USD, kieVideoCostUsd } from "@/config/kie-pricing";

/** kie.ai/pricing, 2026-11-30: "Pay as you go with credits (1 credit ≈ $0.005)". */
export const DEFAULT_KIE_USD_PER_CREDIT = 0.005;

export interface UsageRow {
  uuid: string;
  userId: string;
  email: string | null;
  model: string;
  mediaType: string | null;
  parameters: string | Record<string, unknown> | null;
  duration: number | null;
  resolution: string | null;
  creditsUsed: number;
  prompt: string | null;
  /** Unix seconds. */
  completedAt: number;
}

export interface UsageItem {
  uuid: string;
  user: string;
  userId: string;
  modelName: string;
  what: string;
  prompt: string;
  siteCredits: number;
  /** null when the model has no known KIE price. */
  kieUsd: number | null;
  kieCredits: number | null;
  completedAt: number;
}

export interface UsageTotals {
  count: number;
  siteCredits: number;
  siteListUsd: number;
  kieUsd: number;
  kieCredits: number;
  unpriced: number;
}

export interface UserTotals extends UsageTotals {
  user: string;
}

export type UserLabelMode = "masked" | "id";

/** "ab•••@gmail.com": the first two characters of the name part, never the whole address. */
export function maskEmail(email: string | null | undefined): string {
  const value = String(email ?? "").trim();
  const at = value.lastIndexOf("@");
  if (at <= 0) return "";
  const name = value.slice(0, at);
  return `${name.slice(0, Math.min(2, name.length - 1) || 1)}•••${value.slice(at)}`;
}

/** How a user appears in the group: a short id, plus a masked email unless mode is "id". */
export function userLabel(userId: string, email: string | null, mode: UserLabelMode = "masked"): string {
  const id = `#${String(userId).slice(0, 6)}`;
  if (mode === "id") return id;
  const masked = maskEmail(email);
  return masked ? `${masked}（${id}）` : id;
}

function parseParameters(value: UsageRow["parameters"]): Record<string, unknown> {
  if (!value) return {};
  if (typeof value === "object") return value;
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

const KIND_LABEL: Record<string, string> = { video: "视频", image: "图片", audio: "音频" };

/** KIE list cost in USD for one finished generation, or null when unknown. */
export function estimateKieUsd(row: UsageRow): number | null {
  const params = parseParameters(row.parameters);
  const market = getMarketModel(row.model);
  if (market) {
    const req = { prompt: row.prompt ?? "", ...params } as MarketRequest;
    if (req.duration === undefined && row.duration != null) req.duration = row.duration;
    if (req.resolution === undefined && row.resolution) req.resolution = row.resolution;
    try {
      const cost = market.costUsd(market.kind === "image" ? { ...req, resolution: imageResolution(market, req.resolution) } : req);
      return Number.isFinite(cost) && cost > 0 ? cost : null;
    } catch {
      return null;
    }
  }
  const duration = Number(params.duration ?? row.duration);
  const quality = typeof params.quality === "string" ? params.quality : row.resolution ?? undefined;
  if (!Number.isFinite(duration)) return null;
  return kieVideoCostUsd(row.model, { duration, quality });
}

function describe(row: UsageRow, params: Record<string, unknown>): { modelName: string; what: string } {
  const market = getMarketModel(row.model);
  const kind = market?.kind ?? row.mediaType ?? "video";
  const parts = [KIND_LABEL[kind] ?? kind];
  const duration = Number(params.duration ?? row.duration);
  if (kind === "video" && Number.isFinite(duration) && duration > 0) parts.push(`${duration}秒`);
  const resolution = (params.resolution as string | undefined) ?? row.resolution ?? (params.quality as string | undefined);
  if (resolution) parts.push(String(resolution));
  const count = Number(params.count ?? params.outputNumber);
  if (kind === "image" && Number.isFinite(count) && count > 1) parts.push(`${count}张`);
  if (market?.tool === "extend") parts.unshift("延长");
  if (market?.tool === "edit") parts.unshift("编辑");
  return { modelName: market?.name ?? row.model, what: parts.join(" · ") };
}

function shortPrompt(text: string | null, max = 24): string {
  // Prompts are user text: keep Feishu's lark_md from reading * _ ~ ` [ ] < > as markup.
  const value = String(text ?? "")
    .replace(/\s+/g, " ")
    .replace(/[*_~`[\]<>]/g, " ")
    .replace(/ {2,}/g, " ")
    .trim();
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

export function toUsageItem(
  row: UsageRow,
  { usdPerKieCredit = DEFAULT_KIE_USD_PER_CREDIT, labelMode = "masked" as UserLabelMode } = {},
): UsageItem {
  const params = parseParameters(row.parameters);
  const kieUsd = estimateKieUsd(row);
  return {
    uuid: row.uuid,
    user: userLabel(row.userId, row.email, labelMode),
    userId: row.userId,
    ...describe(row, params),
    prompt: shortPrompt(row.prompt),
    siteCredits: Number(row.creditsUsed) || 0,
    kieUsd,
    kieCredits: kieUsd === null ? null : kieUsd / usdPerKieCredit,
    completedAt: Number(row.completedAt),
  };
}

function emptyTotals(): UsageTotals {
  return { count: 0, siteCredits: 0, siteListUsd: 0, kieUsd: 0, kieCredits: 0, unpriced: 0 };
}

function add(total: UsageTotals, item: UsageItem): void {
  total.count += 1;
  total.siteCredits += item.siteCredits;
  total.siteListUsd += item.siteCredits * CREDIT_LIST_USD;
  if (item.kieUsd === null) total.unpriced += 1;
  else {
    total.kieUsd += item.kieUsd;
    total.kieCredits += item.kieCredits ?? 0;
  }
}

export function summarize(items: UsageItem[]): { totals: UsageTotals; byUser: UserTotals[] } {
  const totals = emptyTotals();
  const users = new Map<string, UserTotals>();
  for (const item of items) {
    add(totals, item);
    let entry = users.get(item.userId);
    if (!entry) {
      entry = { user: item.user, ...emptyTotals() };
      users.set(item.userId, entry);
    }
    add(entry, item);
  }
  const byUser = [...users.values()].sort((a, b) => b.kieUsd - a.kieUsd || b.siteCredits - a.siteCredits);
  return { totals, byUser };
}

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

export function fmtUsd(value: number): string {
  return `$${value > 0 && value < 0.01 ? value.toFixed(3) : value.toFixed(2)}`;
}

export function fmtNum(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return rounded.toLocaleString("en-US", { maximumFractionDigits: 1 });
}

/** "11-30 20:00" in Beijing time. */
export function beijing(unixSeconds: number, withDate = true): string {
  const d = new Date((unixSeconds + 8 * 3600) * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  const time = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
  return withDate ? `${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${time}` : time;
}

function kiePart(kieCredits: number | null, kieUsd: number | null): string {
  return kieUsd === null ? "kie 无标价" : `kie ${fmtNum(kieCredits ?? 0)} 积分（${fmtUsd(kieUsd)}）`;
}

function totalsLine(t: UsageTotals): string {
  const unpriced = t.unpriced ? `，另有 ${t.unpriced} 条无 kie 标价` : "";
  return `**${t.count}** 次生成 · kie **${fmtNum(t.kieCredits)}** 积分 ≈ **${fmtUsd(t.kieUsd)}**${unpriced} · 网站扣 **${fmtNum(t.siteCredits)}** 积分（按标价 ${fmtUsd(t.siteListUsd)}）`;
}

export interface BalanceInfo {
  /** KIE credits left now; null when the balance could not be read. */
  credits: number | null;
  /** KIE credits at the previous daily report, for the real spend since then. */
  previous?: number | null;
  error?: string;
}

function balanceLines(balance: BalanceInfo | undefined, usdPerKieCredit: number, lowBalance?: number): string[] {
  if (!balance) return [];
  if (balance.credits === null) return [`kie 余额：读取失败${balance.error ? `（${balance.error}）` : ""}`];
  const lines = [`kie 余额：**${fmtNum(balance.credits)}** 积分 ≈ ${fmtUsd(balance.credits * usdPerKieCredit)}`];
  if (balance.previous != null && Number.isFinite(balance.previous)) {
    const spent = balance.previous - balance.credits;
    lines.push(
      spent >= 0
        ? `较上次日报实际减少 ${fmtNum(spent)} kie 积分 ≈ ${fmtUsd(spent * usdPerKieCredit)}（以 kie 账户为准，包括估算漏掉的消耗）`
        : `较上次日报增加 ${fmtNum(-spent)} kie 积分（有充值）`,
    );
  }
  if (lowBalance !== undefined && balance.credits < lowBalance) {
    lines.push(`⚠️ 余额低于 ${fmtNum(lowBalance)} 积分，请尽快充值`);
  }
  return lines;
}

export interface CardOptions {
  kind: "hourly" | "daily";
  /** Unix seconds, window start (inclusive) and end (exclusive). */
  from: number;
  to: number;
  items: UsageItem[];
  balance?: BalanceInfo;
  usdPerKieCredit?: number;
  lowBalance?: number;
  /** Most single generations listed before "另有 N 条". */
  maxItems?: number;
  maxUsers?: number;
}

export function buildUsageCard(opts: CardOptions) {
  const usdPerKieCredit = opts.usdPerKieCredit ?? DEFAULT_KIE_USD_PER_CREDIT;
  const { totals, byUser } = summarize(opts.items);
  const daily = opts.kind === "daily";
  const maxItems = opts.maxItems ?? (daily ? 0 : 10);
  const maxUsers = opts.maxUsers ?? (daily ? 10 : 10);
  const range = `${beijing(opts.from)} – ${daily ? beijing(opts.to) : beijing(opts.to, false)}（北京时间）`;

  const sections: string[] = [];
  sections.push([range, totalsLine(totals), ...balanceLines(opts.balance, usdPerKieCredit, opts.lowBalance)].join("\n"));

  if (byUser.length) {
    const lines = byUser.slice(0, maxUsers).map((u) =>
      `- ${u.user}：${u.count} 次 · ${kiePart(u.kieCredits, u.unpriced === u.count ? null : u.kieUsd)} · 网站 ${fmtNum(u.siteCredits)} 积分`);
    if (byUser.length > maxUsers) lines.push(`- 另有 ${byUser.length - maxUsers} 位用户`);
    sections.push(`**按用户**\n${lines.join("\n")}`);
  }

  if (maxItems > 0 && opts.items.length) {
    const recent = [...opts.items].sort((a, b) => b.completedAt - a.completedAt);
    const lines = recent.slice(0, maxItems).map((i) =>
      `- ${beijing(i.completedAt, false)} ${i.user} · ${i.modelName} ${i.what}${i.prompt ? `「${i.prompt}」` : ""} · ${kiePart(i.kieCredits, i.kieUsd)} · 网站 ${fmtNum(i.siteCredits)} 积分`);
    if (recent.length > maxItems) lines.push(`- 另有 ${recent.length - maxItems} 条，见按用户汇总`);
    sections.push(`**明细**\n${lines.join("\n")}`);
  }

  if (!opts.items.length) sections.push("这段时间没有完成的生成。");

  sections.push(
    `<font color="grey">kie 消耗按 kie 标价估算，1 kie 积分 ≈ ${fmtUsd(usdPerKieCredit)}（kie.ai/pricing）；网站积分标价 ${fmtUsd(CREDIT_LIST_USD)}/积分，实收随套餐和赠送积分不同。只计成功的生成，失败的已退回。</font>`,
  );

  const lowAlert = opts.balance?.credits != null && opts.lowBalance !== undefined && opts.balance.credits < opts.lowBalance;
  return {
    msg_type: "interactive",
    card: {
      config: { wide_screen_mode: true },
      header: {
        template: lowAlert ? "red" : daily ? "blue" : "turquoise",
        title: { tag: "plain_text", content: daily ? "kie 消耗日报" : "kie 消耗播报" },
      },
      elements: sections.flatMap((content, index) => [
        ...(index ? [{ tag: "hr" }] : []),
        { tag: "div", text: { tag: "lark_md", content } },
      ]),
    },
  };
}
