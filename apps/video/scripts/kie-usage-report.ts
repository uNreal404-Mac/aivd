/**
 * Posts the 「上游消耗播报」 card (hourly) and 「上游消耗日报」 card (once a day,
 * after 09:00 Beijing time) to Feishu, split by the upstream that ran each
 * generation (SandBase or kie). Runs from .github/workflows/kie-usage-report.yml;
 * only reads D1 and the upstream accounts, never writes to the site.
 *
 *   npx tsx scripts/kie-usage-report.ts            hourly digest, plus the daily report when due
 *   npx tsx scripts/kie-usage-report.ts --sample   post sample hourly and daily cards with made-up rows
 *   --from <unix> --to <unix>                      one card for that window (state untouched)
 *   --probe                                        print the shape of the SandBase balance and task cost replies
 *   add --dry-run to print the card instead of posting it
 *
 * Env (credentials only from env):
 *   CLOUDFLARE_API_TOKEN       token with D1 Read on the account (required, else exits 0)
 *   CLOUDFLARE_ACCOUNT_ID      the account that owns the database (required, else exits 0)
 *   KIE_D1_DATABASE_ID         D1 database id (default: dreamutopia-video-preview's, from wrangler.jsonc)
 *   SANDBASE_API_KEY           optional; reads the SandBase balance and each task's settled cost
 *   SANDBASE_BASE_URL          default https://api.sandbase.ai
 *   SANDBASE_LOW_BALANCE_USD   optional; the card turns red below this SandBase balance
 *   KIE_API_KEY                optional; reads the kie balance when kie is still used
 *   KIE_LOW_BALANCE_CREDITS    optional; the card turns red below this kie balance
 *   FEISHU_KIE_WEBHOOK_URL     groups to post to; falls back to FEISHU_WEBHOOK_URL (several allowed)
 *   FEISHU_WEBHOOK_SECRET      optional custom-bot signing secret
 *   KIE_USD_PER_CREDIT         USD per kie credit (default 0.005, kie.ai/pricing)
 *   KIE_REPORT_USER_LABEL      "masked" (default: ab•••@gmail.com（#3fa9c2）) or "id" (#3fa9c2 only)
 *   KIE_REPORT_STATE_FILE      where the last report is remembered (default .kie-usage-state/state.json)
 */
import fs from "node:fs";
import path from "node:path";
// @ts-ignore -- plain ESM helper shared with the other Feishu scripts
import { postFeishuWebhook, redactSecrets } from "../../../scripts/feishu-notify.mjs";
import {
  DEFAULT_KIE_USD_PER_CREDIT,
  buildUsageCard,
  toUsageItem,
  upstreamOf,
  type BalanceInfo,
  type Balances,
  type UsageItem,
  type UsageRow,
  type UserLabelMode,
} from "../src/lib/kie-usage-report";

const PREVIEW_D1_ID = "2d38ed50-8b20-4d9e-bd2a-5b805762b8fa";
const HOUR = 3600;
const DAY = 24 * HOUR;
const BEIJING = 8 * HOUR;
const DAILY_AFTER_HOUR = 9;

type Env = NodeJS.ProcessEnv;

interface State {
  lastHourlyTo?: number;
  lastDailyDate?: string;
  /** Balances at the last daily report. A bare number is a kie balance from before the switch. */
  lastDailyBalance?: { sandbase?: number; kie?: number } | number | null;
}

const USAGE_SQL = `SELECT v.uuid AS uuid, v.user_id AS userId, u.email AS email, v.model AS model,
  v.media_type AS mediaType, v.parameters AS parameters, v.duration AS duration,
  v.resolution AS resolution, v.credits_used AS creditsUsed, v.prompt AS prompt,
  v.completed_at AS completedAt, v.provider AS provider, v.external_task_id AS externalTaskId
FROM videos v LEFT JOIN user u ON u.id = v.user_id
WHERE v.status = 'COMPLETED' AND v.completed_at >= ? AND v.completed_at < ?
ORDER BY v.completed_at`;

