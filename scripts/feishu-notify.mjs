#!/usr/bin/env node
/**
 * Outbound Feishu / Lark custom-bot (群自定义机器人) webhook helper.
 * Sends deploy, acceptance, or PR / issue activity cards. Credentials come only from env.
 *
 *   FEISHU_WEBHOOK_URL      required to send; if unset the process exits 0
 *   FEISHU_WEBHOOK_SECRET   optional custom-bot 签名校验 secret
 *
 *   node scripts/feishu-notify.mjs deploy --pr 27 --title "feat: foo" --sha 7edc5db --link https://github.com/org/repo/pull/27
 *   node scripts/feishu-notify.mjs acceptance --title "主路径回归" --status pass --summary "健康检查通过" --link https://dreamutopia-clone.pages.dev/api/health
 */
import { execFileSync } from "node:child_process";
import { createHmac } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  buildPreviewVersionCard,
  buildRepoUpdateCard,
  repoContextFromPushEvent,
  summarizeChangesWithLlm,
  llmConfigFromEnv,
  areasFromFiles,
  commitHeadline,
} from "./feishu-version-cards.mjs";
import { fetchWebsiteProgressData } from "../workers/feishu-bot/src/github.mjs";
import {
  DEFAULT_PENDING_ITEMS,
  PROGRESS_TITLE,
  describeUserVisibleChanges,
  formatWebsiteProgress,
  pendingItemsFromGithub,
} from "../workers/feishu-bot/src/site-progress.mjs";
import { dashboardUrl, logCardToTable, withDashboardButton } from "./feishu-bitable.mjs";

export const SITE_URL = "https://dreamutopia-clone.pages.dev";
export const WEBHOOK_URL_ENV = "FEISHU_WEBHOOK_URL";
export const WEBHOOK_SECRET_ENV = "FEISHU_WEBHOOK_SECRET";

const SECRET_ENV_KEYS = [WEBHOOK_URL_ENV, WEBHOOK_SECRET_ENV, "DEEPSEEK_API_KEY", "LLM_API_KEY", "FEISHU_APP_SECRET", "FEISHU_BITABLE_URL"];

export function buildFeishuSign(timestamp, secret) {
  const stringToSign = `${timestamp}\n${secret}`;
  return createHmac("sha256", stringToSign).update("").digest("base64");
}

export function shortSha(sha) {
  const value = String(sha || "").trim();
  return value ? value.slice(0, 7) : "";
}

export function firstLine(text) {
  return String(text || "").split(/\r?\n/, 1)[0].trim();
}

export function parsePrNumberFromTitle(title) {
  const match = String(title || "").match(/\(#(\d+)\)\s*$/);
  return match ? Number(match[1]) : null;
}

export function stripPrSuffix(title) {
  return String(title || "").replace(/\s*\(#\d+\)\s*$/, "").trim();
}

export function normalizeStatus(value) {
  const raw = String(value || "").trim().toLowerCase();
  if (["pass", "passed", "ok", "success", "true", "1", "通过", "成功"].includes(raw)) return "pass";
  if (["fail", "failed", "failure", "error", "false", "0", "未通过", "失败"].includes(raw)) return "fail";
  return "";
}

export function redactSecrets(text, env = process.env) {
  let out = String(text ?? "");
  for (const key of SECRET_ENV_KEYS) {
    const value = env?.[key];
    if (typeof value === "string" && value.length > 0) {
      const parts = [value, ...value.split(/[\s,]+/)].filter((part) => part.length > 0);
      for (const part of parts.sort((a, b) => b.length - a.length)) {
        out = out.split(part).join("[redacted]");
      }
    }
  }
  return out;
}

export function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--") {
      args._.push(...argv.slice(i + 1));
      break;
    }
    if (token.startsWith("--")) {
      const eq = token.indexOf("=");
      if (eq >= 0) {
        args[token.slice(2, eq)] = token.slice(eq + 1);
        continue;
      }
      const key = token.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith("--")) {
        args[key] = true;
      } else {
        args[key] = next;
        i += 1;
      }
      continue;
    }
    args._.push(token);
  }
  return args;
}

function readGithubEvent(env, event) {
  if (event && typeof event === "object") return event;
  const eventPath = env?.GITHUB_EVENT_PATH;
  if (!eventPath) return null;
  try {
    return JSON.parse(fs.readFileSync(eventPath, "utf8"));
  } catch {
    return null;
  }
}

