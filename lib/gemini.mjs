/** The only file that talks to Gemini. */
import { HttpError } from "./http.mjs";
import { requireBudget } from "./limits.mjs";
import { sleep } from "./store.mjs";

/** Flash-Lite does all the work. The larger model is the backup. */
export const mainModel = () => process.env.MAIN_MODEL || "gemini-3.5-flash-lite";
export const backupModel = () => process.env.BACKUP_MODEL || "gemini-3.8-flash";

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

const RETRY_DELAYS = [800, 2500];

/**
 * Tries each model in turn. Only a quick "overloaded" reply is worth another
 * go on the same model: after a timeout or a quota error, the next model is
 * faster than waiting. Every try counts towards the daily cap, unless it was free.
 * A failure says whether it cost money (`paid`), so callers know what to give back.
 */
export async function generate({ models, thinkingLevel = "low", maxOutputTokens = 2048, timeoutMs = 40000, network, ...request }) {
  let lastError;
  let paid = false;
  for (const model of models) {
    for (let attempt = 0; attempt <= RETRY_DELAYS.length; attempt += 1) {
      const spend = await requireBudget(network).catch((err) => {
        throw Object.assign(err, { paid });
      });
      try {
        const result = await callOnce({ ...request, model, thinkingLevel, maxOutputTokens, timeoutMs });
        return request.schema ? { ...result, json: JSON.parse(result.text) } : result;
      } catch (err) {
        lastError = err;
        if (err.free) await spend.refund();
        else paid = true;
        console.warn(`${model} failed: ${err.message.split("\n")[0]}`);
        if (!err.overloaded) break;
        if (attempt < RETRY_DELAYS.length) await sleep(RETRY_DELAYS[attempt]);
      }
    }
    if (lastError.retryable === false) break;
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