export async function queryUsage(env: Env, from: number, to: number, fetchImpl = fetch): Promise<UsageRow[]> {
  const db = env.KIE_D1_DATABASE_ID?.trim() || PREVIEW_D1_ID;
  const url = `https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/d1/database/${db}/query`;
  const response = await fetchImpl(url, {
    method: "POST",
    headers: { authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}`, "content-type": "application/json" },
    body: JSON.stringify({ sql: USAGE_SQL, params: [from, to] }),
  });
  const body: any = await response.json().catch(() => null);
  if (!response.ok || !body?.success) {
    const detail = body?.errors?.map((e: any) => `${e.code} ${e.message}`).join("; ") || `HTTP ${response.status}`;
    throw new Error(`D1 查询失败：${detail}`);
  }
  return (body.result?.[0]?.results ?? []) as UsageRow[];
}

export async function readKieBalance(env: Env, fetchImpl = fetch): Promise<BalanceInfo | undefined> {
  const key = env.KIE_API_KEY?.trim();
  if (!key) return undefined;
  try {
    const response = await fetchImpl("https://api.kie.ai/api/v1/chat/credit", {
      headers: { authorization: `Bearer ${key}` },
    });
    const body: any = await response.json().catch(() => null);
    const credits = Number(body?.data);
    if (!response.ok || body?.code !== 200 || !Number.isFinite(credits)) {
      return { amount: null, unit: "kie", error: `HTTP ${response.status} code=${body?.code ?? "n/a"}` };
    }
    return { amount: credits, unit: "kie" };
  } catch (error: any) {
    return { amount: null, unit: "kie", error: redactSecrets(String(error?.message || error), env) };
  }
}

function sandbaseBase(env: Env): string {
  return (env.SANDBASE_BASE_URL?.trim() || "https://api.sandbase.ai").replace(/\/+$/, "");
}

function num(value: unknown): number | null {
  if (value === null || value === undefined || value === "" || typeof value === "boolean") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** First numeric field among `keys`, looking in the body and its data/result wrapper. */
function pick(body: any, keys: string[]): number | null {
  for (const scope of [body, body?.data, body?.result]) {
    if (!scope || typeof scope !== "object") continue;
    for (const key of keys) {
      const value = num(scope[key]);
      if (value !== null) return value;
    }
  }
  return null;
}

/** The SandBase balance in USD, from GET /v1/account/balance. */
export function parseSandbaseBalance(body: any): number | null {
  const direct = num(body);
  if (direct !== null) return direct;
  const usd = pick(body, ["balance_usd", "available_balance", "balance", "available", "remaining", "amount", "credits"]);
  if (usd !== null) return usd;
  const cents = pick(body, ["balance_cents", "available_balance_cents"]);
  return cents === null ? null : cents / 100;
}

export async function readSandbaseBalance(env: Env, fetchImpl = fetch): Promise<BalanceInfo | undefined> {
  const key = env.SANDBASE_API_KEY?.trim();
  if (!key) return undefined;
  try {
    const response = await fetchImpl(`${sandbaseBase(env)}/v1/account/balance`, {
      headers: { authorization: `Bearer ${key}` },
    });
    const body: any = await response.json().catch(() => null);
    const amount = response.ok ? parseSandbaseBalance(body) : null;
    if (amount === null) return { amount: null, unit: "usd", error: `HTTP ${response.status}` };
    return { amount, unit: "usd" };
  } catch (error: any) {
    return { amount: null, unit: "usd", error: redactSecrets(String(error?.message || error), env) };
  }
}

/** Settled cost in USD of one SandBase task; undefined until SandBase has settled it. */
export function parseSandbaseCost(body: any): number | undefined {
  const scope = body?.data && typeof body.data === "object" ? body.data : body;
  if (scope?.settled !== true) return undefined;
  const cost = num(scope.cost);
  return cost !== null && cost >= 0 ? cost : undefined;
}

async function readSandbaseCosts(env: Env, rows: UsageRow[], fetchImpl = fetch): Promise<Map<string, number>> {
  const costs = new Map<string, number>();
  const key = env.SANDBASE_API_KEY?.trim();
  if (!key) return costs;
  const ids = rows.filter((r) => upstreamOf(r.provider) === "sandbase" && r.externalTaskId).slice(0, 60);
  for (const row of ids) {
    try {
      const response = await fetchImpl(`${sandbaseBase(env)}/v1/tasks/${encodeURIComponent(String(row.externalTaskId))}/cost`, {
        headers: { authorization: `Bearer ${key}` },
      });
      if (!response.ok) continue;
      const cost = parseSandbaseCost(await response.json().catch(() => null));
      if (cost !== undefined) costs.set(row.uuid, cost);
    } catch {
      // An unread cost falls back to the list price.
    }
  }
  return costs;
}

/** "2026-11-30" for the Beijing calendar day containing `unixSeconds`. */
export function beijingDate(unixSeconds: number): string {
  return new Date((unixSeconds + BEIJING) * 1000).toISOString().slice(0, 10);
}

/** Which reports are due at `now`, given the state of the previous run. */
export function plan(now: number, state: State) {
  const hourTo = Math.floor(now / HOUR) * HOUR;
  const hourFrom = Math.max(state.lastHourlyTo ?? hourTo - HOUR, hourTo - DAY);
  const dayStart = Math.floor((now + BEIJING) / DAY) * DAY - BEIJING;
  const yesterday = beijingDate(dayStart - DAY);
  const afterHour = now - dayStart >= DAILY_AFTER_HOUR * HOUR;
  return {
    hourly: hourFrom < hourTo ? { from: hourFrom, to: hourTo } : null,
    daily: afterHour && state.lastDailyDate !== yesterday ? { from: dayStart - DAY, to: dayStart, date: yesterday } : null,
  };
}

/** Previous daily balances, reading the old single kie number too. */
export function previousBalances(state: State): { sandbase?: number; kie?: number } {
  const value = state.lastDailyBalance;
  if (typeof value === "number") return { kie: value };
  return value && typeof value === "object" ? value : {};
}

function readState(file: string): State {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return {};
  }
}

function writeState(file: string, state: State): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(state, null, 2)}\n`);
}

function feishuEnv(env: Env): Env {
  const url = env.FEISHU_KIE_WEBHOOK_URL?.trim() || env.FEISHU_WEBHOOK_URL;
  return { ...env, FEISHU_WEBHOOK_URL: url };
}

function sampleRows(now: number): UsageRow[] {
  const t = Math.floor(now / HOUR) * HOUR - 300;
  return [
    { uuid: "vid_a", userId: "3fa9c2e1", email: "chen.demo@gmail.com", model: "veo-3.1", mediaType: "video", parameters: { duration: 8, quality: "standard" }, duration: 8, resolution: null, creditsUsed: 75, prompt: "海边日落，一只柯基追着浪花跑", completedAt: t - 1800, provider: "sandbase" },
    { uuid: "vid_b", userId: "3fa9c2e1", email: "chen.demo@gmail.com", model: "wan2.6", mediaType: "video", parameters: { duration: 5, quality: "720p" }, duration: 5, resolution: "720p", creditsUsed: 85, prompt: "赛博朋克街头，霓虹灯下的雨夜", completedAt: t - 900, provider: "sandbase" },
    { uuid: "vid_c", userId: "b71d04aa", email: "li.test@qq.com", model: "veo-3.1", mediaType: "video", parameters: { duration: 8, quality: "high" }, duration: 8, resolution: null, creditsUsed: 265, prompt: "产品广告：香水瓶缓慢旋转", completedAt: t, provider: "sandbase" },
  ];
}

function argValue(argv: string[], name: string): number | undefined {
  const index = argv.indexOf(name);
  const value = index >= 0 ? Number(argv[index + 1]) : Number.NaN;
  return Number.isFinite(value) ? value : undefined;
}

/** Balances to show: an upstream's balance appears when it ran something, or always on the daily card for SandBase. */
function balancesFor(items: UsageItem[], all: Balances, daily: boolean): Balances {
  const used = new Set(items.map((i) => i.upstream));
  const out: Balances = {};
  if (all.sandbase && (daily || used.has("sandbase"))) out.sandbase = all.sandbase;
  if (all.kie && used.has("kie")) out.kie = all.kie;
  return out;
}

async function probe(env: Env, rows: UsageRow[]) {
  const key = env.SANDBASE_API_KEY?.trim();
  if (!key) return console.log("probe: 未配置 SANDBASE_API_KEY");
  const shape = (value: any): unknown => {
    if (Array.isArray(value)) return [value.length ? shape(value[0]) : "empty"];
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shape(v)]));
    return typeof value;
  };
  const balance = await fetch(`${sandbaseBase(env)}/v1/account/balance`, { headers: { authorization: `Bearer ${key}` } });
  const balanceBody = await balance.json().catch(() => null);
  console.log(`probe balance HTTP ${balance.status} shape=${JSON.stringify(shape(balanceBody))} parsed=${parseSandbaseBalance(balanceBody)}`);
  const task = rows.find((r) => upstreamOf(r.provider) === "sandbase" && r.externalTaskId);
  if (!task) return console.log("probe: 窗口里没有 SandBase 任务");
  const cost = await fetch(`${sandbaseBase(env)}/v1/tasks/${encodeURIComponent(String(task.externalTaskId))}/cost`, { headers: { authorization: `Bearer ${key}` } });
  const costBody = await cost.json().catch(() => null);
  console.log(`probe cost HTTP ${cost.status} body=${redactSecrets(JSON.stringify(costBody), env)}`);
}

