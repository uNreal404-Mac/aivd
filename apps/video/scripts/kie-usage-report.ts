/**
 * Posts the 「kie 消耗播报」 card (hourly) and 「kie 消耗日报」 card (once a day,
 * after 09:00 Beijing time) to Feishu. Runs from
 * .github/workflows/kie-usage-report.yml; only reads D1 and KIE, never writes
 * to the site.
 *
 *   npx tsx scripts/kie-usage-report.ts            hourly digest, plus the daily report when due
 *   npx tsx scripts/kie-usage-report.ts --sample   post sample hourly and daily cards with made-up rows
 *   add --dry-run to print the card instead of posting it
 *
 * Env (credentials only from env):
 *   CLOUDFLARE_API_TOKEN       token with D1 access on the account (required, else exits 0)
 *   CLOUDFLARE_ACCOUNT_ID      the account that owns the database (required, else exits 0)
 *   KIE_D1_DATABASE_ID         D1 database id (default: dreamutopia-video-preview's, from wrangler.jsonc)
 *   KIE_API_KEY                optional; reads the KIE balance when set
 *   FEISHU_KIE_WEBHOOK_URL     groups to post to; falls back to FEISHU_WEBHOOK_URL (several allowed)
 *   FEISHU_WEBHOOK_SECRET      optional custom-bot signing secret
 *   KIE_USD_PER_CREDIT         USD per KIE credit (default 0.005, kie.ai/pricing)
 *   KIE_LOW_BALANCE_CREDITS    optional; the card turns red below this KIE balance
 *   KIE_REPORT_USER_LABEL      "masked" (default: ab***@gmail.com（#3fa9c2）) or "id" (#3fa9c2 only)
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
  type BalanceInfo,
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
  lastDailyBalance?: number | null;
}

const USAGE_SQL = `SELECT v.uuid AS uuid, v.user_id AS userId, u.email AS email, v.model AS model,
  v.media_type AS mediaType, v.parameters AS parameters, v.duration AS duration,
  v.resolution AS resolution, v.credits_used AS creditsUsed, v.prompt AS prompt,
  v.completed_at AS completedAt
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
      return { credits: null, error: `HTTP ${response.status} code=${body?.code ?? "n/a"}` };
    }
    return { credits };
  } catch (error: any) {
    return { credits: null, error: redactSecrets(String(error?.message || error), env) };
  }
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
    { uuid: "vid_a", userId: "3fa9c2e1", email: "chen.demo@gmail.com", model: "veo-3.1", mediaType: "video", parameters: { duration: 8, quality: "standard" }, duration: 8, resolution: null, creditsUsed: 75, prompt: "海边日落，一只柯基追着浪花跑", completedAt: t - 1800 },
    { uuid: "vid_b", userId: "3fa9c2e1", email: "chen.demo@gmail.com", model: "wan2.6", mediaType: "video", parameters: { duration: 5, quality: "720p" }, duration: 5, resolution: "720p", creditsUsed: 85, prompt: "赛博朋克街头，霓虹灯下的雨夜", completedAt: t - 900 },
    { uuid: "vid_c", userId: "b71d04aa", email: "li.test@qq.com", model: "veo-3.1", mediaType: "video", parameters: { duration: 8, quality: "high" }, duration: 8, resolution: null, creditsUsed: 265, prompt: "产品广告：香水瓶缓慢旋转", completedAt: t },
  ];
}

async function main(argv = process.argv.slice(2), env: Env = process.env) {
  const dryRun = argv.includes("--dry-run");
  const sample = argv.includes("--sample");
  const now = Math.floor(Date.now() / 1000);
  const usdPerKieCredit = Number(env.KIE_USD_PER_CREDIT) > 0 ? Number(env.KIE_USD_PER_CREDIT) : DEFAULT_KIE_USD_PER_CREDIT;
  const lowBalance = Number(env.KIE_LOW_BALANCE_CREDITS) > 0 ? Number(env.KIE_LOW_BALANCE_CREDITS) : undefined;
  const labelMode: UserLabelMode = env.KIE_REPORT_USER_LABEL === "id" ? "id" : "masked";
  const toItems = (rows: UsageRow[]) => rows.map((row) => toUsageItem(row, { usdPerKieCredit, labelMode }));
  const send = async (card: unknown) => {
    if (dryRun) return console.log(JSON.stringify(card, null, 2));
    const result = await postFeishuWebhook(card, { env: feishuEnv(env), now: undefined });
    console.log(result.skipped ? result.reason : `已发到 ${result.sentTo} 个飞书群`);
  };

  if (sample) {
    const balance = (await readKieBalance(env)) ?? { credits: 18240 };
    const items = toItems(sampleRows(now));
    const hourTo = Math.floor(now / HOUR) * HOUR;
    await send(buildUsageCard({ kind: "hourly", from: hourTo - HOUR, to: hourTo, items, balance, usdPerKieCredit, lowBalance }));
    const dayStart = Math.floor((now + BEIJING) / DAY) * DAY - BEIJING;
    const dailyBalance = { ...balance, previous: balance.credits === null ? null : balance.credits + 1290 };
    await send(buildUsageCard({ kind: "daily", from: dayStart - DAY, to: dayStart, items, balance: dailyBalance, usdPerKieCredit, lowBalance }));
    return;
  }

  if (!env.CLOUDFLARE_API_TOKEN || !env.CLOUDFLARE_ACCOUNT_ID) {
    console.log("未配置 CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID，跳过 kie 消耗播报");
    return;
  }

  const stateFile = env.KIE_REPORT_STATE_FILE || ".kie-usage-state/state.json";
  const state = readState(stateFile);
  const due = plan(now, state);
  const balance = due.hourly || due.daily ? await readKieBalance(env) : undefined;

  if (due.hourly) {
    const items = toItems(await queryUsage(env, due.hourly.from, due.hourly.to));
    // Quiet hours stay quiet; the daily report still shows them.
    if (items.length) {
      await send(buildUsageCard({ kind: "hourly", ...due.hourly, items, balance, usdPerKieCredit, lowBalance }));
    } else {
      console.log("这一小时没有完成的生成，不播报");
    }
    state.lastHourlyTo = due.hourly.to;
  }

  if (due.daily) {
    const items = toItems(await queryUsage(env, due.daily.from, due.daily.to));
    const dailyBalance = balance ? { ...balance, previous: state.lastDailyBalance ?? null } : undefined;
    await send(buildUsageCard({ kind: "daily", from: due.daily.from, to: due.daily.to, items, balance: dailyBalance, usdPerKieCredit, lowBalance }));
    state.lastDailyDate = due.daily.date;
    if (balance?.credits != null) state.lastDailyBalance = balance.credits;
  }

  if (!dryRun) writeState(stateFile, state);
}

if (process.argv[1] && path.resolve(process.argv[1]).endsWith(path.join("scripts", "kie-usage-report.ts"))) {
  main().catch((error) => {
    console.error(redactSecrets(String(error?.stack || error), process.env));
    process.exitCode = 1;
  });
}
