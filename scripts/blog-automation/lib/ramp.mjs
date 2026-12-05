/**
 * How many posts may be published today. Stages come from ramp.json; moving to
 * the next stage needs a healthy Bing report, and a manual action or spam
 * warning stops publishing.
 */
const HEALTH_MAX_AGE_DAYS = 3;

/**
 * health: [{ date, indexedBlogPages, manualAction, spamWarnings }], filled in
 * from Bing Webmaster Tools.
 */
export function checkHealth(health = [], today) {
  const reports = [...health].sort((a, b) => a.date.localeCompare(b.date));
  const latest = reports.at(-1);
  if (latest?.manualAction || latest?.spamWarnings) return { ok: false, stop: true, reason: "Bing reports a manual action or spam warning" };
  const previous = reports.at(-2);
  if (!latest || !previous) return { ok: false, stop: false, reason: "need two Bing reports to see growth" };
  const age = (Date.parse(today) - Date.parse(latest.date)) / 86_400_000;
  if (age > HEALTH_MAX_AGE_DAYS) return { ok: false, stop: false, reason: `latest Bing report is ${Math.floor(age)} days old` };
  if (!(latest.indexedBlogPages > previous.indexedBlogPages)) return { ok: false, stop: false, reason: "indexed blog pages are not growing" };
  return { ok: true, stop: false, reason: "healthy" };
}

/** state: { days: { "2026-12-04": { stage, published } } }. */
export function rampAllowance({ stages, state = { days: {} }, health, today, count }) {
  const report = checkHealth(health, today);
  const past = Object.entries(state.days ?? {})
    .filter(([day]) => day < today)
    .sort(([a], [b]) => a.localeCompare(b));
  let stage = state.days?.[today]?.stage ?? past.at(-1)?.[1].stage ?? 0;
  if (state.days?.[today] === undefined) {
    const daysHere = past.filter(([, v]) => v.stage === stage && v.published > 0).length;
    const length = stages[stage]?.days;
    if (length && daysHere >= length && report.ok && stage + 1 < stages.length) stage += 1;
  }
  const published = state.days?.[today]?.published ?? 0;
  const perDay = report.stop ? 0 : stages[stage].perDay;
  const remaining = Math.max(0, perDay - published);
  return { stage, perDay, published, allowed: Math.min(count ?? remaining, remaining), health: report };
}

export function recordPublished(state, today, stage, count = 1) {
  state.days ??= {};
  const day = (state.days[today] ??= { stage, published: 0 });
  day.published += count;
  return state;
}
