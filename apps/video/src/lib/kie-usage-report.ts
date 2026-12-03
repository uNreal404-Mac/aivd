// Upstream usage report for the Feishu group: who generated what, which
// upstream ran it (SandBase or kie), what it cost there, and the site credits
// charged. Pure functions only; scripts/kie-usage-report.ts reads D1 and the
// upstream balances and posts the card. (File names keep "kie" from before the
// switch to SandBase so the workflow and its saved state stay put.)
//
// Where the numbers come from:
// - Upstream: videos.provider, written by the site when it submits the task.
// - Site credits: videos.credits_used of each finished generation (failed
//   ones are refunded and not counted).
// - Upstream cost in USD: SandBase's settled cost for the task when the
//   script could read it (GET /v1/tasks/{id}/cost); otherwise the list price
//   the site charges from (src/ai/kie-market.ts costUsd,
//   src/config/kie-pricing.ts), which since the switch is SandBase's price.
//   For a kie task of a model that now runs on SandBase the old kie price is
//   gone from the code, so it shows as "无标价".
// - kie credits: kie USD divided by the USD one kie credit costs
//   (kie.ai/pricing: "1 credit ≈ $0.005"; override with KIE_USD_PER_CREDIT).
// - Balances: SandBase GET /v1/account/balance, kie GET /api/v1/chat/credit.

import { getMarketModel, imageResolution, type MarketRequest } from "@/ai/kie-market";
import { CREDIT_LIST_USD, kieVideoCostUsd } from "@/config/kie-pricing";

/** kie.ai/pricing, 2026-11-30: "Pay as you go with credits (1 credit ≈ $0.005)". */
export const DEFAULT_KIE_USD_PER_CREDIT = 0.005;

export type Upstream = "sandbase" | "kie" | "other";

export const UPSTREAM_LABEL: Record<Upstream, string> = { sandbase: "SandBase", kie: "kie", other: "其他上游" };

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
  /** videos.provider; null on rows from before the column was filled. */
  provider?: string | null;
  externalTaskId?: string | null;
}

export interface UsageItem {
  uuid: string;
  user: string;
  userId: string;
  upstream: Upstream;
  modelName: string;
  what: string;
  prompt: string;
  siteCredits: number;
  /** Upstream cost in USD; null when unknown. */
  usd: number | null;
  /** True when usd is the upstream's settled cost, false for a list-price estimate. */
  actual: boolean;
  /** kie credits, only for kie tasks with a known cost. */
  kieCredits: number | null;
  completedAt: number;
}

