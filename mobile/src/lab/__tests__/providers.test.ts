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
    expect(err).toMatchObject({ kind: 'rate', partial: '', message: 'You exceeded your current quota' });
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
});
