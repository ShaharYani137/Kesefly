import { describe, expect, it } from 'vitest';

import { chatModels, findProvider, guessProviders, type KeyCheck, listModels, PROVIDERS, ProviderError, type ProviderId, streamChat } from '@/engine/ai-providers';

const sseBody = (parts: string[]) => parts.map((p) => `data: ${JSON.stringify({ choices: [{ delta: { content: p } }] })}\n\n`).join('') + 'data: [DONE]\n\n';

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

  it('a busy or failing company means the key was not checked, not a bad key (P-222)', async () => {
    const answer = (status: number) => (async () => new Response('{}', { status })) as unknown as typeof fetch;
    expect(await listModels('https://api.openai.com/v1', 'k', [], answer(429))).toEqual({ status: 'unchecked' });
    expect(await listModels('https://api.openai.com/v1', 'k', [], answer(503))).toEqual({ status: 'unchecked' });
    expect(await listModels('https://api.openai.com/v1', 'k', [], answer(500))).toEqual({ status: 'unchecked' });
    expect(await listModels('https://api.openai.com/v1', 'k', [], answer(401))).toEqual({ status: 'bad' });
    expect(await listModels('https://api.openai.com/v1', 'k', [], answer(404))).toEqual({ status: 'network' });
  });

  it('auto mode moves on only after a refused key (P-222)', async () => {
    const run = async (answers: Partial<Record<ProviderId, KeyCheck>>) => {
      const asked: ProviderId[] = [];
      const r = await findProvider(['openai', 'mistral', 'deepseek'], async (id) => {
        asked.push(id);
        return answers[id] ?? { status: 'bad' };
      });
      return { r, asked };
    };
    // Busy first company (unchecked): stop, do not send the key to the next one, and do not report "bad".
    expect(await run({ openai: { status: 'unchecked' } })).toEqual({ r: { status: 'unchecked' }, asked: ['openai'] });
    // No network: same.
    expect(await run({ openai: { status: 'network' } })).toEqual({ r: { status: 'network' }, asked: ['openai'] });
    // Refused, then busy: stop there.
    expect(await run({ mistral: { status: 'unchecked' } })).toEqual({ r: { status: 'unchecked' }, asked: ['openai', 'mistral'] });
    // Refused, then accepted.
    expect(await run({ mistral: { status: 'ok', models: ['mistral-large-latest'] } })).toEqual({ r: { status: 'ok', id: 'mistral', models: ['mistral-large-latest'] }, asked: ['openai', 'mistral'] });
    // Refused everywhere.
    expect(await run({})).toEqual({ r: { status: 'bad' }, asked: ['openai', 'mistral', 'deepseek'] });
    // Nothing to try.
    expect(await findProvider([], async () => ({ status: 'ok', models: [] }))).toEqual({ status: 'bad' });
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
    expect(r).toEqual({ text: 'Hello שלום', aborted: false });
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
});
