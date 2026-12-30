/**
 * Service worker. It owns every network call, because LeetCode's page rules
 * block requests from the page itself, and it holds the anonymous install token.
 */
const API = "https://leetcodehints.vercel.app/api";
const TIMEOUT_MS = 25000; // Chrome stops a worker whose request takes over 30 seconds.
const PATHS = new Set(["pack", "solution", "check", "event"]);

let registering = null;

async function getToken() {
  const { install } = await chrome.storage.local.get("install");
  if (install?.token) return install.token;
  registering ??= (async () => {
    const res = await send("register", {}, null);
    if (!res.ok) return null;
    await chrome.storage.local.set({ install: res.data });
    return res.data.token;
  })().finally(() => (registering = null));
  return registering;
}

async function send(path, body, token) {
  try {
    const res = await fetch(`${API}/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data) return { ok: true, data };
    return { ok: false, code: data?.code || "server_error", message: data?.error || "The server did not answer properly. Try again in a moment.", resetsInSeconds: data?.resetsInSeconds };
  } catch (err) {
    if (err.name === "TimeoutError") return { ok: false, code: "slow", message: "This is taking longer than usual. Try again." };
    return { ok: false, code: "offline", message: "We could not reach the server. Check your connection and try again." };
  }
}

async function request(path, body) {
  let token = await getToken();
  if (!token) return { ok: false, code: "offline", message: "We could not reach the server. Check your connection and try again." };
  let result = await send(path, body, token);
  if (result.code === "bad_install") {
    await chrome.storage.local.remove("install");
    token = await getToken();
    if (token) result = await send(path, body, token);
  }
  // A new problem can take a while to write. The server keeps going, so ask again.
  for (let i = 0; path === "pack" && i < 3 && ["slow", "still_writing"].includes(result.code); i += 1) {
    result = await send(path, body, token);
  }
  return result;
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "api" || !PATHS.has(message.path)) return false;
  request(message.path, message.body).then(sendResponse);
  return true;
});

chrome.action.onClicked.addListener((tab) => {
  if (!tab.id) return;
  chrome.tabs.sendMessage(tab.id, { type: "toggle" }).catch(() => {
    // No card here: another site, or a tab that was open before the extension was installed.
    chrome.action.setBadgeText({ tabId: tab.id, text: "!" });
    chrome.action.setTitle({ tabId: tab.id, title: "Open a LeetCode problem. If one is open already, refresh the page." });
  });
});