function addFiles(target, list) {
  const values = Array.isArray(list) ? list : String(list || "").split(/[, \n]+/);
  for (const item of values) {
    const value = String(item || "").trim();
    if (value) target.add(value);
  }
}

export function filesFromGithubEvent(event, args = {}) {
  const files = new Set();
  if (args.files && args.files !== true) addFiles(files, args.files);
  const commits = [];
  if (Array.isArray(event?.commits)) commits.push(...event.commits);
  if (event?.head_commit) commits.push(event.head_commit);
  for (const commit of commits) {
    addFiles(files, commit?.added);
    addFiles(files, commit?.modified);
    addFiles(files, commit?.removed);
  }
  return [...files];
}

export function labelsFromGithubEvent(event, args = {}) {
  if (args.labels && args.labels !== true) {
    return String(args.labels).split(/[, \n]+/).map((value) => value.trim()).filter(Boolean);
  }
  const labels = event?.pull_request?.labels;
  if (!Array.isArray(labels)) return [];
  return labels.map((label) => (typeof label === "string" ? label : label?.name)).filter(Boolean);
}

export function resolveDeployContext({ env = process.env, args = {}, event = undefined } = {}) {
  const githubEvent = readGithubEvent(env, event);
  if (githubEvent?.pull_request && githubEvent.action === "closed" && githubEvent.pull_request.merged !== true) {
    return { skipped: true, reason: "PR 已关闭但未合并，跳过通知" };
  }

  const repo = env.GITHUB_REPOSITORY || "";
  const server = env.GITHUB_SERVER_URL || "https://github.com";
  let sha = args.sha || env.GITHUB_SHA || githubEvent?.pull_request?.merge_commit_sha || githubEvent?.after || "";
  let pr = args.pr != null && args.pr !== true ? args.pr : null;
  let title = args.title && args.title !== true ? String(args.title) : "";
  let link = args.link && args.link !== true ? String(args.link) : "";

  if (githubEvent?.pull_request) {
    pr = pr ?? githubEvent.pull_request.number ?? null;
    title = title || githubEvent.pull_request.title || "";
    link = link || githubEvent.pull_request.html_url || "";
    sha = sha || githubEvent.pull_request.merge_commit_sha || "";
  } else if (githubEvent?.head_commit) {
    const headline = firstLine(githubEvent.head_commit.message);
    pr = pr ?? parsePrNumberFromTitle(headline);
    title = title || stripPrSuffix(headline);
    link = link || (pr && repo ? `${server}/${repo}/pull/${pr}` : githubEvent.head_commit.url || "");
    sha = sha || githubEvent.head_commit.id || "";
  }

  if (!title) title = firstLine(githubEvent?.head_commit?.message) || "";
  if (pr == null) pr = parsePrNumberFromTitle(title);
  title = stripPrSuffix(title);
  if (!link) {
    if (pr && repo) link = `${server}/${repo}/pull/${pr}`;
    else if (sha && repo) link = `${server}/${repo}/commit/${sha}`;
  }

  return {
    skipped: false,
    pr: pr == null || pr === "" ? null : Number(pr) || pr,
    title,
    sha: shortSha(sha),
    fullSha: String(sha || ""),
    link,
    files: filesFromGithubEvent(githubEvent, args),
    labels: labelsFromGithubEvent(githubEvent, args),
    pendingItems: Array.isArray(args.pendingItems) ? args.pendingItems : undefined,
    site: (args.site && args.site !== true ? String(args.site) : SITE_URL),
  };
}

export function resolveAcceptanceContext(args = {}) {
  const title = args.title && args.title !== true ? String(args.title).trim() : "";
  const summary = args.summary && args.summary !== true ? String(args.summary).trim() : "";
  const link = args.link && args.link !== true ? String(args.link).trim() : "";
  const status = normalizeStatus(args.status === true ? "" : args.status) || (args.pass === true || args.ok === true ? "pass" : args.fail === true ? "fail" : "");
  return { title, summary, link, status };
}

function mdLink(label, url) {
  if (!url) return label;
  return `[${label}](${url})`;
}


