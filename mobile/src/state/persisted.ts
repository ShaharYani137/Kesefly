/**
 * Safe loading of a store's saved JSON (AsyncStorage), shared by the app, Lab and AI stores and
 * the chat brain.
 *
 * A failed load must never turn into a save of defaults over the user's real data:
 *   - the read fails (getItem rejects): try again, and if it still fails report 'failed'. The
 *     caller must not save over the key until a later load succeeds;
 *   - the value is not valid JSON (or not an object): keep a copy of the raw text under
 *     `corruptKey(key)` and report 'corrupt'. Only then may the caller start from defaults and save
 *     over the key. If the copy cannot be written, report 'failed' instead.
 *
 * Edits the user makes before a good load are recorded and replayed on top of the loaded data
 * (`replayEdits`), so they are neither lost nor saved over unread data.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

export type LoadResult<T> =
  /** Read and parsed. `value` is null when nothing was saved yet. */
  | { status: 'ok'; value: Partial<T> | null }
  /** Unparseable value, copied to `corruptKey(key)`. Start from defaults; saving is allowed. */
  | { status: 'corrupt' }
  /** Could not read (or could not keep the corrupt copy). Do not save over the key. */
  | { status: 'failed' };

/** DESIGN DECISION: 3 read attempts in all, waiting 300 ms and then 1 s between them. */
export const LOAD_RETRY_DELAYS_MS = [300, 1000];

/**
 * Where the raw text of an unparseable value is kept. One fixed key per store key, so only the
 * newest copy is kept and the number of copies on the phone stays bounded.
 */
export const corruptKey = (key: string) => `${key}.corrupt`;

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export type LoadOptions = {
  /** Waits between read attempts (attempts = delays + 1). */
  delays?: number[];
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
};

export async function loadPersisted<T extends object>(key: string, opts: LoadOptions = {}): Promise<LoadResult<T>> {
  const delays = opts.delays ?? LOAD_RETRY_DELAYS_MS;
  const sleep = opts.sleep ?? wait;
  let raw: string | null = null;
  let read = false;
  for (let i = 0; i <= delays.length && !read; i++) {
    if (i > 0) await sleep(delays[i - 1]);
    try {
      raw = await AsyncStorage.getItem(key);
      read = true;
    } catch {
      // try again
    }
  }
  if (!read) return { status: 'failed' };
  if (raw === null || raw === '') return { status: 'ok', value: null };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return { status: 'ok', value: parsed as Partial<T> };
  } catch {
    // fall through: corrupt
  }
  try {
    await AsyncStorage.setItem(corruptKey(key), JSON.stringify({ at: (opts.now ?? Date.now)(), raw }));
  } catch {
    // No copy kept: treat as unreadable so the original is not saved over.
    return { status: 'failed' };
  }
  return { status: 'corrupt' };
}

/** Applies edits recorded before a good load, in order, on top of the loaded state. */
export function replayEdits<T>(edits: readonly ((s: T) => T)[], base: T): T {
  return edits.reduce((s, fn) => fn(s), base);
}

/** An edit tagged with the account generation of the data on screen when it was made. */
export type TaggedEdit<T> = { gen: number; fn: (s: T) => T };

/**
 * The edits to replay onto data loaded in generation `gen`: only those made on that generation's
 * data. Edits made while the previous account's data was still on screen are dropped.
 */
export function editsFor<T>(edits: readonly TaggedEdit<T>[], gen: number): ((s: T) => T)[] {
  return edits.filter((e) => e.gen === gen).map((e) => e.fn);
}
