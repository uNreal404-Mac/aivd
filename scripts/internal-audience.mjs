// What every report leaves out so the numbers show strangers only: the team's own
// browsers and accounts, sign-in / payment hops that look like a traffic source,
// and scanners that send a crawler's User-Agent. The site's admin pages use the
// same definitions (apps/video/src/lib/admin/internal-audience.ts, attribution.ts,
// crawler-telemetry.ts).

const isMissing = (error) => /no such (?:table|column)/i.test(String(error?.message || error));

async function rows(query, sql, params = []) {
  try {
    return await query(sql, params);
  } catch (error) {
    if (isMissing(error)) return null;
    throw error;
  }
}

export function internalEmails(raw) {
  return String(raw ?? "").split(/[\s,;]+/).map((v) => v.trim().toLowerCase()).filter((v) => v.includes("@"));
}

/**
 * A browser is the team's once it has opened the admin (admin_opened is only accepted
 * from a signed-in administrator). An account is the team's when it is flagged
 * (isAdmin / isSuperAccount), listed in ANALYTICS_INTERNAL_EMAILS, or was used in a team
 * browser; every browser a team account signed in on is the team's too.
 */
export function resolveInternalAudience({ adminBrowsers = [], flaggedUsers = [], links = [] }) {
  const browsers = new Set(adminBrowsers);
  const users = new Set(flaggedUsers);
  let grew = true;
  while (grew) {
    grew = false;
    for (const link of links) {
      const knownBrowser = browsers.has(link.anonymousId);
      const knownUser = users.has(link.userId);
      if (knownBrowser === knownUser) continue;
      browsers.add(link.anonymousId);
      users.add(link.userId);
      grew = true;
    }
  }
  return audienceOf([...browsers].sort(), [...users].sort());
}

function audienceOf(browsers, users) {
  return { browsers, users, browsersJson: JSON.stringify(browsers), usersJson: JSON.stringify(users) };
}

/** Nobody left out: for databases without the tables, and for callers that want raw numbers. */
export const NO_AUDIENCE = audienceOf([], []);

export async function loadInternalAudience(query, env = process.env) {
  const emails = JSON.stringify(internalEmails(env.ANALYTICS_INTERNAL_EMAILS));
  const adminBrowsers = (await rows(query, "SELECT DISTINCT anonymous_id AS id FROM analytics_events WHERE event_name='admin_opened' AND anonymous_id IS NOT NULL")) ?? [];
  const flaggedUsers =
    (await rows(query, "SELECT id FROM user WHERE isAdmin=1 OR isSuperAccount=1 OR lower(email) IN (SELECT value FROM json_each(?))", [emails])) ??
    (await rows(query, "SELECT id FROM user WHERE isAdmin=1 OR lower(email) IN (SELECT value FROM json_each(?))", [emails])) ??
    (await rows(query, "SELECT id FROM user WHERE lower(email) IN (SELECT value FROM json_each(?))", [emails])) ??
    [];
  const links = (await rows(query, "SELECT DISTINCT user_id AS userId, anonymous_id AS anonymousId FROM analytics_events WHERE user_id IS NOT NULL AND anonymous_id IS NOT NULL")) ?? [];
  return resolveInternalAudience({ adminBrowsers: adminBrowsers.map((r) => r.id), flaggedUsers: flaggedUsers.map((r) => r.id), links });
}

/** WHERE condition for analytics_events rows; add audienceParams(audience) to the parameters, in this order. */
export const PUBLIC_EVENT =
  "(anonymous_id IS NULL OR anonymous_id NOT IN (SELECT value FROM json_each(?))) AND (user_id IS NULL OR user_id NOT IN (SELECT value FROM json_each(?)))";
export const audienceParams = (audience) => [audience.browsersJson, audience.usersJson];
/** WHERE condition for a user id column; add audience.usersJson to the parameters. */
export const publicUser = (column) => `${column} NOT IN (SELECT value FROM json_each(?))`;

/** Hosts a visitor passes through while signing in or paying: the same visit continuing, not a source. */
const PASS_THROUGH = /^(?:accounts\.google\.[a-z.]+|accounts\.youtube\.com|(?:appleid|idmsa)\.apple\.com|login\.(?:microsoftonline|live)\.com)$|(?:^|\.)(?:stripe\.com|creem\.io|paypal\.com)$/i;
export const isPassThroughSource = (source) => PASS_THROUGH.test(String(source ?? "").trim());

/** A Google property that is not a search result page (mail., docs., …): a referral, not organic search. */
export const isNonSearchGoogleHost = (source) => {
  const s = String(source ?? "").trim();
  return /(?:^|\.)google\.[a-z.]+$/i.test(s) && !/^(?:www\.)?google\.[a-z.]+$/i.test(s) && !/^(?:gemini|bard)\.google\.com$/i.test(s);
};

/** Paths no search or AI crawler asks for; scanners send them under a crawler's User-Agent. */
const PROBE_PATH = /(?:^|\/)\.(?!well-known(?:\/|$))|\.(?:php\d?|aspx?|jsp|cgi|sql|bak|ya?ml|ini|env|git|log|zip|tar|gz)(?:$|[/?.])|\/(?:wp-(?:admin|login|content|includes|json)|wordpress|phpmyadmin|cgi-bin|vendor|actuator|_profiler|xmlrpc)(?:\/|$|\.)/i;
export const isProbePath = (path) => PROBE_PATH.test(String(path ?? ""));

/**
 * Real crawler visits in [from, to): rows the site marked fake and probe paths are
 * dropped. → { bots: [{ bot, hits, uniquePaths }], paths: [{ path, hits, bots }], dropped }
 */
export async function collectCrawls(query, from, to) {
  const sql = (trust) => `SELECT coalesce(nullif(json_extract(properties,'$.bot'),''), anonymous_id, '未知') AS bot,
      coalesce(nullif(json_extract(properties,'$.path'),''), '/') AS path, count(*) AS hits
    FROM analytics_events WHERE event_name='bot_crawl' AND occurred_at>=? AND occurred_at<? ${trust}
    GROUP BY bot, path`;
  const all = (await rows(query, sql("AND coalesce(json_extract(properties,'$.trust'),'') <> 'fake'"), [from, to])) ?? [];
  const bots = new Map();
  const paths = new Map();
  let dropped = 0;
  for (const row of all) {
    const hits = Number(row.hits || 0);
    if (isProbePath(row.path)) {
      dropped += hits;
      continue;
    }
    const bot = bots.get(row.bot) ?? { bot: String(row.bot), hits: 0, paths: new Set() };
    bot.hits += hits;
    bot.paths.add(row.path);
    bots.set(row.bot, bot);
    const p = paths.get(row.path) ?? { path: String(row.path), hits: 0, bots: new Set() };
    p.hits += hits;
    p.bots.add(row.bot);
    paths.set(row.path, p);
  }
  return {
    bots: [...bots.values()].map((b) => ({ bot: b.bot, hits: b.hits, uniquePaths: b.paths.size })).sort((a, b) => b.hits - a.hits || a.bot.localeCompare(b.bot)),
    paths: [...paths.values()].map((p) => ({ path: p.path, hits: p.hits, bots: p.bots.size })).sort((a, b) => b.hits - a.hits || a.path.localeCompare(b.path)),
    dropped,
  };
}
