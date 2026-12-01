import type { Profile } from '@/engine/types';

/** Why the onboarding Next button is disabled on a step, or null when the step can continue. */
export type OnboardingBlocker = 'income' | 'goalAmount' | 'goalYears' | 'goal' | null;

/**
 * Pure check behind the onboarding Next button (P-151). Step 2 needs a monthly income; step 4
 * needs a target amount and years to goal. Every other step can always continue.
 */
export function onboardingBlocker(
  step: number,
  d: Pick<Profile, 'monthlyIncome' | 'goalAmount' | 'goalYears'>,
): OnboardingBlocker {
  if (step === 2) return d.monthlyIncome > 0 ? null : 'income';
  if (step === 4) {
    const amountOk = d.goalAmount > 0;
    const yearsOk = d.goalYears > 0;
    if (amountOk && yearsOk) return null;
    if (!amountOk && !yearsOk) return 'goal';
    return amountOk ? 'goalYears' : 'goalAmount';
  }
  return null;
}
