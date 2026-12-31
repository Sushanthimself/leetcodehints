/** Talks to the background worker and batches usage events. */
LCH.api = (() => {
  const RELOAD = "The extension was updated. Refresh this page to keep going.";

  async function call(path, body) {
    let result;
    try {
      result = await chrome.runtime.sendMessage({ type: "api", path, body });
    } catch {
      result = { ok: false, code: "reload", message: RELOAD };
    }
    if (result?.ok) return result.data;
    throw Object.assign(new Error(result?.message || RELOAD), { code: result?.code || "reload", resetsInSeconds: result?.resetsInSeconds });
  }

  let queue = [];
  let timer = null;

  function flush() {
    clearTimeout(timer);
    timer = null;
    if (!queue.length) return;
    const events = queue.splice(0, 20);
    call("event", { events }).catch(() => {}); // Losing a counter is fine. Bothering the user is not.
  }

  function track(event) {
    queue.push(event);
    timer ??= setTimeout(flush, 4000);
  }

  document.addEventListener("visibilitychange", () => document.hidden && flush());

  /** Unsent activity goes too, so it does not turn up under the next ID. */
  function forget() {
    clearTimeout(timer);
    timer = null;
    queue = [];
    return call("forget", {});
  }

  return { call, track, forget, heartbeat: () => (queue.length ? flush() : call("event", {}).catch(() => {})) };
})();
