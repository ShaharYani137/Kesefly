/**
 * Home greeting by time of day on the phone's clock.
 *
 * Kesefly design decision: morning 5:00-11:59, afternoon 12:00-16:59, evening 17:00-23:59,
 * and a neutral "Hi" from 0:00 to 4:59. "Good night" / "לילה טוב" is a goodbye in both
 * languages, so the app never opens with it.
 */
export type GreetingKey = 'morning' | 'afternoon' | 'evening' | 'hi';

/** Which greeting string to show at hour `h` (0-23, local time). */
export function greetingKey(h: number): GreetingKey {
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 17) return 'afternoon';
  if (h >= 17) return 'evening';
  return 'hi';
}
