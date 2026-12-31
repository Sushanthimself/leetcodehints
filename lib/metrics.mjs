/**
 * Anonymous usage numbers.
 *
 * One sorted set holds each install that has opened at least one hint, scored
 * by when it was last active. Its size is the total user count, and counting
 * recent scores gives live, daily and weekly users.
 */
import { getStore, k } from "./store.mjs";

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
const WEEK = 7 * DAY;

const usersKey = () => k("m:users");
const totalsKey = () => k("m:totals");
const cohortsKey = () => k("m:cohorts");
const userKey = (id) => k(`m:user:${id}`);

export async function count(fields) {
  const pipe = getStore().pipeline();
  for (const [name, by] of Object.entries(fields)) pipe.hincrby(totalsKey(), name, by);
  await pipe.exec();
}

/** Refreshes someone who is already a user. It never creates one. */
export async function heartbeat(installId, now = Date.now()) {
  await getStore().zadd(usersKey(), { xx: true }, { score: now, member: installId });
}

/** `added` is a set of counters such as { hints: 2, problems: 1 }. */
export async function recordActivity(installId, added, now = Date.now()) {
  const store = getStore();
  const isUser = added.hints > 0;
  const pipe = store.pipeline();
  if (isUser) pipe.zadd(usersKey(), { score: now, member: installId });
  else pipe.zadd(usersKey(), { xx: true }, { score: now, member: installId });
  for (const [name, by] of Object.entries(added)) {
    if (!by) continue;
    pipe.hincrby(totalsKey(), name, by);
    pipe.hincrby(userKey(installId), name, by);
  }
  await pipe.exec();

  if (isUser && (await store.hsetnx(userKey(installId), "first", now))) {
    await store.hincrby(cohortsKey(), `${Math.floor(now / WEEK)}:joined`, 1);
    return;
  }
  const first = Number(await store.hget(userKey(installId), "first"));
  const cameBackInWeekTwo = first && now - first >= WEEK && now - first < 2 * WEEK;
  if (cameBackInWeekTwo && (await store.hsetnx(userKey(installId), "week2", 1))) {
    await store.hincrby(cohortsKey(), `${Math.floor(first / WEEK)}:returned`, 1);
  }
}

/** Deletes everything kept about one install. The overall totals hold no IDs, so they stay. */
export async function forget(installId) {
  await getStore().pipeline().del(userKey(installId)).zrem(usersKey(), installId).exec();
}

const ratio = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : null);

export async function readStats(now = Date.now()) {
  const [users, live, daily, weekly, totals] = await getStore()
    .pipeline()
    .zcard(usersKey())
    .zcount(usersKey(), now - 5 * MINUTE, "+inf")
    .zcount(usersKey(), now - DAY, "+inf")
    .zcount(usersKey(), now - WEEK, "+inf")
    .hgetall(totalsKey())
    .exec();
  const t = totals || {};
  const n = (name) => Number(t[name]) || 0;
  return {
    live,
    users,
    daily,
    weekly,
    hints: n("hints"),
    checks: n("checks"),
    solved: n("solved"),
    problems: n("packs"),
    cacheHitRate: ratio(n("packHits"), n("packHits") + n("packMisses")),
    // Share of mistake labels that nobody disputed.
    labelsAccepted: n("labelled") >= 30 ? 100 - Math.min(100, ratio(n("mislabelled"), n("labelled"))) : null,
    // Percent fewer hints on a re-solve. Needs a real sample before it means anything.
    fewerHintsOnResolve: n("resolves") >= 30 ? ratio(n("resolveFirstHints") - n("resolveSecondHints"), n("resolveFirstHints")) : null,
    updatedAt: new Date(now).toISOString(),
  };
}

export async function readAdmin(now = Date.now(), limit = 200) {
  const store = getStore();
  const [stats, totals, cohorts, rows] = await Promise.all([
    readStats(now),
    store.hgetall(totalsKey()),
    store.hgetall(cohortsKey()),
    store.zrange(usersKey(), 0, limit - 1, { rev: true, withScores: true }),
  ]);

  const ids = rows.filter((_, i) => i % 2 === 0);
  let details = [];
  if (ids.length) {
    const pipe = store.pipeline();
    ids.forEach((id) => pipe.hgetall(userKey(id)));
    details = await pipe.exec();
  }

  const weeks = {};
  for (const [field, value] of Object.entries(cohorts || {})) {
    const [week, kind] = field.split(":");
    weeks[week] ??= { weekOf: new Date(Number(week) * WEEK).toISOString().slice(0, 10), joined: 0, returned: 0 };
    weeks[week][kind] = Number(value);
  }

  return {
    stats,
    totals: totals || {},
    cohorts: Object.values(weeks).sort((a, b) => b.weekOf.localeCompare(a.weekOf)),
    users: ids.map((id, i) => ({
      id: String(id).slice(0, 8),
      lastSeen: Number(rows[i * 2 + 1]),
      firstSeen: Number(details[i]?.first) || null,
      problems: Number(details[i]?.problems) || 0,
      hints: Number(details[i]?.hints) || 0,
      checks: Number(details[i]?.checks) || 0,
      solved: Number(details[i]?.solved) || 0,
    })),
  };
}
