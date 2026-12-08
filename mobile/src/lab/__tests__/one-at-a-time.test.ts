import { describe, expect, it, vi } from 'vitest';

import { oneAtATime } from '@/engine/one-at-a-time';

/** A promise the test resolves by hand, like a slow `readKey()` from the secure store. */
function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

describe('oneAtATime: AI chat send guard (P-220)', () => {
  it('a double tap while the key is still being read runs only one paid turn', async () => {
    const gate = { current: false };
    const key = deferred<string>();
    const readKey = vi.fn(() => key.promise);
    const runTurn = vi.fn(async (_k: string) => 'reply');
    const send = () =>
      oneAtATime(gate, async () => {
        const k = await readKey();
        return runTurn(k);
      });

    const first = send();
    const second = send(); // same tick, before readKey resolves
    expect(gate.current).toBe(true);
    key.resolve('sk-test');

    expect(await first).toBe('reply');
    expect(await second).toBeUndefined();
    expect(readKey).toHaveBeenCalledTimes(1);
    expect(runTurn).toHaveBeenCalledTimes(1);
    expect(gate.current).toBe(false);
  });

  it('releases the gate after an early return', async () => {
    const gate = { current: false };
    const task = vi.fn(async () => undefined); // e.g. no key saved
    await oneAtATime(gate, task);
    expect(gate.current).toBe(false);
    await oneAtATime(gate, task);
    expect(task).toHaveBeenCalledTimes(2);
  });

  it('releases the gate when the task throws, and passes the error on', async () => {
    const gate = { current: false };
    await expect(
      oneAtATime(gate, async () => {
        throw new Error('network');
      }),
    ).rejects.toThrow('network');
    expect(gate.current).toBe(false);
    expect(await oneAtATime(gate, async () => 'again')).toBe('again');
  });

  it('allows the next send once the previous one finished', async () => {
    const gate = { current: false };
    const runs: number[] = [];
    await oneAtATime(gate, async () => runs.push(1));
    await oneAtATime(gate, async () => runs.push(2));
    expect(runs).toEqual([1, 2]);
  });
});
