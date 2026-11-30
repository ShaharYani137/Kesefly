#!/usr/bin/env node
// Pre-build guard for the Supabase values that get baked into the app bundle (P-136).
//
// Builds embed EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY as plain text, so
// anyone with the APK/IPA can read them. Only the public (anon / publishable) key may ship.
// This script fails the build when:
//   - the key is a secret key (`sb_secret_...`)
//   - the key is a JWT whose payload `role` is not `anon` (e.g. `service_role`)
//   - the key is in no format we recognise (fail closed)
//   - the URL is not `https://`
// Both values empty = device mode (no cloud accounts): allowed, as before.
// Only one of them set: warning only (the app then stays in device mode).
//
// It NEVER prints the key, the decoded payload or the URL, only which rule failed.
//
// Usage (CI): node scripts/check-supabase-env.mjs   (reads the two variables from the env)
// No dependencies; plain Node.

import { pathToFileURL } from 'node:url';

/**
 * @param {{ url?: string, key?: string }} env
 * @returns {{ errors: string[], warnings: string[] }}
 */
export function checkSupabaseEnv({ url = '', key = '' } = {}) {
  const errors = [];
  const warnings = [];
  const u = String(url ?? '').trim();
  const k = String(key ?? '').trim();

  if (!u && !k) {
    warnings.push('Supabase URL and key are both empty: the app is built in device mode (no cloud accounts).');
    return { errors, warnings };
  }
  if (!u) warnings.push('EXPO_PUBLIC_SUPABASE_ANON_KEY is set but EXPO_PUBLIC_SUPABASE_URL is empty: cloud accounts stay off.');
  if (!k) warnings.push('EXPO_PUBLIC_SUPABASE_URL is set but EXPO_PUBLIC_SUPABASE_ANON_KEY is empty: cloud accounts stay off.');

  if (u) {
    let protocol = '';
    try {
      protocol = new URL(u).protocol;
    } catch {
      // Do not surface the parser message: it can echo the input.
    }
    if (protocol !== 'https:') errors.push('EXPO_PUBLIC_SUPABASE_URL must be a valid https:// URL.');
  }

  if (k) {
    const keyError = checkKey(k);
    if (keyError) errors.push(keyError);
  }

  return { errors, warnings };
}

/** @param {string} k @returns {string | null} */
function checkKey(k) {
  if (k.startsWith('sb_secret_')) {
    return 'EXPO_PUBLIC_SUPABASE_ANON_KEY is a Supabase SECRET key (sb_secret_). Use the publishable or anon key, and rotate the secret key.';
  }
  if (k.startsWith('sb_publishable_')) return null;

  const parts = k.split('.');
  if (parts.length === 3 && parts.every((p) => /^[A-Za-z0-9_-]+={0,2}$/.test(p))) {
    let role;
    try {
      const json = Buffer.from(parts[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
      const payload = JSON.parse(json);
      role = payload && typeof payload === 'object' ? payload.role : undefined;
    } catch {
      // Do not surface the parser message: it can echo part of the payload.
      return 'EXPO_PUBLIC_SUPABASE_ANON_KEY looks like a JWT but its payload cannot be decoded.';
    }
    if (role === 'anon') return null;
    return 'EXPO_PUBLIC_SUPABASE_ANON_KEY is a JWT whose role is not "anon" (for example a service_role key). Use the anon key, and rotate the leaked key.';
  }

  return 'EXPO_PUBLIC_SUPABASE_ANON_KEY is not a recognised public key (expected sb_publishable_... or an anon JWT).';
}

function main() {
  const { errors, warnings } = checkSupabaseEnv({
    url: process.env.EXPO_PUBLIC_SUPABASE_URL,
    key: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  });
  for (const w of warnings) console.log(`::warning::${w}`);
  for (const e of errors) console.log(`::error::${e}`);
  if (errors.length > 0) {
    process.exitCode = 1;
    return;
  }
  console.log('Supabase build values: OK');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
