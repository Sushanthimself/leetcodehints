/** Each test is an attack that must fail. */
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { beforeEach, test } from "node:test";
import { call, fakeGemini, freshStore, goodPack, problemBody } from "./helpers.mjs";
import { createInstall } from "../lib/auth.mjs";
import { stripFences } from "../lib/gemini.mjs";
import { clientIp } from "../lib/http.mjs";
import { requireQuota } from "../lib/limits.mjs";
import { parseProblem } from "../lib/problem.mjs";

const names = (await readdir(new URL("../api/", import.meta.url))).filter((f) => f.endsWith(".mjs")).map((f) => f.slice(0, -4));
const api = Object.fromEntries(await Promise.all(names.map(async (name) => [name, (await import(`../api/${name}.mjs`)).default])));

// Needs no install: register gives one out, hint is for version 2, stats is public, admin has its own password.
const OPEN = ["register", "hint", "stats", "admin"];
const PRIVATE = names.filter((name) => !OPEN.includes(name));

const LIMITS = ["AI_CALLS_PER_DAY", "AI_CALLS_PER_IP_PER_DAY", "GENERATIONS_PER_DAY", "GENERATIONS_PER_IP_PER_DAY", "CHECKS_PER_DAY", "CHECKS_PER_IP_PER_DAY", "EVENTS_PER_DAY", "LEGACY_HINTS_PER_DAY", "REQUESTS_PER_IP_PER_MINUTE"];
const review = { analysis: "a", status: "bug", mistakeType: "duplicates", line: 1, nudge: "n" };
const answers = (request) => {
  const fields = request.generationConfig.responseSchema?.properties;
  if (!fields) return { text: "class Solution: pass" };
  return { json: fields.nudge ? review : goodPack() };
};

let store;
let calls;
beforeEach(() => {
  store = freshStore();
  calls = fakeGemini(answers);
  LIMITS.forEach((name) => delete process.env[name]);
  process.env.REQUESTS_PER_IP_PER_MINUTE = "100000";
});

const keys = (start) => [...store.data.keys()].filter((key) => key.startsWith(start));
const hint = { type: "hint", first: true };
const openPack = async (install, extra, ip) => (await call(api.pack, { token: install.token, body: problemBody(extra), ip })).json.pack;

test("visitors without an ID, and with a forged or swapped one, are refused everywhere", async () => {
  const [a, b] = [createInstall(), createInstall()];
  const swapped = `${a.id}.${b.token.split(".")[1]}`;
  const forged = `${a.id}.${"0".repeat(64)}`;
  assert.deepEqual(PRIVATE.sort(), ["check", "event", "forget", "pack", "solution"], "a new endpoint must be added to one of the two lists");
  for (const name of PRIVATE) {
    for (const token of [undefined, "", swapped, forged, `${a.id}.`, "null", "__proto__"]) {
      assert.equal((await call(api[name], { token, body: problemBody() })).status, 401, `${name} with ${token}`);
    }
  }
  assert.equal(calls.length, 0);
  assert.equal(store.data.size, 0, "nothing was written");
});

test("someone else cannot delete or change my activity", async () => {
  const [me, stranger] = [createInstall(), createInstall()];
  for (const { token } of [me, stranger]) await call(api.event, { token, body: { events: [hint] } });
  const mine = structuredClone(store.data.get(`m:user:${me.id}`));

  await call(api.forget, { token: stranger.token, body: { id: me.id, installId: me.id, token: me.token } });
  await call(api.event, { token: createInstall().token, body: { installId: me.id, id: me.id, events: [{ ...hint, installId: me.id }] } });
  await call(api.forget, { body: { id: me.id } });
  assert.deepEqual(store.data.get(`m:user:${me.id}`), mine);
  assert.equal(store.data.has(`m:user:${stranger.id}`), false);
});

