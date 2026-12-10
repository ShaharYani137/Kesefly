/**
 * Clears the home-screen widgets on sign-out and account switch (account-vault.ts), so they
 * stop showing the previous account's portfolio. Without this the iOS App Group payload
 * (shares, cost, value) and the Android quote cache stay until the app syncs again, which may
 * never happen if the app is closed right after signing out.
 *
 * Importing this module subscribes it (app/_layout.tsx imports it once).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import { onAccountSwitch } from '@/state/account-vault';

import { CACHE_KEY } from './data';
import { clearIosWidget } from './ios';
import { refreshWidget } from './task';

/**
 * Removes the shared quote cache, writes the empty iOS payload, and redraws the Android widget
 * from the (now swapped) saved state: the empty message after sign-out, the new account's
 * numbers after a switch.
 */
export async function wipeWidgets(): Promise<void> {
  await AsyncStorage.removeItem(CACHE_KEY).catch(() => {});
  if (Platform.OS === 'ios') clearIosWidget();
  if (Platform.OS === 'android') await refreshWidget();
}

onAccountSwitch(() => {
  wipeWidgets().catch(() => {});
});
