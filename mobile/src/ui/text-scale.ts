/**
 * Text-size thresholds for layouts that change at large Dynamic Type / font scale settings.
 * Plain TypeScript (no React Native) so it can be unit tested.
 */

/**
 * Font scale above which a label/value row stacks the value under the label.
 *
 * Design decision, based on the HIG iOS Dynamic Type tables (references/typography.md):
 * Body is 17 pt at Large (the default), 23 pt at xxxLarge (~1.35x) and 28 pt at AX1 (~1.65x).
 * HIG "Consider adjusting your layout at large font sizes" suggests a stacked layout when text
 * crowds horizontally. Above 1.35 means the largest standard size (xxxLarge, 23/17 = 1.353) and
 * every larger accessibility size stack; Large through xxLarge keep the side-by-side row.
 */
export const STACK_FONT_SCALE = 1.35;

/** True when a label/value row should stack (label above value) at this font scale. */
export function shouldStack(fontScale: number): boolean {
  return Number.isFinite(fontScale) && fontScale > STACK_FONT_SCALE;
}
