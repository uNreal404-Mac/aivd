/**
 * 外链进度: the sites the team submits aivd.ai to, joined with the visitors and sign-ups each
 * one actually sent.
 *
 * The list is the team's working file, not something to publish, so it is not in the repository:
 * the Feishu sync reads it from the repository secret BACKLINKS_CSV (the whole CSV as text; a
 * secret because a public repository prints variables in its run logs; update with
 * `gh secret set BACKLINKS_CSV < backlinks/library.csv`, no merge needed), or from
 * BACKLINKS_URL when that points at a private copy.
 * CSV columns (fixed order, first row is the header):
 *   站名, 域名, 类型, 是否免费, 是否要徽章, 提交状态, 提交日期, 是否已出链接, 落地链接, 来源, 备注
 * parseLibrary() also reads the older hand-kept Markdown library:
 *
 *   node scripts/backlinks.mjs path/to/library.md > backlinks.json
 *
 * Entry: { name, domain, url, type, group, free, badge, status, submitted, live, utmSource, note }
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";


const cells = (line) => line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
const blank = (value) => !value || /^[—\-–]+$/.test(value);
export const slug = (name) => String(name ?? "").toLowerCase().replace(/（.*?）|\(.*?\)/g, "").replace(/[^a-z0-9]/g, "");
export function domainOf(value) {
  const m = String(value ?? "").toLowerCase().match(/(?:https?:\/\/)?(?:www\.)?([a-z0-9-]+(?:\.[a-z0-9-]+)+)/);
  return m ? m[1] : "";
}

/** Status groups the sheet and the dashboard count by. */
export function progressOf(status = "") {
  if (/已收录|已出链接|已上线/.test(status)) return "已收录";
  if (/已提交/.test(status)) return "已提交待审核";
  if (/被拒|失败/.test(status)) return "被拒或失败";
  if (/跳过|不做|排除|失效|不适合|暂不|暂缓/.test(status)) return "不做";
  if (/本人|验证|注册|账号/.test(status)) return "等本人操作";
  return "待提交";
}

/** Reads every table of the library that has a 站点 column; the 提交记录 table overrides status and date. */
export function parseLibrary(markdown) {
  const entries = new Map();
  const log = [];
  let group = "";
  let header = null;
  for (const line of String(markdown).split("\n")) {
    if (/^##\s/.test(line)) {
      group = line.replace(/^##\s*/, "").replace(/[（(].*$/, "").trim();
      header = null;
      continue;
    }
    if (!line.trim().startsWith("|")) {
      header = null;
      continue;
    }
    const row = cells(line);
    if (row.every((c) => /^:?-+:?$/.test(c))) continue;
    if (!header) {
      header = row;
      continue;
    }
    const col = (pattern) => {
      const index = header.findIndex((h) => pattern.test(h));
      return index === -1 ? "" : row[index] ?? "";
    };
    const name = col(/^站点/);
    if (!name || !header.some((h) => /^站点/.test(h))) continue;
    if (header.some((h) => /^结果/.test(h))) {
      log.push({ name, date: col(/^日期/), result: col(/^结果/), utm: col(/来源标记/), next: col(/下一步/) });
      continue;
    }
    if (!header.some((h) => /^状态/.test(h))) continue;
    const url = col(/^网址/);
    const skipGroup = /不适合|已失效|收费|徽章/.test(group);
    entries.set(slug(name), {
      name,
      domain: domainOf(url),
      url: blank(url) ? "" : url,
      type: col(/^类型/),
      group,
      free: col(/^免费/),
      badge: col(/徽章/),
      status: col(/^状态/) || (skipGroup ? "不做" : "待提交"),
      submitted: blank(col(/^提交日期/)) ? null : col(/^提交日期/),
      live: /^是|已出/.test(col(/已出链接/)),
      utmSource: "",
      note: col(/^备注/) || col(/说法|价值/),
    });
  }
  // Oldest first, so the newest record of a site wins.
  for (const record of log.sort((a, b) => a.date.localeCompare(b.date))) {
    const key = [...entries.keys()].find((k) => k === slug(record.name) || (k.length > 3 && slug(record.name).startsWith(k)) || (slug(record.name).length > 3 && k.startsWith(slug(record.name))));
    const entry = key ? entries.get(key) : { name: record.name, domain: "", url: "", type: "", group: "提交记录", free: "", badge: "", status: "", submitted: null, live: false, utmSource: "", note: "" };
    entry.status = record.result;
    if (/已提交/.test(record.result) && /^\d{4}-\d{2}-\d{2}$/.test(record.date)) entry.submitted = record.date;
    const utm = record.utm.match(/utm_source=([a-z0-9_.-]+)/i);
    if (utm) entry.utmSource = utm[1].toLowerCase();
    if (!blank(record.next)) entry.note = `下一步：${record.next}`;
    if (!key) entries.set(slug(record.name), entry);
  }
  // The data branch is public: no email addresses in it.
  const scrub = (text) => String(text ?? "").replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "（邮箱见外链库）");
  return [...entries.values()].map((e) => ({ ...e, status: scrub(e.status), note: scrub(e.note), utmSource: e.utmSource || slug(e.name), progress: progressOf(e.status) }));
}

