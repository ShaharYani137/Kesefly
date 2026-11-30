import { describe, expect, it, vi } from 'vitest';

import { chatModels, guessProviders, LIST_MODELS_TIMEOUT_MS, listModels, PROVIDERS, ProviderError, streamChat } from '@/engine/ai-providers';

const sseBody = (parts: string[]) => parts.map((p) => `data: ${JSON.stringify({ choices: [{ delta: { content: p } }] })}\n\n`).join('') + 'data: [DONE]\n\n';
const sse = (events: unknown[]) => events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join('');
const answer = (body: string) => (async () => new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } })) as unknown as typeof fetch;
const opts = (f: typeof fetch) => ({ baseUrl: 'https://a/v1', apiKey: 'k', model: 'm', fetch: f });

describe('AI providers: any company', () => {
  it('guesses the company from the key', () => {
    expect(guessProviders('sk-ant-api03-x')).toEqual(['anthropic']);
    expect(guessProviders('sk-proj-abc')).toEqual(['openai']);
    expect(guessProviders('sk-abc123')).toEqual(['openai', 'deepseek']);
    expect(guessProviders('AIzaSyB')).toEqual(['gemini']);
    expect(guessProviders('gsk_abc')).toEqual(['groq']);
    expect(guessProviders('xai-abc')).toEqual(['xai']);
    expect(guessProviders('sk-or-v1-abc')).toEqual(['openrouter']);
    expect(guessProviders('A'.repeat(32))).toEqual(['mistral']);
  });

  it('keeps chat models only, preferred first', () => {
    const ids = ['text-embedding-3-small', 'whisper-1', 'gpt-4o', 'gpt-5', 'dall-e-3', 'gpt-4.1', 'tts-1'];
    expect(chatModels(ids, PROVIDERS.openai.prefer)).toEqual(['gpt-5', 'gpt-4.1', 'gpt-4o']);
    expect(chatModels(['models/gemini-2.5-flash', 'models/gemini-2.5-pro', 'models/text-embedding-004'], PROVIDERS.gemini.prefer)).toEqual(['gemini-2.5-pro', 'gemini-2.5-flash']);
  });

  it('checks a key by listing models', async () => {
    const ok = (async () => new Response(JSON.stringify({ data: [{ id: 'gpt-5' }, { id: 'whisper-1' }] }), { status: 200 })) as unknown as typeof fetch;
    const bad = (async () => new Response('{}', { status: 401 })) as unknown as typeof fetch;
    const down = (async () => {
      throw new TypeError('offline');
    }) as unknown as typeof fetch;
    expect(await listModels('https://api.openai.com/v1', 'k', PROVIDERS.openai.prefer, ok)).toEqual({ status: 'ok', models: ['gpt-5'] });
    expect(await listModels('https://api.openai.com/v1', 'k', [], bad)).toEqual({ status: 'bad' });
    expect(await listModels('https://api.openai.com/v1', 'k', [], down)).toEqual({ status: 'network' });
  });

  it('streams a Chat Completions reply and sends the history', async () => {
    let sent: { url: string; body: { model: string; stream: boolean; messages: unknown[] }; auth: string } | null = null;
    const f = (async (url: string, init: RequestInit) => {
      sent = { url, body: JSON.parse(String(init.body)), auth: new Headers(init.headers).get('authorization') ?? '' };
      return new Response(sseBody(['Hel', 'lo', ' שלום']), { status: 200, headers: { 'content-type': 'text/event-stream' } });
    }) as unknown as typeof fetch;
    const seen: string[] = [];
    const r = await streamChat(
      [
        { role: 'system', content: 'sys' },
        { role: 'user', content: 'hi' },
      ],
      { baseUrl: 'https://api.x.ai/v1/', apiKey: 'xai-k', model: 'grok-4', fetch: f },
      (t) => seen.push(t),
    );
    expect(r).toEqual({ text: 'Hello שלום', aborted: false, cut: false });
    expect(seen[seen.length - 1]).toBe('Hello שלום');
    expect(sent!.url).toBe('https://api.x.ai/v1/chat/completions');
    expect(sent!.auth).toBe('Bearer xai-k');
    expect(sent!.body).toMatchObject({ model: 'grok-4', stream: true });
    expect(sent!.body.messages).toHaveLength(2);
  });

  it('maps HTTP errors to kinds', async () => {
    const f429 = (async () => new Response('slow down', { status: 429 })) as unknown as typeof fetch;
    await expect(streamChat([], { baseUrl: 'https://a/v1', apiKey: 'k', model: 'm', fetch: f429 }, () => {})).rejects.toMatchObject({ kind: 'rate' });
    const f401 = (async () => new Response('no', { status: 401 })) as unknown as typeof fetch;
    await expect(streamChat([], { baseUrl: 'https://a/v1', apiKey: 'k', model: 'm', fetch: f401 }, () => {})).rejects.toBeInstanceOf(ProviderError);
  });

  it('throws on an error event after HTTP 200, with no text', async () => {
    const f = answer(sse([{ error: { message: 'You exceeded your current quota', type: 'insufficient_quota', code: 'insufficient_quota' } }]));
    const err = await streamChat([], opts(f), () => {}).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ProviderError);
    // Out of credit is not a rate limit: 'other', so the provider's own message is shown (P-137).
    expect(err).toMatchObject({ kind: 'other', partial: '', message: 'You exceeded your current quota' });
  });

  // P-137: quota / billing / credit errors are not "wait and try again".
  it('maps out-of-credit and billing errors to other, keeping real rate limits as rate', async () => {
    const kind = async (error: unknown) => ((await streamChat([], opts(answer(sse([{ error }]))), () => {}).catch((e: unknown) => e)) as ProviderError).kind;
    expect(await kind({ message: 'You exceeded your current quota', type: 'insufficient_quota', code: 429 })).toBe('other');
    expect(await kind({ message: 'Billing hard limit has been reached', type: 'invalid_request_error', code: 'billing_hard_limit_reached' })).toBe('other');
    expect(await kind({ message: 'Your credit balance is too low to access the Anthropic API.', type: 'invalid_request_error' })).toBe('other');
    expect(await kind({ message: 'Insufficient credits', code: 402 })).toBe('other');
    expect(await kind({ message: 'Rate limit reached for gpt-4o', type: 'requests', code: 'rate_limit_exceeded' })).toBe('rate');
    expect(await kind({ message: 'You exceeded your current quota, please check your plan and billing details.', code: 429, status: 'RESOURCE_EXHAUSTED' })).toBe('rate');
    expect(await kind({ message: 'billing', type: 'authentication_error', code: 401 })).toBe('auth');
  });

  it('shows the provider message for an out-of-credit HTTP 429, and keeps other 429s as rate', async () => {
    const http = (status: number, body: unknown) => (async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status })) as unknown as typeof fetch;
    const quota = { error: { message: 'You exceeded your current quota, please check your plan and billing details.', type: 'insufficient_quota', code: 'insufficient_quota' } };
    await expect(streamChat([], opts(http(429, quota)), () => {})).rejects.toMatchObject({ kind: 'other', message: quota.error.message });
    const credit = { type: 'error', error: { type: 'invalid_request_error', message: 'Your credit balance is too low to access the Anthropic API.' } };
    await expect(streamChat([], opts(http(400, credit)), () => {})).rejects.toMatchObject({ kind: 'other', message: credit.error.message });
    const limit = { error: { message: 'Rate limit reached', type: 'requests', code: 'rate_limit_exceeded' } };
    await expect(streamChat([], opts(http(429, limit)), () => {})).rejects.toMatchObject({ kind: 'rate' });
    await expect(streamChat([], opts(http(429, { error: { message: 'odd' } })), () => {})).rejects.toMatchObject({ kind: 'rate' });
    await expect(streamChat([], opts(http(500, 'not json')), () => {})).rejects.toMatchObject({ kind: 'overloaded', message: 'HTTP 500 not json' });
    // A bad key wins over a billing-looking body.
    await expect(streamChat([], opts(http(401, { error: { message: 'Your credit balance is too low', type: 'invalid_request_error' } })), () => {})).rejects.toMatchObject({ kind: 'auth' });
    await expect(streamChat([], opts(http(403, { error: { message: 'x', code: 'insufficient_quota' } })), () => {})).rejects.toMatchObject({ kind: 'auth' });
    // A billing body with no message falls back to the HTTP status, not "stream error".
    await expect(streamChat([], opts(http(429, { error: { code: 'insufficient_quota' } })), () => {})).rejects.toMatchObject({ kind: 'other', message: 'HTTP 429' });
  });

  it('throws on an error event mid-reply and carries the partial text', async () => {
    const f = answer(sse([{ choices: [{ delta: { content: 'Half ' } }] }, { choices: [{ delta: { content: 'an answer' } }] }, { error: { message: 'Overloaded', code: 503 } }]) + 'data: [DONE]\n\n');
    const seen: string[] = [];
    const err = await streamChat([], opts(f), (t) => seen.push(t)).catch((e: unknown) => e);
    expect(err).toMatchObject({ kind: 'overloaded', partial: 'Half an answer' });
    expect(seen[seen.length - 1]).toBe('Half an answer');
  });

  it('maps error event kinds', async () => {
    const kind = async (error: unknown) => ((await streamChat([], opts(answer(sse([{ error }]))), () => {}).catch((e: unknown) => e)) as ProviderError).kind;
    expect(await kind({ message: 'bad key', code: 'invalid_api_key' })).toBe('auth');
    expect(await kind({ message: 'slow', code: 429 })).toBe('rate');
    expect(await kind({ message: 'down', status: 'UNAVAILABLE' })).toBe('overloaded');
    expect(await kind({ message: 'odd' })).toBe('other');
    expect(await kind('plain string')).toBe('other');
  });

  it('marks a reply stopped at the length limit as cut', async () => {
    const f = answer(sse([{ choices: [{ delta: { content: 'Long answer' } }] }, { choices: [{ delta: {}, finish_reason: 'length' }] }]) + 'data: [DONE]\n\n');
    expect(await streamChat([], opts(f), () => {})).toEqual({ text: 'Long answer', aborted: false, cut: true });
    const done = answer(sse([{ choices: [{ delta: { content: 'Done' } }] }, { choices: [{ delta: {}, finish_reason: 'stop' }] }]) + 'data: [DONE]\n\n');
    expect(await streamChat([], opts(done), () => {})).toEqual({ text: 'Done', aborted: false, cut: false });
  });

  it('keeps the partial text when the connection breaks mid-reply', async () => {
    const enc = new TextEncoder();
    const f = (async () => {
      let sent = false;
      const body = new ReadableStream<Uint8Array>({
        pull(c) {
          if (!sent) {
            sent = true;
            c.enqueue(enc.encode(sse([{ choices: [{ delta: { content: 'So far' } }] }])));
          } else c.error(new TypeError('connection lost'));
        },
      });
      return new Response(body, { status: 200 });
    }) as unknown as typeof fetch;
    await expect(streamChat([], opts(f), () => {})).rejects.toMatchObject({ kind: 'network', partial: 'So far' });
  });

  it('gives up listing models after the timeout', async () => {
    vi.useFakeTimers();
    try {
      let signal: AbortSignal | undefined;
      const hang = ((_url: string, init: RequestInit) =>
        new Promise<Response>((_, reject) => {
          signal = init.signal ?? undefined;
          signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
        })) as unknown as typeof fetch;
      const p = listModels('https://api.openai.com/v1', 'k', [], hang);
      vi.advanceTimersByTime(LIST_MODELS_TIMEOUT_MS - 1);
      expect(signal?.aborted).toBe(false);
      vi.advanceTimersByTime(1);
      expect(signal?.aborted).toBe(true);
      expect(await p).toEqual({ status: 'network' });
      expect(LIST_MODELS_TIMEOUT_MS).toBe(15_000);
    } finally {
      vi.useRealTimers();
    }
  });

  // P-122 QA: edge cases around Stop, empty replies, bodies that do not stream, and the key-check timer.
  it('returns an empty, not-aborted result when the provider sends only [DONE]', async () => {
    const seen: string[] = [];
    expect(await streamChat([], opts(answer('data: [DONE]\n\n')), (t) => seen.push(t))).toEqual({ text: '', aborted: false, cut: false });
    expect(seen).toEqual([]);
  });

  it('does not treat "error": null in a normal chunk as an error', async () => {
    const f = answer(sse([{ error: null, choices: [{ delta: { content: 'Fine' } }] }]) + 'data: [DONE]\n\n');
    expect(await streamChat([], opts(f), () => {})).toEqual({ text: 'Fine', aborted: false, cut: false });
  });

  it('returns aborted with the partial text, without throwing, when the user presses Stop mid-reply', async () => {
    const enc = new TextEncoder();
    const ctl = new AbortController();
    const f = (async () => {
      let sent = false;
      const body = new ReadableStream<Uint8Array>({
        pull(c) {
          if (!sent) {
            sent = true;
            c.enqueue(enc.encode(sse([{ choices: [{ delta: { content: 'Part' } }] }])));
            return;
          }
          return new Promise<void>((resolve) => {
            ctl.signal.addEventListener('abort', () => {
              c.error(new DOMException('aborted', 'AbortError'));
              resolve();
            });
          });
        },
      });
      return new Response(body, { status: 200 });
    }) as unknown as typeof fetch;
    const r = streamChat([], { ...opts(f), signal: ctl.signal }, () => {
      ctl.abort();
    });
    expect(await r).toEqual({ text: 'Part', aborted: true, cut: false });
  });

  it('returns aborted with no text when Stop comes before the response', async () => {
    const ctl = new AbortController();
    const f = ((_u: string, init: RequestInit) =>
      new Promise<Response>((_, reject) => init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))))) as unknown as typeof fetch;
    const r = streamChat([], { ...opts(f), signal: ctl.signal }, () => {});
    ctl.abort();
    expect(await r).toEqual({ text: '', aborted: true, cut: false });
  });

  it('handles error events and the length limit when the body does not stream', async () => {
    const whole = (raw: string) => (async () => ({ ok: true, status: 200, body: null, text: async () => raw })) as unknown as typeof fetch;
    const bare = await streamChat([], opts(whole(JSON.stringify({ error: { message: 'bad key', code: 401 } }))), () => {}).catch((e: unknown) => e);
    expect(bare).toMatchObject({ kind: 'auth', partial: '', message: 'bad key' });
    const mid = await streamChat([], opts(whole(sse([{ choices: [{ delta: { content: 'Hi' } }] }, { error: { message: 'x', code: 500 } }]))), () => {}).catch((e: unknown) => e);
    expect(mid).toMatchObject({ kind: 'overloaded', partial: 'Hi' });
    const cut = whole(sse([{ choices: [{ delta: { content: 'Long' }, finish_reason: 'length' }] }]) + 'data: [DONE]\n\n');
    expect(await streamChat([], opts(cut), () => {})).toEqual({ text: 'Long', aborted: false, cut: true });
  });

  it('always clears the key-check timer', async () => {
    const realSet = globalThis.setTimeout;
    const realClear = globalThis.clearTimeout;
    const live = new Set<unknown>();
    globalThis.setTimeout = ((fn: () => void, ms?: number) => {
      const h = realSet(fn, ms);
      live.add(h);
      return h;
    }) as typeof setTimeout;
    globalThis.clearTimeout = ((h: Parameters<typeof clearTimeout>[0]) => {
      live.delete(h);
      realClear(h);
    }) as typeof clearTimeout;
    try {
      const ok = (async () => new Response(JSON.stringify({ data: [{ id: 'gpt-4o' }] }), { status: 200 })) as unknown as typeof fetch;
      const bad = (async () => new Response('no', { status: 401 })) as unknown as typeof fetch;
      const down = (async () => new Response('no', { status: 500 })) as unknown as typeof fetch;
      const junk = (async () => new Response('not json', { status: 200 })) as unknown as typeof fetch;
      const boom = (async () => {
        throw new TypeError('offline');
      }) as unknown as typeof fetch;
      expect((await listModels('https://a/v1', 'k', [], ok)).status).toBe('ok');
      expect(await listModels('https://a/v1', 'k', [], bad)).toEqual({ status: 'bad' });
      expect(await listModels('https://a/v1', 'k', [], down)).toEqual({ status: 'network' });
      expect(await listModels('https://a/v1', 'k', [], junk)).toEqual({ status: 'ok', models: [] });
      expect(await listModels('https://a/v1', 'k', [], boom)).toEqual({ status: 'network' });
      expect(live.size).toBe(0);
    } finally {
      globalThis.setTimeout = realSet;
      globalThis.clearTimeout = realClear;
    }
  });
});
