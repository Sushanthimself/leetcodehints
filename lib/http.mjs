/** Shared request handling: who may call, JSON replies and one place for errors. */
import { setting } from "./settings.mjs";

const fromExtension = (req) => /^chrome-extension:\/\/[a-p]{32}$/.test(req.headers.origin || "");

/** Version 2 of the extension has no site permission, so it needs these to read answers. */
function corsHeaders(req) {
  const { origin } = req.headers;
  if (!fromExtension(req)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    Vary: "Origin",
  };
}

/** An error that is safe to show to the user. `code` is for the extension. */
export class HttpError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

export function sendJson(res, status, body, headers = {}) {
  res.writeHead(status, { ...res.cors, "Content-Type": "application/json", "Cache-Control": "no-store", ...headers });
  res.end(JSON.stringify(body));
}

/**
 * Stops other websites from sending requests through their visitors' browsers. Leaving
 * out the CORS headers only hides the reply: a plain form post would still be carried
 * out, and could spend AI money. Browsers always send the real origin with a post.
 */
function refuseOtherSites(req) {
  if (req.headers.origin && !fromExtension(req)) throw new HttpError(403, "wrong_origin", "This can only be used from the extension.");
  if (!/^application\/json\s*(;|$)/i.test(req.headers["content-type"] || "")) throw new HttpError(415, "bad_request", "Expected a JSON body");
}

const MINUTE = 60_000;
let recent = new Map();
let windowEnds = 0;

/**
 * Stops one network from flooding this server instance, before the database is touched.
 * The daily limits in limits.mjs are the ones shared by every instance.
 */
function slowDown(req, now = Date.now()) {
  if (now >= windowEnds) {
    recent = new Map();
    windowEnds = now + MINUTE;
  }
  // Counted apart, because a website can make its visitors send GET requests but not POST ones.
  const caller = `${req.method} ${clientIp(req)}`;
  const used = (recent.get(caller) || 0) + 1;
  recent.set(caller, used);
  if (used > setting("REQUESTS_PER_IP_PER_MINUTE", 120)) {
    throw new HttpError(429, "too_fast", "Too many requests. Wait a minute and try again.", { resetsInSeconds: Math.ceil((windowEnds - now) / 1000) });
  }
}

/** Vercel parses the body when it is first read, and throws if it is not valid JSON. */
function hasJsonBody(req) {
  try {
    return typeof req.body === "object" && req.body !== null && !Array.isArray(req.body);
  } catch {
    return false;
  }
}

export function endpoint(method, handler) {
  return async (req, res) => {
    res.cors = method === "POST" ? corsHeaders(req) : {};
    if (req.method === "OPTIONS") {
      res.writeHead(204, res.cors);
      return res.end();
    }
    try {
      if (method === "POST") refuseOtherSites(req);
      slowDown(req);
      if (req.method !== method) throw new HttpError(405, "method_not_allowed", "Method not allowed");
      if (method === "POST" && !hasJsonBody(req)) throw new HttpError(400, "bad_request", "Expected a JSON body");
      await handler(req, res);
    } catch (err) {
      if (err instanceof HttpError) {
        return sendJson(res, err.status, { error: err.message, code: err.code, ...err.extra });
      }
      console.error(`${req.method} ${req.url?.split("?")[0]} failed:`, err?.message || err);
      sendJson(res, 500, { error: "Something went wrong on our side. Try again in a moment.", code: "server_error" });
    }
  };
}

/** Vercel replaces x-forwarded-for with the real address, so callers cannot choose it. */
export function clientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  const ip = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(",")[0].trim() || "unknown";
  if (!ip.includes(":") || ip.includes(".")) return ip;
  // One home or phone gets a whole IPv6 block, so count the block as one network.
  const [head, tail = ""] = ip.toLowerCase().split("::");
  const left = head.split(":").filter(Boolean);
  const right = tail.split(":").filter(Boolean);
  const groups = [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right];
  return groups.slice(0, 4).map((group) => group.replace(/^0+(?=.)/, "")).join(":");
}