test("deleting my activity leaves no trace of my ID outside today's limit counters", async () => {
  const me = createInstall();
  const pack = await openPack(me);
  await call(api.event, { token: me.token, body: { events: [hint, { type: "check" }, { type: "rate", slug: "two-sum", hash: pack.hash, hint: 1, up: true }] } });
  assert.equal((await call(api.forget, { token: me.token })).status, 200);
  await call(api.event, { token: me.token, body: {} }); // A late signal must not bring it back.
  const left = [...store.data].filter(([key, value]) => (key + JSON.stringify(value instanceof Map || value instanceof Set ? [...value] : value)).includes(me.id));
  assert.ok(left.every(([key]) => key.startsWith("lim:")), String(left.map(([key]) => key)));
  assert.ok(left.every(([key]) => store.expiry.get(key) <= Date.now() + 86400_000));
});

test("the admin password cannot be guessed at speed, one by one or all at once", async () => {
  const admin = (token, ip) => call(api.admin, { method: "GET", token, ip }).then((r) => r.status);
  const burst = await Promise.all(Array.from({ length: 60 }, (_, i) => admin(`guess-number-${i}`, "9.9.9.9")));
  assert.equal(burst.filter((status) => status === 401).length, 20);
  assert.equal(await admin("test-admin-password", "9.9.9.9"), 429, "a lucky guess after the limit is refused too");
  for (let i = 0; i < 40; i += 1) assert.equal(await admin("test-admin-password", "1.2.3.4"), 200, "the owner is not limited");
});

test("the admin page is off when its password is missing or short", async () => {
  const kept = process.env.ADMIN_TOKEN;
  for (const value of ["", "short"]) {
    process.env.ADMIN_TOKEN = value;
    assert.equal((await call(api.admin, { method: "GET", token: value })).status, 503);
  }
  process.env.ADMIN_TOKEN = kept;
});

test("registering many installs does not get around the network limits", async () => {
  process.env.GENERATIONS_PER_IP_PER_DAY = "5";
  process.env.CHECKS_PER_IP_PER_DAY = "4";
  const pack = await openPack(createInstall(), {}, "1.1.1.1");
  calls.length = 0;
  const statuses = { solution: [], check: [] };
  for (let i = 0; i < 8; i += 1) {
    const { token } = createInstall();
    const body = { slug: "two-sum", hash: pack.hash, language: "python3" };
    statuses.solution.push((await call(api.solution, { token, ip: "9.9.9.9", body: { ...body, starter: `x${i}` } })).status);
    statuses.check.push((await call(api.check, { token, ip: "9.9.9.9", body: { ...body, code: `y${i}` } })).status);
  }
  assert.equal(statuses.solution.filter((s) => s === 200).length, 5);
  assert.equal(statuses.check.filter((s) => s === 200).length, 4);
  assert.equal(calls.length, 9);
});

test("ten requests at once cannot spend the same check twice", async () => {
  process.env.CHECKS_PER_DAY = "3";
  const me = createInstall();
  const { hash } = await openPack(me);
  const all = await Promise.all(Array.from({ length: 10 }, (_, i) => call(api.check, { token: me.token, body: { slug: "two-sum", hash, language: "python3", code: `z${i}` } })));
  assert.equal(all.filter((r) => r.status === 200).length, 3);
});

test("the daily cap counts every paid AI call, retries included, and then stops", async () => {
  process.env.AI_CALLS_PER_DAY = "3";
  calls = fakeGemini(() => ({ text: "cut off", finish: "MAX_TOKENS" }));
  const statuses = [];
  for (let i = 0; i < 6; i += 1) statuses.push((await call(api.pack, { token: createInstall().token, body: problemBody({ slug: `p-${i}` }), ip: `10.1.0.${i}` })).status);
  assert.equal(calls.length, 3);
  assert.deepEqual(statuses.slice(-4), [429, 429, 429, 429]);
});

test("an AI outage does not use up the daily cap", async () => {
  process.env.AI_CALLS_PER_DAY = "4";
  fakeGemini(() => ({ httpStatus: 429 }));
  for (let i = 0; i < 5; i += 1) await call(api.pack, { token: createInstall().token, body: problemBody({ slug: `p-${i}` }) });
  fakeGemini(answers);
  assert.equal((await call(api.pack, { token: createInstall().token, body: problemBody() })).status, 200);
});

