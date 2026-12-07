/**
 * Size limits for broker CSV import (P-205). Pure (no I/O).
 *
 * All app state lives in one AsyncStorage value (state/app-store.tsx, STORAGE_KEY). On Android a
 * single value much past ~2 MB can no longer be read back, and the app then starts from defaults.
 * These caps keep an import from pushing the saved state near that point.
 *
 * All three numbers are Kesefly design decisions, not platform constants:
 * - maxTextBytes: pasted text above this is refused before parsing (about 1 MB).
 * - maxRows: an import with more records than this is refused; the user imports in parts.
 * - maxStoredBytes: an import is refused if the saved state would pass this (about 1.5 MB),
 *   leaving room under the ~2 MB read limit for the rest of the app's data.
 */
export const IMPORT_LIMITS = {
  maxTextBytes: 1_000_000,
  maxRows: 5_000,
  maxStoredBytes: 1_500_000,
} as const;

/** UTF-8 byte length of a string, without TextEncoder (works the same in Hermes and Node). */
export function utf8Bytes(text: string): number {
  let n = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c < 0x80) n += 1;
    else if (c < 0x800) n += 2;
    else if (c >= 0xd800 && c <= 0xdbff && i + 1 < text.length) {
      const d = text.charCodeAt(i + 1);
      if (d >= 0xdc00 && d <= 0xdfff) {
        n += 4;
        i++;
      } else n += 3;
    } else n += 3;
  }
  return n;
}

/** True when the pasted text is too large to parse. Stops counting once past the limit. */
export function textTooLarge(text: string, limit: number = IMPORT_LIMITS.maxTextBytes): boolean {
  // Every UTF-16 unit is at most 3 UTF-8 bytes, and at least 1: skip the count when the length decides it.
  if (text.length > limit) return true;
  if (text.length * 3 <= limit) return false;
  return utf8Bytes(text) > limit;
}

/** True when an import has more records than one import may add. */
export function tooManyRows(count: number, limit: number = IMPORT_LIMITS.maxRows): boolean {
  return count > limit;
}

/** True when the serialized state (the exact string to be saved) fits under the storage cap. */
export function fitsInStorage(serialized: string, limit: number = IMPORT_LIMITS.maxStoredBytes): boolean {
  return !textTooLarge(serialized, limit);
}
