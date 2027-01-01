/** The only file that talks to Gemini. */
import { HttpError } from "./http.mjs";
import { requireBudget } from "./limits.mjs";
import { sleep } from "./store.mjs";

/**
 * The backup has to be quick, because it is asked while someone is already waiting.
 * The larger gemini-3.8-flash often needed over 40 seconds, so its answers came too late.
 */
export const mainModel = () => process.env.MAIN_MODEL || "gemini-3.5-flash-lite";
export const backupModel = () => process.env.BACKUP_MODEL || "gemini-3.1-flash-lite"; // Google retires it on 7 May 2027.

/**
 * For answers someone waits for. The extension gives up after 25 seconds
 * (TIMEOUT_MS in background.js), so the server has to be done before that.
 * A first try that hangs leaves enough time for the backup.
 */
export const WHILE_WAITING = { timeoutMs: 12000, deadlineMs: 21000 };

const endpointFor = (model) => `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

async function callOnce({ model, system, prompt, schema, thinkingLevel, maxOutputTokens, timeoutMs }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not configured");

  const generationConfig = { maxOutputTokens, thinkingConfig: { thinkingLevel } };
  if (schema) Object.assign(generationConfig, { responseMimeType: "application/json", responseSchema: schema });

  const res = await fetch(endpointFor(model), {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig,
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!res.ok) {
    const detail = await res.json().catch(() => ({}));
    const err = new Error(`Gemini ${res.status}: ${detail.error?.message || "no detail"}`);
    // Bad requests and bad keys fail the same way everywhere. A missing or busy model does not.
    err.retryable = ![400, 401, 403].includes(res.status);
    err.overloaded = res.status >= 500;
    err.free = true; // Google does not charge for a refused request.
    throw err;
  }

  const data = await res.json();
  const candidate = data.candidates?.[0];
  const text = (candidate?.content?.parts || [])
    .filter((part) => !part.thought)
    .map((part) => part.text || "")
    .join("")
    .trim();

  // A cut-off or blocked answer must never reach the cache.
  if (candidate?.finishReason !== "STOP" || !text) {
    const err = new Error(`Incomplete answer (${candidate?.finishReason || "no candidate"})`);
    err.retryable = true;
    throw err;
  }
  return { text, model: data.modelVersion || model, usage: data.usageMetadata || {} };
}

const PAUSES = [0, 800, 2500]; // Before each round.
const WORTH_TRYING_MS = 3000; // Hardly any answer comes faster than this.

/**
 * Asks the models in turn. A busy model is not asked again until the others have
 * had their go, and only busy models get another round: a timeout or a quota error
 * will not be better a second later. `deadlineMs` limits all tries together.
 * Every try counts towards the daily cap, unless it was free.
 * A failure says whether it cost money (`paid`), so callers know what to give back.
 */
export async function generate({ models, thinkingLevel = "low", maxOutputTokens = 2048, timeoutMs = 40000, deadlineMs = Infinity, network, ...request }) {
  const endsAt = Date.now() + deadlineMs;
  let lastError;
  let paid = false;
  let asking = models;

  rounds: for (const pause of PAUSES) {
    if (!asking.length) break;
    if (endsAt - Date.now() < pause + WORTH_TRYING_MS) break;
    await sleep(pause);
    const busy = [];
    for (const model of asking) {
      const left = endsAt - Date.now();
      if (left < WORTH_TRYING_MS) break rounds;
      const spend = await requireBudget(network).catch((err) => {
        throw Object.assign(err, { paid });
      });
      try {
        const result = await callOnce({ ...request, model, thinkingLevel, maxOutputTokens, timeoutMs: Math.min(timeoutMs, left) });
        return request.schema ? { ...result, json: JSON.parse(result.text) } : result;
      } catch (err) {
        lastError = err;
        if (err.free) await spend.refund();
        else paid = true;
        console.warn(`${model} failed: ${err.message.split("\n")[0]}`);
        if (err.retryable === false) break rounds;
        if (err.overloaded) busy.push(model);
      }
    }
    asking = busy;
  }
  console.error("Gemini gave up:", lastError.message.split("\n")[0]);
  const failure = new HttpError(502, "ai_unavailable", "The AI is busy right now. Try again in a few seconds.");
  failure.cause = lastError;
  failure.paid = paid;
  throw failure;
}

/** Removes a surrounding Markdown code fence, so copied code runs as is. */
export function stripFences(text) {
  const fenced = /^\s*```[^\n]*\n([\s\S]*?)\n?```\s*$/.exec(text);
  return (fenced ? fenced[1] : text).trimEnd();
}
