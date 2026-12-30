/** GET /api/admin with "Authorization: Bearer <ADMIN_TOKEN>" -> per-install activity. */
import { bearer, safeEqual } from "../lib/auth.mjs";
import { HttpError, endpoint, sendJson } from "../lib/http.mjs";
import { ipId, requireQuota } from "../lib/limits.mjs";
import { readAdmin } from "../lib/metrics.mjs";

export default endpoint("GET", async (req, res) => {
  const expected = process.env.ADMIN_TOKEN || "";
  if (expected.length < 16) throw new HttpError(503, "admin_off", "Set ADMIN_TOKEN (16 characters or more) to use this page.");
  if (!safeEqual(bearer(req), expected)) {
    await requireQuota("admin-fail", ipId(req), 20, "Too many attempts. Try again tomorrow.");
    throw new HttpError(401, "bad_password", "That password is not right.");
  }
  sendJson(res, 200, await readAdmin(), { "Cache-Control": "no-store" });
});
