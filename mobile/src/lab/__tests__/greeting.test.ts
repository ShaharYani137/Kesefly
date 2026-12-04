import { describe, expect, it } from 'vitest';

import { greetingKey } from '@/engine/greeting';
import { STRINGS } from '@/i18n/strings';

describe('Home greeting by hour', () => {
  it('picks the right greeting at each boundary', () => {
    const cases: [number, string][] = [
      [0, 'hi'],
      [4, 'hi'],
      [5, 'morning'],
      [11, 'morning'],
      [12, 'afternoon'],
      [16, 'afternoon'],
      [17, 'evening'],
      [20, 'evening'],
      [21, 'evening'],
      [23, 'evening'],
    ];
    for (const [h, key] of cases) expect(greetingKey(h)).toBe(key);
  });

  it('never says "Good night" and has every greeting in both languages', () => {
    for (let h = 0; h < 24; h++) {
      const key = greetingKey(h);
      expect(STRINGS.en.home[key]).toBeTruthy();
      expect(STRINGS.he.home[key]).toBeTruthy();
      expect(STRINGS.en.home[key]).not.toMatch(/night/i);
      expect(STRINGS.he.home[key]).not.toContain('לילה');
    }
  });
});
