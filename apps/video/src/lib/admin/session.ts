import { getCloudflareContext } from "@opennextjs/cloudflare";
import { pbkdf2 } from "@noble/hashes/pbkdf2.js";
import { sha256 as sha256Hash } from "@noble/hashes/sha2.js";

export const ADMIN_SESSION_COOKIE = "aivd_admin_session";
export const ADMIN_SESSION_MAX_AGE_SECONDS = 8 * 60 * 60;
const LOGIN_WINDOW_SECONDS = 15 * 60;
const MAX_FAILED_LOGINS = 5;

type AdminDb = CloudflareEnv["ADMIN_DB"];

declare global {
  var __D1_TEST_ADMIN_DB__: AdminDb | undefined;
}

function adminDb(): AdminDb {
  if (process.env.NODE_ENV === "test" && globalThis.__D1_TEST_ADMIN_DB__) {
    return globalThis.__D1_TEST_ADMIN_DB__;
  }
  const binding = getCloudflareContext().env.ADMIN_DB;
  if (!binding) throw new Error("Missing Cloudflare D1 binding 'ADMIN_DB'");
  return binding;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(value: string): Uint8Array {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
}

async function sha256(value: string): Promise<string> {
  return toBase64Url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))));
}

function verifyPassword(password: string, encoded: string): boolean {
  const [algorithm, iterationsText, saltText, digestText] = encoded.split("$");
  const iterations = Number(iterationsText);
  if (algorithm !== "pbkdf2-sha256" || !Number.isInteger(iterations) || iterations < 200_000 || !saltText || !digestText) return false;
  try {
    const expected = fromBase64Url(digestText);
    if (expected.length !== 32) return false;
    const actual = pbkdf2(sha256Hash, new TextEncoder().encode(password), fromBase64Url(saltText), { c: iterations, dkLen: 32 });
    let mismatch = 0;
    for (let index = 0; index < expected.length; index++) mismatch |= actual[index] ^ expected[index];
    return mismatch === 0;
  } catch (error) {
    console.error("Admin password derivation failed", error instanceof Error ? error.name : "unknown");
    return false;
  }
}

export async function verifyAdminCredentials(username: string, password: string): Promise<boolean> {
  const account = await adminDb().prepare("SELECT password_hash, disabled FROM admin_accounts WHERE username = ?")
    .bind(username).first<{ password_hash: string; disabled: number }>();
  return Boolean(account && Number(account.disabled) === 0 && verifyPassword(password, account.password_hash));
}

/**
 * Site accounts that may enter the admin without a separate password: verified email
 * addresses listed in ADMIN_GOOGLE_EMAILS (comma-separated). Empty or unset turns this
 * off and leaves only username + password sign-in.
 */
export function adminSsoEmails(raw: string | undefined = process.env.ADMIN_GOOGLE_EMAILS): string[] {
  return (raw ?? "").split(/[\s,;]+/).map(value => value.trim().toLowerCase()).filter(value => value.includes("@"));
}

/**
 * The admin account behind an allowed site account, created on first use. Its password
 * hash is not a valid hash, so it can never be used with username + password. Returns
 * null when the address is not allowed or the account was disabled.
 */
export async function adminAccountForSiteUser(user: { email?: string | null; emailVerified?: boolean | null } | null): Promise<string | null> {
  const email = user?.email?.trim().toLowerCase();
  if (!email || user?.emailVerified !== true || !adminSsoEmails().includes(email)) return null;
  const username = `site:${email}`;
  const db = adminDb();
  await db.prepare("INSERT OR IGNORE INTO admin_accounts (username, password_hash) VALUES (?, 'sso-only')").bind(username).run();
  const account = await db.prepare("SELECT disabled FROM admin_accounts WHERE username = ?").bind(username).first<{ disabled: number }>();
  return account && Number(account.disabled) === 0 ? username : null;
}

