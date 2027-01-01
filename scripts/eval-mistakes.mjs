/**
 * Does "Check my code" name the right mistake, without giving the technique away?
 * Usage: npm run eval:mistakes [out.json]. MAIN_MODEL picks the model to test.
 *
 * PACE (requests per minute) keeps free-tier keys under their limit. The run
 * stops at the first daily-quota error, so it cannot use up a shared key.
 */
import { readFile, writeFile } from "node:fs/promises";
import { reviewCode } from "../lib/check.mjs";
import { mainModel } from "../lib/gemini.mjs";
import { spoilerIn, spoilersOf, writePack } from "../lib/packs.mjs";
import { SAMPLES } from "./eval-data.mjs";
import { cost, problem } from "./eval-shared.mjs";

const PACKS_FILE = process.env.PACKS_FILE;
const gap = 60000 / (Number(process.env.PACE) || 12);
const models = [mainModel()];
const packs = PACKS_FILE ? JSON.parse(await readFile(PACKS_FILE, "utf8").catch(() => "{}")) : {};
let nextSlot = Date.now();
let stopped = null;

async function paced(run) {
  for (let attempt = 0; attempt < 3 && !stopped; attempt += 1) {
    const wait = Math.max(0, nextSlot - Date.now());
    nextSlot = Math.max(nextSlot, Date.now()) + gap;
    await new Promise((resolve) => setTimeout(resolve, wait));
    if (stopped) break;
    try {
      return await run();
    } catch (err) {
      const reason = (err.cause || err).message;
      if (/per day|PerDay/i.test(reason)) stopped = reason.replace(/\s+/g, " ").slice(0, 300);
      else if (attempt === 2) return { error: reason.split("\n")[0].slice(0, 160) };
    }
  }
  return { error: "stopped" };
}

const slugs = [...new Set(SAMPLES.map((s) => s.slug))];
await Promise.all(slugs.filter((slug) => !packs[slug]).map(async (slug) => {
  const result = await paced(() => writePack(problem(slug), models));
  if (result.pack) packs[slug] = result.pack;
}));
if (PACKS_FILE) await writeFile(PACKS_FILE, JSON.stringify(packs, null, 2));

let spent = 0;
const rows = await Promise.all(SAMPLES.map(async (sample) => {
  if (!packs[sample.slug]) return { ...sample, error: "no pack" };
  const result = await paced(() => reviewCode({ pack: packs[sample.slug], language: sample.language, code: sample.code }, models));
  if (result.error) return { ...sample, error: result.error };
  spent += cost(models[0], result.usage);
  const { status, mistakeType, line, nudge } = result.review;
  const got = mistakeType || (status === "looks_correct" ? "correct" : status);
  const spoiler = ["too_slow", "wrong_approach"].some((label) => [got, status].includes(label)) && spoilerIn(nudge, spoilersOf(packs[sample.slug], sample.code));
  return { ...sample, got, line, nudge, spoiler: spoiler || undefined, right: sample.ok.includes(got) };
}));

const answered = rows.filter((r) => !r.error);
const buggy = answered.filter((r) => r.ok[0] !== "correct");
const clean = answered.filter((r) => r.ok[0] === "correct");
const share = (list) => `${list.filter((r) => r.right).length}/${list.length} (${Math.round((100 * list.filter((r) => r.right).length) / (list.length || 1))}%)`;

for (const r of rows) console.log(`${r.error ? "ERR" : r.right ? " ok" : "BAD"}  ${r.slug.slice(0, 26).padEnd(27)} expected ${r.ok.join("|").padEnd(34)} got ${r.error || r.got}\n       ${r.nudge || ""}`);
console.log(`\nRight mistake type: ${share(buggy)}   Correct code recognised: ${share(clean)}`);
console.log(`Bug missed entirely: ${buggy.filter((r) => ["correct", "on_track"].includes(r.got)).length}   Slow and wrong, but only called slow: ${buggy.filter((r) => r.got === "too_slow" && !r.ok.includes("too_slow")).length}   Technique given away: ${answered.filter((r) => r.spoiler).length}   Not answered: ${rows.length - answered.length}`);
if (answered.length) console.log(`Average $${(spent / answered.length).toFixed(5)} per check`);
if (stopped) console.log(`Stopped early: ${stopped}`);
if (process.argv[2]) await writeFile(process.argv[2], JSON.stringify(rows, null, 2));
