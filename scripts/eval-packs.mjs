/** Writes hint packs for 10 problems on each model. Usage: npm run eval:packs [out.json] */
import { writeFile } from "node:fs/promises";
import { backupModel, mainModel } from "../lib/gemini.mjs";
import { writePack } from "../lib/packs.mjs";
import { PROBLEMS } from "./eval-data.mjs";
import { cost, inBatches, problem } from "./eval-shared.mjs";

const slugs = process.env.SLUGS?.split(",") || Object.keys(PROBLEMS);
const all = {};
for (const model of (process.env.MODELS || `${mainModel()},${backupModel()}`).split(",")) {
  const rows = await inBatches(slugs, Number(process.env.PARALLEL) || 3, async (slug) => {
    const started = Date.now();
    try {
      const { pack, faults, usage } = await writePack(problem(slug), [model]);
      const spent = usage.reduce((sum, u) => sum + cost(model, u), 0);
      return { slug, seconds: (Date.now() - started) / 1000, attempts: usage.length, faults, spent, pack };
    } catch (err) {
      return { slug, seconds: (Date.now() - started) / 1000, error: (err.cause || err).message.replace(/\s+/g, " ").slice(0, 400) };
    }
  });
  all[model] = rows;
  const good = rows.filter((r) => r.pack);
  console.log(`\n${model}: ${good.length}/${rows.length} written, ${good.filter((r) => !r.faults.length).length} with no faults`);
  for (const r of rows) console.log(`  ${r.slug.slice(0, 32).padEnd(33)} ${r.seconds.toFixed(1).padStart(5)}s  ${r.error || `attempts ${r.attempts}, $${r.spent.toFixed(4)}${r.faults.length ? `, ${r.faults.join("; ")}` : ""}`}`);
  if (good.length) console.log(`  average $${(good.reduce((sum, r) => sum + r.spent, 0) / good.length).toFixed(4)} per problem`);
}
if (process.argv[2]) await writeFile(process.argv[2], JSON.stringify(all, null, 2));
