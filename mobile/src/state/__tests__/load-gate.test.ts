/** What screens may show after a store load (state/load-gate.ts), P-118. */
import { describe, expect, it } from 'vitest';

import { STRINGS } from '@/i18n/strings';
import { appGate, labGate, loadedOk } from '@/state/load-gate';

describe('loadedOk', () => {
  it('is true only after a good load', () => {
    expect(loadedOk({ hydrated: false, loadFailed: false })).toBe(false);
    expect(loadedOk({ hydrated: true, loadFailed: true })).toBe(false);
    expect(loadedOk({ hydrated: true, loadFailed: false })).toBe(true);
  });
});

describe('appGate', () => {
  it('waits (splash) until the first load ends', () => {
    expect(appGate({ hydrated: false, loadFailed: false, onboarded: false })).toBe('wait');
    expect(appGate({ hydrated: false, loadFailed: false, onboarded: true })).toBe('wait');
  });

  it('shows the load error, never onboarding, when the saved data could not be read', () => {
    // onboarded is the default (false) after a failed load: it must not read as a first launch.
    expect(appGate({ hydrated: true, loadFailed: true, onboarded: false })).toBe('loadError');
    // Edits replayed in memory (e.g. onboarding finished on another path) do not change that.
    expect(appGate({ hydrated: true, loadFailed: true, onboarded: true })).toBe('loadError');
  });

  it('after a good load: onboarding for a first launch, else the app', () => {
    expect(appGate({ hydrated: true, loadFailed: false, onboarded: false })).toBe('onboarding');
    expect(appGate({ hydrated: true, loadFailed: false, onboarded: true })).toBe('app');
  });
});

describe('labGate', () => {
  it('shows the load error instead of the risk gate when the Lab data could not be read', () => {
    expect(labGate({ hydrated: false, loadFailed: false, accepted: false })).toBe('wait');
    expect(labGate({ hydrated: true, loadFailed: true, accepted: false })).toBe('loadError');
    expect(labGate({ hydrated: true, loadFailed: true, accepted: true })).toBe('loadError');
    expect(labGate({ hydrated: true, loadFailed: false, accepted: false })).toBe('riskGate');
    expect(labGate({ hydrated: true, loadFailed: false, accepted: true })).toBe('lab');
  });
});

describe('load error copy', () => {
  it('has every string in English and Hebrew', () => {
    for (const lang of ['en', 'he'] as const) {
      const t = STRINGS[lang].loadError;
      for (const v of [t.title, t.body, t.retry, t.retrying]) expect(v.trim().length).toBeGreaterThan(0);
    }
    expect(STRINGS.he.loadError.title).not.toBe(STRINGS.en.loadError.title);
  });
});
