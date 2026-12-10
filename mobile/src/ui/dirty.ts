/**
 * Whether an editor's draft differs from the values it opened with. Drafts are small plain
 * objects or arrays of strings, numbers and booleans, built in the same key order as their
 * starting snapshot, so a JSON comparison is cheap and exact enough. Plain TypeScript (no React
 * Native) so it is unit tested (dirty.test.ts).
 */
export function isDirty(initial: unknown, current: unknown): boolean {
  return JSON.stringify(initial) !== JSON.stringify(current);
}
