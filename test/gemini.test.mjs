/** How AI calls are retried. Time is faked, so slow answers take no real time. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { beforeEach, mock, test } from "node:test";
import { freshStore } from "./helpers.mjs";
import { WHILE_WAITING, backupModel, generate, mainModel } from "../lib/gemini.mjs";

const models = [mainModel(), backupModel()];
const answer = () => Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: "yes" }] } }] });
const refuse = (status) => new Response(JSON.stringify({ error: { message: "nope" } }), { status });

let now;
let calls;

/** Each reply is [seconds, response]. A reply slower than the caller's timeout becomes a timeout. */
function gemini(replies) {
  calls = [];
  globalThis.fetch = async (url, { signal }) => {
    const model = models.find((name) => String(url).includes(name));
    const [seconds, make] = replies[calls.length] || [0.1, () => refuse(503)];
    calls.push({ model: model === mainModel() ? "main" : "backup", at: now / 1000, limit: signal.limit / 1000 });
    now += Math.min(seconds * 1000, signal.limit);
    if (seconds * 1000 > signal.limit) throw Object.assign(new Error("timed out"), { name: "TimeoutError" });
    return make();
  };
}

const ask = (extra = {}) => generate({ models, system: "s", prompt: "p", ...WHILE_WAITING, ...extra });
const order = () => calls.map((c) => c.model).join(" ");

beforeEach(() => {
  mock.restoreAll();
  freshStore();
  now = 0;
  mock.method(Date, "now", () => now);
  mock.method(AbortSignal, "timeout", (limit) => ({ limit }));
  mock.method(globalThis, "setTimeout", (done, ms) => {
    now += ms;
    queueMicrotask(done);
  });
});

test("a busy model is not waited for: the backup is asked at once", async () => {
  gemini([[8, () => refuse(503)], [2, answer]]);
  assert.equal((await ask()).text, "yes");
  assert.equal(order(), "main backup");
  assert.equal(calls[1].at, 8);
});

test("when both are busy, both get another go after a short pause", async () => {
  gemini([[0.5, () => refuse(503)], [0.5, () => refuse(503)], [0.5, () => refuse(503)], [2, answer]]);
  assert.equal((await ask()).text, "yes");
  assert.equal(order(), "main backup main backup");
});

test("a model that hangs leaves time for the backup, and is not asked again", async () => {
  gemini([[60, answer], [60, answer]]);
  await assert.rejects(ask(), { code: "ai_unavailable", paid: true });
  assert.equal(order(), "main backup");
  assert.ok(calls[1].limit >= 8, "enough for a normal answer");
});

test("whatever goes wrong, the server is done before the extension gives up", async () => {
  const source = await readFile(new URL("../extension/background.js", import.meta.url), "utf8");
  const patience = Number(/TIMEOUT_MS = (\d+)/.exec(source)[1]);
  for (const seconds of [0.1, 2, 5, 8, 11.9, 60]) {
    now = 0;
    gemini(Array.from({ length: 20 }, () => [seconds, () => refuse(503)]));
    await assert.rejects(ask(), { code: "ai_unavailable" });
    assert.ok(now <= patience - 3000, `${seconds}s per try took ${now / 1000}s`);
    assert.ok(calls.length <= 6);
  }
});

test("quota errors go to the backup, and a bad key stops everything", async () => {
  gemini([[0.1, () => refuse(429)], [0.1, () => refuse(429)]]);
  await assert.rejects(ask(), { paid: false });
  assert.equal(order(), "main backup");
  gemini([[0.1, () => refuse(403)]]);
  await assert.rejects(ask(), { paid: false });
  assert.equal(order(), "main");
});
