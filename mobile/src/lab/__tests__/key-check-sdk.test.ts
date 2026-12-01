import { afterEach, describe, expect, it, vi } from 'vitest';

import { checkKey } from '@/engine/claude';

// checkKey through the real SDK, with the global fetch stubbed (checkKey uses the default fetch).
// Pins the P-142 behaviour: one try only (no SDK retries), 15 s limit, and the status mapping.

type Call = { url: string; init: RequestInit };

function stubFetch(answer: (call: Call) => Promise<Response>) {
  const calls: Call[] = [];
  vi.stubGlobal('fetch', (async (url: string | URL | Request, init: RequestInit = {}) => {
    const call = { url: String(url), init };
    calls.push(call);
    return answer(call);
  }) as typeof fetch);
  return calls;
}

const json = (status: number, body: object) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }));
const apiError = (status: number, type: string) => json(status, { type: 'error', error: { type, message: type } });

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('AI key check through the SDK', () => {
  it('a working key reads one model, once', async () => {
    const calls = stubFetch(() => json(200, { type: 'model', id: 'claude-opus-5-5', display_name: 'Claude Opus 5.5', created_at: '2026-01-01T00:00:00Z' }));
    expect(await checkKey('sk-ant-test')).toBe('ok');
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toContain('/v1/models/claude-opus-5-5');
  });

  it('a refused key is bad', async () => {
    const calls = stubFetch(() => apiError(401, 'authentication_error'));
    expect(await checkKey('sk-ant-wrong')).toBe('bad');
    expect(calls).toHaveLength(1);
  });

  it('429 and 529 mean busy, with no retries', async () => {
    let calls = stubFetch(() => apiError(429, 'rate_limit_error'));
    expect(await checkKey('sk-ant-test')).toBe('busy');
    expect(calls).toHaveLength(1);
    calls = stubFetch(() => apiError(529, 'overloaded_error'));
    expect(await checkKey('sk-ant-test')).toBe('busy');
    expect(calls).toHaveLength(1);
  });

  it('no network is a network problem, with no retries', async () => {
    const calls = stubFetch(() => Promise.reject(new TypeError('Network request failed')));
    expect(await checkKey('sk-ant-test')).toBe('network');
    expect(calls).toHaveLength(1);
  });

  it('gives up after 15 s', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const calls = stubFetch(
      ({ init }) =>
        new Promise<Response>((_, reject) => {
          init.signal?.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
        }),
    );
    let result: string | undefined;
    const p = checkKey('sk-ant-test').then((r) => (result = r));
    await vi.advanceTimersByTimeAsync(14_900);
    expect(result).toBeUndefined();
    await vi.advanceTimersByTimeAsync(200);
    await p;
    expect(result).toBe('network');
    expect(calls).toHaveLength(1);
  });
});
