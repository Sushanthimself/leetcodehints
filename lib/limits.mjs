/** Daily limits. They fail closed: if Redis is down, no AI money is spent. */
import { sign } from "./auth.mjs";
import { HttpError, clientIp } from "./http.mjs";
import { getStore, k } from "./store.mjs";

const DAY = 86400;
const number = (name, fallback) => Number(process.env[name]) || fallback;

export const LIMITS = {
  checksPerInstall: () => number("CHECKS_PER_DAY", 10),
  checksPerIp: () => number("CHECKS_PER_IP_PER_DAY", 300),
  generationsPerInstall: () => number("GENERATIONS_PER_DAY", 40),
  generationsPerIp: () => number("GENERATIONS_PER_IP_PER_DAY", 400),
  registrationsPerIp: () => number("REGISTRATIONS_PER_IP_PER_DAY", 100),
  legacyHintsPerIp: () => number("LEGACY_HINTS_PER_IP_PER_DAY", 60),
  aiCallsTotal: () => number("AI_CALLS_PER_DAY", 3000),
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

export async function take(name, id, max) {
  const key = dayKey(name, id);
  const used = await getStore().incr(key);
  if (used === 1) await getStore().expire(key, DAY);
  return { ok: used <= max, used, remaining: Math.max(0, max - used), refund: () => getStore().decr(key) };
}

export async function peek(name, id, max) {
  const used = Number(await getStore().get(dayKey(name, id))) || 0;
  return Math.max(0, max - used);
}

export async function requireQuota(name, id, max, message) {
  const result = await take(name, id, max);
  if (!result.ok) {
    await result.refund();
    throw new HttpError(429, `limit_${name}`, message, { resetsInSeconds: secondsUntilReset() });
  }
  return result;
}

/** A hard ceiling on AI calls per day across all users: the budget circuit breaker. */
export function requireBudget() {
  return requireQuota("ai", "all", LIMITS.aiCallsTotal(), "We have hit today's capacity. Hints you have already opened still work.");
}
