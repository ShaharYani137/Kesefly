/**
 * Small pieces shared by the money tools (Tax view, Savings, Import, Compare).
 */
import { Pressable, useWindowDimensions, View } from 'react-native';

import { useApp } from '@/state/app-store';

import { type AndroidSymbol, Icon, Row, type SFSymbol, Txt } from './components';
import { shouldStack } from './text-scale';
import { Metrics, useTokens } from './theme';

type ColorKey = 'text' | 'textSecondary' | 'positive' | 'danger' | 'warning' | 'accent';

/**
 * Label on the start side, value on the end side. Values are numbers, so they stay LTR.
 *
 * At large text sizes (see `shouldStack` in text-scale.ts: fontScale above 1.35, a design
 * decision based on the HIG Dynamic Type tables in references/typography.md) the row would
 * squeeze the label to nothing, so the value goes under the label, on the start side
 * (HIG typography, "Consider adjusting your layout at large font sizes").
 */
export function LineItem({ label, value, color = 'text', strong }: { label: string; value: string; color?: ColorKey; strong?: boolean }) {
  const { fontScale } = useWindowDimensions();
  const { isRTL } = useApp();
  const valueVariant = strong ? 'headline' : 'subhead';

  if (shouldStack(fontScale)) {
    // Column inside the screen's `direction` (rtl in Hebrew), so flex-start is the start side.
    // The value is LTR text with its own LTR layout (see Txt), so its start side is the absolute
    // right in Hebrew. Gap 2 matches ToolRow's title/hint gap (design decision).
    return (
      <View style={{ alignItems: 'flex-start', gap: 2 }}>
        <Txt variant="subhead" color="textSecondary">
          {label}
        </Txt>
        <Txt variant={valueVariant} color={color} style={{ writingDirection: 'ltr', textAlign: isRTL ? 'right' : 'left' }}>
          {value}
        </Txt>
      </View>
    );
  }

  // Label keeps `flex: 1` (grow and shrink) exactly as before. The value may shrink and wrap
  // instead of running past the card, aligned to the end side: right in English; in Hebrew the
  // value's own LTR layout makes 'left' the absolute left, which is the end side. When the value
  // fits on one line (all default sizes) the box hugs the text, so nothing moves.
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <Txt variant="subhead" color="textSecondary" style={{ flex: 1 }}>
        {label}
      </Txt>
      <Txt variant={valueVariant} color={color} style={{ writingDirection: 'ltr', flexShrink: 1, textAlign: isRTL ? 'left' : 'right' }}>
        {value}
      </Txt>
    </Row>
  );
}

/**
 * Navigation row: icon, title, one-line hint, chevron. List-row height meets both platform
 * minimum targets (HIG 44pt, M3 48dp); 56 matches an M3 two-line list item.
 */
export function ToolRow({ sf, md, title, hint, onPress, first }: { sf: SFSymbol; md: AndroidSymbol; title: string; hint: string; onPress: () => void; first?: boolean }) {
  const { colors } = useTokens();
  const { isRTL } = useApp();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={hint}
      onPress={onPress}
      android_ripple={{ color: colors.fill }}
      style={({ pressed }) => ({ minHeight: Math.max(56, Metrics.minTarget), justifyContent: 'center', paddingVertical: 8, borderTopWidth: first ? 0 : 0.5, borderColor: colors.separator, opacity: pressed ? 0.7 : 1 })}>
      <Row>
        <Icon sf={sf} md={md} color={colors.accent} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="headline">{title}</Txt>
          <Txt variant="footnote" color="textSecondary">
            {hint}
          </Txt>
        </View>
        <Icon sf={isRTL ? 'chevron.left' : 'chevron.right'} md={isRTL ? 'chevron_left' : 'chevron_right'} size={18} color={colors.textSecondary} />
      </Row>
    </Pressable>
  );
}
