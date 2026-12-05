/**
 * Run state (spend ledger, ramp counts, published fingerprints, IndexNow queue).
 * Kept in the home folder so every checkout shares the same daily caps.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const stateDir = () => process.env.BLOG_STATE_DIR || path.join(os.homedir(), ".aivd-blog");
export const statePath = (name) => path.join(stateDir(), name);

export function readJson(file, fallback) {
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : fallback;
}

export function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}
