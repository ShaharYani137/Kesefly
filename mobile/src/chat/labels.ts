/**
 * Pure display helpers for chat rows: the avatar letter and the screen-reader label.
 * Plain TypeScript (no React Native) so they can be unit-tested.
 */

/** Avatar letter: first character of the name, skipping a leading "@" (for "@username" titles). */
export function avatarInitial(name: string): string {
  const first = Array.from(name.trim().replace(/^@+/, '').trim())[0];
  return first ? first.toUpperCase() : '?';
}

/** "1 unread message" / "{n} unread messages" (Hebrew has its own singular). */
export function unreadText(n: number, labels: { one: string; many: string }): string {
  return n === 1 ? labels.one : labels.many.replace('{n}', String(n));
}

/**
 * Full screen-reader label for a row in the chats list:
 * title, "Verified account" (only when the row shows the verified badge),
 * unread count (if any), last message preview (if any), time.
 * `verified` is the translated badge text; pass it only when the badge is visible.
 */
export function chatRowLabel(
  row: { title: string; verified?: string; unread: number; preview: string; time: string },
  labels: { one: string; many: string },
): string {
  const parts = [row.title];
  if (row.verified) parts.push(row.verified);
  if (row.unread > 0) parts.push(unreadText(row.unread, labels));
  if (row.preview) parts.push(row.preview);
  if (row.time) parts.push(row.time);
  return parts.join(', ');
}
