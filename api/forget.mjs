/** POST /api/forget -> deletes this install's activity. The extension then drops its ID too. */
import { requireInstall } from "../lib/auth.mjs";
import { endpoint, sendJson } from "../lib/http.mjs";
import { forget } from "../lib/metrics.mjs";

export default endpoint("POST", async (req, res) => {
  await forget(requireInstall(req));
  sendJson(res, 200, { ok: true });
});
