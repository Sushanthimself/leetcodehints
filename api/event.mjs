/**
 * POST /api/event { events?: [...] }
 *
 * An empty body is a heartbeat, which is how "live now" is counted.
 * Events carry counts only: no code, no problem text, no personal data.
 */
import { isInternal, requireInstall } from "../lib/auth.mjs";
import { endpoint, sendJson } from "../lib/http.mjs";
import { requireQuota } from "../lib/limits.mjs";
import { heartbeat, recordActivity } from "../lib/metrics.mjs";
import { getStore, k } from "../lib/store.mjs";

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
    } else if (event?.type === "rate" && /^[a-z0-9-]{1,150}$/.test(event.slug) && /^[0-9a-f]{16}$/.test(event.hash)) {
      add(event.up === true ? "ratedUp" : "ratedDown");
      ratings.push({ key: `rating:${event.slug}:${event.hash}`, field: `${clamp(event.hint, 9)}:${event.up === true ? "up" : "down"}` });
    }
  }
  return { added, ratings };
}

export default endpoint("POST", async (req, res) => {
  const installId = requireInstall(req);
  if (isInternal(installId)) return sendJson(res, 200, { ok: true, counted: false });

  const events = Array.isArray(req.body.events) ? req.body.events.slice(0, 20) : [];
  if (!events.length) {
    await heartbeat(installId);
    return sendJson(res, 200, { ok: true });
  }

  await requireQuota("events", installId, 1000, "Too many events today.");
  const { added, ratings } = tally(events);
  if (Object.keys(added).length) await recordActivity(installId, added);
  for (const { key, field } of ratings) await getStore().hincrby(k(key), field, 1);
  sendJson(res, 200, { ok: true });
});
