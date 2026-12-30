/**
 * Redis access. Every key goes through k() so local runs can use a separate
 * prefix and never touch production data.
 */
import { Redis } from "@upstash/redis";
import { MemoryStore } from "./memory-store.mjs";

let store = null;

export function getStore() {
  if (store) return store;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (process.env.USE_MEMORY_STORE === "1") store = new MemoryStore();
  else if (url && token) store = new Redis({ url, token });
  else throw new Error("Redis is not configured");
  return store;
}

/** Tests swap in their own store. */
export function setStore(next) {
  store = next;
}

export function k(name) {
  return (process.env.KEY_PREFIX || "") + name;
}

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
