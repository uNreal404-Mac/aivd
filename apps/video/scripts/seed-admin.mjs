import { pbkdf2Sync, randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";

const args = process.argv.slice(2);
const prod = args.includes("--prod");
const username = args.find((arg) => !arg.startsWith("--"));
if (!username || !/^[a-z0-9_-]{3,80}$/i.test(username)) {
  throw new Error("Usage: pnpm node scripts/seed-admin.mjs <username> [--prod] (password on stdin)");
}
const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);
const password = Buffer.concat(chunks).toString("utf8").replace(/\r?\n$/, "");
if (password.length < 8) throw new Error("Admin password must have at least 8 characters");
const iterations = 250_000;
const salt = randomBytes(24);
const digest = pbkdf2Sync(password, salt, iterations, 32, "sha256");
const passwordHash = `pbkdf2-sha256$${iterations}$${salt.toString("base64url")}$${digest.toString("base64url")}`;
const sql = `INSERT INTO admin_accounts (username, password_hash) VALUES ('${username}', '${passwordHash}') ON CONFLICT(username) DO UPDATE SET password_hash = excluded.password_hash, disabled = 0, updated_at = unixepoch(); DELETE FROM admin_sessions WHERE username = '${username}';`;
const result = spawnSync("pnpm", ["exec", "wrangler", "d1", "execute", ...(prod ? ["aivd-admin-prod", "--config", "wrangler.prod.jsonc"] : ["aivd-admin-preview"]), "--remote", "--command", sql], { stdio: "inherit", env: process.env });
if (result.status !== 0) process.exit(result.status || 1);
console.log(`Administrator ${username} initialized; existing sessions revoked.`);
