/**
 * Checks that a Redis database works with this project. Run it after creating
 * a new one: npm run check:redis
 *
 * It uses a throwaway key prefix, makes no AI calls, and deletes only its own keys.
 */
process.env.KEY_PREFIX = `check-${Date.now()}:`;
process.env.INSTALL_SECRET ||= "only-used-for-this-check-0000000000";

const { getStore } = await import("../lib/store.mjs");
const { getPack } = await import("../lib/packs.mjs");
const { parseProblem } = await import("../lib/problem.mjs");
const { heartbeat, readAdmin, readStats, recordActivity } = await import("../lib/metrics.mjs");
const { take } = await import("../lib/limits.mjs");

const results = [];
const expect = (name, ok) => results.push([name, Boolean(ok)]);

try {
  const id = `u${"a1".repeat(12)}`;
  const req = { headers: { "x-forwarded-for": "10.0.0.1" } };
  const problem = parseProblem({ slug: "check", title: "Check", difficulty: "Easy", source: "page", content: "A made-up problem that is only used to test the database." });
  const pack = { pattern: "x", complexity: {}, edgeCases: [], referenceSolution: "x", mistakes: [{ type: "off_by_one" }], hints: [{ stage: "nudge", text: "a", deeper: "b" }] };
  let written = 0;
  const open = () => getPack(problem, { installId: id, req, write: async () => (written++, { pack, faults: [], model: "none" }) });

  expect("saves hints and reads them back", !(await open()).cached && (await open()).cached && written === 1);
  await take("test", id, 1);
  expect("counts daily limits", !(await take("test", id, 1)).ok);
  await heartbeat("nobody");
  await recordActivity(id, { hints: 2, problems: 1 });
  await heartbeat(id);
  const stats = await readStats();
  expect("counts live and total users", stats.live === 1 && stats.users === 1 && stats.hints === 2 && stats.cacheHitRate === 50);
  const admin = await readAdmin();
  expect("lists users for the admin page", admin.users.length === 1 && admin.users[0].hints === 2 && admin.users[0].firstSeen > 0);
  expect("tracks who joined each week", admin.cohorts[0]?.joined === 1);
} catch (err) {
  const missing = err.cause?.code === "ENOTFOUND";
  console.error(missing ? "The database address does not exist. Check UPSTASH_REDIS_REST_URL in .env, or create a new database." : `Failed: ${err.message}`);
  process.exit(1);
}

let cursor = "0";
do {
  const [next, keys] = await getStore().scan(cursor, { match: `${process.env.KEY_PREFIX}*`, count: 500 });
  if (keys.length) await getStore().del(...keys);
  cursor = String(next);
} while (cursor !== "0");

for (const [name, ok] of results) console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
process.exit(results.every(([, ok]) => ok) ? 0 : 1);
