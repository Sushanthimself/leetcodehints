/**
 * Backs up the database to a private file in backups/, which git ignores.
 *   npm run backup         saves every key. It only reads the database.
 *   npm run backup:check   restores the newest backup under a throwaway prefix, compares
 *                          every value, then deletes only the keys it just made.
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { Redis } from "@upstash/redis";

const folder = new URL("../backups/", import.meta.url);
const redis = new Redis({ url: process.env.UPSTASH_REDIS_REST_URL, token: process.env.UPSTASH_REDIS_REST_TOKEN, automaticDeserialization: false });
const THROWAWAY = /^(check|restore)-\d+:/;

const pairs = (list) => Object.fromEntries(Array.from({ length: list.length / 2 }, (_, i) => [list[i * 2], list[i * 2 + 1]]));
const asObject = (value) => (Array.isArray(value) ? pairs(value) : value || {});

const READ = {
  string: (key) => redis.get(key),
  hash: async (key) => asObject(await redis.hgetall(key)),
  set: async (key) => (await redis.smembers(key)).sort(),
  zset: async (key) => pairs((await redis.zrange(key, 0, -1, { withScores: true })).map(String)),
};
const WRITE = {
  string: (key, value) => redis.set(key, value),
  hash: (key, value) => redis.hset(key, value),
  set: (key, value) => redis.sadd(key, ...value),
  zset: (key, value) => redis.zadd(key, ...Object.entries(value).map(([member, score]) => ({ member, score: Number(score) }))),
};

async function allKeys(match = "*") {
  const keys = new Set();
  let cursor = "0";
  do {
    const [next, found] = await redis.scan(cursor, { match, count: 500 });
    found.forEach((key) => keys.add(key));
    cursor = String(next);
  } while (cursor !== "0");
  return [...keys];
}

async function save() {
  const entries = [];
  for (const key of (await allKeys()).filter((name) => !THROWAWAY.test(name))) {
    const type = await redis.type(key);
    if (type === "none") continue; // It expired while we were reading.
    if (!READ[type]) throw new Error(`Cannot back up "${key}": unknown type ${type}`);
    entries.push({ key, type, ttl: await redis.ttl(key), value: await READ[type](key) });
  }
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const file = new URL(`${new Date().toISOString().replace(/[:.]/g, "-")}.json`, folder);
  writeFileSync(file, JSON.stringify({ savedAt: new Date().toISOString(), entries }), { mode: 0o600, flag: "wx" });
  console.log(`Saved ${entries.length} keys to ${file.pathname}`);
}

async function check() {
  const newest = readdirSync(folder).filter((name) => name.endsWith(".json")).sort().at(-1);
  if (!newest) throw new Error("There is no backup yet. Run npm run backup first.");
  const { entries } = JSON.parse(readFileSync(new URL(newest, folder), "utf8"));
  const prefix = `restore-${Date.now()}:`;
  let same = 0;
  try {
    for (const { key, type, value } of entries) {
      await WRITE[type](prefix + key, value);
      await redis.expire(prefix + key, 600); // Cleans itself up even if this script is stopped.
      if (isDeepStrictEqual(await READ[type](prefix + key), value)) same += 1;
      else console.error(`Different after restoring: ${key}`);
    }
  } finally {
    const made = await allKeys(`${prefix}*`);
    for (let i = 0; i < made.length; i += 100) await redis.del(...made.slice(i, i + 100));
  }
  console.log(`${newest}: ${same} of ${entries.length} keys restored exactly.`);
  if (same !== entries.length) process.exitCode = 1;
}

const run = { save, check }[process.argv[2]];
if (!run) throw new Error("Use: npm run backup, or npm run backup:check");
await run();
