import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { beforeEach, test } from "node:test";
import vm from "node:vm";

const source = await readFile(new URL("../extension/src/memory.js", import.meta.url), "utf8");
const DAY = 86400000;
const NOW = new Date(2027, 0, 20, 12).getTime(); // A Wednesday, midday local time.

let memory;
let stored;

beforeEach(() => {
  stored = {};
  let queue = Promise.resolve();
  const context = {
    LCH: {}, Date, Math, Object, Map, Set,
    navigator: { locks: { request: (_, run) => (queue = queue.then(run)) } },
    chrome: {
      storage: {
        local: {
          get: async (key) => structuredClone(key === null ? stored : { [key]: stored[key] }),
          set: async (values) => { await null; Object.assign(stored, JSON.parse(JSON.stringify(values))); },
          remove: async (key) => delete stored[key],
        },
      },
    },
  };
  vm.runInNewContext(source, context);
  memory = context.LCH.memory;
});

const plain = (value) => JSON.parse(JSON.stringify(value));
const problem = (slug) => ({ title: slug.toUpperCase(), difficulty: "Easy", tags: ["Array"] });
const check = (slug, type, now = NOW, firstThisRound = true) =>
  memory.edit(slug, problem(slug), (r) => memory.noteCheck(r, { type, label: type && `Label ${type}`, tip: "Tip", firstThisRound, now }));
const solve = (slug, hints, { saw = false, now = NOW, total = 6 } = {}) =>
  memory.edit(slug, problem(slug), (r) => memory.noteSolved(r, { hints, saw, total, now }));

test("the review date depends on how much help was needed", async () => {
  const gaps = [];
  for (const [i, [hints, saw]] of [[0, false], [1, false], [2, false], [3, false], [6, false], [1, true]].entries()) {
    gaps.push((await solve(`p${i}`, hints, { saw }))[`p${i}`].gap);
  }
  assert.deepEqual(gaps, [21, 7, 7, 3, 3, 2]);
});

test("solving again without help doubles the gap, up to 180 days", async () => {
  await solve("a", 3);
  const gaps = [];
  for (let i = 0; i < 7; i += 1) gaps.push((await solve("a", 0)).a.gap);
  assert.deepEqual(gaps, [6, 12, 24, 48, 96, 180, 180]);
  assert.equal((await solve("a", 2)).a.gap, 7, "needing help again shortens it");
});

test("opening the solution without solving still brings the problem back", async () => {
  const history = await memory.edit("a", problem("a"), (r) => memory.noteSolution(r, NOW));
  assert.equal(memory.reviews(history, NOW + DAY).due.length, 0);
  assert.equal(memory.reviews(history, NOW + 2 * DAY).due[0].slug, "a");
  assert.deepEqual(plain(memory.lastTime(history.a)), { solved: false, at: NOW, hints: 0, saw: true });
  assert.equal((await solve("a", 0)).a.gap, 21, "the first real solve is not treated as a repeat");
});

test("a problem is due from the start of its day", async () => {
  const history = await solve("a", 1);
  const morning = new Date(2027, 0, 27, 0, 5).getTime();
  assert.equal(memory.reviews(history, morning - DAY).due.length, 0);
  assert.equal(memory.reviews(history, morning - DAY).next.slug, "a");
  assert.equal(memory.reviews(history, morning).due.length, 1);
});

test("no pattern is shown before three checked problems", async () => {
  await check("a", "off_by_one");
  let history = await check("b", "off_by_one");
  assert.equal(memory.weakSpots(history).length, 0);
  assert.equal(memory.summary(history, NOW).missing, 1);
  history = await check("c", null);
  assert.deepEqual(plain(memory.weakSpots(history).map((s) => [s.type, s.count, s.of])), [["off_by_one", 2, 3]]);
});

test("a realistic ten-problem history gives the right weak spots", async () => {
  const seen = ["empty_input", "off_by_one", null, "empty_input", "duplicates", "off_by_one", "empty_input", null, "empty_input", "too_slow"];
  let history;
  for (const [i, type] of seen.entries()) history = await check(`p${i}`, type, NOW + i * 1000);
  assert.deepEqual(plain(memory.weakSpots(history).map((s) => [s.type, s.count, s.of])), [["empty_input", 4, 10], ["off_by_one", 2, 10]]);
  assert.deepEqual(plain(memory.weakSpots(history)[0].problems.map((p) => p.slug)), ["p8", "p6", "p3", "p0"]);
});

