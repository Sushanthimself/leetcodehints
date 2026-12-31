import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import vm from "node:vm";

const source = await readFile(new URL("../extension/background.js", import.meta.url), "utf8");

function start(respond, stored = {}) {
  const requests = [];
  let onMessage;
  const context = {
    AbortSignal, Set, Promise, console,
    fetch: async (url, options) => {
      const path = url.split("/api/")[1];
      requests.push({ path, token: options.headers.Authorization });
      const reply = await respond(path, requests.length, options.headers.Authorization);
      if (reply instanceof Error) throw reply;
      return Response.json(reply.body, { status: reply.status || 200 });
    },
    chrome: {
      storage: { local: { get: async () => ({ ...stored }), set: async (v) => Object.assign(stored, v), remove: async (key) => delete stored[key] } },
      runtime: { onMessage: { addListener: (f) => (onMessage = f) } },
      action: { onClicked: { addListener() {} } },
    },
  };
  vm.runInNewContext(source, context);
  const ask = (path) => new Promise((resolve) => onMessage({ type: "api", path, body: {} }, null, resolve) || resolve("ignored"));
  return { ask, requests, stored };
}

const plain = (value) => JSON.parse(JSON.stringify(value));

test("registers once, even when requests arrive together", async () => {
  const { ask, requests } = start((path) => ({ body: path === "register" ? { id: "u1", token: "t1" } : { fine: true } }));
  const results = await Promise.all([ask("pack"), ask("check")]);
  assert.deepEqual(plain(results), [{ ok: true, data: { fine: true } }, { ok: true, data: { fine: true } }]);
  assert.equal(requests.filter((r) => r.path === "register").length, 1);
  assert.equal(requests.at(-1).token, "Bearer t1");
});

test("registers again when the server no longer accepts the token", async () => {
  const { ask, stored } = start(
    (path, _, token) => (path === "register" ? { body: { id: "u2", token: "new" } } : token === "Bearer new" ? { body: { fine: true } } : { status: 401, body: { code: "bad_install", error: "x" } }),
    { install: { token: "old" } },
  );
  assert.equal((await ask("pack")).ok, true);
  assert.equal(stored.install.token, "new");
});

test("keeps asking while a new problem is being written", async () => {
  const slow = Object.assign(new Error("slow"), { name: "TimeoutError" });
  const { ask } = start((_, n) => (n < 3 ? slow : { body: { pack: 1 } }), { install: { token: "t" } });
  assert.equal((await ask("pack")).ok, true);
});

test("gives a usable message when offline, and passes server messages on", async () => {
  const offline = start(() => new TypeError("Failed to fetch"), { install: { token: "t" } });
  assert.equal((await offline.ask("check")).code, "offline");
  const limited = start(() => ({ status: 429, body: { code: "limit_check", error: "Used up", resetsInSeconds: 9 } }), { install: { token: "t" } });
  assert.deepEqual(plain(await limited.ask("check")), { ok: false, code: "limit_check", message: "Used up", resetsInSeconds: 9 });
});

test("drops its ID once the server has deleted its activity, but not if that failed", async () => {
  const good = start(() => ({ body: { ok: true } }), { install: { token: "t" } });
  await good.ask("forget");
  assert.equal(good.stored.install, undefined);
  const offline = start(() => new TypeError("Failed to fetch"), { install: { token: "t" } });
  assert.equal((await offline.ask("forget")).ok, false);
  assert.equal(offline.stored.install.token, "t");
});

test("deleting waits for reports on their way, and later reports use a new ID", async () => {
  const order = [];
  const respond = async (path, _, token) => {
    if (path === "event") await new Promise((resolve) => setTimeout(resolve, 30));
    order.push(`${path} ${token || "none"}`);
    return { body: path === "register" ? { id: "u2", token: "new" } : { ok: true } };
  };
  const { ask } = start(respond, { install: { token: "old" } });
  await Promise.all([ask("event"), ask("forget"), ask("event")]);
  assert.deepEqual(order, ["event Bearer old", "forget Bearer old", "register none", "event Bearer new"]);
});

test("ignores paths it does not know", async () => {
  const { ask, requests } = start(() => ({ body: {} }), { install: { token: "t" } });
  assert.equal(await ask("admin"), "ignored");
  assert.equal(requests.length, 0);
});
