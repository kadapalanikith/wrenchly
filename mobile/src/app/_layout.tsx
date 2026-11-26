import { BarlowSemiCondensed_600SemiBold, BarlowSemiCondensed_700Bold } from '@expo-google-fonts/barlow-semi-condensed';
import { Hind_400Regular, Hind_500Medium, Hind_600SemiBold, useFonts } from '@expo-google-fonts/hind';
import { HindGuntur_400Regular, HindGuntur_600SemiBold } from '@expo-google-fonts/hind-guntur';
import { HindMadurai_400Regular, HindMadurai_600SemiBold } from '@expo-google-fonts/hind-madurai';
import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { queryClient, SessionProvider, useSession } from '@/lib/session';
import { systemBarStyle } from '@/theme/appearance';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

function Root() {
  const { ready } = useSession();
  const { colors, scheme, ready: themeReady } = useTheme();
  const [fontsLoaded] = useFonts({
    Hind_400Regular,
    Hind_500Medium,
    Hind_600SemiBold,
    HindGuntur_400Regular,
    HindGuntur_600SemiBold,
    HindMadurai_400Regular,
    HindMadurai_600SemiBold,
    BarlowSemiCondensed_600SemiBold,
    BarlowSemiCondensed_700Bold,
  });
  useEffect(() => {
    // Keep the splash until fonts, session and the saved theme are ready: no light/dark flash.
    if (fontsLoaded && ready && themeReady) SplashScreen.hideAsync().catch(() => undefined);
  }, [fontsLoaded, ready, themeReady]);
  if (!fontsLoaded || !ready || !themeReady) return null;
  return (
    <>
      <StatusBar style={systemBarStyle(scheme)} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bgApp }, animation: 'slide_from_right' }}>
        <Stack.Screen name="voice/record" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            <SessionProvider>
              <Root />
            </SessionProvider>
          </QueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
