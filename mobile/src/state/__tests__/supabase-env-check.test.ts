import { describe, expect, it } from 'vitest';

import { checkSupabaseEnv } from '../../../scripts/check-supabase-env.mjs';

// Dummy values built here; none of them is a real key.
const b64url = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (payload: object) => `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url(payload)}.c2lnbmF0dXJl`;
const URL_OK = 'https://example.supabase.co';
const ANON = jwt({ iss: 'supabase', ref: 'example', role: 'anon' });

describe('check-supabase-env (P-136 pre-build guard)', () => {
  it('passes an anon JWT or a publishable key with an https URL', () => {
    expect(checkSupabaseEnv({ url: URL_OK, key: ANON }).errors).toEqual([]);
    expect(checkSupabaseEnv({ url: URL_OK, key: 'sb_publishable_dummy123' }).errors).toEqual([]);
  });

  it('allows both values empty (device mode) with a warning only', () => {
    const r = checkSupabaseEnv({ url: '', key: '' });
    expect(r.errors).toEqual([]);
    expect(r.warnings).toHaveLength(1);
    expect(checkSupabaseEnv().errors).toEqual([]);
  });

  it('fails a secret key', () => {
    expect(checkSupabaseEnv({ url: URL_OK, key: 'sb_secret_dummy123' }).errors[0]).toMatch(/SECRET/);
  });

  it('fails a JWT whose role is not anon', () => {
    expect(checkSupabaseEnv({ url: URL_OK, key: jwt({ role: 'service_role' }) }).errors[0]).toMatch(/role is not "anon"/);
    expect(checkSupabaseEnv({ url: URL_OK, key: jwt({ ref: 'x' }) }).errors).toHaveLength(1);
  });

  it('fails an undecodable JWT and an unknown key format', () => {
    expect(checkSupabaseEnv({ url: URL_OK, key: 'eyJhbGciOiJIUzI1NiJ9.bm90LWpzb24.c2ln' }).errors[0]).toMatch(/cannot be decoded/);
    expect(checkSupabaseEnv({ url: URL_OK, key: 'some-random-token' }).errors[0]).toMatch(/not a recognised/);
  });

  it('fails a URL that is not https', () => {
    expect(checkSupabaseEnv({ url: 'http://example.supabase.co', key: ANON }).errors).toHaveLength(1);
    expect(checkSupabaseEnv({ url: 'not a url', key: ANON }).errors).toHaveLength(1);
  });

  it('never puts the key or payload into a message', () => {
    const secret = 'sb_secret_DO_NOT_PRINT';
    const svc = jwt({ role: 'service_role', marker: 'DO_NOT_PRINT' });
    for (const key of [secret, svc, 'eyJ.DO_NOT_PRINT.x', 'DO_NOT_PRINT']) {
      const r = checkSupabaseEnv({ url: 'http://DO_NOT_PRINT.example', key });
      expect([...r.errors, ...r.warnings].join(' ')).not.toMatch(/DO_NOT_PRINT/);
    }
  });
});