async function main(argv = process.argv.slice(2), env: Env = process.env) {
  const dryRun = argv.includes("--dry-run");
  const sample = argv.includes("--sample");
  const now = Math.floor(Date.now() / 1000);
  const usdPerKieCredit = Number(env.KIE_USD_PER_CREDIT) > 0 ? Number(env.KIE_USD_PER_CREDIT) : DEFAULT_KIE_USD_PER_CREDIT;
  const positive = (value: string | undefined) => (Number(value) > 0 ? Number(value) : undefined);
  const lowBalance = { sandbase: positive(env.SANDBASE_LOW_BALANCE_USD), kie: positive(env.KIE_LOW_BALANCE_CREDITS) };
  const labelMode: UserLabelMode = env.KIE_REPORT_USER_LABEL === "id" ? "id" : "masked";
  const toItems = async (rows: UsageRow[]) => {
    const costs = await readSandbaseCosts(env, rows);
    return rows.map((row) => toUsageItem(row, { usdPerKieCredit, labelMode, actualUsd: costs.get(row.uuid) }));
  };
  const send = async (card: unknown) => {
    if (dryRun) return console.log(JSON.stringify(card, null, 2));
    const result = await postFeishuWebhook(card, { env: feishuEnv(env), now: undefined });
    console.log(result.skipped ? result.reason : `已发到 ${result.sentTo} 个飞书群`);
  };
  const readBalances = async (): Promise<Balances> => {
    const [sandbase, kie] = await Promise.all([readSandbaseBalance(env), readKieBalance(env)]);
    return { ...(sandbase ? { sandbase } : {}), ...(kie ? { kie } : {}) };
  };

  if (sample) {
    const all = await readBalances();
    const items = sampleRows(now).map((row) => toUsageItem(row, { usdPerKieCredit, labelMode }));
    const sandbase = all.sandbase ?? { amount: 182.4, unit: "usd" as const };
    const hourTo = Math.floor(now / HOUR) * HOUR;
    await send(buildUsageCard({ kind: "hourly", from: hourTo - HOUR, to: hourTo, items, balances: { sandbase }, usdPerKieCredit, lowBalance }));
    const dayStart = Math.floor((now + BEIJING) / DAY) * DAY - BEIJING;
    const previous = sandbase.amount === null ? null : sandbase.amount + 6.45;
    await send(buildUsageCard({ kind: "daily", from: dayStart - DAY, to: dayStart, items, balances: { sandbase: { ...sandbase, previous } }, usdPerKieCredit, lowBalance }));
    return;
  }

  if (!env.CLOUDFLARE_API_TOKEN || !env.CLOUDFLARE_ACCOUNT_ID) {
    console.log("未配置 CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID，跳过上游消耗播报");
    return;
  }

  const windowFrom = argValue(argv, "--from");
  const windowTo = argValue(argv, "--to");
  if (windowFrom !== undefined && windowTo !== undefined) {
    const rows = await queryUsage(env, windowFrom, windowTo);
    const counts = rows.reduce<Record<string, number>>((acc, r) => {
      const k = `${r.provider ?? "(空)"} ${r.model}`;
      acc[k] = (acc[k] ?? 0) + 1;
      return acc;
    }, {});
    console.log(`窗口内 ${rows.length} 次完成的生成，按 provider 和模型：${JSON.stringify(counts)}`);
    if (argv.includes("--probe")) await probe(env, rows);
    const items = await toItems(rows);
    const daily = windowTo - windowFrom > 2 * HOUR;
    const balances = balancesFor(items, await readBalances(), daily);
    await send(buildUsageCard({ kind: daily ? "daily" : "hourly", from: windowFrom, to: windowTo, items, balances, usdPerKieCredit, lowBalance }));
    return;
  }

  const stateFile = env.KIE_REPORT_STATE_FILE || ".kie-usage-state/state.json";
  const state = readState(stateFile);
  const due = plan(now, state);
  const all = due.hourly || due.daily ? await readBalances() : {};

  if (due.hourly) {
    const items = await toItems(await queryUsage(env, due.hourly.from, due.hourly.to));
    // Quiet hours stay quiet; the daily report still shows them.
    if (items.length) {
      const balances = balancesFor(items, all, false);
      await send(buildUsageCard({ kind: "hourly", ...due.hourly, items, balances, usdPerKieCredit, lowBalance }));
    } else {
      console.log("这一小时没有完成的生成，不播报");
    }
    state.lastHourlyTo = due.hourly.to;
  }

  if (due.daily) {
    const items = await toItems(await queryUsage(env, due.daily.from, due.daily.to));
    const previous = previousBalances(state);
    const shown = balancesFor(items, all, true);
    const balances: Balances = {};
    for (const key of ["sandbase", "kie"] as const) {
      const b = shown[key];
      if (b) balances[key] = { ...b, previous: previous[key] ?? null };
    }
    await send(buildUsageCard({ kind: "daily", from: due.daily.from, to: due.daily.to, items, balances, usdPerKieCredit, lowBalance }));
    state.lastDailyDate = due.daily.date;
    const next = { ...previous };
    for (const key of ["sandbase", "kie"] as const) {
      const amount = all[key]?.amount;
      if (amount != null) next[key] = amount;
    }
    state.lastDailyBalance = next;
  }

  if (!dryRun) writeState(stateFile, state);
}

if (process.argv[1] && path.resolve(process.argv[1]).endsWith(path.join("scripts", "kie-usage-report.ts"))) {
  main().catch((error) => {
    console.error(redactSecrets(String(error?.stack || error), process.env));
    process.exitCode = 1;
  });
}
