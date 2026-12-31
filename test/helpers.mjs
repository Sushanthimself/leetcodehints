import { MemoryStore } from "../lib/memory-store.mjs";
import { setStore } from "../lib/store.mjs";

process.env.INSTALL_SECRET = "test-secret-test-secret-test-secret";
process.env.ADMIN_TOKEN = "test-admin-password";
process.env.GEMINI_API_KEY = "test-key";
console.warn = () => {};
console.error = () => {};

export function freshStore(now) {
  const store = new MemoryStore(now);
  setStore(store);
  return store;
}

export async function call(handler, { method = "POST", body = {}, token, ip = "10.0.0.1", url = "/", origin, contentType = "application/json", brokenBody = false } = {}) {
  const res = { status: 0, headers: {}, body: "" };
  res.writeHead = (status, headers = {}) => Object.assign(res, { status, headers }) && res;
  res.end = (text = "") => ((res.body = text), res);
  const headers = { "x-forwarded-for": ip, ...(method === "POST" ? { "content-type": contentType } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}), ...(origin ? { origin } : {}) };
  const req = { method, headers, url, body };
  // Vercel throws when broken JSON is read.
  if (brokenBody) Object.defineProperty(req, "body", { get: () => JSON.parse("{") });
  await handler(req, res);
  return { status: res.status, headers: res.headers, json: res.body ? JSON.parse(res.body) : null };
}

/** Replaces fetch with canned Gemini answers and counts the calls. */
export function fakeGemini(answer) {
  const calls = [];
  globalThis.fetch = async (url, options) => {
    const request = JSON.parse(options.body);
    calls.push({ url: String(url), request });
    const reply = answer(request, calls.length, String(url));
    if (reply.httpStatus) return new Response(JSON.stringify({ error: { message: "nope" } }), { status: reply.httpStatus });
    const text = typeof reply.text === "string" ? reply.text : JSON.stringify(reply.json);
    return Response.json({ candidates: [{ finishReason: reply.finish || "STOP", content: { parts: [{ text }] } }] });
  };
  return calls;
}

export const STATEMENT = "<p>Given an array <code>nums</code> and an integer <code>target</code>, return the indices of two numbers that add up to it.</p>";

export const problemBody = (extra = {}) => ({ slug: "two-sum", title: "1. Two Sum", difficulty: "Easy", content: STATEMENT, source: "page", ...extra });

export function goodPack(extra = {}) {
  const hint = (stage, text, deeper) => ({ stage, text, deeper });
  return {
    approach: "Walk once and look up the complement.",
    referenceSolution: "class Solution:\n    pass",
    complexity: { time: "O(n)", space: "O(n)" },
    pattern: "Hash map lookup",
    spoilerTerms: ["hash map", "dictionary"],
    mistakes: [
      { type: "update_order", symptom: "Stores before checking", nudge: "Could it match itself?" },
      { type: "duplicates", symptom: "Loses equal values", nudge: "Try [3,3]." },
    ],
    edgeCases: ["two equal numbers"],
    hints: [
      hint("nudge", "What partner does each number need?", "With target 9, the value 2 is waiting for one specific number."),
      hint("nudge", "Which question do you ask again and again while scanning?", "Notice how a slow version searches everything for each element."),
      hint("approach", "A hash map answers membership questions instantly.", "Lookups cost constant time on average."),
      hint("strategy", "Go left to right and remember values already passed.", "Store each value with its position as you move."),
      hint("detail", "Check for the complement before storing the current value.", "Otherwise 3 could pair with itself when the target is 6."),
    ],
    ...extra,
  };
}
