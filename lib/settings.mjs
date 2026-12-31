/**
 * Reads a number from the server settings. 0 is a real choice: it switches the thing off.
 * `mistyped` is used for a value that is not a number, such as "none" or "-1".
 */
export function setting(name, fallback, mistyped = fallback) {
  const value = process.env[name]?.trim();
  if (!value) return fallback;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : mistyped;
}
