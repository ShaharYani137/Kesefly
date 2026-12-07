/**
 * Debounced store saving (state/save-scheduler.ts) with fake timers, in-memory storage mocks and the
 * real account vault (state/account-vault.ts).
 */
import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const async = new Map<string, string>();
const secure = new Map<string, string>();
/** Writes to store keys (the vault's owner key is left out). */
const writes: [string, string][] = [];
const appStateListeners = new Set<(st: string) => void>();

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (k: string) => async.get(k) ?? null,
    setItem: async (k: string, v: string) => {
      if (k.startsWith('investapp/')) writes.push([k, v]);
      async.set(k, v);
    },
    removeItem: async (k: string) => void async.delete(k),
    multiGet: async (ks: string[]) => ks.map((k) => [k, async.get(k) ?? null]),
    multiSet: async (kv: [string, string][]) => kv.forEach(([k, v]) => async.set(k, v)),
    multiRemove: async (ks: string[]) => ks.forEach((k) => async.delete(k)),
  },
}));
vi.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => secure.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void secure.set(k, v),
  deleteItemAsync: async (k: string) => void secure.delete(k),
}));
vi.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  digestStringAsync: async (_a: string, v: string) => createHash('sha256').update(v).digest('hex'),
}));
vi.mock('react-native', () => ({
  AppState: {
    addEventListener: (_type: 'change', fn: (st: string) => void) => {
      appStateListeners.add(fn);
      return { remove: () => appStateListeners.delete(fn) };
    },
  },
}));

const KEY = 'investapp/state/v1';
const idOf = (email: string) => createHash('sha256').update(email).digest('hex').slice(0, 16);
const setAppState = (st: string) => appStateListeners.forEach((fn) => fn(st));

async function load() {
  const vault = await import('@/state/account-vault');
  const sched = await import('@/state/save-scheduler');
  return { vault, sched };
}

/** A store's state as the hook keeps it: the value on screen and the generation it was loaded in. */
function screen(value: unknown, loadedAt: number) {
  const s = { value, loadedAt };
  return { s, snapshot: () => ({ ...s }) };
}

