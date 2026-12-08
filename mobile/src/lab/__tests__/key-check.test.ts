import { describe, expect, it } from 'vitest';

import { keyCheckFromError } from '@/engine/key-check';

// Shaped like the SDK's APIError subclasses (they carry the HTTP status) and its connection errors (no status).
const apiError = (status: number) => Object.assign(new Error(`HTTP ${status}`), { status });

describe('AI key check: error mapping', () => {
  it('refused keys are bad', () => {
    expect(keyCheckFromError(apiError(401))).toBe('bad');
    expect(keyCheckFromError(apiError(403))).toBe('bad');
  });

  it('an unknown model still means the key was accepted', () => {
    expect(keyCheckFromError(apiError(404))).toBe('ok');
  });

  it('rate limit and overload mean the key works but the service is busy', () => {
    expect(keyCheckFromError(apiError(429))).toBe('busy');
    expect(keyCheckFromError(apiError(529))).toBe('busy');
  });

  it('timeouts, no network and other failures are network problems', () => {
    expect(keyCheckFromError(new Error('Request timed out.'))).toBe('network');
    expect(keyCheckFromError(new TypeError('Network request failed'))).toBe('network');
    expect(keyCheckFromError(apiError(500))).toBe('network');
    expect(keyCheckFromError(apiError(503))).toBe('network');
    expect(keyCheckFromError(undefined)).toBe('network');
    expect(keyCheckFromError('offline')).toBe('network');
  });
});
