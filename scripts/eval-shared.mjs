import { MemoryStore } from "../lib/memory-store.mjs";
import { setStore } from "../lib/store.mjs";
import { parseProblem } from "../lib/problem.mjs";
import { PROBLEMS } from "./eval-data.mjs";

process.env.INSTALL_SECRET ||= "evaluation-only-secret-0000000000000";
process.env.AI_CALLS_PER_DAY = "100000";
setStore(new MemoryStore()); // Evaluations never touch real data.

// USD per million tokens, input then output (thinking is billed as output).
// From ai.google.dev/gemini-api/docs/pricing. Flash uses its price from 1 Jan 2027.
const PRICES = { "gemini-3.8-flash": [1.5, 7.5], "gemini-3.5-flash-lite": [0.3, 2.5], "gemini-3.1-flash-lite": [0.25, 1.5] };

export function cost(model, usage) {
  const [input, output] = PRICES[model] || [0, 0];
  const out = (usage.candidatesTokenCount || 0) + (usage.thoughtsTokenCount || 0);
  return ((usage.promptTokenCount || 0) * input + out * output) / 1e6;
}

export function problem(slug) {
  const [title, difficulty, content] = PROBLEMS[slug];
  return parseProblem({ slug, title, difficulty, content, source: "page" });
}

export async function inBatches(items, size, run) {
  const results = [];
  for (let i = 0; i < items.length; i += size) results.push(...(await Promise.all(items.slice(i, i + size).map(run))));
  return results;
}
