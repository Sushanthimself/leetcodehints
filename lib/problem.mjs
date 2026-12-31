/** Cleans what the extension sends and works out its cache identity. */
import { createHash } from "node:crypto";
import { HttpError } from "./http.mjs";

export const sha = (value, length = 16) => createHash("sha256").update(value).digest("hex").slice(0, length);

/** LeetCode's own language IDs, with the name used in prompts. */
export const LANGUAGES = {
  python3: "Python 3", python: "Python 2", java: "Java", cpp: "C++", c: "C", csharp: "C#",
  javascript: "JavaScript", typescript: "TypeScript", golang: "Go", kotlin: "Kotlin", swift: "Swift",
  rust: "Rust", ruby: "Ruby", php: "PHP", dart: "Dart", scala: "Scala", elixir: "Elixir",
  erlang: "Erlang", racket: "Racket", mysql: "MySQL", mssql: "MS SQL Server", oraclesql: "Oracle SQL",
  postgresql: "PostgreSQL", pythondata: "Python with pandas", bash: "Bash",
};

const ENTITIES = { nbsp: " ", lt: "<", gt: ">", amp: "&", quot: '"', apos: "'", le: "<=", ge: ">=", minus: "-", times: "x" };

export function htmlToText(html) {
  return html
    .replace(/<sup>/gi, "^")
    .replace(/<sub>/gi, "_")
    // [^<>] keeps these fast on hostile text such as thousands of "<" in a row.
    .replace(/<li[^<>]*>/gi, "\n- ")
    .replace(/<(br|\/p|\/pre|\/div|\/ul|\/ol|\/h\d)[^<>]*>/gi, "\n")
    .replace(/<[^<>]+>/g, "")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Math.min(Number(code), 0x10ffff)))
    .replace(/&([a-z]+);/gi, (match, name) => ENTITIES[name.toLowerCase()] ?? match)
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export const isSlug = (value) => typeof value === "string" && /^[a-z0-9-]{1,150}$/.test(value);

function text(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function parseSlug(value) {
  if (!isSlug(value)) {
    throw new HttpError(400, "bad_problem", "We could not recognise this problem.");
  }
  return value;
}

/** 16 characters is the older, shorter form. It finds no pack, so the extension asks for a new one. */
export const isHash = (value) => typeof value === "string" && /^([0-9a-f]{16}|[0-9a-f]{32})$/.test(value);

export function parseHash(value) {
  if (!isHash(value)) {
    throw new HttpError(400, "bad_problem", "We could not recognise this problem.");
  }
  return value;
}

export function parseLanguage(value) {
  if (!Object.hasOwn(LANGUAGES, value)) throw new HttpError(400, "bad_language", "This language is not supported yet.");
  return value;
}

export function parseProblem(body) {
  const slug = parseSlug(body.slug);
  const title = text(body.title, 200).replace(/^\d+\.\s*/, "");
  const difficulty = ["Easy", "Medium", "Hard"].includes(body.difficulty) ? body.difficulty : "Unknown";
  const statement = htmlToText(text(body.content, 40000)).slice(0, 12000);
  if (!title || statement.length < 40) {
    throw new HttpError(400, "bad_problem", "We could not read this problem. Refresh the page and try again.");
  }
  // The hash covers everything the prompt uses. Someone sending altered text
  // gets their own cache entry and cannot change what other people see.
  const hash = sha(JSON.stringify([title, difficulty, statement]), 32);
  return { slug, title, difficulty, statement, hash, fromPageData: body.source === "page" };
}

export function parseCode(value, max = 8000) {
  if (typeof value !== "string") throw new HttpError(400, "no_code", "We could not read your code from the editor.");
  if (value.length > max) throw new HttpError(413, "code_too_long", "This code is too long to check. The limit is 8,000 characters.");
  return value.split(/\r?\n/).map((line) => line.trimEnd()).join("\n").trim();
}
