/** POST /api/register -> { id, token }. Called once per install. No personal data. */
import { createInstall } from "../lib/auth.mjs";
import { endpoint, sendJson } from "../lib/http.mjs";
import { LIMITS, ipId, requireQuota } from "../lib/limits.mjs";

export default endpoint("POST", async (req, res) => {
  await requireQuota("register", ipId(req), LIMITS.registrationsPerIp(), "Too many new installs from this network today. Try again tomorrow.");
  sendJson(res, 200, createInstall());
});
