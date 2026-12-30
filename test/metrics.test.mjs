import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { call, freshStore } from "./helpers.mjs";
import adminHandler from "../api/admin.mjs";
import eventHandler from "../api/event.mjs";
import registerHandler from "../api/register.mjs";
import statsHandler from "../api/stats.mjs";
import { createInstall } from "../lib/auth.mjs";
import { heartbeat, readAdmin, readStats, recordActivity } from "../lib/metrics.mjs";

const MINUTE = 60_000;
const DAY = 1440 * MINUTE;
const START = Date.UTC(2027, 0, 4);

beforeEach(() => {
  freshStore();
  delete process.env.INTERNAL_INSTALL_IDS;
  delete process.env.REGISTRATIONS_PER_IP_PER_DAY;
});

test("someone counts as a user only after opening a hint", async () => {
  await heartbeat("a", START);
  await recordActivity("a", { interested: 1 }, START);
  assert.equal((await readStats(START)).users, 0);
  await recordActivity("a", { hints: 1, problems: 1 }, START);
  assert.equal((await readStats(START)).users, 1);
});

test("live drops after five minutes without a heartbeat", async () => {
  await recordActivity("a", { hints: 1 }, START);
  await recordActivity("b", { hints: 1 }, START);
  await heartbeat("a", START + 4 * MINUTE);
  const later = await readStats(START + 6 * MINUTE);
  assert.deepEqual([later.live, later.daily, later.users], [1, 2, 2]);
  assert.equal((await readStats(START + 10 * MINUTE)).live, 0);
  assert.equal((await readStats(START + 8 * DAY)).weekly, 0);
});

test("counts a return in week two once, and only in week two", async () => {
  for (const id of ["a", "b", "c"]) await recordActivity(id, { hints: 1 }, START);
  await recordActivity("a", { hints: 1 }, START + 8 * DAY);
  await recordActivity("a", { hints: 1 }, START + 9 * DAY);
  await recordActivity("b", { hints: 1 }, START + 2 * DAY);
  await recordActivity("c", { hints: 1 }, START + 20 * DAY);
  const [week] = (await readAdmin(START + 21 * DAY)).cohorts;
  assert.deepEqual([week.joined, week.returned], [3, 1]);
});

test("the re-solve claim stays hidden until there are 30 samples", async () => {
  await recordActivity("a", { hints: 1, resolves: 29, resolveFirstHints: 100, resolveSecondHints: 40 }, START);
  assert.equal((await readStats(START)).fewerHintsOnResolve, null);
  await recordActivity("a", { resolves: 1 }, START);
  assert.equal((await readStats(START)).fewerHintsOnResolve, 60);
});

test("tracks how often people reject a mistake label", async () => {
  await recordActivity("a", { hints: 1, checks: 40, labelled: 29, mislabelled: 3 }, START);
  assert.equal((await readStats(START)).labelsAccepted, null);
  await recordActivity("a", { labelled: 1 }, START);
  assert.equal((await readStats(START)).labelsAccepted, 90);
});

test("your own installs are left out of the numbers", async () => {
  const mine = createInstall();
  const theirs = createInstall();
  process.env.INTERNAL_INSTALL_IDS = `other, ${mine.id}`;
  for (const { token } of [mine, theirs]) await call(eventHandler, { token, body: { events: [{ type: "hint", first: true }] } });
  const { json } = await call(statsHandler, { method: "GET", url: "/api/stats" });
  assert.deepEqual([json.users, json.live, json.hints], [1, 1, 1]);
});

test("one request cannot inflate the numbers", async () => {
  const { token } = createInstall();
  await call(eventHandler, { token, body: { events: Array.from({ length: 500 }, () => ({ type: "hint" })) } });
  await call(eventHandler, { token, body: { events: [{ type: "resolve", firstHints: 1e9, secondHints: -5 }, { type: "__proto__" }, null] } });
  const { json } = await call(statsHandler, { method: "GET", url: "/api/stats" });
  assert.equal(json.hints, 20);
  assert.equal((await readAdmin()).totals.resolveFirstHints, 9);
});

test("invented installs are refused, and registration is limited per network", async () => {
  const forged = await call(eventHandler, { token: `u${"0".repeat(24)}.${"0".repeat(64)}`, body: { events: [{ type: "hint" }] } });
  assert.equal(forged.status, 401);
  process.env.REGISTRATIONS_PER_IP_PER_DAY = "2";
  const statuses = [];
  for (let i = 0; i < 3; i += 1) statuses.push((await call(registerHandler)).status);
  assert.deepEqual(statuses, [200, 200, 429]);
});

test("the admin page needs the password, and shows no full IDs", async () => {
  const { id, token } = createInstall();
  await call(eventHandler, { token, body: { events: [{ type: "hint", first: true }, { type: "check" }] } });
  assert.equal((await call(adminHandler, { method: "GET" })).status, 401);
  assert.equal((await call(adminHandler, { method: "GET", token: "wrong" })).status, 401);
  const { json, headers } = await call(adminHandler, { method: "GET", token: "test-admin-password" });
  assert.equal(headers["Cache-Control"], "no-store");
  assert.equal(json.users[0].hints, 1);
  assert.equal(json.users[0].checks, 1);
  assert.equal(JSON.stringify(json).includes(id), false);
});

test("badge output for the README", async () => {
  const { json, headers } = await call(statsHandler, { method: "GET", url: "/api/stats?badge=users" });
  assert.deepEqual([json.label, json.message], ["users", "0"]);
  assert.match(headers["Cache-Control"], /s-maxage=60/);
});
