import { describe, expect, it } from 'vitest';

import { STRINGS } from '@/i18n/strings';
import { onboardingBlocker } from '@/ui/onboarding-gate';

const base = { monthlyIncome: 0, goalAmount: 0, goalYears: 0 };

describe('onboardingBlocker (P-151)', () => {
  it('needs a positive income on step 2', () => {
    expect(onboardingBlocker(2, base)).toBe('income');
    expect(onboardingBlocker(2, { ...base, monthlyIncome: -5 })).toBe('income');
    expect(onboardingBlocker(2, { ...base, monthlyIncome: 12000 })).toBeNull();
  });

  it('names what is missing on step 4', () => {
    expect(onboardingBlocker(4, base)).toBe('goal');
    expect(onboardingBlocker(4, { ...base, goalAmount: 100000 })).toBe('goalYears');
    expect(onboardingBlocker(4, { ...base, goalYears: 5 })).toBe('goalAmount');
    expect(onboardingBlocker(4, { ...base, goalAmount: 100000, goalYears: 5 })).toBeNull();
  });

  it('never blocks the other steps', () => {
    for (const step of [0, 1, 3, 5]) expect(onboardingBlocker(step, base)).toBeNull();
  });
});

describe('onboarding blocker copy (P-151)', () => {
  it('has English and Hebrew text for every blocker and the overspend hint', () => {
    for (const lang of ['en', 'he'] as const) {
      const o = STRINGS[lang].onboarding;
      for (const text of [o.needIncome, o.needGoalAmount, o.needGoalYears, o.needGoal]) expect(text.length).toBeGreaterThan(0);
      expect(STRINGS[lang].fields.monthlyOverspendHint).toContain('{over}');
    }
  });
});
