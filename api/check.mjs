/**
 * POST /api/check { slug, hash, language, code, starter }
 *   -> { status, nudge, line, mistakeType, mistakeLabel, mistakeTip, checksLeft }
 *
 * The code is sent to Gemini and then dropped. It is never stored or logged.
 */
import { requireInstall } from "../lib/auth.mjs";
import { reviewCode } from "../lib/check.mjs";
import { HttpError, endpoint, sendJson } from "../lib/http.mjs";
import { LIMITS, ipId, peek, requireQuota } from "../lib/limits.mjs";
import { MISTAKE_TYPES } from "../lib/mistakes.mjs";
import { loadPack } from "../lib/packs.mjs";
import { parseCode, parseHash, parseLanguage, parseSlug, sha } from "../lib/problem.mjs";
import { getStore, k } from "../lib/store.mjs";

/** Added when replying, not when saving, so better wording reaches saved reviews too. */
function withLabel(review) {
  const [mistakeLabel, , mistakeTip] = MISTAKE_TYPES[review.mistakeType] || [null, null, null];
  return { ...review, mistakeLabel, mistakeTip };
}

const squash = (code) => code.replace(/\s+/g, "");

export default endpoint("POST", async (req, res) => {
  const installId = requireInstall(req);
  const slug = parseSlug(req.body.slug);
  const hash = parseHash(req.body.hash);
  const language = parseLanguage(req.body.language);
  const code = parseCode(req.body.code);
  const starter = parseCode(req.body.starter ?? "", 8000);
  const max = LIMITS.checksPerInstall();

  if (!code || squash(code) === squash(starter)) {
    return sendJson(res, 200, {
      status: "not_started",
      nudge: "There is no code to check yet. Write a first attempt, even a slow one, and check again.",
      line: null,
      mistakeType: null,
      checksLeft: await peek("check", installId, max),
    });
  }

  const store = getStore();
  const key = k(`check:v2:${slug}:${hash}:${language}:${sha(code, 24)}`);
  const saved = await store.get(key);
  if (saved) return sendJson(res, 200, { ...withLabel(saved), checksLeft: await peek("check", installId, max) });

  const pack = await loadPack(slug, hash);
  if (!pack) throw new HttpError(409, "pack_missing", "Reload the hints for this problem, then try again.");

  const quota = await requireQuota("check", installId, max, `You have used all ${max} code checks for today.`);
  const network = ipId(req);
  const share = await requireQuota("check-ip", network, LIMITS.checksPerIp(), "This network has used today's code checks. Try again tomorrow.").catch(async (err) => {
    await quota.refund();
    throw err;
  });
  const { review } = await reviewCode({ pack, language, code, network }).catch(async (err) => {
    if (err.paid === false) await Promise.all([quota.refund(), share.refund()]); // Only a failure known to be free is given back.
    throw err;
  });
  await store.set(key, review, { ex: 86400 });
  sendJson(res, 200, { ...withLabel(review), checksLeft: quota.remaining });
});
