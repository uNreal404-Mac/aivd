/**
 * Reporting and recovery for errors that happen in the visitor's browser.
 *
 * Two failures used to be invisible in the Worker's logs:
 * - a page that fell into the "something went wrong" card, and
 * - a script or stylesheet under /_next/static that did not load (flaky
 *   network or proxy, or a file from a build that a newer deploy replaced).
 *   The second one never reaches an error boundary: the page stays on its
 *   loading skeleton, or renders with buttons that do nothing.
 *
 * Both are now posted to /api/client-error, which writes one log line.
 */

export const CLIENT_ERROR_ENDPOINT = "/api/client-error";

export type ClientErrorReport = {
  /** boundary: an error card was shown. asset: a build file failed to load. */
  kind: "boundary" | "asset";
  /** Which boundary or which recovery step, e.g. "route", "global", "reload". */
  where: string;
  message?: string;
  name?: string;
  digest?: string;
  stack?: string;
  /** The file that failed to load, for kind "asset". */
  asset?: string;
  path?: string;
};

const LIMITS: Record<keyof ClientErrorReport, number> = {
  kind: 16,
  where: 32,
  message: 500,
  name: 80,
  digest: 80,
  stack: 1500,
  asset: 300,
  path: 300,
};

/** Keeps only known string fields, cut to a safe length. Returns null if unusable. */
export function sanitizeClientError(input: unknown): ClientErrorReport | null {
  if (!input || typeof input !== "object") return null;
  const source = input as Record<string, unknown>;
  if (source.kind !== "boundary" && source.kind !== "asset") return null;
  const report: Record<string, string> = {};
  for (const key of Object.keys(LIMITS) as (keyof ClientErrorReport)[]) {
    const value = source[key];
    if (typeof value === "string" && value) report[key] = value.slice(0, LIMITS[key]);
  }
  if (!report.where) report.where = "unknown";
  return report as unknown as ClientErrorReport;
}

/** True when the error is a build file that failed to load, not a bug in the page. */
export function isAssetLoadError(error: { name?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  const text = `${error.name ?? ""} ${error.message ?? ""}`;
  return /ChunkLoadError|Loading (?:CSS )?chunk|Failed to load chunk|Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed/i.test(
    text,
  );
}

/** Sends the report without ever throwing; survives the page being reloaded. */
export function reportClientError(report: ClientErrorReport): void {
  try {
    const body = JSON.stringify({ ...report, path: report.path ?? `${window.location.pathname}${window.location.search}` });
    if (navigator.sendBeacon?.(CLIENT_ERROR_ENDPOINT, new Blob([body], { type: "application/json" }))) return;
    void fetch(CLIENT_ERROR_ENDPOINT, { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true }).catch(() => {});
  } catch {
    // Reporting must never break the page further.
  }
}

const RELOAD_KEY = "aivd:asset-reload";
/** One automatic reload per tab in this window; after that the visitor decides. */
export const RELOAD_WINDOW_MS = 60_000;

/**
 * Reloads the page once to fetch the build files again. Returns false when a
 * reload already happened recently, so a file that is really gone cannot put
 * the tab into a reload loop.
 */
export function reloadOnceForAssets(now: number = Date.now()): boolean {
  try {
    const last = Number(window.sessionStorage.getItem(RELOAD_KEY) ?? 0);
    if (last && now - last < RELOAD_WINDOW_MS) return false;
    window.sessionStorage.setItem(RELOAD_KEY, String(now));
  } catch {
    // No session storage (private mode, blocked): do not risk a loop.
    return false;
  }
  window.location.reload();
  return true;
}

/**
 * Runs in <head> before any build file. When a script or stylesheet under
 * /_next/static fails to load it reports it, reloads once, and if the reload
 * did not help shows a bar asking the visitor to refresh. It only reloads by
 * itself while the page is still opening (first 20 seconds, nothing typed), so
 * it can never throw away a prompt someone is writing. Kept as a plain
 * string with no imports because it must work when the bundles do not.
 */
export const ASSET_RECOVERY_SCRIPT = `(function(){try{
var K=${JSON.stringify(RELOAD_KEY)},W=${RELOAD_WINDOW_MS},E=${JSON.stringify(CLIENT_ERROR_ENDPOINT)},done=false,typed=false;
window.addEventListener("keydown",function(){typed=true},true);
function send(where,asset){try{var b=JSON.stringify({kind:"asset",where:where,asset:asset,path:location.pathname+location.search});
if(!(navigator.sendBeacon&&navigator.sendBeacon(E,new Blob([b],{type:"application/json"}))))fetch(E,{method:"POST",body:b,headers:{"content-type":"application/json"},keepalive:true}).catch(function(){})}catch(e){}}
function bar(){if(document.getElementById("aivd-asset-bar"))return;var zh=/^zh/i.test(document.documentElement.lang||"");
var d=document.createElement("div");d.id="aivd-asset-bar";d.setAttribute("role","alert");
d.style.cssText="position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:2147483647;display:flex;gap:12px;align-items:center;max-width:calc(100vw - 32px);padding:10px 14px;border-radius:12px;background:#16181d;color:#fff;border:1px solid rgba(255,255,255,.16);font:14px/1.4 system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.5)";
var s=document.createElement("span");s.textContent=zh?"网络不稳定，页面有文件没加载出来。":"Part of this page did not load.";
var a=document.createElement("button");a.type="button";a.textContent=zh?"刷新页面":"Reload";
a.style.cssText="padding:6px 12px;border-radius:8px;border:0;background:#fff;color:#000;font:inherit;font-weight:600;cursor:pointer;white-space:nowrap";
a.onclick=function(){try{sessionStorage.removeItem(K)}catch(e){}location.reload()};d.appendChild(s);d.appendChild(a);(document.body||document.documentElement).appendChild(d)}
window.addEventListener("error",function(ev){var t=ev&&ev.target;if(!t||t===window||done)return;
var tag=(t.tagName||"").toUpperCase(),url=tag==="SCRIPT"?t.src:tag==="LINK"&&/stylesheet/i.test(t.rel||"")?t.href:"";
if(!url||url.indexOf("/_next/static/")<0)return;done=true;
var last=0,ok=true;try{last=Number(sessionStorage.getItem(K)||0)}catch(e){ok=false}
if(typed||performance.now()>20000)ok=false;
if(ok&&!(last&&Date.now()-last<W)){try{sessionStorage.setItem(K,String(Date.now()))}catch(e){ok=false}}else{ok=false}
if(ok){send("reload",url);location.reload()}else{send("gave-up",url);if(document.body)bar();else document.addEventListener("DOMContentLoaded",bar)}
},true);
}catch(e){}})();`;
