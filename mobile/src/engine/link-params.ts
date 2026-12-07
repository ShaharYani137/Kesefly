/**
 * Route params that can arrive from outside the app (a `kesefly://` link opens any route with any
 * params). Treat them as untrusted text: never act on them without the user, and keep them short.
 */

/** DESIGN DECISION: longest question a link may prefill into the helper input. */
export const MAX_LINKED_QUESTION = 500;

/**
 * Invisible format characters that can reorder or hide text, so a prefilled question could read
 * differently from what it says: Arabic letter mark (U+061C), zero-width space (U+200B), the bidi
 * embeddings and overrides (U+202A-U+202E), word joiner and invisible operators (U+2060-U+2064)
 * and the bidi isolates (U+2066-U+2069). Kept on purpose: LRM / RLM (U+200E, U+200F), which
 * Hebrew text uses, and ZWNJ / ZWJ (U+200C, U+200D), which joined emoji and some scripts need.
 */
const HIDDEN = /[\u061c\u200b\u202a-\u202e\u2060-\u2064\u2066-\u2069]/gu;

/** Control characters (Cc), line and paragraph separators and any whitespace run. */
const SPACES = /[\p{Cc}\p{Zl}\p{Zp}\s]+/gu;

/**
 * The `q` param of the helper route, made safe to show in the input: first value if repeated,
 * hidden bidi / zero-width characters removed, control characters and runs of whitespace turned
 * into single spaces, trimmed, at most MAX_LINKED_QUESTION characters. The cap counts code
 * points, so a surrogate pair is never split; a multi-code-point emoji (ZWJ sequence, flag) at
 * the cut can still lose its tail. Returns '' when there is nothing usable. The caller only
 * prefills; the user taps Send.
 */
export function linkedQuestion(q: unknown): string {
  const raw = Array.isArray(q) ? q[0] : q;
  if (typeof raw !== 'string') return '';
  const clean = raw.replace(HIDDEN, '').replace(SPACES, ' ').trim();
  return Array.from(clean).slice(0, MAX_LINKED_QUESTION).join('').trim();
}