export async function adminLoginAllowed(clientAddress: string): Promise<boolean> {
  const key = await sha256(`admin-login:${clientAddress}`);
  const row = await adminDb().prepare("SELECT attempts, window_start FROM admin_login_attempts WHERE key_hash = ?")
    .bind(key).first<{ attempts: number; window_start: number }>();
  return !row || row.window_start <= Math.floor(Date.now() / 1000) - LOGIN_WINDOW_SECONDS || row.attempts < MAX_FAILED_LOGINS;
}

export async function recordFailedAdminLogin(clientAddress: string): Promise<void> {
  const now = Math.floor(Date.now() / 1000);
  await adminDb().prepare(`
    INSERT INTO admin_login_attempts (key_hash, attempts, window_start) VALUES (?, 1, ?)
    ON CONFLICT(key_hash) DO UPDATE SET
      attempts = CASE WHEN window_start <= ? THEN 1 ELSE attempts + 1 END,
      window_start = CASE WHEN window_start <= ? THEN ? ELSE window_start END
  `).bind(await sha256(`admin-login:${clientAddress}`), now, now - LOGIN_WINDOW_SECONDS, now - LOGIN_WINDOW_SECONDS, now).run();
}

export async function clearFailedAdminLogin(clientAddress: string): Promise<void> {
  await adminDb().prepare("DELETE FROM admin_login_attempts WHERE key_hash = ?").bind(await sha256(`admin-login:${clientAddress}`)).run();
}

export async function createAdminSession(username: string): Promise<string> {
  const token = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  const now = Math.floor(Date.now() / 1000);
  const db = adminDb();
  await db.prepare("INSERT INTO admin_sessions (token_hash, username, created_at, expires_at) VALUES (?, ?, ?, ?)")
    .bind(await sha256(token), username, now, now + ADMIN_SESSION_MAX_AGE_SECONDS).run();
  await db.prepare("INSERT INTO admin_events (username, action, created_at) VALUES (?, 'login', ?)").bind(username, now).run();
  return token;
}

export async function recordAdminEvent(username: string, action: string): Promise<void> {
  await adminDb().prepare("INSERT INTO admin_events (username, action) VALUES (?, ?)").bind(username, action).run();
}

export function readAdminCookie(headers: Headers): string | null {
  const cookie = headers.get("cookie") ?? "";
  for (const part of cookie.split(";")) {
    const [name, ...value] = part.trim().split("=");
    if (name === ADMIN_SESSION_COOKIE) return value.join("=");
  }
  return null;
}

export async function getAdminPrincipal(headers: Headers): Promise<{ username: string } | null> {
  const token = readAdminCookie(headers);
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const row = await adminDb().prepare(`
    SELECT s.username FROM admin_sessions s
    JOIN admin_accounts a ON a.username = s.username
    WHERE s.token_hash = ? AND s.expires_at > ? AND a.disabled = 0
  `).bind(await sha256(token), Math.floor(Date.now() / 1000)).first<{ username: string }>();
  return row ? { username: row.username } : null;
}

export async function canGrantSuperAccount(username: string): Promise<boolean> {
  if (username === "admin001") return true;
  const account = await adminDb().prepare("SELECT can_grant_super_account FROM admin_accounts WHERE username = ? AND disabled = 0")
    .bind(username).first<{ can_grant_super_account: number }>();
  return Number(account?.can_grant_super_account) === 1;
}

export async function revokeAdminSession(headers: Headers): Promise<void> {
  const token = readAdminCookie(headers);
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return;
  const db = adminDb();
  const principal = await getAdminPrincipal(headers);
  await db.prepare("DELETE FROM admin_sessions WHERE token_hash = ?").bind(await sha256(token)).run();
  if (principal) await db.prepare("INSERT INTO admin_events (username, action) VALUES (?, 'logout')").bind(principal.username).run();
}

export function assertAdminOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  return Boolean(origin && origin === new URL(request.url).origin);
}
