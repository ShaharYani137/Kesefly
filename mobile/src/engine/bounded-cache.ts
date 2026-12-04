/**
 * Store an entry in a module-level time-based cache without letting the map grow forever.
 *
 * On every set: drop entries that have expired (by each entry's own TTL, using the same
 * "fresh while now - at < ttl" rule the readers use), re-insert the key so Map insertion
 * order tracks recency, then evict the oldest entries until the map holds at most `max`.
 * Readers are unchanged: a fresh entry still within the cap is returned exactly as before.
 */
export function setBounded<V extends { at: number }>(
  map: Map<string, V>,
  key: string,
  value: V,
  ttlOf: (entry: V, key: string) => number,
  max: number,
  now: number = Date.now(),
): void {
  map.delete(key);
  // Deleting the current entry while iterating a Map is safe in JS.
  for (const [k, v] of map) if (now - v.at >= ttlOf(v, k)) map.delete(k);
  map.set(key, value);
  while (map.size > max) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    map.delete(oldest);
  }
}
