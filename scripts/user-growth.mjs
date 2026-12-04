/**
 * 用户增长: how many strangers signed up, how many of them went on to generate and pay.
 * The team's own accounts are left out (see internal-audience.mjs). Used by the
 * 后台数据日报 card (top section) and the 用户增长 sheet.
 */
import { NO_AUDIENCE, publicUser } from "./internal-audience.mjs";

const DAY = 24 * 3600;
const BEIJING = 8 * 3600;
const PAID = "('ORDER_PAY','SUBSCRIPTION')";

const num = async (query, sql, params) => Number((await query(sql, params))[0]?.total ?? 0);
const mmdd = (unixSeconds) => new Date((unixSeconds + BEIJING) * 1000).toISOString().slice(5, 10);

/**
 * `from`..`to` is the day (or the part of today so far). The 7-day figures end at `to`
 * and start on a Beijing midnight, so "近 7 天" is the day itself plus the six before it.
 */
export async function collectUserGrowth(query, from, to, audience = NO_AUDIENCE) {
  const u = audience.usersJson;
  const weekFrom = from - 6 * DAY;

  const newUsers = await num(query, `SELECT count(*) total FROM user WHERE createdAt>=? AND createdAt<? AND ${publicUser("id")}`, [from, to, u]);
  const totalUsers = await num(query, `SELECT count(*) total FROM user WHERE createdAt<? AND ${publicUser("id")}`, [to, u]);
  const prevWeek = await num(query, `SELECT count(*) total FROM user WHERE createdAt>=? AND createdAt<? AND ${publicUser("id")}`, [weekFrom - 7 * DAY, weekFrom, u]);

  const created = await query(`SELECT createdAt t FROM user WHERE createdAt>=? AND createdAt<? AND ${publicUser("id")}`, [weekFrom, to, u]);
  const days = Array.from({ length: 7 }, (_, i) => ({ date: mmdd(weekFrom + i * DAY), from: weekFrom + i * DAY, total: 0 }));
  for (const row of created) {
    const slot = days[Math.min(6, Math.max(0, Math.floor((Number(row.t) - weekFrom) / DAY)))];
    slot.total += 1;
  }

  // Of the day's new users: generated anything yet / paid yet (up to `to`).
  const newGenerated = await num(query, `SELECT count(*) total FROM user
    WHERE createdAt>=? AND createdAt<? AND ${publicUser("id")}
      AND id IN (SELECT user_id FROM videos WHERE created_at<?)`, [from, to, u, to]);
  const newPaid = await num(query, `SELECT count(*) total FROM user
    WHERE createdAt>=? AND createdAt<? AND ${publicUser("id")}
      AND id IN (SELECT user_id FROM credit_transactions WHERE trans_type IN ${PAID} AND created_at<?)`, [from, to, u, to]).catch(() => 0);

  // Everyone so far.
  const everGenerated = await num(query, `SELECT count(DISTINCT user_id) total FROM videos WHERE created_at<? AND ${publicUser("user_id")}`, [to, u]);
  const everPaid = await num(query, `SELECT count(DISTINCT user_id) total FROM credit_transactions
    WHERE trans_type IN ${PAID} AND created_at<? AND ${publicUser("user_id")}`, [to, u]).catch(() => 0);
  // Came back: generated on a later Beijing day than the one they signed up on.
  const returned = await num(query, `SELECT count(DISTINCT v.user_id) total FROM videos v JOIN user x ON x.id=v.user_id
    WHERE v.created_at<? AND ${publicUser("v.user_id")}
      AND cast((v.created_at+${BEIJING})/${DAY} AS INTEGER) > cast((x.createdAt+${BEIJING})/${DAY} AS INTEGER)`, [to, u]).catch(() => 0);

  return {
    newUsers,
    totalUsers,
    week: days.reduce((n, d) => n + d.total, 0),
    prevWeek,
    days: days.map(({ date, total }) => ({ date, total })),
    newGenerated,
    newPaid,
    everGenerated,
    everPaid,
    returned,
  };
}

const rate = (part, whole) => (whole ? `${Math.round((part / whole) * 1000) / 10}%（${part}/${whole}）` : "—");

/**
 * Lines for the top of the 后台数据日报 card. `growth` / `prevUsers` are optional:
 * the acquisition stats of the same day and the user growth of the day before.
 */
export function userGrowthLines(users, { growth, prevUsers } = {}) {
  if (!users) return [];
  const lines = [];
  const before = prevUsers ? `<font color="grey">（前一天 ${prevUsers.newUsers}）</font>` : "";
  lines.push(`新增用户 **${users.newUsers}** ${before} · 累计 **${users.totalUsers}**`);
  const weekNote = users.prevWeek ? `（前 7 天 ${users.prevWeek}）` : "";
  lines.push(`近 7 天新增 **${users.week}**${weekNote}：${users.days.map((d) => `${d.date} ${d.total}`).join(" · ")}`);
  if (growth?.available) {
    lines.push(`访客 ${growth.visitors} 人 · 访客→注册 ${rate(growth.signups, growth.visitors)}`);
  }
  if (users.newUsers) {
    lines.push(`新用户里：已生成 ${rate(users.newGenerated, users.newUsers)} · 已付费 ${rate(users.newPaid, users.newUsers)}`);
    const from = (growth?.channels ?? []).filter((c) => c.signups).map((c) => `${c.label} ${c.signups}`).join("、");
    const where = (growth?.countries ?? []).filter((c) => c.signups).map((c) => `${c.label} ${c.signups}`).join("、");
    if (from || where) lines.push([from ? `新用户来自：${from}` : "", where ? `国家：${where}` : ""].filter(Boolean).join(" · "));
  } else {
    lines.push("这一天没有陌生人注册。");
  }
  lines.push(`累计：生成过 ${rate(users.everGenerated, users.totalUsers)} · 隔天回来再生成 ${users.returned} 人 · 付过费 ${rate(users.everPaid, users.totalUsers)}`);
  return lines;
}
