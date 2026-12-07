/**
 * Route params that can arrive from outside the app (a `kesefly://` link opens any route with any
 * params). Treat them as untrusted text: never act on them without the user, and keep them short.
 */

/** DESIGN DECISION: longest question a link may prefill into the helper input. */
export const MAX_LINKED_QUESTION = 500;

/**
 * The `q` param of the helper route, made safe to show in the input: first value if repeated,
 * control characters and runs of whitespace turned into single spaces, trimmed, at most
 * MAX_LINKED_QUESTION characters (counted by code point, so an emoji is never cut in half).
 * Returns '' when there is nothing usable. The caller only prefills; the user taps Send.
 */
export function linkedQuestion(q: unknown): string {
  const raw = Array.isArray(q) ? q[0] : q;
  if (typeof raw !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  const clean = raw.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029\s]+/g, ' ').trim();
  return Array.from(clean).slice(0, MAX_LINKED_QUESTION).join('').trim();
}
