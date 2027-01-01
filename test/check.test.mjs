import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { call, fakeGemini, freshStore, goodPack, problemBody } from "./helpers.mjs";
import checkHandler from "../api/check.mjs";
import hintHandler from "../api/hint.mjs";
import packHandler from "../api/pack.mjs";
import solutionHandler from "../api/solution.mjs";
import { createInstall } from "../lib/auth.mjs";
import { stripFences } from "../lib/gemini.mjs";
import { MISTAKE_TYPES } from "../lib/mistakes.mjs";

const STARTER = "class Solution:\n    def twoSum(self, nums, target):\n        ";
const review = (extra = {}) => ({ analysis: "private notes", status: "bug", mistakeType: "update_order", line: 3, nudge: "Try target 6 with [3].", ...extra });

let install;
let hash;
let store;

beforeEach(async () => {
  store = freshStore();
  delete process.env.CHECKS_PER_DAY;
  install = createInstall();
  fakeGemini(() => ({ json: goodPack() }));
  hash = (await call(packHandler, { body: problemBody(), token: install.token })).json.pack.hash;
});

const check = (code, extra = {}) =>
  call(checkHandler, { token: install.token, body: { slug: "two-sum", hash, language: "python3", code, starter: STARTER, ...extra } });

test("returns a nudge, a line and a mistake type, but not the analysis", async () => {
  fakeGemini(() => ({ json: review() }));
  const { json } = await check("a\nb\nc");
  assert.deepEqual(json, { status: "bug", mistakeType: "update_order", mistakeLabel: "Update order", mistakeTip: MISTAKE_TYPES.update_order[2], line: 3, nudge: "Try target 6 with [3].", checksLeft: 9 });
});

test("every mistake type has a label, a meaning and a habit to try", () => {
  for (const [id, entry] of Object.entries(MISTAKE_TYPES)) assert.ok(entry.length === 3 && entry.every((text) => text.length > 5), id);
  assert.equal(new Set(Object.values(MISTAKE_TYPES).map((e) => e[0])).size, Object.keys(MISTAKE_TYPES).length);
});

test("untouched starter code costs nothing", async () => {
  const calls = fakeGemini(() => ({ json: review() }));
  const { json } = await check(`${STARTER}\n\n`);
  assert.equal(json.status, "not_started");
  assert.equal(json.checksLeft, 10);
  assert.equal(calls.length, 0);
});

test("checking the same code twice uses one check", async () => {
  const calls = fakeGemini(() => ({ json: review() }));
  await check("a\nb\nc");
  const again = (await check("a  \r\nb\r\nc")).json;
  assert.equal(again.checksLeft, 9);
  assert.equal(again.mistakeLabel, "Update order");
  assert.equal(calls.length, 1);
});

test("a failed check is given back", async () => {
  fakeGemini(() => ({ httpStatus: 503 }));
  assert.equal((await check("a")).status, 502);
  fakeGemini(() => ({ json: review({ line: 0 }) }));
  assert.equal((await check("a")).json.checksLeft, 9);
});

test("stops at the daily limit", async () => {
  process.env.CHECKS_PER_DAY = "2";
  fakeGemini(() => ({ json: review() }));
  await check("one");
  await check("two");
  const blocked = await check("three");
  assert.equal(blocked.status, 429);
  assert.equal(blocked.json.code, "limit_check");
});

test("correct code never gets a mistake attached", async () => {
  fakeGemini(() => ({ json: review({ status: "looks_correct", mistakeType: "duplicates" }) }));
  const { json } = await check("a\nb\nc");
  assert.equal(json.mistakeType, null);
  assert.equal(json.line, null);
});

test("user code is never stored", async () => {
  fakeGemini(() => ({ json: review() }));
  await check("my_secret_variable = 1");
  assert.equal(JSON.stringify([...store.data]).includes("my_secret_variable"), false);
});

test("solutions are stored per language with fences removed", async () => {
  const calls = fakeGemini(() => ({ text: "```python\nclass Solution:\n    x = 1\n```" }));
  const get = () => call(solutionHandler, { token: install.token, body: { slug: "two-sum", hash, language: "python3", starter: STARTER } });
  assert.deepEqual((await get()).json, { code: "class Solution:\n    x = 1", cached: false });
  assert.equal((await get()).json.cached, true);
  assert.equal(calls.length, 1);
});

test("strips only a fence that wraps the whole answer", () => {
  assert.equal(stripFences("```\na\n\nb\n```\n"), "a\n\nb");
  assert.equal(stripFences("x = '```'"), "x = '```'");
});

test("old extension versions still work, and cannot poison each other", async () => {
  const calls = fakeGemini((request) => ({ text: request.contents[0].parts[0].text.includes("EVIL") ? "bad hint" : "good hint" }));
  const old = (extra = {}) =>
    call(hintHandler, { body: { problemTitle: "Two Sum", problemDescription: "Find two numbers.", hintNumber: 1, previousHints: [], ...extra } });
  assert.equal((await old({ problemDescription: "EVIL" })).json.hint, "bad hint");
  assert.deepEqual((await old()).json, { hint: "good hint", cached: false });
  assert.deepEqual((await old()).json, { hint: "good hint", cached: true });
  assert.equal(calls.length, 2);
});

test("a nudge about slow code never names the technique", async () => {
  const ask = async (extra, code) => {
    fakeGemini(() => ({ json: review(extra) }));
    return (await check(code)).json.nudge;
  };
  const spoiler = "How could a hash map avoid the second loop?";
  assert.equal(await ask({ mistakeType: "too_slow", nudge: spoiler }, "for a\n  for b"), MISTAKE_TYPES.too_slow[2]);
  assert.equal(await ask({ status: "wrong_approach", mistakeType: "duplicates", nudge: spoiler }, "sort first"), "Try [3,3].", "the pack's own nudge for that mistake");
  assert.equal(await ask({ status: "wrong_approach", mistakeType: "none", nudge: spoiler }, "guess"), MISTAKE_TYPES.wrong_approach[2]);
  assert.equal(await ask({ mistakeType: "too_slow", nudge: "How many steps for 10,000 numbers?" }, "for c"), "How many steps for 10,000 numbers?");
});

test("a nudge may name the technique once the user has found it", async () => {
  const nudge = "What is in the hash map when you reach the first number?";
  fakeGemini(() => ({ json: review({ nudge }) }));
  assert.equal((await check("seen = {}")).json.nudge, nudge);
  fakeGemini(() => ({ json: review({ mistakeType: "too_slow", nudge }) }));
  assert.equal((await check("# rebuild the hash map every time")).json.nudge, nudge);
});

test("the AI is told that wrong answers come before speed", async () => {
  const calls = fakeGemini(() => ({ json: review() }));
  await check("a\nb");
  const { system_instruction: system, contents, generationConfig } = calls[0].request;
  assert.match(system.parts[0].text, /Wrong answers come before speed/);
  assert.match(contents[0].parts[0].text, /Words that give the technique away: Hash map lookup, hash map, dictionary/);
  const order = generationConfig.responseSchema.propertyOrdering;
  assert.ok(order.indexOf("failingInput") < order.indexOf("mistakeType"), "it looks for a failing input before it picks a label");
});
