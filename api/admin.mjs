/** GET /api/admin with "Authorization: Bearer <ADMIN_TOKEN>" -> per-install activity. */
import { bearer, safeEqual } from "../lib/auth.mjs";
import { HttpError, endpoint, sendJson } from "../lib/http.mjs";
import { LIMITS, ipId, requireQuota } from "../lib/limits.mjs";
import { readAdmin } from "../lib/metrics.mjs";

export default endpoint("GET", async (req, res) => {
  const expected = process.env.ADMIN_TOKEN || "";
  if (expected.length < 16) throw new HttpError(503, "admin_off", "Set ADMIN_TOKEN (16 characters or more) to use this page.");
  // Any website can make a browser open this address without a password. Do not count those,
  // or a stranger could use up the owner's tries.
  if (!bearer(req)) throw new HttpError(401, "bad_password", "Enter the admin password.");
  // Counted before the password is compared, so a blocked network cannot keep guessing.
  const attempt = await requireQuota("admin-try", ipId(req), LIMITS.adminTriesPerIp(), "Too many attempts. Try again tomorrow.");
  if (!safeEqual(bearer(req), expected)) throw new HttpError(401, "bad_password", "That password is not right.");
  await attempt.refund();
  sendJson(res, 200, await readAdmin());
});