test("the old open endpoint can only use a small share of the cap", async () => {
  process.env.LEGACY_HINTS_PER_DAY = "3";
  const ask = (i) => call(api.hint, { ip: `10.2.0.${i}`, body: { problemTitle: "T", problemDescription: `D${i}`, hintNumber: 1 } });
  const statuses = [];
  for (let i = 0; i < 6; i += 1) statuses.push((await ask(i)).status);
  assert.deepEqual(statuses, [200, 200, 200, 429, 429, 429]);
});

test("a flood is refused before it reaches the database", async () => {
  process.env.REQUESTS_PER_IP_PER_MINUTE = "10";
  let commands = 0;
  const incrby = store.incrby.bind(store);
  store.incrby = (...args) => (commands++, incrby(...args));
  const statuses = [];
  for (let i = 0; i < 50; i += 1) statuses.push((await call(api.register, { ip: "7.7.7.7" })).status);
  assert.equal(statuses.filter((s) => s === 200).length, 10);
  assert.equal(commands, 10);
  assert.equal((await call(api.register, { ip: "7.7.7.8" })).status, 200, "other networks are not affected");
});

test("changing the address does not skip the memory of the public numbers", async () => {
  let reads = 0;
  const zcard = store.zcard.bind(store);
  store.zcard = (...args) => (reads++, zcard(...args));
  for (let i = 0; i < 20; i += 1) await call(api.stats, { method: "GET", url: `/api/stats?x=${i}` });
  assert.equal(reads, 1);
});

test("events are counted one by one, and signals are not written more than once a minute", async () => {
  process.env.EVENTS_PER_DAY = "50";
  const { token, id } = createInstall();
  const statuses = [];
  for (let i = 0; i < 5; i += 1) statuses.push((await call(api.event, { token, body: { events: Array(20).fill(hint) } })).status);
  assert.deepEqual(statuses, [200, 200, 429, 429, 429]);
  let writes = 0;
  const zadd = store.zadd.bind(store);
  store.zadd = (...args) => (writes++, zadd(...args));
  for (let i = 0; i < 10; i += 1) await call(api.event, { token, body: {} });
  assert.equal(writes, 1);
  assert.equal(store.data.get(`m:user:${id}`).hints, 40);
});

test("ratings for problems that do not exist are not stored", async () => {
  const me = createInstall();
  const { hash } = await openPack(me);
  const rate = (slug, value) => ({ type: "rate", slug, hash: value, hint: 1, up: true });
  await call(api.event, { token: me.token, body: { events: [rate("made-up", "0".repeat(32)), rate("made-up", "0".repeat(16)), rate("two-sum", "f".repeat(32)), rate("../../m:users", hash), rate({ a: 1 }, [hash]), rate("two-sum", hash)] } });
  assert.deepEqual(keys("rating:"), [`rating:two-sum:${hash}`]);
});

test("other websites cannot use the API from a visitor's browser", async () => {
  for (const name of names) {
    for (const origin of ["https://evil.example", "https://leetcode.com", "null", "chrome-extension://short", `https://evil.example/chrome-extension://${"a".repeat(32)}`]) {
      const { headers } = await call(api[name], { method: "OPTIONS", origin });
      assert.equal(headers["Access-Control-Allow-Origin"], undefined, `${name} from ${origin}`);
    }
  }
  const origin = `chrome-extension://${"a".repeat(32)}`;
  assert.equal((await call(api.hint, { method: "OPTIONS", origin })).headers["Access-Control-Allow-Origin"], origin);
  assert.equal((await call(api.admin, { method: "OPTIONS", origin })).headers["Access-Control-Allow-Origin"], undefined);
});

