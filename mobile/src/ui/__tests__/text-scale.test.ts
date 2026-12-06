import { describe, expect, it } from 'vitest';

import { shouldStack, STACK_FONT_SCALE } from '@/ui/text-scale';

describe('shouldStack (LineItem layout at large text sizes)', () => {
  it('keeps the row at default and standard larger sizes', () => {
    expect(shouldStack(1)).toBe(false); // Large (default)
    expect(shouldStack(19 / 17)).toBe(false); // xLarge
    expect(shouldStack(21 / 17)).toBe(false); // xxLarge
    expect(shouldStack(STACK_FONT_SCALE)).toBe(false); // threshold itself is not "above"
    expect(shouldStack(0.82)).toBe(false); // smaller than default
  });
  it('stacks at xxxLarge and accessibility sizes', () => {
    expect(shouldStack(23 / 17)).toBe(true); // xxxLarge
    expect(shouldStack(28 / 17)).toBe(true); // AX1
    expect(shouldStack(53 / 17)).toBe(true); // AX5
    expect(shouldStack(2)).toBe(true); // Android largest font size
  });
  it('treats invalid values as the default row', () => {
    expect(shouldStack(Number.NaN)).toBe(false);
    expect(shouldStack(Number.POSITIVE_INFINITY)).toBe(false);
  });
});
