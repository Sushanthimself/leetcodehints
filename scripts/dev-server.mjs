/**
 * Local stand-in for Vercel: serves the built site (site/out) and api/*.mjs on one port.
 *   npm run build            builds the site first
 *   npm run dev              in-memory data, nothing shared
 *   npm run dev:redis        real Redis under the "dev:" prefix
 */
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".txt": "text/plain", ".xml": "application/xml", ".woff2": "font/woff2" };

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  try {
    return JSON.parse(Buffer.concat(chunks).toString() || "{}");
  } catch {
    return null;
  }
}

async function serveFile(folder, path, res) {
  const safe = normalize(path).replace(/^(\.\.[/\\])+/, "");
  for (const candidate of [safe, `${safe}.html`, join(safe, "index.html")]) {
    try {
      const file = await readFile(join(root, folder, candidate));
      res.writeHead(200, { "Content-Type": TYPES[extname(candidate)] || "application/octet-stream" });
      return res.end(file);
    } catch {
      // Try the next candidate.
    }
  }
  res.writeHead(404).end("Not found");
}

const port = Number(process.env.PORT) || 3210;
createServer(async (req, res) => {
  const { pathname } = new URL(req.url, "http://localhost");
  const api = /^\/api\/([a-z]+)$/.exec(pathname);
  if (api) {
    try {
      const { default: handler } = await import(join(root, "api", `${api[1]}.mjs`));
      req.body = await readBody(req);
      return await handler(req, res);
    } catch (err) {
      if (err.code === "ERR_MODULE_NOT_FOUND") return res.writeHead(404).end("Not found");
      console.error(err);
      return res.writeHead(500).end();
    }
  }
  // Only the folders the test page needs. Never the project root, which holds .env.
  if (pathname.startsWith("/extension/") || pathname.startsWith("/test/")) return serveFile(".", pathname.slice(1), res);
  // A stand-in for LeetCode's problem page, for looking at the card.
  if (pathname.startsWith("/problems/")) return serveFile("test", "harness.html", res);
  serveFile("site/out", pathname, res);
}).listen(port, "127.0.0.1", () => console.log(`http://localhost:${port}`));