/** RFC 4180 CSV → rows of cells (quoted cells may hold commas, quotes and line breaks). */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  const input = String(text).replace(/^\uFEFF/, "");
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (quoted) {
      if (ch === '"' && input[i + 1] === '"') { cell += '"'; i += 1; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && input[i + 1] === "\n") i += 1;
      row.push(cell); cell = "";
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim())) rows.push(row);
  return rows;
}

/** The team's CSV (see the header comment) → entries. */
export function parseBacklinkCsv(text) {
  const [header, ...rows] = parseCsv(text);
  if (!header) return [];
  const at = (pattern) => header.findIndex((h) => pattern.test(h.trim()));
  const col = { name: at(/^站名|^站点/), domain: at(/^域名/), type: at(/^类型/), free: at(/免费/), badge: at(/徽章/), status: at(/状态/), submitted: at(/提交日期/), live: at(/已出链接/), link: at(/落地链接/), by: at(/^来源/), note: at(/^备注/) };
  const get = (row, index) => (index === -1 ? "" : String(row[index] ?? "").trim());
  const scrub = (value) => value.replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "（邮箱见外链库）");
  return rows.filter((row) => get(row, col.name)).map((row) => {
    const link = get(row, col.link);
    const status = scrub(get(row, col.status)) || "待提交";
    return {
      name: get(row, col.name),
      domain: domainOf(get(row, col.domain)),
      url: link,
      type: get(row, col.type),
      group: get(row, col.by),
      free: get(row, col.free),
      badge: get(row, col.badge),
      status,
      submitted: /^\d{4}-\d{2}-\d{2}$/.test(get(row, col.submitted)) ? get(row, col.submitted) : null,
      live: /^是/.test(get(row, col.live)),
      utmSource: (link.match(/utm_source=([^&#\s]+)/i)?.[1] ?? slug(get(row, col.name))).toLowerCase(),
      note: scrub(get(row, col.note)),
      progress: progressOf(status),
    };
  });
}

/** The list from BACKLINKS_CSV (or BACKLINKS_URL); [] when neither is set or readable (the caller skips the sheet). */
export async function loadBacklinks(env = process.env, fetchImpl = fetch) {
  const parse = (body) => {
    const text = String(body).replace(/^\uFEFF/, "");
    if (!/^\s*[[{]/.test(text)) return parseBacklinkCsv(text);
    const data = JSON.parse(text);
    return (Array.isArray(data) ? data : data.sites ?? []).filter((e) => e?.name);
  };
  try {
    if (env.BACKLINKS_CSV?.trim()) return parse(env.BACKLINKS_CSV);
    const url = env.BACKLINKS_URL?.trim();
    if (!url) return [];
    const response = await fetchImpl(url);
    return response.ok ? parse(await response.text()) : [];
  } catch {
    return [];
  }
}

/** Did this visitor come from that site: its utm_source, or a referrer on its domain. */
export function cameFrom(entry, visitor) {
  const source = String(visitor.source ?? "").toLowerCase().replace(/^www\./, "");
  if (!source || source === "直接访问") return false;
  if (entry.utmSource && source === entry.utmSource) return true;
  return Boolean(entry.domain) && entry.domain !== "github.com" && (source === entry.domain || source.endsWith(`.${entry.domain}`));
}

/** Each site with the visitors and sign-ups it sent (visitors from collectVisitors). */
export function backlinkProgress(entries, visitors = []) {
  return entries.map((entry) => {
    const sent = visitors.filter((v) => cameFrom(entry, v));
    return { ...entry, progress: entry.progress || progressOf(entry.status), visitors: sent.length, signups: sent.filter((v) => v.userId).length, generated: sent.filter((v) => v.generations > 0).length };
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const file = process.argv[2];
  if (!file) {
    console.error("用法：node scripts/backlinks.mjs <library.md> > backlinks/backlinks.json");
    process.exit(1);
  }
  const sites = parseLibrary(fs.readFileSync(file, "utf8"));
  process.stdout.write(`${JSON.stringify({ updated: new Date().toISOString().slice(0, 10), sites }, null, 2)}\n`);
}
