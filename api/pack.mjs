/**
 * POST /api/pack
 * { slug, title, difficulty, content, source: "page" | "dom" } -> { pack, cached, checksLeft }
 */
import { isInternal, requireInstall } from "../lib/auth.mjs";
import { endpoint, sendJson } from "../lib/http.mjs";
import { LIMITS, peek } from "../lib/limits.mjs";
import { getPack } from "../lib/packs.mjs";
import { parseProblem } from "../lib/problem.mjs";

export default endpoint("POST", async (req, res) => {
  const installId = requireInstall(req);
  const problem = parseProblem(req.body);
  const result = await getPack(problem, { installId, req, trusted: isInternal(installId) });
  sendJson(res, 200, { ...result, checksLeft: await peek("check", installId, LIMITS.checksPerInstall()) });
});