test("broken and hostile requests get a short refusal, never a server error", async () => {
  const { token } = createInstall();
  const hash = "a".repeat(32);
  const good = { slug: "two-sum", hash, language: "python3", code: "x", starter: "" };
  const bodies = [null, [], "text", { slug: ["two-sum"] }, { ...good, slug: "a:b*" }, { ...good, hash: `${hash}\n` }, { ...good, hash: "*" }, { ...good, language: "constructor" }, { ...good, language: "__proto__" }, { ...good, code: { $ne: 1 } }, { ...good, code: "x".repeat(8001) }, { ...good, starter: 5 }];
  for (const name of ["pack", "check", "solution"]) {
    for (const body of bodies) {
      const { status, json } = await call(api[name], { token, body });
      assert.ok(status >= 400 && status < 500, `${name} answered ${status} to ${JSON.stringify(body)?.slice(0, 60)}`);
      assert.ok(json.error.length < 120 && !/\bat |node:|\/lib\//.test(json.error));
    }
    assert.equal((await call(api[name], { token, brokenBody: true })).status, 400);
  }
  assert.equal(calls.length, 0);
});

test("a database failure is not explained to the visitor", async () => {
  store.pipeline = () => {
    throw new Error("connect to https://secret-host.upstash.io with token abc failed");
  };
  const { status, json } = await call(api.stats, { method: "GET", url: "/api/stats" });
  assert.equal(status, 500);
  assert.doesNotMatch(JSON.stringify(json), /upstash|token/);
});

test("text made to be slow is read quickly", () => {
  for (const content of ["<sup>".repeat(8000), "<".repeat(40000), "<br".repeat(13333), "<li".repeat(13333), "&#".repeat(20000), " \n".repeat(20000)]) {
    const start = performance.now();
    try {
      parseProblem({ slug: "a", title: "b", content });
    } catch {}
    assert.ok(performance.now() - start < 60, content.slice(0, 5));
  }
});

test("one IPv6 connection counts as one network", () => {
  const ip = (value) => clientIp({ headers: { "x-forwarded-for": value } });
  assert.equal(ip("2001:db8:1:2:aaaa::1"), ip("2001:0db8:0001:0002:ffff:1:2:3"));
  assert.notEqual(ip("2001:db8:1:2::1"), ip("2001:db8:1:3::1"));
  assert.equal(ip("2001:db8::1"), "2001:db8:0:0");
  assert.equal(ip("203.0.113.7"), "203.0.113.7");
});

test("prompts hold nothing about the person asking", async () => {
  const me = createInstall();
  const { hash } = await openPack(me, {}, "203.0.113.7");
  await call(api.check, { token: me.token, ip: "203.0.113.7", body: { slug: "two-sum", hash, language: "python3", code: "x" } });
  await call(api.solution, { token: me.token, ip: "203.0.113.7", body: { slug: "two-sum", hash, language: "python3", starter: "s" } });
  assert.equal(calls.length, 3);
  const sent = JSON.stringify(calls);
  for (const secret of [me.id, me.token.split(".")[1], "203.0.113.7", process.env.INSTALL_SECRET, process.env.ADMIN_TOKEN, process.env.GEMINI_API_KEY]) assert.equal(sent.includes(secret), false);
});

test("the network address is never stored", async () => {
  const me = createInstall();
  await openPack(me, {}, "203.0.113.7");
  await call(api.register, { ip: "203.0.113.7" });
  const all = JSON.stringify([...store.data].map(([key, value]) => [key, value instanceof Map || value instanceof Set ? [...value] : value]));
  assert.equal(all.includes("203.0.113.7"), false);
  for (const key of [...keys("lim:"), ...keys("pack-votes:")]) assert.ok(store.expiry.get(key) <= Date.now() + 86400_000, `${key} expires within a day`);
});

test("the extension asks for no more access than it needs and never builds HTML from text", async () => {
  const read = (path) => readFile(new URL(`../extension/${path}`, import.meta.url), "utf8");
  const manifest = JSON.parse(await read("manifest.json"));
  assert.deepEqual(manifest.permissions, ["storage"]);
  assert.deepEqual(manifest.host_permissions, ["https://leetcodehints.vercel.app/*"]);
  assert.equal(manifest.externally_connectable, undefined);
  const files = ["background.js", ...(await readdir(new URL("../extension/src/", import.meta.url))).map((f) => `src/${f}`)];
  for (const file of files) assert.doesNotMatch(await read(file), /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/, file);
});

// Found by an independent review of the first round of fixes.

test("a form or plain text post from another website is refused before anything happens", async () => {
  const form = { problemTitle: "T", problemDescription: "D", slug: "two-sum" }; // Vercel turns form posts into objects like this.
  for (const name of names.filter((n) => !["stats", "admin"].includes(n))) {
    const token = createInstall().token;
    assert.equal((await call(api[name], { token, body: form, origin: "https://evil.example" })).status, 403, name);
    assert.equal((await call(api[name], { token, body: form, origin: "null" })).status, 403, name);
    for (const contentType of ["application/x-www-form-urlencoded", "text/plain", "multipart/form-data; boundary=x", "application/json-foo", ""]) {
      assert.equal((await call(api[name], { token, body: form, contentType })).status, 415, `${name} ${contentType}`);
    }
  }
  assert.equal(calls.length, 0);
  assert.equal(store.data.size, 0);
});

test("other websites cannot use up the owner's password tries", async () => {
  for (let i = 0; i < 40; i += 1) assert.equal((await call(api.admin, { method: "GET", origin: "https://evil.example" })).status, 401);
  assert.equal((await call(api.admin, { method: "GET", token: "test-admin-password" })).status, 200);
});

test("one network cannot use up everyone's AI calls, even when the answers fail", async () => {
  process.env.AI_CALLS_PER_IP_PER_DAY = "6";
  calls = fakeGemini(() => ({ text: "cut off", finish: "MAX_TOKENS" }));
  for (let i = 0; i < 10; i += 1) await call(api.pack, { token: createInstall().token, ip: "9.9.9.9", body: problemBody({ slug: `p-${i}` }) });
  assert.equal(calls.length, 6);
  fakeGemini(answers);
  assert.equal((await call(api.pack, { token: createInstall().token, ip: "1.2.3.4", body: problemBody() })).status, 200);
});

test("a failed check that cost money still counts, so failing on purpose is not free", async () => {
  process.env.CHECKS_PER_DAY = "3";
  const me = createInstall();
  const { hash } = await openPack(me);
  calls = fakeGemini(() => ({ text: "cut off", finish: "MAX_TOKENS" }));
  const statuses = [];
  for (let i = 0; i < 6; i += 1) statuses.push((await call(api.check, { token: me.token, body: { slug: "two-sum", hash, language: "python3", code: `c${i}` } })).status);
  assert.deepEqual(statuses, [502, 502, 502, 429, 429, 429]);
});

test("an incomplete review that cost money still counts", async () => {
  process.env.CHECKS_PER_DAY = "3";
  const me = createInstall();
  const { hash } = await openPack(me);
  for (const [i, json] of [{ status: "bug" }, { status: "nonsense", nudge: "Look again." }, null].entries()) {
    calls = fakeGemini(() => ({ json }));
    const reply = await call(api.check, { token: me.token, body: { slug: "two-sum", hash, language: "python3", code: `n${i}` } });
    assert.deepEqual([reply.status, reply.json.code], [502, "ai_unavailable"]);
  }
  calls = fakeGemini(answers);
  assert.equal((await call(api.check, { token: me.token, body: { slug: "two-sum", hash, language: "python3", code: "n9" } })).status, 429);
  assert.equal(calls.length, 0);
});

test("an AI outage does not use up a person's day", async () => {
  process.env.GENERATIONS_PER_DAY = "2";
  const me = createInstall();
  const { hash } = await openPack(me, {}, "1.1.1.1");
  fakeGemini(() => ({ httpStatus: 429 }));
  for (let i = 0; i < 5; i += 1) {
    assert.equal((await call(api.pack, { token: me.token, body: problemBody({ slug: `p-${i}` }) })).status, 502);
    assert.equal((await call(api.solution, { token: me.token, body: { slug: "two-sum", hash, language: "java", starter: "" } })).status, 502);
  }
  fakeGemini(answers);
  assert.equal((await call(api.pack, { token: me.token, body: problemBody({ slug: "later" }) })).status, 200);
});

test("a daily AI cap of 0, or one with a typing mistake, stops all spending", async () => {
  for (const value of ["0", "none", "-1", '"0"', "Infinity", "5OO"]) {
    process.env.AI_CALLS_PER_DAY = value;
    for (let i = 0; i < 5; i += 1) assert.equal((await call(api.pack, { token: createInstall().token, body: problemBody() })).json.code, "limit_ai", value);
  }
  assert.equal(calls.length, 0);
  process.env.AI_CALLS_PER_DAY = "1";
  assert.equal((await call(api.pack, { token: createInstall().token, body: problemBody() })).status, 200, "raising it works at once");
});

test("other limits ignore a typing mistake but respect 0", async () => {
  const me = createInstall();
  const { hash } = await openPack(me);
  const check = async (value) => {
    process.env.CHECKS_PER_DAY = value;
    return (await call(api.check, { token: createInstall().token, body: { slug: "two-sum", hash, language: "python3", code: `v${value}` } })).status;
  };
  assert.deepEqual([await check("lots"), await check(""), await check("0")], [200, 200, 429]);
});

test("giving something back after midnight leaves no counter without an end", async () => {
  let now = Date.now();
  store = freshStore(() => now);
  const quota = await requireQuota("test", "someone", 5, "");
  now += 2 * 86400_000;
  await quota.refund();
  assert.equal(store.data.size, 0);
});

test("free failures do not block a whole network's code checks", async () => {
  process.env.CHECKS_PER_IP_PER_DAY = "2";
  const { hash } = await openPack(createInstall(), {}, "1.1.1.1");
  const check = (i) => call(api.check, { token: createInstall().token, body: { slug: "two-sum", hash, language: "python3", code: `f${i}` } });
  fakeGemini(() => ({ httpStatus: 429 }));
  for (let i = 0; i < 5; i += 1) assert.equal((await check(i)).status, 502);
  fakeGemini(answers);
  assert.deepEqual([(await check(6)).status, (await check(7)).status, (await check(8)).status], [200, 200, 429]);
});

test("a website cannot use up its visitor's requests to the extension's API", async () => {
  process.env.REQUESTS_PER_IP_PER_MINUTE = "20";
  const ip = "8.8.4.4";
  for (let i = 0; i < 60; i += 1) await call(api.stats, { method: "GET", ip, url: "/api/stats" });
  assert.equal((await call(api.pack, { token: createInstall().token, ip, body: problemBody() })).status, 200);
});

test("an answer made of spaces is read quickly", () => {
  const start = performance.now();
  stripFences(`x${" ".repeat(120_000)}y`);
  assert.ok(performance.now() - start < 60);
});

test("votes from networks end within a day, even when two arrive together", async () => {
  await Promise.all(["1.1.1.1", "2.2.2.2"].map((ip) => openPack(createInstall(), {}, ip)));
  await Promise.all(["1.1.1.1", "2.2.2.2"].map((ip) => openPack(createInstall(), {}, ip)));
  const [votes] = keys("pack-votes:");
  assert.equal(await store.scard(votes), 2);
  const ends = store.expiry.get(votes);
  assert.ok(ends <= Date.now() + 86400_000);
  store.expiry.set(votes, ends - 50_000);
  await openPack(createInstall(), {}, "2.2.2.2");
  assert.equal(store.expiry.get(votes), ends - 50_000, "a later vote does not extend it");
});

test("a waiting person takes over when the first writer is refused", async () => {
  const lock = `lock:two-sum:${parseProblem(problemBody()).hash}`;
  await store.set(lock, 1, { ex: 100 });
  setTimeout(() => store.del(lock), 500);
  assert.equal((await call(api.pack, { token: createInstall().token, body: problemBody() })).status, 200);
  assert.equal(calls.length, 1);
});

test("one request cannot cause a pile of rating commands", async () => {
  const me = createInstall();
  const { hash } = await openPack(me);
  let commands = 0;
  const exists = store.exists.bind(store);
  store.exists = (...args) => (commands++, exists(...args));
  await call(api.event, { token: me.token, body: { events: Array(20).fill({ type: "rate", slug: "two-sum", hash, hint: 1, up: true }) } });
  assert.ok(commands <= 5);
});

test("padded code is read quickly", async () => {
  const me = createInstall();
  const { hash } = await openPack(me);
  const start = performance.now();
  await call(api.check, { token: me.token, body: { slug: "two-sum", hash, language: "python3", code: `${" ".repeat(7990)}x`, starter: `${"\t ".repeat(3990)}y` } });
  assert.ok(performance.now() - start < 30);
});
