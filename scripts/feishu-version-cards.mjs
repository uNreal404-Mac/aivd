/**
 * Feishu cards for repository updates and preview-site (Cloudflare) deployments.
 *
 * Who is shown: GitHub usernames or repository names only. Never real names or emails.
 * What changed: summarized from commit subjects and changed paths; an optional
 * OpenAI-compatible LLM (LLM_BASE_URL / LLM_MODEL / LLM_API_KEY) can rewrite it in Chinese.
 */

export const TIME_ZONE = "Asia/Shanghai";
export const MAX_CHANGE_LINES = 6;

const AREA_RULES = [
  [/canvas/i, "画布"],
  [/(top-nav|navbar|\bnav\b|header|menu|footer)/i, "导航菜单"],
  [/(landing|\bhome\b|hero|section\/)/i, "首页"],
  [/agent/i, "Agent"],
  [/(auth|account|credit|billing|pricing|stripe|creem|payment|subscription)/i, "账号与积分"],
  [/(video|seedance|kling|veo|motion)/i, "视频"],
  [/image/i, "图像"],
  [/(^|\/)app\/api\//i, "后台接口"],
  [/(^migrations\/|schema\.sql$|\.sql$)/i, "数据库"],
  [/(^|\/)public\//i, "图片素材"],
  [/(i18n|locale|messages\/)/i, "文案"],
  [/(^\.github\/|^scripts\/|^workers\/)/i, "自动化与通知"],
];

export function areaFromPath(file) {
  const value = String(file || "").replace(/^\.\//, "").replace(/^apps\/video\//, "");
  if (!value) return "";
  for (const [re, area] of AREA_RULES) {
    if (re.test(value)) return area;
  }
  return "其它";
}

export function areasFromFiles(files) {
  const counts = new Map();
  for (const file of files || []) {
    const area = areaFromPath(file);
    if (!area) continue;
    counts.set(area, (counts.get(area) || 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => (a[0] === "其它") - (b[0] === "其它") || b[1] - a[1])
    .map(([area]) => area);
}

/** Readable one-line headline for a commit message; null for merge noise. */
export function commitHeadline(message) {
  const lines = String(message || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !/^(co-authored-by|signed-off-by|claude-session):/i.test(line));
  if (!lines.length) return null;
  const first = lines[0];
  if (/^Merge pull request #\d+ from /i.test(first)) {
    return lines[1] || null;
  }
  if (/^Merge (remote-tracking )?branch /i.test(first)) return null;
  return first.replace(/\s*\(#\d+\)\s*$/, "");
}

export function headlinesFromCommits(commits) {
  const seen = new Set();
  const out = [];
  for (const commit of commits || []) {
    const headline = commitHeadline(commit?.message ?? commit);
    if (!headline || seen.has(headline)) continue;
    seen.add(headline);
    out.push(headline);
  }
  return out;
}

export function formatBeijingTime(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: TIME_ZONE,
      month: "numeric",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
  return `${parts.month}月${parts.day}日 ${parts.hour}:${parts.minute}`;
}

function changeLines(changes) {
  const list = (changes || []).filter(Boolean);
  if (!list.length) return [];
  const shown = list.slice(0, MAX_CHANGE_LINES).map((line) => `• ${line}`);
  if (list.length > MAX_CHANGE_LINES) shown.push(`• …另外还有 ${list.length - MAX_CHANGE_LINES} 项`);
  return shown;
}

function field(label, value) {
  return { is_short: true, text: { tag: "lark_md", content: `**${label}**\n${value || "—"}` } };
}

function md(content) {
  return { tag: "div", text: { tag: "lark_md", content } };
}

function button(text, url, type = "default") {
  return { tag: "button", text: { tag: "plain_text", content: text }, type, url };
}

function link(label, url) {
  return url ? `[${label}](${url})` : label;
}

function scopeLine({ commitCount, fileCount, areas }) {
  const parts = [];
  if (commitCount) parts.push(`${commitCount} 个提交`);
  if (fileCount) parts.push(`改了 ${fileCount} 个文件`);
  let line = parts.join("，");
  if (areas?.length) line += `${line ? "，" : ""}涉及：${areas.slice(0, 5).join("、")}`;
  return line;
}

export const SOURCE_LABELS = {
  git: "Git 构建",
  local: "本机上传",
  dashboard: "Cloudflare 后台切换",
};

/**
 * Preview-site deployment card.
 * info: { version, previousVersion, previousCfNumber, kind, rollback, liveAt, cfNumber, versionIdShort,
 *         uploader, repo, commitSha, commitUrl, compareUrl, changes[], commitCount, fileCount, areas[],
 *         uploadMessage, versionCreatedAt, siteUrl, versionPreviewUrl, sample }
 */
export function buildPreviewVersionCard(info) {
  const version = `v${info.version}`;
  const title = `${info.rollback ? "预览站切换版本" : "预览站更新"} · ${version}${info.sample ? "（样例）" : ""}`;
  const cf = info.cfNumber ? `#${info.cfNumber}${info.versionIdShort ? ` · ${info.versionIdShort}` : ""}` : "—";
  const code = info.commitSha
    ? link(`${info.repo}@${String(info.commitSha).slice(0, 7)}`, info.commitUrl)
    : "无 Git 提交";

  const elements = [
    {
      tag: "div",
      fields: [
        field("版本", version),
        field("上线时间", formatBeijingTime(info.liveAt)),
        field("来源", SOURCE_LABELS[info.kind] || info.kind),
        field("提交人", info.uploader),
        field("Cloudflare 编号", cf),
        field("代码", code),
      ],
    },
    { tag: "hr" },
  ];

  const lines = changeLines(info.changes);
  if (info.rollback) {
    const uploaded = info.versionCreatedAt ? `（${formatBeijingTime(info.versionCreatedAt)} 上传）` : "";
    elements.push(md(`**切到了已有版本**\n线上换成了之前上传过的 ${cf}${uploaded}，不是新构建的代码。`));
  }
  if (lines.length) {
    elements.push(md(`**这次更新了什么**\n${lines.join("\n")}`));
  } else if (info.kind !== "git" && !info.rollback) {
    const note = info.uploadMessage ? `上传说明：${info.uploadMessage}\n` : "";
    elements.push(md(`**这次更新了什么**\n${note}这一版不是从 Git 提交构建的，列不出具体改动，可以点「只看这一版」打开它。`));
  }

  const compare = [];
  if (info.previousVersion) {
    compare.push(`v${info.previousVersion}${info.previousCfNumber ? `（#${info.previousCfNumber}）` : ""} → ${version}（${cf}）`);
  }
  const scope = scopeLine(info);
  if (scope) compare.push(scope);
  if (compare.length) elements.push(md(`**和上一版比**\n${compare.join("\n")}`));

  const actions = [];
  if (info.siteUrl) actions.push(button("打开预览站", info.siteUrl, "primary"));
  if (info.versionPreviewUrl) actions.push(button("只看这一版", info.versionPreviewUrl));
  if (info.compareUrl) actions.push(button("查看代码改动", info.compareUrl));
  if (actions.length) elements.push({ tag: "action", actions });

  elements.push({
    tag: "note",
    elements: [{ tag: "plain_text", content: [summaryNote(info), "版本号按 Cloudflare 每次上线登记 · 时间为北京时间"].filter(Boolean).join(" · ") }],
  });

  return {
    msg_type: "interactive",
    card: {
      config: { wide_screen_mode: true },
      header: { template: info.rollback ? "orange" : "green", title: { tag: "plain_text", content: title } },
      elements,
    },
  };
}

function summaryNote(info) {
  if (info.summaryBy) return `更新说明由 ${info.summaryBy} 整理`;
  if (info.summaryFallback) return "大模型这次没有返回，显示原始提交标题";
  return "";
}

/**
 * Repository push card.
 * info: { repo, branch, sha, commitUrl, compareUrl, pushedAt, pusher, changes[], commitCount, fileCount, areas[] }
 */
export function buildRepoUpdateCard(info) {
  const elements = [
    {
      tag: "div",
      fields: [
        field("提交", link(String(info.sha || "").slice(0, 7), info.commitUrl)),
        field("时间", formatBeijingTime(info.pushedAt)),
        field("提交人", info.pusher),
        field("分支", info.branch),
      ],
    },
    { tag: "hr" },
  ];
  const lines = changeLines(info.changes);
  if (lines.length) elements.push(md(`**这次更新了什么**\n${lines.join("\n")}`));
  if (info.showOriginal && info.originalChanges?.length) {
    const original = info.originalChanges.slice(0, 8).map((line) => `· ${line}`);
    elements.push(md(`<font color='grey'>原始提交标题：\n${original.join("\n")}</font>`));
  }
  const scope = scopeLine(info);
  if (scope) elements.push(md(scope));
  if (info.compareUrl) elements.push({ tag: "action", actions: [button("查看代码改动", info.compareUrl, "primary")] });
  elements.push({
    tag: "note",
    elements: [{ tag: "plain_text", content: [summaryNote(info), "仓库更新不会自动上线预览站；预览站每次上线会另发「预览站更新」卡片 · 北京时间"].filter(Boolean).join(" · ") }],
  });
  return {
    msg_type: "interactive",
    card: {
      config: { wide_screen_mode: true },
      header: { template: "blue", title: { tag: "plain_text", content: `仓库更新 · ${info.repo}${info.sample ? "（样例）" : ""}` } },
      elements,
    },
  };
}

/** Repository push context from a GitHub `push` event. */
export function repoContextFromPushEvent(event, env = {}) {
  const commits = Array.isArray(event?.commits) ? event.commits : [];
  const files = new Set();
  for (const commit of commits) {
    for (const key of ["added", "modified", "removed"]) {
      for (const file of commit?.[key] || []) files.add(file);
    }
  }
  const repo = event?.repository?.full_name || env.GITHUB_REPOSITORY || "";
  const sha = event?.after || event?.head_commit?.id || env.GITHUB_SHA || "";
  const server = env.GITHUB_SERVER_URL || "https://github.com";
  return {
    repo,
    branch: String(event?.ref || "").replace(/^refs\/heads\//, "") || "main",
    sha,
    commitUrl: event?.head_commit?.url || (repo && sha ? `${server}/${repo}/commit/${sha}` : ""),
    compareUrl: event?.compare || "",
    pushedAt: event?.head_commit?.timestamp || new Date().toISOString(),
    pusher: event?.sender?.login || event?.pusher?.name || repo,
    changes: headlinesFromCommits(commits),
    commitCount: commits.length,
    fileCount: files.size,
    areas: areasFromFiles([...files]),
  };
}

export function chatCompletionsUrl(baseUrl) {
  const base = String(baseUrl || "").trim().replace(/\/+$/u, "");
  if (!base) return "";
  return /\/chat\/completions$/i.test(base) ? base : `${base}/chat/completions`;
}

export const DEEPSEEK_BASE_URL = "https://api.deepseek.com";
export const DEEPSEEK_DEFAULT_MODEL = "deepseek-chat";

/**
 * Which OpenAI-compatible model rewrites the change list. DEEPSEEK_API_KEY alone is enough
 * (base URL and model default to DeepSeek); otherwise LLM_BASE_URL / LLM_MODEL / LLM_API_KEY.
 * Returns null when nothing is configured.
 */
export function llmConfigFromEnv(env = process.env) {
  const deepseekKey = String(env?.DEEPSEEK_API_KEY || "").trim();
  if (deepseekKey) {
    return {
      provider: "DeepSeek",
      baseUrl: String(env?.DEEPSEEK_BASE_URL || "").trim() || DEEPSEEK_BASE_URL,
      model: String(env?.DEEPSEEK_MODEL || "").trim() || DEEPSEEK_DEFAULT_MODEL,
      apiKey: deepseekKey,
    };
  }
  const baseUrl = String(env?.LLM_BASE_URL || "").trim();
  const model = String(env?.LLM_MODEL || "").trim();
  const apiKey = String(env?.LLM_API_KEY || "").trim();
  if (!baseUrl || !model || !apiKey) return null;
  return { provider: /deepseek/i.test(baseUrl) ? "DeepSeek" : "大模型", baseUrl, model, apiKey };
}

/** Only the headline text goes to the model: strip emails, long hashes and URLs first. */
export function scrubForLlm(line) {
  return String(line || "")
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/\b[0-9a-f]{12,40}\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Optional: rewrite commit headlines into short Chinese lines. Returns null when no LLM is
 * configured or the call fails, so callers keep the deterministic headlines.
 */
export async function summarizeChangesWithLlm(changes, areas, { env = process.env, fetchImpl = globalThis.fetch, timeoutMs = 20000 } = {}) {
  const config = llmConfigFromEnv(env);
  const cleaned = (changes || []).map(scrubForLlm).filter(Boolean);
  if (!config || !cleaned.length || typeof fetchImpl !== "function") return null;
  const { baseUrl, model, apiKey } = config;
  const prompt = [
    "下面是一个 AI 视频网站这次更新的 Git 提交标题和涉及的页面。",
    "请用简体中文写 1 到 5 条给团队看的更新说明，每条一句话、不超过 30 个字，说用户能看到的变化，",
    "不要出现人名、邮箱、提交编号或分支名。每行一条，不要编号和多余的话。",
    `涉及：${(areas || []).join("、") || "未知"}`,
    "提交标题：",
    ...cleaned.slice(0, 30).map((line) => `- ${line}`),
  ].join("\n");
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const response = await fetchImpl(chatCompletionsUrl(baseUrl), {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, messages: [{ role: "user", content: prompt }], temperature: 0.2 }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!response.ok) return null;
    const data = await response.json();
    const text = String(data?.choices?.[0]?.message?.content || "");
    const lines = text
      .split(/\r?\n/)
      .map((line) => line.replace(/^[\s\-•*\d.、)）]+/, "").trim())
      .filter(Boolean)
      .slice(0, 5);
    return lines.length ? lines : null;
  } catch {
    return null;
  }
}

/**
 * One card for versions that went live while notices were stopped.
 * info: { fromVersion, toVersion, items: [{ version, cfNumber, createdOn, uploader, previewUrl }], siteUrl }
 */
export function buildCatchUpCard(info) {
  const items = info.items || [];
  const lines = items.map(
    (item) =>
      `· **v${item.version}** · Cloudflare #${item.cfNumber} · ${formatBeijingTime(item.createdOn)} · ${item.uploader}` +
      (item.previewUrl ? ` · ${link("预览", item.previewUrl)}` : ""),
  );
  const range = items.length > 1 ? `v${info.fromVersion}–v${info.toVersion}` : `v${info.fromVersion}`;
  const fix = info.correction;
  const elements = [
    md(
      fix
        ? `版本号已和版本记录对齐：Cloudflare #372 是 v1.23，之后每个 Cloudflare 版本加 1。` +
            `之前群里的 **${fix.count > 1 ? `v${fix.wrongFrom}–v${fix.wrongTo}` : `v${fix.wrongTo}`}** 编号有误，` +
            `实际是 **${fix.count > 1 ? `v${fix.rightFrom}–v${fix.rightTo}` : `v${fix.rightTo}`}**。下面按 Cloudflare 记录把 ${items.length} 个版本一次列全。`
        : `通知停了一段时间，这期间预览站上线了 **${items.length}** 个版本，按 Cloudflare 记录一次补上。最后一个 v${info.toVersion} 是现在线上的版本。`,
    ),
    { tag: "hr" },
    md(lines.join("\n")),
  ];
  if (info.siteUrl) elements.push({ tag: "action", actions: [button("打开预览站", info.siteUrl, "primary")] });
  elements.push({
    tag: "note",
    elements: [{ tag: "plain_text", content: "补发卡片 · 本机上传没有 Git 提交，改动内容看不到 · 时间为北京时间" }],
  });
  return {
    msg_type: "interactive",
    card: {
      config: { wide_screen_mode: true },
      header: {
        template: "turquoise",
        title: { tag: "plain_text", content: `${fix ? "预览站补发与更正" : "预览站补发"} · ${range}` },
      },
      elements,
    },
  };
}
