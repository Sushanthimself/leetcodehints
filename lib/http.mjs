/** Shared request handling: CORS, JSON replies and one place for errors. */
export const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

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
  res.writeHead(status, { ...CORS_HEADERS, "Content-Type": "application/json", ...headers });
  res.end(JSON.stringify(body));
}

export function endpoint(method, handler) {
  return async (req, res) => {
    if (req.method === "OPTIONS") {
      res.writeHead(204, CORS_HEADERS);
      return res.end();
    }
    try {
      if (req.method !== method) throw new HttpError(405, "method_not_allowed", "Method not allowed");
      if (method === "POST" && (typeof req.body !== "object" || req.body === null)) {
        throw new HttpError(400, "bad_request", "Expected a JSON body");
      }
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

export function clientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  return (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(",")[0].trim() || "unknown";
}