test("the same mistake twice on one problem counts once", async () => {
  await check("a", "off_by_one");
  await check("a", "off_by_one", NOW + 1000, false);
  await check("b", null);
  const history = await check("c", null);
  assert.equal(memory.weakSpots(history).length, 0);
});

test("old habits fade once ten newer problems are checked", async () => {
  for (const slug of ["old1", "old2", "old3"]) await check(slug, "off_by_one", NOW);
  let history;
  for (let i = 0; i < 9; i += 1) history = await check(`new${i}`, null, NOW + (i + 1) * 1000);
  assert.equal(memory.weakSpots(history).length, 0);
});

test("a clean second round clears the old mistake for that problem", async () => {
  await check("a", "off_by_one");
  await check("b", "off_by_one");
  await check("c", null);
  const history = await check("a", null, NOW + DAY, true);
  assert.equal(memory.weakSpots(history).length, 0);
});

test("a label the user rejects is removed and does not come back", async () => {
  await check("a", "off_by_one");
  await check("b", "off_by_one");
  await check("c", null);
  await memory.edit("a", null, (r) => memory.denyMistake(r, "off_by_one"));
  const history = await check("a", "off_by_one", NOW + 1000, false);
  assert.equal(memory.weakSpots(history).length, 0);
  assert.equal(history.a.title, "A", "keeps the title when no problem is passed");
});

test("warns only for a repeated mistake that is a main trap here", async () => {
  for (const slug of ["a", "b"]) await check(slug, "off_by_one");
  let history = await check("c", null);
  assert.equal(memory.warning(history, "new", ["duplicates", "off_by_one", "too_slow"]).type, "off_by_one");
  assert.equal(memory.warning(history, "new", ["duplicates", "too_slow", "off_by_one"]), null, "third most common is not enough");
  assert.equal(memory.warning(history, "new", []), null);
  assert.equal(memory.warning(history, "a", ["off_by_one"]), null, "the problem's own history does not count");
});

test("help per week needs two weeks with at least two solves", async () => {
  await solve("a", 5, { now: NOW - 7 * DAY });
  await solve("b", 0, { now: NOW - 7 * DAY, saw: true, total: 6 });
  let history = await solve("c", 2);
  assert.equal(memory.weeks(history).length, 0);
  history = await solve("d", 1);
  assert.deepEqual(plain(memory.weeks(history).map((w) => [w.solved, w.average])), [[2, 5.5], [2, 1.5]]);
});

test("changes from two tabs at once are both kept", async () => {
  await Promise.all([check("a", "off_by_one"), check("b", "duplicates"), solve("a", 2)]);
  const history = await memory.read();
  assert.deepEqual(Object.keys(history).sort(), ["a", "b"]);
  assert.equal(history.a.solves.length, 1);
  assert.ok(history.a.mistakes.off_by_one);
});

test("undo and delete", async () => {
  await solve("a", 1);
  const before = (await memory.read()).a;
  await solve("a", 0);
  assert.equal((await memory.restore("a", before)).a.solves.length, 1);
  assert.equal((await memory.restore("a", undefined)).a, undefined);
  await solve("b", 1);
  stored["p:b"] = { shown: 2, solved: NOW, checked: true, counted: ["solved"] };
  stored.accepted = true;
  await memory.clear();
  assert.deepEqual(plain(stored), { "p:b": { shown: 2 }, accepted: true }, "keeps settings and open hints, nothing else");
});

test("opening the solution after an old solve counts as the latest visit", async () => {
  await solve("a", 1);
  const history = await memory.edit("a", null, (r) => memory.noteSolution(r, NOW + 7 * DAY));
  assert.deepEqual(plain(memory.lastTime(history.a)), { solved: false, at: NOW + 7 * DAY, hints: 0, saw: true });
});

test("a problem solved without opening the card still gets a readable title", async () => {
  const history = await memory.edit("two-sum", null, (r) => memory.noteSolved(r, { hints: 0, saw: false, total: 0, now: NOW }));
  assert.equal(history["two-sum"].title, "Two Sum");
});