describe('save scheduler', () => {
  beforeEach(() => {
    async.clear();
    secure.clear();
    writes.length = 0;
    appStateListeners.clear();
    vi.resetModules();
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('turns many quick changes into one write of the latest state', async () => {
    const { sched } = await load();
    const { s, snapshot } = screen({ n: 0 }, 0);
    const saver = sched.createSaveScheduler(KEY, snapshot);
    for (let n = 1; n <= 20; n++) {
      s.value = { n };
      saver.schedule();
      vi.advanceTimersByTime(100);
    }
    await vi.advanceTimersByTimeAsync(sched.SAVE_QUIET_MS);
    expect(writes).toEqual([[KEY, JSON.stringify({ n: 20 })]]);
  });

  it('writes after 400 ms without changes, and each change restarts the wait', async () => {
    const { sched } = await load();
    expect(sched.SAVE_QUIET_MS).toBe(400);
    const { s, snapshot } = screen({ n: 1 }, 0);
    const saver = sched.createSaveScheduler(KEY, snapshot);
    saver.schedule();
    await vi.advanceTimersByTimeAsync(399);
    expect(writes).toHaveLength(0);
    s.value = { n: 2 };
    saver.schedule();
    await vi.advanceTimersByTimeAsync(399);
    expect(writes).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(writes).toEqual([[KEY, JSON.stringify({ n: 2 })]]);
    // Nothing more without a new change.
    await vi.advanceTimersByTimeAsync(5000);
    expect(writes).toHaveLength(1);
  });

  it('writes a pending change at once when the app goes to the background or inactive', async () => {
    const { sched } = await load();
    const { s, snapshot } = screen({ n: 1 }, 0);
    const saver = sched.createSaveScheduler(KEY, snapshot);
    const stop = sched.flushWhenLeavingForeground(saver);

    saver.schedule();
    setAppState('background');
    await vi.advanceTimersByTimeAsync(0);
    expect(writes).toEqual([[KEY, JSON.stringify({ n: 1 })]]);
    // The timer was cleared with the write: no second write.
    await vi.advanceTimersByTimeAsync(1000);
    expect(writes).toHaveLength(1);

    s.value = { n: 2 };
    saver.schedule();
    setAppState('active');
    await vi.advanceTimersByTimeAsync(0);
    expect(writes).toHaveLength(1);
    setAppState('inactive');
    await vi.advanceTimersByTimeAsync(0);
    expect(writes).toHaveLength(2);
    expect(async.get(KEY)).toBe(JSON.stringify({ n: 2 }));

    // Nothing pending: leaving the foreground writes nothing.
    setAppState('background');
    await vi.advanceTimersByTimeAsync(0);
    expect(writes).toHaveLength(2);

    stop();
    expect(appStateListeners.size).toBe(0);
  });

  it('flush (unmount) writes a pending change and resolves after the write', async () => {
    const { sched } = await load();
    const { snapshot } = screen({ n: 7 }, 0);
    const saver = sched.createSaveScheduler(KEY, snapshot);
    saver.schedule();
    await saver.flush();
    expect(async.get(KEY)).toBe(JSON.stringify({ n: 7 }));
  });

  it('writes nothing before a good load or while the load failed, then saves once loaded', async () => {
    const { sched } = await load();
    async.set(KEY, 'saved-data');
    // Not loaded yet / load failed: loadedAt is -1.
    const { s, snapshot } = screen({ defaults: true }, -1);
    const saver = sched.createSaveScheduler(KEY, snapshot);
    saver.schedule();
    await vi.advanceTimersByTimeAsync(1000);
    setAppState('background');
    await saver.flush();
    expect(writes).toHaveLength(0);
    expect(async.get(KEY)).toBe('saved-data');

    // A good load in generation 0 replaced the state: now it is written.
    s.value = { loaded: true };
    s.loadedAt = 0;
    saver.schedule();
    await vi.advanceTimersByTimeAsync(400);
    expect(async.get(KEY)).toBe(JSON.stringify({ loaded: true }));
  });

  it('keeps a change pending when the write fails, and writes it on the next flush', async () => {
    const storage = (await import('@react-native-async-storage/async-storage')).default;
    const { sched } = await load();
    const { snapshot } = screen({ n: 1 }, 0);
    const saver = sched.createSaveScheduler(KEY, snapshot);
    const spy = vi.spyOn(storage, 'setItem').mockRejectedValueOnce(new Error('disk full'));
    saver.schedule();
    await vi.advanceTimersByTimeAsync(400);
    for (let i = 0; i < 10; i++) await Promise.resolve();
    expect(spy).toHaveBeenCalledTimes(1);
    expect(async.get(KEY)).toBeUndefined();
    spy.mockRestore();
    await saver.flush();
    expect(async.get(KEY)).toBe(JSON.stringify({ n: 1 }));
  });

  it("writes account A's pending change under A before switching to B, never under B", async () => {
    const { vault, sched } = await load();
    await vault.openAccount('a@example.com'); // claims the (empty) live data, generation 0
    const a = screen({ who: 'A', n: 1 }, vault.generation());
    const saver = sched.createSaveScheduler(KEY, a.snapshot);
    vault.onBeforeSwitch(() => saver.flush());
    vault.onAccountSwitch(() => saver.cancel());

    saver.schedule(); // pending, 400 ms not over
    await vault.openAccount('b@example.com');

    // A's change was written to the live key before it was parked under A.
    expect(async.get(`${KEY}@${idOf('a@example.com')}`)).toBe(JSON.stringify({ who: 'A', n: 1 }));
    // B starts empty, and nothing of A lands there later.
    expect(async.get(KEY)).toBeUndefined();
    await vi.advanceTimersByTimeAsync(5000);
    expect(async.get(KEY)).toBeUndefined();
    expect(writes).toHaveLength(1);
  });

  it('flushes on sign-out too, so the parked data has the last change', async () => {
    const { vault, sched } = await load();
    await vault.openAccount('a@example.com');
    const a = screen({ n: 5 }, vault.generation());
    const saver = sched.createSaveScheduler(KEY, a.snapshot);
    vault.onBeforeSwitch(() => saver.flush());

    saver.schedule();
    await vault.parkAccount();
    expect(async.get(`${KEY}@${idOf('a@example.com')}`)).toBe(JSON.stringify({ n: 5 }));
    expect(async.get(KEY)).toBeUndefined();
  });

  it('a change left on the previous account data after a switch is never written to the live key', async () => {
    const { vault, sched } = await load();
    await vault.openAccount('a@example.com');
    const a = screen({ who: 'A' }, vault.generation());
    // Not registered with onBeforeSwitch: the timer is still pending after the switch.
    const saver = sched.createSaveScheduler(KEY, a.snapshot);
    await vault.openAccount('b@example.com');
    saver.schedule(); // change made on A's data still on screen
    await vi.advanceTimersByTimeAsync(400);
    await saver.flush();
    expect(async.get(KEY)).toBeUndefined();
    expect(writes).toHaveLength(0);

    // Once B's data is loaded in the new generation, B's state is written under the live key.
    a.s.value = { who: 'B' };
    a.s.loadedAt = vault.generation();
    saver.schedule();
    await vi.advanceTimersByTimeAsync(400);
    expect(async.get(KEY)).toBe(JSON.stringify({ who: 'B' }));
  });
});

/** QA review of P-218: write order, failing flushers and failed writes around an account switch. */
describe('save scheduler: QA edge cases', () => {
  beforeEach(() => {
    async.clear();
    secure.clear();
    writes.length = 0;
    appStateListeners.clear();
    vi.resetModules();
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const settle = async () => {
    for (let i = 0; i < 20; i++) await Promise.resolve();
  };

  it('does not start a newer write until the older one has finished', async () => {
    const storage = (await import('@react-native-async-storage/async-storage')).default;
    const { sched } = await load();
    const { s, snapshot } = screen({ n: 1 }, 0);
    const saver = sched.createSaveScheduler(KEY, snapshot);
    let release = () => {};
    const gate = new Promise<void>((r) => (release = r));
    const spy = vi.spyOn(storage, 'setItem').mockImplementationOnce(async (k: string, v: string) => {
      await gate;
      writes.push([k, v]);
      async.set(k, v);
    });

    saver.schedule();
    await vi.advanceTimersByTimeAsync(400); // write of n=1 started, still running
    s.value = { n: 2 };
    saver.schedule();
    const flushed = saver.flush(); // write of n=2 waits behind it
    await settle();
    expect(spy).toHaveBeenCalledTimes(1);
    expect(async.get(KEY)).toBeUndefined();
    release();
    await flushed;
    spy.mockRestore();
    expect(writes.map(([, v]) => v)).toEqual([JSON.stringify({ n: 1 }), JSON.stringify({ n: 2 })]);
    expect(async.get(KEY)).toBe(JSON.stringify({ n: 2 }));
  });

  it('a flusher that throws or rejects does not stop the account switch', async () => {
    const { vault } = await load();
    async.set(KEY, 'A-data');
    await vault.openAccount('a@example.com');
    vault.onBeforeSwitch(() => {
      throw new Error('sync throw');
    });
    vault.onBeforeSwitch(() => Promise.reject(new Error('rejected')));
    await vault.openAccount('b@example.com');
    expect(async.get(`${KEY}@${idOf('a@example.com')}`)).toBe('A-data');
    expect(async.get(KEY)).toBeUndefined();
    expect(vault.canSave(vault.generation())).toBe(true);
  });

  it('an unsubscribed flusher is not waited for', async () => {
    const { vault } = await load();
    await vault.openAccount('a@example.com');
    const off = vault.onBeforeSwitch(() => new Promise<void>(() => {}));
    off();
    await vault.parkAccount(); // would never resolve if the stuck flusher were still registered
    expect(vault.canSave(vault.generation())).toBe(true);
  });

  it('a failed pre-switch write does not block the switch, and nothing lands on the cleared live key', async () => {
    const storage = (await import('@react-native-async-storage/async-storage')).default;
    const { vault, sched } = await load();
    await vault.openAccount('a@example.com');
    const a = screen({ n: 1 }, vault.generation());
    const saver = sched.createSaveScheduler(KEY, a.snapshot);
    vault.onBeforeSwitch(() => saver.flush());
    vault.onAccountSwitch(() => saver.cancel());
    const spy = vi.spyOn(storage, 'setItem').mockRejectedValueOnce(new Error('disk full'));
    saver.schedule();
    await vault.parkAccount();
    spy.mockRestore();
    // The change that could not be written is lost (not parked) ...
    expect(async.get(`${KEY}@${idOf('a@example.com')}`)).toBeUndefined();
    // ... and is never retried onto the live key, which now belongs to nobody.
    await vi.advanceTimersByTimeAsync(5000);
    await saver.flush();
    expect(async.get(KEY)).toBeUndefined();
  });

  it('a change scheduled while the pre-switch flush runs is written under A before the swap', async () => {
    const storage = (await import('@react-native-async-storage/async-storage')).default;
    const { vault, sched } = await load();
    await vault.openAccount('a@example.com');
    const a = screen({ who: 'A', n: 1 }, vault.generation());
    const saver = sched.createSaveScheduler(KEY, a.snapshot);
    vault.onBeforeSwitch(() => saver.flush());
    vault.onAccountSwitch(() => saver.cancel());

    let release = () => {};
    const gate = new Promise<void>((r) => (release = r));
    // Serial-queue model (as the native AsyncStorage): the write takes effect when it starts.
    const spy = vi.spyOn(storage, 'setItem').mockImplementationOnce(async (k: string, v: string) => {
      async.set(k, v);
      await gate;
    });
    saver.schedule();
    const switching = vault.openAccount('b@example.com');
    await settle(); // the flush has started and waits for the slow write of n=1
    a.s.value = { who: 'A', n: 2 };
    saver.schedule();
    await vi.advanceTimersByTimeAsync(400); // n=2 queued behind n=1, still before the swap
    release();
    await switching;
    spy.mockRestore();
    await vi.advanceTimersByTimeAsync(5000);
    await saver.flush();

    expect(async.get(`${KEY}@${idOf('a@example.com')}`)).toBe(JSON.stringify({ who: 'A', n: 2 }));
    expect(async.get(KEY)).toBeUndefined();
  });
});

/** P-218 review fixes: write-time guard, flush time limit, maximum wait. */
describe('save scheduler: review fixes', () => {
  beforeEach(() => {
    async.clear();
    secure.clear();
    writes.length = 0;
    appStateListeners.clear();
    vi.resetModules();
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const settle = async () => {
    for (let i = 0; i < 50; i++) await Promise.resolve();
  };

  it('writes queued behind a slow write during sign-out never reach the live keys or the next account', async () => {
    const storage = (await import('@react-native-async-storage/async-storage')).default;
    const { vault, sched } = await load();
    const LAB = 'investapp/lab/v1';
    await vault.openAccount('a@example.com');
    const app = screen({ who: 'A', n: 1 }, vault.generation());
    const lab = screen({ who: 'A', lab: 1 }, vault.generation());
    const appSaver = sched.createSaveScheduler(KEY, app.snapshot);
    const labSaver = sched.createSaveScheduler(LAB, lab.snapshot);
    for (const saver of [appSaver, labSaver]) {
      vault.onBeforeSwitch(() => saver.flush());
      vault.onAccountSwitch(() => saver.cancel());
    }

    // Serial-queue model (as the native AsyncStorage): a write takes effect when it starts, and its
    // promise resolves when the gate opens. The next two app-store writes are slow.
    const gates: (() => void)[] = [];
    let slow = 2;
    const spy = vi.spyOn(storage, 'setItem').mockImplementation((k: string, v: string) => {
      async.set(k, v);
      if (k === KEY && slow > 0) {
        slow -= 1;
        return new Promise<void>((r) => gates.push(r));
      }
      return Promise.resolve();
    });

    appSaver.schedule();
    labSaver.schedule();
    await vi.advanceTimersByTimeAsync(400); // app n=1 started (slow), lab written
    const signOut = vault.parkAccount(); // waits for app n=1
    await settle();
    app.s.value = { who: 'A', n: 2 };
    appSaver.schedule();
    await vi.advanceTimersByTimeAsync(400); // n=2 queued behind n=1
    app.s.value = { who: 'A', n: 3 };
    appSaver.schedule();
    await vi.advanceTimersByTimeAsync(400); // n=3 queued behind n=2
    lab.s.value = { who: 'A', lab: 2 };
    labSaver.schedule();
    gates.shift()?.(); // n=1 done: the flush resolves and the swap runs
    await settle();
    await signOut;
    gates.shift()?.(); // let anything still queued run, after the live keys were cleared
    await vi.advanceTimersByTimeAsync(5000);
    await settle();

    expect(async.get(KEY)).toBeUndefined();
    expect(async.get(LAB)).toBeUndefined();
    // Account B starts empty: nothing of A's was left on the live keys for it to claim.
    await vault.openAccount('b@example.com');
    expect(async.get(KEY)).toBeUndefined();
    expect(async.get(LAB)).toBeUndefined();
    spy.mockRestore();
  });

  it('a write that reaches the front of the queue during a swap is kept pending, not written', async () => {
    const storage = (await import('@react-native-async-storage/async-storage')).default;
    const { vault, sched } = await load();
    await vault.openAccount('a@example.com');
    const a = screen({ n: 1 }, vault.generation());
    const saver = sched.createSaveScheduler(KEY, a.snapshot);

    let releaseWrite = () => {};
    const writeGate = new Promise<void>((r) => (releaseWrite = r));
    const setSpy = vi.spyOn(storage, 'setItem').mockImplementationOnce(async (k: string, v: string) => {
      async.set(k, v);
      await writeGate;
    });
    saver.schedule();
    await vi.advanceTimersByTimeAsync(400); // n=1 started, slow
    a.s.value = { n: 2 };
    saver.schedule();
    void saver.flush(); // n=2 queued behind n=1

    // Signing in again as the live owner: a swap that changes nothing, held open here.
    let releaseSwap = () => {};
    const swapGate = new Promise<void>((r) => (releaseSwap = r));
    const getSpy = vi.spyOn(storage, 'getItem').mockImplementationOnce(async (k: string) => {
      await swapGate;
      return async.get(k) ?? null;
    });
    const swapping = vault.openAccount('a@example.com');
    await settle();
    expect(vault.canSave(vault.generation())).toBe(false); // swap running
    releaseWrite(); // n=2 reaches the front of the queue during the swap
    await settle();
    expect(async.get(KEY)).toBe(JSON.stringify({ n: 1 }));
    releaseSwap();
    await swapping;
    setSpy.mockRestore();
    getSpy.mockRestore();
    await saver.flush(); // same generation, swap over: written now
    expect(async.get(KEY)).toBe(JSON.stringify({ n: 2 }));
  });

  it('a stuck flusher holds an account switch for at most 2 s', async () => {
    const { vault } = await load();
    expect(vault.FLUSH_TIMEOUT_MS).toBe(2000);
    async.set(KEY, 'A-data');
    await vault.openAccount('a@example.com');
    vault.onBeforeSwitch(() => new Promise<void>(() => {}));
    let done = false;
    const switching = vault.openAccount('b@example.com').then(() => (done = true));
    await vi.advanceTimersByTimeAsync(1999);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await switching;
    expect(done).toBe(true);
    expect(async.get(`${KEY}@${idOf('a@example.com')}`)).toBe('A-data');
    expect(async.get(KEY)).toBeUndefined();
  });

  it('changes that never pause are still written every 2 s', async () => {
    const { sched } = await load();
    expect(sched.SAVE_MAX_WAIT_MS).toBe(2000);
    const { s, snapshot } = screen({ n: 0 }, 0);
    const saver = sched.createSaveScheduler(KEY, snapshot);
    let n = 0;
    const change = () => {
      n += 1;
      s.value = { n };
      saver.schedule();
    };
    change();
    for (let t = 100; t < 2000; t += 100) {
      await vi.advanceTimersByTimeAsync(100);
      change();
    }
    await vi.advanceTimersByTimeAsync(99);
    expect(writes).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1); // 2 s after the first change
    expect(writes).toEqual([[KEY, JSON.stringify({ n: 20 })]]);
    // The next burst gets its own 2 s limit; a pause of 400 ms still writes sooner.
    change();
    await vi.advanceTimersByTimeAsync(400);
    expect(writes).toHaveLength(2);
  });
});

/** QA re-review of P-218: flushPendingSaves as used by the widget sync (app/_layout.tsx). */
describe('flushPendingSaves (widget sync)', () => {
  beforeEach(() => {
    async.clear();
    secure.clear();
    writes.length = 0;
    appStateListeners.clear();
    vi.resetModules();
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('resolves only after pending changes are saved, so a reader right after sees fresh state', async () => {
    const { vault, sched } = await load();
    await vault.openAccount('a@example.com');
    const a = screen({ holdings: ['AAPL'] }, vault.generation());
    const saver = sched.createSaveScheduler(KEY, a.snapshot);
    vault.onBeforeSwitch(() => saver.flush());
    saver.schedule(); // quiet time not over yet
    await vault.flushPendingSaves();
    expect(async.get(KEY)).toBe(JSON.stringify({ holdings: ['AAPL'] }));
    // The debounce timer was cleared with the write: no second write later.
    await vi.advanceTimersByTimeAsync(5000);
    expect(writes).toHaveLength(1);
  });

  it('a stuck store delays the reader by at most 2 s and does not hold back the other stores', async () => {
    const { vault, sched } = await load();
    await vault.openAccount('a@example.com');
    const a = screen({ n: 1 }, vault.generation());
    const saver = sched.createSaveScheduler(KEY, a.snapshot);
    vault.onBeforeSwitch(() => saver.flush());
    vault.onBeforeSwitch(() => new Promise<void>(() => {}));
    saver.schedule();
    let done = false;
    const p = vault.flushPendingSaves().then(() => (done = true));
    await vi.advanceTimersByTimeAsync(0);
    expect(async.get(KEY)).toBe(JSON.stringify({ n: 1 }));
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(2000);
    await p;
    expect(done).toBe(true);
  });

  it('never writes during a swap or before a good load', async () => {
    const { vault, sched } = await load();
    async.set(KEY, 'saved-data');
    const s = screen({ defaults: true }, -1);
    const saver = sched.createSaveScheduler(KEY, s.snapshot);
    vault.onBeforeSwitch(() => saver.flush());
    saver.schedule();
    await vault.flushPendingSaves();
    expect(async.get(KEY)).toBe('saved-data');
    expect(writes).toHaveLength(0);
  });
});
