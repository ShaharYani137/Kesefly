/**
 * Route error screen, exported as `ErrorBoundary` from app/_layout.tsx. Expo Router shows it in
 * place of a route that throws while rendering, so one bad page (for example a crafted
 * kesefly:// link) shows a calm message and a retry instead of closing the app.
 *
 * A child route's error replaces the root layout too, so this screen sits OUTSIDE AppProvider,
 * SafeAreaProvider and the font gate. It uses no app context: the language is the saved app
 * language (read once from storage), falling back to the phone language. Layout direction and
 * bidi marks follow the same rules as Screen and Txt (ui/components.tsx, ui/bidi.ts).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import type { Lang } from '@/engine/types';
import { STRINGS } from '@/i18n/strings';
import { deviceLang, STORAGE_KEY } from '@/state/app-store';
import { bidi } from '@/ui/bidi';
import { Fonts, Metrics, useTokens } from '@/ui/theme';

export function RouteError({ retry }: ErrorBoundaryProps) {
  const { colors, type } = useTokens();
  const [lang, setLang] = useState<Lang>(deviceLang);
  useEffect(() => {
    // The error may come before the animated splash took over: never leave the splash up.
    SplashScreen.hideAsync().catch(() => {});
    let alive = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        const saved = raw ? (JSON.parse(raw) as { lang?: unknown }).lang : undefined;
        if (alive && (saved === 'he' || saved === 'en')) setLang(saved);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const s = STRINGS[lang].common;
  const rtl = lang === 'he';
  // Same text rules as Txt: start-aligned, direction set, RLM marks for Android in Hebrew.
  const text = { textAlign: 'left', writingDirection: rtl ? 'rtl' : 'ltr' } as const;
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background, direction: rtl ? 'rtl' : 'ltr' }}>
        <View style={{ flex: 1, justifyContent: 'center', padding: Metrics.margin, gap: Metrics.gap }}>
          <Text accessibilityRole="header" style={[type.title, text, { color: colors.text }]}>
            {bidi(s.crashTitle, rtl)}
          </Text>
          <Text style={[type.body, text, { color: colors.textSecondary }]}>{bidi(s.crashBody, rtl)}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              retry().catch(() => {});
            }}
            android_ripple={{ color: colors.fill, borderless: false }}
            style={{
              minHeight: Metrics.buttonHeight,
              borderRadius: 999,
              backgroundColor: colors.accent,
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 24,
              overflow: 'hidden',
            }}>
            <Text style={{ color: colors.onAccent, fontSize: 17, fontFamily: Fonts.semibold, textAlign: 'center' }}>{bidi(s.retry, rtl)}</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
