#!/usr/bin/env node
/**
 * Posts a hand-written announcement card to the Feishu group(s) in FEISHU_WEBHOOK_URL.
 * Used for one-off summaries (for example a bug list) that no automatic report covers.
 *
 *   node scripts/feishu-announce.mjs .github/feishu-announce/2026-12-03-launch-bugs.json
 *   node scripts/feishu-announce.mjs --dry-run <file>     # print the card, send nothing
 *
 * File format: { "title": "...", "template": "orange", "sections": ["lark_md", ...], "note": "..." }
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { postFeishuWebhook, redactSecrets } from "./feishu-notify.mjs";

export function buildAnnouncementCard(doc) {
  const title = String(doc?.title || "").trim();
  const sections = (Array.isArray(doc?.sections) ? doc.sections : []).map((s) => String(s || "").trim()).filter(Boolean);
  if (!title) throw new Error("announcement needs a title");
  if (!sections.length) throw new Error("announcement needs at least one section");
  const elements = [];
  sections.forEach((content, index) => {
    if (index) elements.push({ tag: "hr" });
    elements.push({ tag: "div", text: { tag: "lark_md", content } });
  });
  if (doc.note) elements.push({ tag: "note", elements: [{ tag: "plain_text", content: String(doc.note) }] });
  return {
    msg_type: "interactive",
    card: {
      config: { wide_screen_mode: true },
      header: { template: doc.template || "blue", title: { tag: "plain_text", content: title } },
      elements,
    },
  };
}

async function main(argv = process.argv.slice(2)) {
  const dryRun = argv.includes("--dry-run");
  const files = argv.filter((arg) => !arg.startsWith("--"));
  if (!files.length) {
    console.log("没有要发的公告文件，跳过。");
    return;
  }
  for (const file of files) {
    const card = buildAnnouncementCard(JSON.parse(fs.readFileSync(file, "utf8")));
    if (dryRun) {
      console.log(JSON.stringify(card, null, 2));
      continue;
    }
    const result = await postFeishuWebhook(card);
    console.log(result.skipped ? result.reason : `已发送 ${path.basename(file)} 到 ${result.sentTo} 个群`);
  }
}

if (Boolean(process.argv[1]) && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(redactSecrets(error?.message || error, process.env));
    process.exit(1);
  });
}
