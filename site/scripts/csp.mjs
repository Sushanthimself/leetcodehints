/**
 * Runs after "next build". Lists the exact inline scripts of each page in a
 * Content-Security-Policy tag, so the browser refuses any script we did not write.
 * vercel.json sends the rest of the policy as a header. The browser applies both.
 */
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const out = join(import.meta.dirname, "..", "out");
const CHARSET = /<meta charset="utf-8"\s*\/?>/i;

for (const name of readdirSync(out, { recursive: true }).filter((file) => file.endsWith(".html"))) {
  const file = join(out, name);
  const html = readFileSync(file, "utf8");
  const inline = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map((match) => match[1]);
  const hashes = [...new Set(inline.map((code) => `'sha256-${createHash("sha256").update(code).digest("base64")}'`))];
  if (!CHARSET.test(html)) throw new Error(`${name} has no charset tag to place the policy after`);
  const tag = `<meta http-equiv="Content-Security-Policy" content="script-src 'self' ${hashes.join(" ")}">`;
  writeFileSync(file, html.replace(CHARSET, (charset) => charset + tag));
  console.log(`${name}: ${hashes.length} inline scripts allowed`);
}
