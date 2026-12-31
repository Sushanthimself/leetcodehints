/**
 * POST /api/event { events?: [...] }
 *
 * An empty body is a heartbeat, which is how "live now" is counted.
 * Events carry counts only: no code, no problem text, no personal data.
 */
import { isInternal, requireInstall } from "../lib/auth.mjs";
import { endpoint, sendJson } from "../lib/http.mjs";
import { LIMITS, requireQuota } from "../lib/limits.mjs";
import { heartbeat, recordActivity } from "../lib/metrics.mjs";
import { packExists } from "../lib/packs.mjs";
import { isHash, isSlug } from "../lib/problem.mjs";
import { getStore, k } from "../lib/store.mjs";

const MAX_RATINGS = 5; // Each one costs database commands, and nobody rates faster than this.
const clamp = (value, max) => Math.min(max, Math.max(0, Math.trunc(Number(value)) || 0));

/** Turns client events into counters. Unknown or odd events are ignored. */
export function tally(events) {
  const added = {};
  const add = (name, by = 1) => (added[name] = (added[name] || 0) + by);
  const ratings = [];
  for (const event of events) {
    if (event?.type === "hint") {
      add("hints");
      if (event.first === true) add("problems");
    } else if (event?.type === "check") {
      add("checks");
      if (event.labelled === true) add("labelled");
    } else if (event?.type === "mislabel") add("mislabelled"); // They pressed "That's not it".
    else if (event?.type === "solution") add("solutions");
    else if (event?.type === "solved") add("solved");
    else if (event?.type === "interested") add("interested");
    else if (event?.type === "resolve") {
      add("resolves");
      add("resolveFirstHints", clamp(event.firstHints, 9));
      add("resolveSecondHints", clamp(event.secondHints, 9));
    } else if (event?.type === "rate" && isSlug(event.slug) && isHash(event.hash)) {
      add(event.up === true ? "ratedUp" : "ratedDown");
      if (ratings.length < MAX_RATINGS) ratings.push({ slug: event.slug, hash: event.hash, field: `${clamp(event.hint, 9)}:${event.up === true ? "up" : "down"}` });
    }
  }
  return { added, ratings };
}

// The card sends one every two minutes. Anything faster never reaches the database.
let beats = new Map();
function isNewBeat(installId, now = Date.now()) {
  if (now - (beats.get(installId) || 0) < 60_000) return false;
  if (beats.size > 10_000) beats = new Map();
  beats.set(installId, now);
  return true;
}

export default endpoint("POST", async (req, res) => {
  const installId = requireInstall(req);
  if (isInternal(installId)) return sendJson(res, 200, { ok: true, counted: false });

  const events = Array.isArray(req.body.events) ? req.body.events.slice(0, 20) : [];
  if (!events.length) {
    if (isNewBeat(installId)) await heartbeat(installId);
    return sendJson(res, 200, { ok: true });
  }

  await requireQuota("events", installId, LIMITS.eventsPerInstall(), "Too many events today.", events.length);
  const { added, ratings } = tally(events);
  if (Object.keys(added).length) await recordActivity(installId, added);
  for (const { slug, hash, field } of ratings) {
    // Only for hints we really wrote, so nobody can fill the database with made-up problems.
    if (await packExists(slug, hash)) await getStore().hincrby(k(`rating:${slug}:${hash}`), field, 1);
  }
  sendJson(res, 200, { ok: true });
});