export interface UsageTotals {
  count: number;
  siteCredits: number;
  siteListUsd: number;
  usd: number;
  kieCredits: number;
  unpriced: number;
  estimated: number;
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

export function upstreamOf(provider: string | null | undefined): Upstream {
  const value = String(provider ?? "").trim().toLowerCase();
  if (value === "sandbase") return "sandbase";
  if (value === "kie" || value === "") return "kie";
  return "other";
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

/**
 * List price in USD of one finished generation on the upstream that ran it,
 * or null when the code has no price for that upstream.
 */
export function estimateUsd(row: UsageRow): number | null {
  const upstream = upstreamOf(row.provider);
  const params = parseParameters(row.parameters);
  const market = getMarketModel(row.model);
  if (market) {
    // The price table follows the model's current upstream (SandBase for
    // most). A kie task of such a model has no kie price left in the code.
    const tableUpstream: Upstream = market.provider === "sandbase" ? "sandbase" : "kie";
    if (tableUpstream !== upstream) return null;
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
  // Veo 3.1 and Wan 2.6 are priced at SandBase's list price since the switch.
  if (upstream !== "sandbase") return null;
  const duration = Number(params.duration ?? row.duration);
  const quality = typeof params.quality === "string" ? params.quality : row.resolution ?? undefined;
  if (!Number.isFinite(duration)) return null;
  return kieVideoCostUsd(row.model, { duration, quality });
}

/** @deprecated kept for older callers; use estimateUsd. */
export const estimateKieUsd = estimateUsd;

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
  {
    usdPerKieCredit = DEFAULT_KIE_USD_PER_CREDIT,
    labelMode = "masked" as UserLabelMode,
    /** Settled upstream cost in USD, when the script could read it. */
    actualUsd = undefined as number | undefined,
  } = {},
): UsageItem {
  const params = parseParameters(row.parameters);
  const upstream = upstreamOf(row.provider);
  const actual = actualUsd !== undefined && Number.isFinite(actualUsd) && actualUsd >= 0;
  const usd = actual ? (actualUsd as number) : estimateUsd(row);
  return {
    uuid: row.uuid,
    user: userLabel(row.userId, row.email, labelMode),
    userId: row.userId,
    upstream,
    ...describe(row, params),
    prompt: shortPrompt(row.prompt),
    siteCredits: Number(row.creditsUsed) || 0,
    usd,
    actual,
    kieCredits: upstream === "kie" && usd !== null ? usd / usdPerKieCredit : null,
    completedAt: Number(row.completedAt),
  };
}

function emptyTotals(): UsageTotals {
  return { count: 0, siteCredits: 0, siteListUsd: 0, usd: 0, kieCredits: 0, unpriced: 0, estimated: 0 };
}

function add(total: UsageTotals, item: UsageItem): void {
  total.count += 1;
  total.siteCredits += item.siteCredits;
  total.siteListUsd += item.siteCredits * CREDIT_LIST_USD;
  if (item.usd === null) total.unpriced += 1;
  else {
    total.usd += item.usd;
    total.kieCredits += item.kieCredits ?? 0;
    if (!item.actual) total.estimated += 1;
  }
}

export function summarize(items: UsageItem[]): {
  totals: UsageTotals;
  byUpstream: Map<Upstream, UsageTotals>;
  byUser: UserTotals[];
} {
  const totals = emptyTotals();
  const byUpstream = new Map<Upstream, UsageTotals>();
  const users = new Map<string, UserTotals>();
  for (const item of items) {
    add(totals, item);
    let up = byUpstream.get(item.upstream);
    if (!up) {
      up = emptyTotals();
      byUpstream.set(item.upstream, up);
    }
    add(up, item);
    let entry = users.get(item.userId);
    if (!entry) {
      entry = { user: item.user, ...emptyTotals() };
      users.set(item.userId, entry);
    }
    add(entry, item);
  }
  const byUser = [...users.values()].sort((a, b) => b.usd - a.usd || b.siteCredits - a.siteCredits);
  return { totals, byUpstream, byUser };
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

function costPart(item: Pick<UsageItem, "upstream" | "usd" | "kieCredits" | "actual">): string {
  const name = UPSTREAM_LABEL[item.upstream];
  if (item.usd === null) return `${name} 无标价`;
  const mark = item.actual ? "" : "≈";
  if (item.upstream === "kie") return `kie ${fmtNum(item.kieCredits ?? 0)} 积分（${mark}${fmtUsd(item.usd)}）`;
  return `${name} ${mark}${fmtUsd(item.usd)}`;
}

function upstreamLine(upstream: Upstream, t: UsageTotals): string {
  const name = UPSTREAM_LABEL[upstream];
  const mark = t.estimated ? "≈" : "";
  const cost = upstream === "kie"
    ? `kie **${fmtNum(t.kieCredits)}** 积分 ${mark}**${fmtUsd(t.usd)}**`
    : `${mark}**${fmtUsd(t.usd)}**`;
  const unpriced = t.unpriced ? `，另有 ${t.unpriced} 条无标价` : "";
  return `${name}：**${t.count}** 次 · ${cost}${unpriced}`;
}

function userCost(u: UserTotals): string {
  if (u.unpriced === u.count) return "无标价";
  return `${u.estimated ? "≈" : ""}${fmtUsd(u.usd)}`;
}

export interface BalanceInfo {
  /** Balance now in the upstream's unit; null when it could not be read. */
  amount: number | null;
  /** "usd" for SandBase, "kie" credits for kie. */
  unit: "usd" | "kie";
  /** Balance at the previous daily report, for the real spend since then. */
  previous?: number | null;
  error?: string;
}

export type Balances = Partial<Record<"sandbase" | "kie", BalanceInfo>>;

function balanceText(amount: number, unit: BalanceInfo["unit"], usdPerKieCredit: number): string {
  return unit === "usd" ? `**${fmtUsd(amount)}**` : `**${fmtNum(amount)}** 积分 ≈ ${fmtUsd(amount * usdPerKieCredit)}`;
}

function balanceLines(
  name: string,
  balance: BalanceInfo | undefined,
  usdPerKieCredit: number,
  low?: number,
): string[] {
  if (!balance) return [];
  if (balance.amount === null) return [`${name} 余额：读取失败${balance.error ? `（${balance.error}）` : ""}`];
  const lines = [`${name} 余额：${balanceText(balance.amount, balance.unit, usdPerKieCredit)}`];
  if (balance.previous != null && Number.isFinite(balance.previous)) {
    const spent = balance.previous - balance.amount;
    const amount = (v: number) => (balance.unit === "usd" ? fmtUsd(v) : `${fmtNum(v)} 积分`);
    lines.push(
      spent >= 0
        ? `　较上次日报实际减少 ${amount(spent)}（以 ${name} 账户为准）`
        : `　较上次日报增加 ${amount(-spent)}（有充值）`,
    );
  }
  if (low !== undefined && balance.amount < low) {
    lines.push(`⚠️ ${name} 余额低于 ${balance.unit === "usd" ? fmtUsd(low) : `${fmtNum(low)} 积分`}，请尽快充值`);
  }
  return lines;
}

export interface CardOptions {
  kind: "hourly" | "daily";
  /** Unix seconds, window start (inclusive) and end (exclusive). */
  from: number;
  to: number;
  items: UsageItem[];
  balances?: Balances;
  usdPerKieCredit?: number;
  /** Low-balance thresholds: SandBase in USD, kie in kie credits. */
  lowBalance?: { sandbase?: number; kie?: number };
  /** Most single generations listed before "另有 N 条". */
  maxItems?: number;
  maxUsers?: number;
}

const UPSTREAM_ORDER: Upstream[] = ["sandbase", "kie", "other"];

export function buildUsageCard(opts: CardOptions) {
  const usdPerKieCredit = opts.usdPerKieCredit ?? DEFAULT_KIE_USD_PER_CREDIT;
  const { totals, byUpstream, byUser } = summarize(opts.items);
  const daily = opts.kind === "daily";
  const maxItems = opts.maxItems ?? (daily ? 0 : 10);
  const maxUsers = opts.maxUsers ?? 10;
  const range = `${beijing(opts.from)} – ${daily ? beijing(opts.to) : beijing(opts.to, false)}（北京时间）`;

  const head = [range];
  head.push(
    `**${totals.count}** 次生成 · 上游${totals.estimated ? "约" : ""} **${fmtUsd(totals.usd)}** · 网站扣 **${fmtNum(totals.siteCredits)}** 积分（按标价 ${fmtUsd(totals.siteListUsd)}）`,
  );
  for (const up of UPSTREAM_ORDER) {
    const t = byUpstream.get(up);
    if (t) head.push(upstreamLine(up, t));
  }
  const balances = opts.balances ?? {};
  head.push(...balanceLines("SandBase", balances.sandbase, usdPerKieCredit, opts.lowBalance?.sandbase));
  head.push(...balanceLines("kie", balances.kie, usdPerKieCredit, opts.lowBalance?.kie));

  const sections: string[] = [head.join("\n")];

  if (byUser.length) {
    const lines = byUser.slice(0, maxUsers).map((u) =>
      `- ${u.user}：${u.count} 次 · 上游 ${userCost(u)} · 网站 ${fmtNum(u.siteCredits)} 积分`);
    if (byUser.length > maxUsers) lines.push(`- 另有 ${byUser.length - maxUsers} 位用户`);
    sections.push(`**按用户**\n${lines.join("\n")}`);
  }

  if (maxItems > 0 && opts.items.length) {
    const recent = [...opts.items].sort((a, b) => b.completedAt - a.completedAt);
    const lines = recent.slice(0, maxItems).map((i) =>
      `- ${beijing(i.completedAt, false)} ${i.user} · ${i.modelName} ${i.what}${i.prompt ? `「${i.prompt}」` : ""} · ${costPart(i)} · 网站 ${fmtNum(i.siteCredits)} 积分`);
    if (recent.length > maxItems) lines.push(`- 另有 ${recent.length - maxItems} 条，见按用户汇总`);
    sections.push(`**明细**\n${lines.join("\n")}`);
  }

  if (!opts.items.length) sections.push("这段时间没有完成的生成。");

  const notes = [
    "上游按每次生成实际走的服务商分开算。不带 ≈ 的是 SandBase 结算的实际花费，带 ≈ 的按标价估算",
    ...(byUpstream.has("kie") ? [`kie 1 积分 ≈ ${fmtUsd(usdPerKieCredit)}（kie.ai/pricing）`] : []),
    `网站积分标价 ${fmtUsd(CREDIT_LIST_USD)}/积分，实收随套餐和赠送积分不同。只计成功的生成，失败的已退回`,
  ];
  sections.push(`<font color="grey">${notes.join("；")}。</font>`);

  const low = opts.lowBalance ?? {};
  const lowAlert = (["sandbase", "kie"] as const).some((key) => {
    const b = balances[key];
    return b?.amount != null && low[key] !== undefined && b.amount < (low[key] as number);
  });
  return {
    msg_type: "interactive",
    card: {
      config: { wide_screen_mode: true },
      header: {
        template: lowAlert ? "red" : daily ? "blue" : "turquoise",
        title: { tag: "plain_text", content: daily ? "上游消耗日报" : "上游消耗播报" },
      },
      elements: sections.flatMap((content, index) => [
        ...(index ? [{ tag: "hr" }] : []),
        { tag: "div", text: { tag: "lark_md", content } },
      ]),
    },
  };
}
