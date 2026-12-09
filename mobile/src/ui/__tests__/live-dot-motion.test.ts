import { describe, expect, it } from 'vitest';

import { shouldPulse } from '@/ui/live-dot-motion';

describe('shouldPulse (P-248)', () => {
  it('pulses only when focused, app active and Reduce Motion off', () => {
    expect(shouldPulse({ focused: true, appState: 'active', reduceMotion: false })).toBe(true);
  });

  it('stops when the screen is not focused', () => {
    expect(shouldPulse({ focused: false, appState: 'active', reduceMotion: false })).toBe(false);
  });

  it('stops when the app is not active', () => {
    for (const appState of ['background', 'inactive', 'unknown', null, undefined]) {
      expect(shouldPulse({ focused: true, appState, reduceMotion: false })).toBe(false);
    }
  });

  it('stays static when Reduce Motion is on', () => {
    expect(shouldPulse({ focused: true, appState: 'active', reduceMotion: true })).toBe(false);
  });
});
