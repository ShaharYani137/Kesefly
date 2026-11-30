/**
 * Keeps event-alert checks (event-alerts.ts) from overlapping (P-092).
 *
 * Two layers:
 * - `singleFlight`: callers in the same JS runtime (foreground start, the 10-minute interval,
 *   a background task run while the app is open) share the check that is already running.
 * - `runningSince` in the seen-record: a check in another JS runtime (the headless background
 *   task) sees that a check started less than LOCK_STALE_MS ago and skips. A crashed run that
 *   never cleared the mark blocks checks for at most LOCK_STALE_MS.
 *
 * Plus `deadline` (P-121): an overall time limit for one check, shared with chat-alerts.ts.
 *
 * Plain TypeScript, no React Native, so it is unit-tested directly.
 */

/** A check normally takes seconds; after 2 minutes the mark is treated as left by a crashed run. */
export const LOCK_STALE_MS = 2 * 60_000;

/**
 * True when another check holds the lock: `runningSince` is a timestamp from the last
 * LOCK_STALE_MS. Missing, malformed, stale and future values (clock moved back) do not lock,
 * so old records without the field still work and a bad value never blocks alerts.
 */
export function isLocked(runningSince: unknown, now: number): boolean {
  if (typeof runningSince !== 'number' || !Number.isFinite(runningSince)) return false;
  const age = now - runningSince;
  return age >= 0 && age < LOCK_STALE_MS;
}

/**
 * Overall time limit for one alert check (P-121). Design decision (not an Expo or OS value):
 * iOS gives a background task only about 30 s, so a check stops waiting on slow fetches (news
 * feeds, quotes, chat list) after 20 s and exits cleanly with what it has already posted and
 * saved. It is also well under LOCK_STALE_MS, so a running check never looks crashed.
 */
export const RUN_DEADLINE_MS = 20_000;

/** Thrown by `Deadline.race` / `Deadline.check` once the run's time is up. */
export class DeadlineError extends Error {
  constructor() {
    super('deadline');
    this.name = 'DeadlineError';
  }
}

export type Deadline = {
  /** True once the time is up. */
  passed: () => boolean;
  /** Throws DeadlineError when the time is up. */
  check: () => void;
  /** Resolves like `p`, or rejects with DeadlineError when the time runs out first. */
  race: <T>(p: Promise<T>) => Promise<T>;
};

/**
 * Starts a deadline `ms` from now. `race` stops waiting; it cannot cancel the fetch itself
 * (the engine calls take no AbortSignal), but the check returns and the task ends.
 */
export function deadline(ms: number = RUN_DEADLINE_MS): Deadline {
  const end = Date.now() + ms;
  const passed = () => Date.now() >= end;
  return {
    passed,
    check: () => {
      if (passed()) throw new DeadlineError();
    },
    race: <T>(p: Promise<T>) => {
      const left = end - Date.now();
      if (left <= 0) {
        p.catch(() => {}); // the late result is not needed
        return Promise.reject(new DeadlineError());
      }
      let timer: ReturnType<typeof setTimeout> | undefined;
      const timeout = new Promise<never>((_, rej) => {
        timer = setTimeout(() => rej(new DeadlineError()), left);
      });
      p.catch(() => {}); // a late rejection after the deadline is not an unhandled error
      return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
    },
  };
}

/** Wraps `fn` so that calls made while it runs get the same promise instead of a second run. */
export function singleFlight<T>(fn: () => Promise<T>): () => Promise<T> {
  let running: Promise<T> | null = null;
  return () => {
    if (!running) {
      running = (async () => {
        try {
          return await fn();
        } finally {
          running = null;
        }
      })();
    }
    return running;
  };
}
