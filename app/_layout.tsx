import {
  NotoSansEthiopic_400Regular,
  NotoSansEthiopic_500Medium,
  NotoSansEthiopic_700Bold,
} from '@expo-google-fonts/noto-sans-ethiopic';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { I18nManager, View } from 'react-native';
import 'react-native-reanimated';

import { ChannelJoinGate } from '@/src/components/derse/ChannelJoinGate';
import { AudioPlayerProvider } from '@/src/context/AudioPlayerContext';
import { DerseProvider, useDerse } from '@/src/context/DerseContext';
import { useAutoUpdateManager } from '@/src/hooks/useAutoUpdateManager';

export { ErrorBoundary } from 'expo-router';

export const unstable_settings = {
  anchor: '(tabs)',
};

SplashScreen.preventAutoHideAsync().catch(() => {});
I18nManager.allowRTL(false);
I18nManager.forceRTL(false);

export default function RootLayout() {
  const [loaded, error] = useFonts({
    NotoSansEthiopic_400Regular,
    NotoSansEthiopic_500Medium,
    NotoSansEthiopic_700Bold,
  });
  const [fontTimedOut, setFontTimedOut] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setFontTimedOut(true), 1500);
    return () => clearTimeout(timer);
  }, []);

  const ready = loaded || Boolean(error) || fontTimedOut;

  useEffect(() => {
    if (ready) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [ready]);

  if (!ready) {
    return null;
  }

  return (
    <DerseProvider>
      <AudioPlayerProvider>
        <RootLayoutNav />
      </AudioPlayerProvider>
    </DerseProvider>
  );
}

function RootLayoutNav() {
  const { isDark, palette, t, userData, userDataHydrated } = useDerse();
  useAutoUpdateManager();

  if (!userDataHydrated) {
    return (
      <View style={{ flex: 1, backgroundColor: palette.background }}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
      </View>
    );
  }

  if (!userData.hasJoinedChannel) {
    return (
      <>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <ChannelJoinGate />
      </>
    );
  }

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: palette.surface },
          headerTintColor: palette.text,
          headerTitleStyle: { fontFamily: 'NotoSansEthiopic_700Bold' },
          contentStyle: { backgroundColor: palette.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="series/[id]" options={{ title: t('tabDerse') }} />
        <Stack.Screen name="lesson/[id]" options={{ title: t('tabDerse') }} />
        <Stack.Screen name="modal" options={{ presentation: 'modal', title: t('appTitle') }} />
      </Stack>
    </>
  );
}
