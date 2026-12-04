import { analyticsDb } from "@/lib/analytics-events";

/**
 * The team's own browsers and accounts, left out of every admin number so the
 * dashboards show strangers only.
 *
 * A browser is internal once it has opened the admin (admin_opened is only
 * accepted from a signed-in administrator) or opened the team link
 * (team_marked, only accepted with TEAM_MARK_KEY). An account is internal when it is
 * flagged (isAdmin / isSuperAccount), listed in ANALYTICS_INTERNAL_EMAILS, or
 * has been used in an internal browser. Every browser an internal account has
 * signed in on is internal too, so a teammate's phone is covered after one
 * sign-in with a known account.
 */
export type InternalAudience = { browsers: string[]; users: string[] };

type Link = { userId: string; anonymousId: string };

export function resolveInternalAudience(input: {
  adminBrowsers: readonly string[];
  flaggedUsers: readonly string[];
  links: readonly Link[];
}): InternalAudience {
  const browsers = new Set(input.adminBrowsers);
  const users = new Set(input.flaggedUsers);
  let grew = true;
  while (grew) {
    grew = false;
    for (const link of input.links) {
      const knownBrowser = browsers.has(link.anonymousId);
      const knownUser = users.has(link.userId);
      if (knownBrowser === knownUser) continue;
      browsers.add(link.anonymousId);
      users.add(link.userId);
      grew = true;
    }
  }
  return { browsers: [...browsers].sort(), users: [...users].sort() };
}

export function internalEmails(raw: string | undefined = process.env.ANALYTICS_INTERNAL_EMAILS): string[] {
  return (raw ?? "").split(/[\s,;]+/).map(value => value.trim().toLowerCase()).filter(value => value.includes("@"));
}

export async function getInternalAudience(): Promise<InternalAudience> {
  const db = analyticsDb();
  const rows = async <T>(query: string, ...bindings: string[]): Promise<T[]> =>
    (await db.prepare(query).bind(...bindings).all()).results as T[];
  const [adminBrowsers, flaggedUsers, links] = await Promise.all([
    rows<{ id: string }>("SELECT DISTINCT anonymous_id id FROM analytics_events WHERE event_name IN ('admin_opened','team_marked') AND anonymous_id IS NOT NULL"),
    rows<{ id: string }>("SELECT id FROM user WHERE isAdmin=1 OR isSuperAccount=1 OR lower(email) IN (SELECT value FROM json_each(?))", JSON.stringify(internalEmails())),
    rows<Link>("SELECT DISTINCT user_id userId,anonymous_id anonymousId FROM analytics_events WHERE user_id IS NOT NULL AND anonymous_id IS NOT NULL"),
  ]);
  return resolveInternalAudience({ adminBrowsers: adminBrowsers.map(row => row.id), flaggedUsers: flaggedUsers.map(row => row.id), links });
}

/** SQL conditions that drop internal rows; bind the browser list as ?2 and the account list as ?3 (both JSON arrays). */
export const PUBLIC_EVENT = "(anonymous_id IS NULL OR anonymous_id NOT IN (SELECT value FROM json_each(?2))) AND (user_id IS NULL OR user_id NOT IN (SELECT value FROM json_each(?3)))";
export const publicUser = (column: string) => `${column} NOT IN (SELECT value FROM json_each(?3))`;
