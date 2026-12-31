/**
 * In-memory stand-in for the Redis commands this project uses.
 * For tests and local development only: nothing is shared or saved.
 */
export class MemoryStore {
  constructor(now = () => Date.now()) {
    this.now = now;
    this.data = new Map();
    this.expiry = new Map();
  }

  #live(key) {
    const at = this.expiry.get(key);
    if (at !== undefined && at <= this.now()) {
      this.data.delete(key);
      this.expiry.delete(key);
    }
    return this.data.get(key);
  }

  #container(key, make) {
    let value = this.#live(key);
    if (value === undefined) {
      value = make();
      this.data.set(key, value);
    }
    return value;
  }

  async get(key) {
    const value = this.#live(key);
    return value === undefined ? null : structuredClone(value);
  }

  async mget(...keys) {
    return Promise.all(keys.flat().map((key) => this.get(key)));
  }

  async set(key, value, { ex, nx } = {}) {
    if (nx && this.#live(key) !== undefined) return null;
    this.data.set(key, structuredClone(value));
    if (ex) this.expiry.set(key, this.now() + ex * 1000);
    else this.expiry.delete(key);
    return "OK";
  }

  async del(key) {
    this.expiry.delete(key);
    return this.data.delete(key) ? 1 : 0;
  }

  async exists(key) {
    return this.#live(key) === undefined ? 0 : 1;
  }

  async incrby(key, by) {
    const next = Number(this.#live(key) ?? 0) + by;
    this.data.set(key, next);
    return next;
  }

  async expire(key, seconds, option) {
    if (this.#live(key) === undefined || (option === "NX" && this.expiry.has(key))) return 0;
    this.expiry.set(key, this.now() + seconds * 1000);
    return 1;
  }

  async sadd(key, ...members) {
    const set = this.#container(key, () => new Set());
    const before = set.size;
    members.forEach((m) => set.add(m));
    return set.size - before;
  }

  async scard(key) {
    return this.#live(key)?.size ?? 0;
  }

  async hincrby(key, field, by) {
    const hash = this.#container(key, () => ({}));
    hash[field] = Number(hash[field] ?? 0) + by;
    return hash[field];
  }

  async hsetnx(key, field, value) {
    const hash = this.#container(key, () => ({}));
    if (field in hash) return 0;
    hash[field] = value;
    return 1;
  }

  async hget(key, field) {
    return this.#live(key)?.[field] ?? null;
  }

  async hgetall(key) {
    const hash = this.#live(key);
    return hash ? structuredClone(hash) : null;
  }

  async zadd(key, optionsOrEntry, ...rest) {
    const isEntry = "member" in optionsOrEntry;
    const options = isEntry ? {} : optionsOrEntry;
    const entries = isEntry ? [optionsOrEntry, ...rest] : rest;
    const zset = this.#container(key, () => new Map());
    let added = 0;
    for (const { score, member } of entries) {
      if (options.xx && !zset.has(member)) continue;
      if (!zset.has(member)) added += 1;
      zset.set(member, score);
    }
    return added;
  }

  async zrem(key, member) {
    return this.#live(key)?.delete(member) ? 1 : 0;
  }

  async zcard(key) {
    return this.#live(key)?.size ?? 0;
  }

  async zcount(key, min) {
    return [...(this.#live(key)?.values() ?? [])].filter((score) => score >= min).length;
  }

  /** Supports only the newest-first form the admin page uses. */
  async zrange(key, start, stop) {
    const sorted = [...(this.#live(key) ?? new Map())].sort((a, b) => b[1] - a[1]);
    return sorted.slice(start, stop + 1).flat();
  }

  pipeline() {
    const calls = [];
    const proxy = new Proxy(this, {
      get: (target, name) => {
        if (name === "exec") {
          return async () => {
            const results = [];
            for (const [method, args] of calls) results.push(await target[method](...args));
            return results;
          };
        }
        return (...args) => {
          calls.push([name, args]);
          return proxy;
        };
      },
    });
    return proxy;
  }
}
