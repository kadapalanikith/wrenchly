import * as NavigationBar from 'expo-navigation-bar';
import * as SecureStore from 'expo-secure-store';
import * as SystemUI from 'expo-system-ui';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance, Platform, useColorScheme } from 'react-native';

import {
  createAppearanceStore,
  nativeOverride,
  resolveScheme,
  systemBarStyle,
  type AppearancePreference,
  type KeyValueStorage,
  type ResolvedScheme,
} from './appearance';
import { jobStatusColors, palette, stockStatusColors, type Colors, type JobStatusKey, type StatusLook, type StockStatusKey } from './tokens';

export type Theme = {
  colors: Colors;
  scheme: ResolvedScheme;
  preference: AppearancePreference;
  setPreference: (p: AppearancePreference) => void;
  jobStatus: Record<JobStatusKey, StatusLook>;
  stock: Record<StockStatusKey, StatusLook>;
  /** False until the saved preference has been read (the splash stays up until then). */
  ready: boolean;
};

// The preference is a non-secret string, but SecureStore is already in the app and is
// persistent on Android/iOS. Web (dev preview) keeps it in memory.
const memory = new Map<string, string>();
const storage: KeyValueStorage =
  Platform.OS === 'web'
    ? { getItem: async (k) => memory.get(k) ?? null, setItem: async (k, v) => void memory.set(k, v) }
    : { getItem: (k) => SecureStore.getItemAsync(k), setItem: (k, v) => SecureStore.setItemAsync(k, v) };

export const appearanceStore = createAppearanceStore(storage);

function themeFor(scheme: ResolvedScheme, preference: AppearancePreference, setPreference: Theme['setPreference'], ready: boolean): Theme {
  const colors = palette[scheme];
  return { colors, scheme, preference, setPreference, jobStatus: jobStatusColors(colors), stock: stockStatusColors(colors), ready };
}

const ThemeContext = createContext<Theme>(themeFor('light', 'system', () => undefined, false));

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPref] = useState<AppearancePreference>(appearanceStore.get());
  const [ready, setReady] = useState(false);
  const systemScheme = useColorScheme();

  useEffect(() => {
    const unsubscribe = appearanceStore.subscribe(setPref);
    appearanceStore.load().finally(() => setReady(true));
    return unsubscribe;
  }, []);

  // Native override so Alerts, pickers and other native UI follow the in-app choice.
  useEffect(() => {
    try {
      Appearance.setColorScheme(nativeOverride(preference));
    } catch {
      // not available on this platform (e.g. web)
    }
  }, [preference]);

  const scheme = resolveScheme(preference, systemScheme);
  const value = useMemo(() => themeFor(scheme, preference, (p) => void appearanceStore.set(p), ready), [scheme, preference, ready]);

  // Root window background (behind screens during transitions and the keyboard) and Android nav bar icons.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(value.colors.bgApp).catch(() => undefined);
    if (Platform.OS === 'android') {
      try {
        NavigationBar.setStyle(systemBarStyle(scheme));
      } catch {
        // older Android / unsupported: the OS keeps its own contrast
      }
    }
  }, [scheme, value.colors.bgApp]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}
