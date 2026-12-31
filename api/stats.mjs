/**
 * GET /api/stats               -> public totals
 * GET /api/stats?badge=users   -> shields.io badge data (users, live or weekly)
 */
import { endpoint, sendJson } from "../lib/http.mjs";
import { readStats } from "../lib/metrics.mjs";
import { getStore } from "../lib/store.mjs";

const BADGES = { users: "users", live: "live now", weekly: "weekly active" };

// The edge cache can be skipped by changing the address, so each server also remembers the answer.
const KEEP_MS = 30_000;
let last = { store: null, at: 0, stats: null };

function recentStats(now = Date.now()) {
  if (last.store !== getStore() || now - last.at > KEEP_MS) last = { store: getStore(), at: now, stats: readStats(now) };
  return last.stats.catch((err) => {
    last.at = 0; // Do not remember a failure.
    throw err;
  });
}

export default endpoint("GET", async (req, res) => {
  const stats = await recentStats();
  // Cached at the edge for a minute, so a busy page costs almost no Redis commands.
  const cache = { "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=120" };
  const badge = new URL(req.url, "http://localhost").searchParams.get("badge");
  if (Object.hasOwn(BADGES, badge ?? "")) {
    return sendJson(res, 200, { schemaVersion: 1, label: BADGES[badge], message: String(stats[badge]), color: "22a06b" }, cache);
  }
  sendJson(res, 200, stats, cache);
});
