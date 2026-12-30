/** Builds the Chrome Web Store zip from extension/ only. */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const { version } = JSON.parse(readFileSync(`${root}extension/manifest.json`, "utf8"));
const file = `${root}dist/leetcode-hints-${version}.zip`;
mkdirSync(`${root}dist`, { recursive: true });
rmSync(file, { force: true });
execFileSync("zip", ["-rqX", file, ".", "-x", "*.DS_Store"], { cwd: `${root}extension` });
console.log(file);
