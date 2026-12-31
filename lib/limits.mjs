/** Daily limits. They fail closed: if Redis is down, no AI money is spent. */
import { sign } from "./auth.mjs";
import { HttpError, clientIp } from "./http.mjs";
import { setting } from "./settings.mjs";
import { getStore, k } from "./store.mjs";

const DAY = 86400;

export const LIMITS = {
  checksPerInstall: () => setting("CHECKS_PER_DAY", 10),
  checksPerIp: () => setting("CHECKS_PER_IP_PER_DAY", 100),
  generationsPerInstall: () => setting("GENERATIONS_PER_DAY", 40),
  generationsPerIp: () => setting("GENERATIONS_PER_IP_PER_DAY", 100),
  registrationsPerIp: () => setting("REGISTRATIONS_PER_IP_PER_DAY", 100),
  legacyHintsPerIp: () => setting("LEGACY_HINTS_PER_IP_PER_DAY", 20),
  legacyHintsTotal: () => setting("LEGACY_HINTS_PER_DAY", 100),
  eventsPerInstall: () => setting("EVENTS_PER_DAY", 1000),
  adminTriesPerIp: () => 20,
  aiCallsPerIp: () => setting("AI_CALLS_PER_IP_PER_DAY", 150),
  aiCallsTotal: () => setting("AI_CALLS_PER_DAY", 500, 0), // A typing mistake must not cost money.
};

export function secondsUntilReset(now = Date.now()) {
  return DAY - (Math.floor(now / 1000) % DAY);
}

function dayKey(name, id) {
  return k(`lim:${name}:${id}:${new Date().toISOString().slice(0, 10)}`);
}

/** Raw IP addresses are never stored, only a keyed hash that expires within a day. */
export function ipId(req) {
  return sign(`ip:${clientIp(req)}`).slice(0, 24);
}

export async function take(name, id, max, by = 1) {
  const key = dayKey(name, id);
  const used = await getStore().incrby(key, by);
  if (used === by) await getStore().expire(key, secondsUntilReset());
  const refund = async () => {
    // Below zero means the counter ended while we waited, and this brought it back without an end.
    if ((await getStore().incrby(key, -by)) < 0) await getStore().del(key);
  };
  return { ok: used <= max, used, remaining: Math.max(0, max - used), refund };
}

const overLimit = (name, message) => new HttpError(429, `limit_${name}`, message, { resetsInSeconds: secondsUntilReset() });

export async function peek(name, id, max) {
  const used = Number(await getStore().get(dayKey(name, id))) || 0;
  return Math.max(0, max - used);
}

/** Refused attempts stay counted: giving them back would cost a second database command. */
export async function requireQuota(name, id, max, message, by = 1) {
  const result = await take(name, id, max, by);
  if (!result.ok) throw overLimit(name, message);
  return result;
}

/**
 * New hints and new solutions are the expensive calls. The network limit matters as
 * much as the install limit, because anyone can register more installs.
 */
export async function requireGeneration(installId, req, message) {
  const mine = await requireQuota("gen", installId, LIMITS.generationsPerInstall(), message);
  const network = await requireQuota("gen-ip", ipId(req), LIMITS.generationsPerIp(), message);
  return { refund: () => Promise.all([mine.refund(), network.refund()]) };
}

/**
 * The daily spending cap. gemini.mjs takes one for every AI call, including retries.
 * `network` keeps one place from using up everybody's share. Evaluations leave it out.
 */
export async function requireBudget(network) {
  const share = network && (await requireQuota("ai-ip", network, LIMITS.aiCallsPerIp(), "This network has used today's AI help. Hints you have already opened still work."));
  const total = await take("ai", "all", LIMITS.aiCallsTotal());
  const refund = () => Promise.all([share?.refund(), total.refund()]);
  if (!total.ok) {
    await refund(); // Raising the cap should help at once, not after today's refusals are worked off.
    throw overLimit("ai", "We have hit today's capacity. Hints you have already opened still work.");
  }
  return { refund };
}
