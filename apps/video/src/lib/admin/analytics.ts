import { analyticsDb } from "@/lib/analytics-events";
import { getInternalAudience, PUBLIC_EVENT, publicUser } from "@/lib/admin/internal-audience";

type Row = { label: string; total: number; completed?: number; failed?: number };
type Day = { day: string; total: number };
type VideoCohortDay = { day: string; registered: number; firstVideo: number; firstVideoCompleted: number };

const EV = `AND ${PUBLIC_EVENT}`;
const U = (column: string) => `AND ${publicUser(column)}`;

export async function getAdminAnalytics(days: number) {
  const db = analyticsDb();
  const now = Math.floor(Date.now() / 1000);
  const since = days === -1
    ? Math.floor((now + 8 * 3600) / 86400) * 86400 - 8 * 3600
    : days ? now - days * 86400 : 0;
  // The team's own browsers and accounts are left out of every number below.
  const internal = await getInternalAudience();
  const browsers = JSON.stringify(internal.browsers);
  const users = JSON.stringify(internal.users);
  // Every query names ?1 (since); ?2 / ?3 are bound only where the query uses them.
  const bind = (query: string) => db.prepare(query).bind(since, ...(query.includes("?3") ? [browsers, users] : query.includes("?2") ? [browsers] : []));
  const one = async (query: string) => Number(((await bind(query).first()) as { total: number } | null)?.total ?? 0);
  const many = async <T>(query: string): Promise<T[]> => (await bind(query).all()).results as T[];
  const [pageViews, visitors, signups, generatorOpens, pricingViews, generationUsers, generationJobs, successfulUsers, successfulJobs, failedJobs, checkoutUsers, paidUsers, downloads, canvases, byMedia, byModel, visitsByDay, signupsByDay, jobsByDay, successByDay, sources, registrantsGenerated, registrantsSuccessful, registrantsPaidAfterSuccess, checkoutConverted, checkoutStarts, paidOrders, videoCohorts] = await Promise.all([
    one(`SELECT count(*) total FROM analytics_events WHERE event_name='page_view' AND occurred_at>=?1 ${EV}`),
    one(`SELECT count(DISTINCT coalesce(anonymous_id,user_id)) total FROM analytics_events WHERE event_name='page_view' AND occurred_at>=?1 ${EV}`),
    one(`SELECT count(*) total FROM user WHERE createdAt>=?1 ${U('id')}`),
    one(`SELECT count(*) total FROM analytics_events WHERE event_name='generator_opened' AND occurred_at>=?1 ${EV}`),
    one(`SELECT count(*) total FROM analytics_events WHERE event_name='pricing_viewed' AND occurred_at>=?1 ${EV}`),
    one(`SELECT count(DISTINCT user_id) total FROM videos WHERE created_at>=?1 ${U('user_id')}`),
    one(`SELECT count(*) total FROM videos WHERE created_at>=?1 ${U('user_id')}`),
    one(`SELECT count(DISTINCT user_id) total FROM videos WHERE status='COMPLETED' AND created_at>=?1 ${U('user_id')}`),
    one(`SELECT count(*) total FROM videos WHERE status='COMPLETED' AND created_at>=?1 ${U('user_id')}`),
    one(`SELECT count(*) total FROM videos WHERE status='FAILED' AND created_at>=?1 ${U('user_id')}`),
    one(`SELECT count(DISTINCT user_id) total FROM analytics_events WHERE event_name='checkout_started' AND occurred_at>=?1 ${EV}`),
    one(`SELECT count(DISTINCT user_id) total FROM credit_transactions WHERE trans_type IN ('ORDER_PAY','SUBSCRIPTION') AND created_at>=?1 ${U('user_id')}`),
    one(`SELECT count(*) total FROM analytics_events WHERE event_name='result_downloaded' AND occurred_at>=?1 ${EV}`),
    one(`SELECT count(*) total FROM creative_workflows WHERE created_at>=?1 ${U('user_id')}`),
    many<Row>(`SELECT media_type label,count(*) total,sum(status='COMPLETED') completed,sum(status='FAILED') failed FROM videos WHERE created_at>=?1 ${U('user_id')} GROUP BY media_type`),
    many<Row>(`SELECT model label,count(*) total,sum(status='COMPLETED') completed,sum(status='FAILED') failed FROM videos WHERE created_at>=?1 ${U('user_id')} GROUP BY model ORDER BY total DESC LIMIT 10`),
    many<Day>(`SELECT date(occurred_at + 28800,'unixepoch') day,count(DISTINCT coalesce(anonymous_id,user_id)) total FROM analytics_events WHERE event_name='page_view' AND occurred_at>=?1 ${EV} GROUP BY day`),
    many<Day>(`SELECT date(createdAt + 28800,'unixepoch') day,count(*) total FROM user WHERE createdAt>=?1 ${U('id')} GROUP BY day`),
    many<Day>(`SELECT date(created_at + 28800,'unixepoch') day,count(*) total FROM videos WHERE created_at>=?1 ${U('user_id')} GROUP BY day`),
    many<Day>(`SELECT date(created_at + 28800,'unixepoch') day,count(*) total FROM videos WHERE status='COMPLETED' AND created_at>=?1 ${U('user_id')} GROUP BY day`),
    many<Row>(`SELECT coalesce(nullif(json_extract(properties,'$.utm_source'),''),'直接访问/未知') label,count(*) total FROM analytics_events WHERE event_name='page_view' AND occurred_at>=?1 ${EV} GROUP BY label ORDER BY total DESC LIMIT 8`),
    one(`SELECT count(*) total FROM user u WHERE u.createdAt>=?1 ${U('u.id')} AND EXISTS (SELECT 1 FROM videos v WHERE v.user_id=u.id AND v.created_at>=u.createdAt)`),
    one(`SELECT count(*) total FROM user u WHERE u.createdAt>=?1 ${U('u.id')} AND EXISTS (SELECT 1 FROM videos v WHERE v.user_id=u.id AND v.status='COMPLETED' AND v.created_at>=u.createdAt)`),
    one(`SELECT count(*) total FROM user u WHERE u.createdAt>=?1 ${U('u.id')} AND EXISTS (SELECT 1 FROM videos v JOIN credit_transactions c ON c.user_id=u.id AND c.trans_type IN ('ORDER_PAY','SUBSCRIPTION') AND c.created_at>=v.completed_at WHERE v.user_id=u.id AND v.status='COMPLETED' AND v.completed_at IS NOT NULL AND v.created_at>=u.createdAt)`),
    one(`SELECT count(DISTINCT e.user_id) total FROM analytics_events e WHERE e.event_name='checkout_started' AND e.occurred_at>=?1 ${U('e.user_id')} AND e.user_id IS NOT NULL AND e.event_key LIKE 'checkout:%' AND EXISTS (SELECT 1 FROM credit_transactions c WHERE c.user_id=e.user_id AND c.trans_type IN ('ORDER_PAY','SUBSCRIPTION') AND c.order_no='stripe_' || substr(e.event_key,10))`),
    one(`SELECT count(*) total FROM analytics_events WHERE event_name='checkout_started' AND occurred_at>=?1 ${EV}`),
    one(`SELECT count(DISTINCT coalesce(order_no,trans_no)) total FROM credit_transactions WHERE trans_type IN ('ORDER_PAY','SUBSCRIPTION') AND created_at>=?1 ${U('user_id')}`),
    many<VideoCohortDay>(`SELECT date(u.createdAt + 28800,'unixepoch') day,
      count(*) registered,
      sum(CASE WHEN v.id IS NOT NULL THEN 1 ELSE 0 END) firstVideo,
      sum(CASE WHEN v.status='COMPLETED' THEN 1 ELSE 0 END) firstVideoCompleted
      FROM user u LEFT JOIN videos v ON v.id = (
        SELECT first.id FROM videos first
        WHERE first.user_id=u.id AND first.media_type='video'
        ORDER BY first.created_at,first.id LIMIT 1
      )
      WHERE u.createdAt>=?1 ${U('u.id')} GROUP BY day ORDER BY day`),
  ]);
  const daily = new Map<string, { day: string; visitors: number; signups: number; jobs: number; completed: number }>();
  for (const [series, key] of [[visitsByDay,"visitors"],[signupsByDay,"signups"],[jobsByDay,"jobs"],[successByDay,"completed"]] as const) {
    for (const row of series) {
      const entry = daily.get(row.day) ?? { day: row.day, visitors: 0, signups: 0, jobs: 0, completed: 0 };
      entry[key] = Number(row.total);
      daily.set(row.day, entry);
    }
  }
  const firstVideoUsers = videoCohorts.reduce((sum, day) => sum + Number(day.firstVideo), 0);
  const firstVideoCompletedUsers = videoCohorts.reduce((sum, day) => sum + Number(day.firstVideoCompleted), 0);
  return { internalExcluded: { browsers: internal.browsers.length, users: internal.users.length }, pageViews, visitors, signups, generatorOpens, pricingViews, generationUsers, generationJobs, successfulUsers, successfulJobs, failedJobs, checkoutUsers, paidUsers, downloads, canvases, registrantsGenerated, registrantsSuccessful, registrantsPaidAfterSuccess, checkoutConverted, checkoutStarts, paidOrders, firstVideoUsers, firstVideoCompletedUsers, neverVideoUsers: signups - firstVideoUsers, videoCohorts, byMedia, byModel, sources, daily: [...daily.values()].sort((a,b) => a.day.localeCompare(b.day)) };
}