export function buildDeployCard(ctx) {
  const doneItems = Array.isArray(ctx.doneItems)
    ? ctx.doneItems
    : describeUserVisibleChanges({
      title: ctx.title,
      labels: ctx.labels,
      files: ctx.files,
    });
  const pendingItems = Array.isArray(ctx.pendingItems) && ctx.pendingItems.length
    ? ctx.pendingItems
    : DEFAULT_PENDING_ITEMS;
  const body = formatWebsiteProgress({
    doneItems,
    pendingItems,
    detailUrl: ctx.site || SITE_URL,
    title: PROGRESS_TITLE,
  });

  return {
    msg_type: "interactive",
    card: {
      config: { wide_screen_mode: true },
      header: {
        template: "green",
        title: { tag: "plain_text", content: "网站进度" },
      },
      elements: [
        {
          tag: "div",
          text: { tag: "lark_md", content: body },
        },
      ],
    },
  };
}

export function buildAcceptanceCard(ctx) {
  const passed = ctx.status === "pass";
  const result = passed ? "通过" : "未通过";
  const lines = [];
  if (ctx.title) lines.push(`**${ctx.title}**`);
  lines.push(`结果：${result}`);
  if (ctx.summary) lines.push(ctx.summary);
  if (ctx.link) lines.push(`详情 ${mdLink(ctx.link, ctx.link)}`);

  const elements = [
    {
      tag: "div",
      text: { tag: "lark_md", content: lines.join("\n") || `验收结果：${result}` },
    },
  ];
  if (ctx.link) {
    elements.push({
      tag: "action",
      actions: [
        {
          tag: "button",
          text: { tag: "plain_text", content: "查看详情" },
          type: passed ? "primary" : "danger",
          url: ctx.link,
        },
      ],
    });
  }

  return {
    msg_type: "interactive",
    card: {
      config: { wide_screen_mode: true },
      header: {
        template: passed ? "green" : "red",
        title: { tag: "plain_text", content: `验收结果：${result}` },
      },
      elements: elements,
    },
  };
}

const ACTIVITY_KINDS = {
  pr_opened: { header: "新的改动待审核", template: "blue", action: "有人提交了一项新改动，等待审核合并", button: "查看改动" },
  issue_opened: { header: "新的问题 / 报告", template: "orange", action: "仓库里新开了一个问题或报告", button: "查看详情" },
};

