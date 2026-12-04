/**
 * Group announcements, posted by the Worker's 10-minute cron as Feishu cards. Two sources:
 *   - JSON files in `announce.dir` on the `announce.branch` branch, listed in its index.json
 *     ({ "title", "template"?, "sections": [markdown, ...] } or { "title", "body" })
 *   - open GitHub issues carrying the announce label
 *
 * Writing an announcement needs only "create an issue with the label", so it works from
 * anywhere without the group webhook address and without GitHub Actions.
 * Only issues opened by `announce.authors` are posted (labels on a public repo can only
 * be set by people with triage access, the author list is a second check).
 */
import { botConfig, resolveAllowedChatIds } from "./config.mjs";
import { getTenantAccessToken, replyUuid, sendCardToChat } from "./feishu-api.mjs";

const SENT_PREFIX = "announce:sent:";
const MAX_SECTION_CHARS = 3500;

function githubHeaders(token, config) {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": config.github.userAgent,
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (typeof token === "string" && token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export function resolveAnnounceChatIds({ config = botConfig, env = {} } = {}) {
  const fromEnv = String(env?.ANNOUNCE_CHAT_IDS ?? "")
    .split(/[,;\s]+/u)
    .map((id) => id.trim())
    .filter(Boolean);
  return fromEnv.length ? [...new Set(fromEnv)] : resolveAllowedChatIds({ config, env });
}

/** GitHub markdown -> Feishu lark_md: headings become bold lines, bullets become dots. */
export function toLarkMarkdown(text) {
  return String(text ?? "")
    .replace(/\r\n/g, "\n")
    .replace(/<!--[\s\S]*?-->/g, "")
    .split("\n")
    .map((line) => {
      const heading = line.match(/^#{1,6}\s+(.*)$/);
      if (heading) return `**${heading[1].replace(/\*\*/g, "").trim()}**`;
      return line.replace(/^(\s*)[-*]\s+/, "$1· ");
    })
    .join("\n")
    .trim();
}

/** Card colour from the issue's other labels or a leading emoji in the title. */
export function cardTemplate(issue) {
  const title = String(issue?.title ?? "");
  if (/^(🔴|❗|⚠️|🐞)/u.test(title) || /bug|问题|报错/i.test(title)) return "orange";
  if (/^(✅|🚀)/u.test(title) || /上线|版本|发布/.test(title)) return "green";
  return "blue";
}

export function buildAnnouncementCard(issue, config = botConfig) {
  const title = String(issue?.title ?? "").trim() || "项目通知";
  const sections = toLarkMarkdown(issue?.body)
    .split(/\n\s*(?:---+|\*\*\*+)\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => (part.length > MAX_SECTION_CHARS ? `${part.slice(0, MAX_SECTION_CHARS)}…` : part));
  const elements = [];
  (sections.length ? sections : ["（无正文）"]).forEach((content, index) => {
    if (index) elements.push({ tag: "hr" });
    elements.push({ tag: "div", text: { tag: "lark_md", content } });
  });
  elements.push({ tag: "note", elements: [{ tag: "plain_text", content: config.announce.footer }] });
  return {
    config: { wide_screen_mode: true },
    header: { template: issue?.template || cardTemplate(issue), title: { tag: "plain_text", content: title.slice(0, 120) } },
    elements,
  };
}

export async function listAnnouncementIssues({ token, fetchImpl = fetch, config = botConfig } = {}) {
  const { owner, repo, label } = config.announce;
  const url = `${config.github.apiBase}/repos/${owner}/${repo}/issues?state=open&labels=${encodeURIComponent(label)}&sort=created&direction=desc&per_page=30`;
  const response = await githubGet(url, { token, fetchImpl, config });
  if (!response.ok) throw new Error(`issue list HTTP ${response.status}`);
  const issues = await response.json();
  const authors = config.announce.authors.map((name) => name.toLowerCase());
  // Newest 30 are fetched (so already-posted issues that could not be closed never hide new
  // ones), then handled oldest first.
  return (Array.isArray(issues) ? issues : [])
    .filter((issue) => !issue.pull_request && Number.isFinite(issue.number) && authors.includes(String(issue.user?.login ?? "").toLowerCase()))
    .sort((a, b) => a.number - b.number);
}

async function closeIssue({ token, issue, fetchImpl, config }) {
  if (typeof token !== "string" || !token) return false;
  const { owner, repo } = config.announce;
  const response = await fetchImpl(`${config.github.apiBase}/repos/${owner}/${repo}/issues/${issue.number}`, {
    method: "PATCH",
    headers: { ...githubHeaders(token, config), "content-type": "application/json" },
    body: JSON.stringify({ state: "closed", state_reason: "completed" }),
  });
  return response.ok;
}

async function githubGet(url, { token, fetchImpl, config }) {
  let response = await fetchImpl(url, { headers: githubHeaders(token, config) });
  // The repo is public: an expired or revoked token must not stop announcements.
  if (response.status === 401 && token) response = await fetchImpl(url, { headers: githubHeaders("", config) });
  return response;
}

function rawUrl(name, config) {
  const { owner, repo, branch, dir, rawBase } = config.announce;
  return `${rawBase}/${owner}/${repo}/${encodeURIComponent(branch)}/${dir}/${encodeURIComponent(name)}`;
}

/** Announcement file names from the branch's index.json, in the listed order. */
export async function listAnnouncementFiles({ fetchImpl = fetch, config = botConfig } = {}) {
  const { branch, dir, rawBase } = config.announce;
  if (!branch || !dir || !rawBase) return [];
  const response = await fetchImpl(rawUrl("index.json", config), { headers: { "User-Agent": config.github.userAgent } });
  if (response.status === 404) return [];
  if (!response.ok) throw new Error(`announce index HTTP ${response.status}`);
  const index = await response.json();
  return (Array.isArray(index?.files) ? index.files : [])
    .map((name) => String(name))
    .filter((name) => /^[\w.-]+\.json$/.test(name) && name !== "index.json")
    .map((name) => ({ name }));
}

export async function readAnnouncementFile(name, { fetchImpl = fetch, config = botConfig } = {}) {
  const response = await fetchImpl(rawUrl(name, config), { headers: { "User-Agent": config.github.userAgent } });
  if (!response.ok) throw new Error(`announce file HTTP ${response.status}`);
  const doc = await response.json();
  const body = Array.isArray(doc.sections) ? doc.sections.join("\n\n---\n\n") : String(doc.body ?? "");
  return { title: doc.title, body, template: doc.template };
}

/** Posts every not-yet-sent announcement (files first, then issues). Returns what happened, never throws for one bad issue. */
export async function postPendingAnnouncements({ kv, env = {}, fetchImpl = fetch, now = Date.now, config = botConfig } = {}) {
  const chatIds = resolveAnnounceChatIds({ config, env });
  if (!chatIds.length) return { skipped: "no announce chat configured", sent: [], failed: [] };
  const sent = [];
  const failed = [];
  // Short reasons (HTTP status numbers only), so the cron log shows why something did not go out.
  const errors = [];
  let feishuToken;
  const post = async (id, key, load, after) => {
    if (await kv.get(key)) return;
    try {
      const item = await load();
      feishuToken ??= await getTenantAccessToken({ kv, appId: env.FEISHU_APP_ID, appSecret: env.FEISHU_APP_SECRET, fetchImpl, now });
      const card = buildAnnouncementCard(item, config);
      for (const chatId of chatIds) {
        // The uuid makes Feishu drop a repeat of the same announcement to the same chat within an hour.
        await sendCardToChat({ token: feishuToken, chatId, card, fetchImpl, uuid: await replyUuid(`announce:${id}:${chatId}`) });
      }
      await kv.put(key, String(now()));
      sent.push(id);
      if (after) await after(item).catch(() => false);
    } catch (error) {
      failed.push(id);
      errors.push(`${id}: ${String(error?.message ?? error).slice(0, 80)}`);
    }
  };

  const source = { token: env.GITHUB_TOKEN, fetchImpl, config };
  try {
    for (const file of await listAnnouncementFiles(source)) {
      await post(file.name, `${SENT_PREFIX}file:${file.name}`, () => readAnnouncementFile(file.name, source));
    }
  } catch (error) {
    errors.push(String(error?.message ?? error).slice(0, 80));
  }
  try {
    for (const issue of await listAnnouncementIssues(source)) {
      // Closing is tidy-up only: the KV mark already stops a second send.
      await post(issue.number, `${SENT_PREFIX}${issue.number}`, async () => issue, () => closeIssue({ token: env.GITHUB_TOKEN, issue, fetchImpl, config }));
    }
  } catch (error) {
    errors.push(String(error?.message ?? error).slice(0, 80));
  }
  return { sent, failed, errors };
}
