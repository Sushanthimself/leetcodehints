/**
 * Anonymous installs. The server hands out a random ID signed with a secret,
 * so nobody can invent IDs to get around the daily limits.
 */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { HttpError } from "./http.mjs";

function secret() {
  const value = process.env.INSTALL_SECRET;
  if (!value || value.length < 32) throw new Error("INSTALL_SECRET must be set to at least 32 characters");
  return value;
}

export function sign(value) {
  return createHmac("sha256", secret()).update(value).digest("hex");
}

export function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && timingSafeEqual(left, right);
}

export function createInstall() {
  // The leading letter stops Redis clients from reading an all-digit ID as a number.
  const id = `u${randomBytes(12).toString("hex")}`;
  return { id, token: `${id}.${sign(`install:${id}`)}` };
}

export function bearer(req) {
  return /^Bearer (.+)$/.exec(req.headers.authorization || "")?.[1] || "";
}

export function requireInstall(req) {
  const [id, signature] = bearer(req).split(".");
  if (!/^u[0-9a-f]{24}$/.test(id || "") || !safeEqual(signature || "", sign(`install:${id}`))) {
    throw new HttpError(401, "bad_install", "This install is not registered yet.");
  }
  return id;
}

/** Your own installs: trusted for seeding packs, left out of every public number. */
export function isInternal(installId) {
  return (process.env.INTERNAL_INSTALL_IDS || "").split(",").map((s) => s.trim()).includes(installId);
}