export function summarizeBody(text, max = 160) {
  const cleaned = String(text || "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .split(/\r?\n/)
    .map((line) => line.replace(/^[#>*\-\s_]+/, "").replace(/[*_`]+/g, "").trim())
    .filter((line) => line && !/^(requested by|🤖|https?:\/\/\S+$|---)/i.test(line))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "";
  return cleaned.length > max ? `${cleaned.slice(0, max)}…` : cleaned;
}

export function resolveActivityContext({ env = process.env, event = undefined } = {}) {
  const githubEvent = readGithubEvent(env, event);
  const eventName = env?.GITHUB_EVENT_NAME || "";
  if (!githubEvent) return { skipped: true, reason: "没有 GitHub 事件数据，跳过通知" };

  const pr = githubEvent.pull_request;
  if (pr && (eventName.startsWith("pull_request") || !eventName)) {
    const action = githubEvent.action;
    if (!["opened", "reopened", "ready_for_review"].includes(action)) {
      return { skipped: true, reason: `PR 事件 ${action} 不需要通知` };
    }
    if (pr.draft === true) return { skipped: true, reason: "草稿 PR，等转为正式后再通知" };
    return {
      skipped: false,
      kind: "pr_opened",
      title: String(pr.title || "").trim(),
      author: pr.user?.login || "",
      summary: summarizeBody(pr.body),
      link: pr.html_url || "",
    };
  }

  const issue = githubEvent.issue;
  if (issue && (eventName === "issues" || !eventName)) {
    if (githubEvent.action !== "opened") return { skipped: true, reason: `Issue 事件 ${githubEvent.action} 不需要通知` };
    if (issue.pull_request) return { skipped: true, reason: "这是 PR 不是 Issue，跳过" };
    return {
      skipped: false,
      kind: "issue_opened",
      title: String(issue.title || "").trim(),
      author: issue.user?.login || "",
      summary: summarizeBody(issue.body),
      link: issue.html_url || "",
    };
  }

  return { skipped: true, reason: `事件 ${eventName || "未知"} 不需要通知` };
}

export function buildActivityCard(ctx) {
  const meta = ACTIVITY_KINDS[ctx.kind] || ACTIVITY_KINDS.issue_opened;
  const lines = [meta.action];
  if (ctx.title) lines.push(`**${ctx.title}**`);
  if (ctx.author) lines.push(`提交人：${ctx.author}`);
  if (ctx.summary) lines.push(`说明：${ctx.summary}`);
  if (ctx.kind === "pr_opened") lines.push("合并上线后会再发一条「网站进度」。");
  const elements = [{ tag: "div", text: { tag: "lark_md", content: lines.join("\n") } }];
  if (ctx.link) {
    elements.push({
      tag: "action",
      actions: [{ tag: "button", text: { tag: "plain_text", content: meta.button }, type: "primary", url: ctx.link }],
    });
  }
  return {
    msg_type: "interactive",
    card: {
      config: { wide_screen_mode: true },
      header: { template: meta.template, title: { tag: "plain_text", content: meta.header } },
      elements: elements,
    },
  };
}

export function attachSignature(payload, { secret, now } = {}) {
  if (!secret) return { ...payload };
  const timestamp = String(typeof now === "function" ? now() : now ?? Math.floor(Date.now() / 1000));
  return {
    timestamp,
    sign: buildFeishuSign(timestamp, secret),
    ...payload,
  };
}

function webhookUrlFromEnv(env) {
  const value = env?.[WEBHOOK_URL_ENV];
  return typeof value === "string" ? value.trim() : "";
}

/** FEISHU_WEBHOOK_URL may hold several group webhooks, one per line or comma-separated. */
export function webhookUrlsFromEnv(env) {
  return [...new Set(webhookUrlFromEnv(env).split(/[\s,]+/).map((v) => v.trim()).filter(Boolean))];
}

function webhookSecretFromEnv(env) {
  const value = env?.[WEBHOOK_SECRET_ENV];
  return typeof value === "string" ? value.trim() : "";
}

export function feishuCode(body) {
  if (!body || typeof body !== "object") return undefined;
  if (typeof body.code === "number") return body.code;
  if (typeof body.StatusCode === "number") return body.StatusCode;
  return undefined;
}

export async function postFeishuWebhook(payload, { env = process.env, fetchImpl = globalThis.fetch, now } = {}) {
  const urls = webhookUrlsFromEnv(env);
  if (!urls.length) {
    return { skipped: true, reason: `未配置 ${WEBHOOK_URL_ENV}，跳过飞书通知` };
  }
  if (typeof fetchImpl !== "function") {
    throw new Error("fetch is not available");
  }

  const secret = webhookSecretFromEnv(env);
  // With the Feishu data table configured, every card ends with an 「打开数据表」 button.
  payload = withDashboardButton(payload, dashboardUrl(env));
  const results = [];
  const errors = [];
  for (const [index, url] of urls.entries()) {
    const body = attachSignature(payload, { secret, now });
    const label = urls.length > 1 ? `第 ${index + 1} 个群：` : "";
    let response;
    try {
      response = await fetchImpl(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
    } catch (error) {
      errors.push(redactSecrets(`${label}${error?.message || error}`, env));
      continue;
    }

    const text = await response.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
    const code = feishuCode(parsed);
    if (!response.ok || (code !== undefined && code !== 0)) {
      const detail = parsed?.msg || parsed?.StatusMessage || text.slice(0, 200);
      errors.push(redactSecrets(`${label}飞书通知失败：HTTP ${response.status} code=${code ?? "n/a"} ${detail}`, env));
      continue;
    }
    results.push({ status: response.status, body: parsed });
  }
  // Each posted card is also kept as a row in the table's 动态流水 sheet (best effort, never throws).
  if (results.length) await logCardToTable(payload, { env, fetchImpl });
  if (errors.length) throw new Error(errors.join("；"));
  return { skipped: false, status: results[0]?.status, body: results[0]?.body, sentTo: results.length };
}

/** The preview site's current version (v1.5), used to show what a 「预览站更新」 card looks like. */
export const SAMPLE_PREVIEW_VERSION = {
  sample: true,
  version: "1.5",
  previousVersion: "1.4",
  previousCfNumber: 354,
  kind: "dashboard",
  rollback: true,
  liveAt: "2026-11-30T17:15:00Z",
  versionCreatedAt: "2026-11-28T21:46:00Z",
  cfNumber: 341,
  versionIdShort: "8351b822",
  uploader: "CharlesHarry7",
  repo: "CharlesHarry7/aivd",
  changes: [
    "顶部导航「视频」悬停弹出面板：创建视频、编辑视频、延长视频，右侧是模型列表",
    "面板里先放上重构画面、放大、去背景、补帧入口（标着 Soon）",
    "导航改为 首页 | 图像 | 视频 | AGENT | 画布 | 我的作品",
    "去掉单独的「视频工作室」入口和「动作控制」",
  ],
  siteUrl: "https://aivd-preview.pages.dev",
  versionPreviewUrl: "https://8351b822-dreamutopia-video-preview.seedance-lab.workers.dev",
};

/** Rewrite headlines with the configured model; on any failure keep the original headlines. */
export async function rewriteChanges(ctx, { env, fetchImpl }) {
  const config = llmConfigFromEnv(env);
  if (!config) return { card: {}, status: "未配置大模型，使用原始提交标题" };
  const rewritten = await summarizeChangesWithLlm(ctx.changes, ctx.areas, { env, fetchImpl });
  if (!rewritten) {
    return { card: { summaryFallback: true }, status: `${config.provider} 没有返回，使用原始提交标题` };
  }
  return {
    card: { changes: rewritten, originalChanges: ctx.changes, summaryBy: config.provider },
    status: `${config.provider} 已改写 ${rewritten.length} 条中文说明`,
  };
}

/** Latest commits of the checked-out repository, shaped like a push context (sample cards only). */
export function repoContextFromGitLog(env = process.env, { count = 5, run = execFileSync } = {}) {
  try {
    const out = String(
      run("git", ["log", `-${count}`, "--name-only", "--pretty=format:%x1e%H%x1f%cI%x1f%s"], { encoding: "utf8" }),
    );
    const commits = out
      .split("\x1e")
      .map((block) => block.trim())
      .filter(Boolean)
      .map((block) => {
        const [head, ...files] = block.split("\n");
        const [id, timestamp, subject] = head.split("\x1f");
        return { id, timestamp, subject, files: files.map((f) => f.trim()).filter(Boolean) };
      });
    if (!commits.length) return null;
    const repo = env.GITHUB_REPOSITORY || "";
    const server = env.GITHUB_SERVER_URL || "https://github.com";
    const head = commits[0];
    return {
      repo,
      branch: env.GITHUB_REF_NAME || "main",
      sha: head.id,
      commitUrl: repo ? `${server}/${repo}/commit/${head.id}` : "",
      compareUrl: "",
      pushedAt: head.timestamp,
      pusher: env.GITHUB_ACTOR || repo,
      changes: commits.map((c) => commitHeadline(c.subject)).filter(Boolean),
      commitCount: commits.length,
      fileCount: new Set(commits.flatMap((c) => c.files)).size,
      areas: areasFromFiles(commits.flatMap((c) => c.files)),
    };
  } catch {
    return null;
  }
}

export async function notify(kind, options = {}) {
  const env = options.env || process.env;
  const args = options.args || {};
  const event = options.event;
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const now = options.now;

  if (!webhookUrlFromEnv(env)) {
    return { skipped: true, reason: `未配置 ${WEBHOOK_URL_ENV}，跳过飞书通知` };
  }

  if (kind === "deploy") {
    const ctx = resolveDeployContext({ env, args, event });
    if (ctx.skipped) return ctx;
    let pendingItems = Array.isArray(ctx.pendingItems) ? ctx.pendingItems : null;
    if (!pendingItems) {
      try {
        const data = await fetchWebsiteProgressData({
          fetchImpl,
          token: env.GITHUB_TOKEN,
          includeClosed: false,
        });
        pendingItems = pendingItemsFromGithub(data);
      } catch {
        pendingItems = DEFAULT_PENDING_ITEMS;
      }
    }
    const payload = buildDeployCard({ ...ctx, pendingItems });
    const result = await postFeishuWebhook(payload, { env, fetchImpl, now });
    return { ...result, kind, ctx: { ...ctx, pendingItems } };
  }

  if (kind === "acceptance") {
    const ctx = resolveAcceptanceContext(args);
    if (!ctx.title) throw new Error("acceptance 需要 --title");
    if (!ctx.status) throw new Error("acceptance 需要 --status pass|fail");
    const payload = buildAcceptanceCard(ctx);
    const result = await postFeishuWebhook(payload, { env, fetchImpl, now });
    return { ...result, kind, ctx };
  }

  if (kind === "activity") {
    const ctx = resolveActivityContext({ env, event });
    if (ctx.skipped) return ctx;
    const payload = buildActivityCard(ctx);
    const result = await postFeishuWebhook(payload, { env, fetchImpl, now });
    return { ...result, kind, ctx };
  }

  if (kind === "repo") {
    const githubEvent = readGithubEvent(env, event);
    const ctx = repoContextFromPushEvent(githubEvent || {}, env);
    if (!ctx.commitCount) return { skipped: true, reason: "这次推送没有新提交，跳过通知" };
    const summary = await rewriteChanges(ctx, { env, fetchImpl });
    const payload = buildRepoUpdateCard({ ...ctx, ...summary.card });
    const result = await postFeishuWebhook(payload, { env, fetchImpl, now });
    return { ...result, kind, ctx, llm: summary.status };
  }

  if (kind === "sample") {
    const payload = buildPreviewVersionCard(SAMPLE_PREVIEW_VERSION);
    const result = await postFeishuWebhook(payload, { env, fetchImpl, now });
    // With a model configured, also show what recent commits look like after the Chinese rewrite.
    let llm = "未配置大模型";
    if (llmConfigFromEnv(env)) {
      const ctx = options.gitContext || repoContextFromGitLog(env);
      if (ctx?.changes?.length) {
        const summary = await rewriteChanges(ctx, { env, fetchImpl });
        await postFeishuWebhook(
          buildRepoUpdateCard({ ...ctx, ...summary.card, sample: true, showOriginal: Boolean(summary.card.summaryBy) }),
          { env, fetchImpl, now },
        );
        llm = summary.status;
      } else {
        llm = "没有读到最近的提交，跳过中文样例";
      }
    }
    return { ...result, kind, llm };
  }

  throw new Error(`未知通知类型：${kind}（应为 deploy、repo、sample、acceptance 或 activity）`);
}

export function usage() {
  return `用法:
  node scripts/feishu-notify.mjs deploy [--pr N] [--title 标题] [--sha sha] [--link URL]
  node scripts/feishu-notify.mjs acceptance --title 标题 --status pass|fail [--summary 摘要] [--link URL]
  node scripts/feishu-notify.mjs activity   （在 GitHub Actions 里读取 PR / Issue 事件）
  node scripts/feishu-notify.mjs repo       （在 GitHub Actions 里读取 push 事件，发「仓库更新」卡片）
  node scripts/feishu-notify.mjs sample     （发一张「预览站更新」样例卡片）

凭据只从环境变量读取：${WEBHOOK_URL_ENV}（必填才能发送）、${WEBHOOK_SECRET_ENV}（可选签名）。
未设置 ${WEBHOOK_URL_ENV} 时以成功状态跳过，不发送请求。`;
}

async function main(argv = process.argv.slice(2), runtime = {}) {
  const log = runtime.log || console.log;
  const args = parseArgs(argv);
  if (args.help === true || args.h === true) {
    log(usage());
    return { skipped: true, reason: "help" };
  }
  const kind = String(args._[0] || "").trim();
  if (!kind) {
    log(usage());
    return { skipped: true, reason: "help" };
  }
  const result = await notify(kind, {
    args,
    env: runtime.env || process.env,
    fetchImpl: runtime.fetchImpl,
    event: runtime.event,
    now: runtime.now,
  });
  const notice = (message) => {
    if ((runtime.env || process.env).GITHUB_ACTIONS === "true") log(`::notice title=飞书通知::${message}`);
  };
  if (result.skipped) {
    log(result.reason || "已跳过飞书通知");
    notice(result.reason || "已跳过飞书通知");
    return result;
  }
  notice(`已发送 ${kind}${result.sentTo ? `（${result.sentTo} 个群）` : ""}`);
  if (result.llm) log(`中文说明：${result.llm}`);
  log(kind === "acceptance" ? "飞书验收通知已发送" : kind === "activity" ? "飞书动态通知已发送" : kind === "repo" ? "飞书仓库更新通知已发送" : kind === "sample" ? "飞书样例卡片已发送" : "飞书生产更新通知已发送");
  return result;
}

const executedDirectly =
  Boolean(process.argv[1]) && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (executedDirectly) {
  main().catch((error) => {
    console.error(redactSecrets(error?.message || error, process.env));
    process.exit(1);
  });
}

export { main };
