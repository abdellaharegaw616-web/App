import {
  NotoSansEthiopic_400Regular,
  NotoSansEthiopic_500Medium,
  NotoSansEthiopic_700Bold,
} from '@expo-google-fonts/noto-sans-ethiopic';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { I18nManager, Modal, View } from 'react-native';
import 'react-native-reanimated';

import { ChannelJoinGate } from '@/src/components/derse/ChannelJoinGate';
import { ForceUpdateGate } from '@/src/components/derse/ForceUpdateGate';
import { AudioPlayerProvider, useGlobalAudioPlayer } from '@/src/context/AudioPlayerContext';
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

const CHANNEL_GATE_DELAY_MS = 20_000;

function RootLayoutNav() {
  const { isDark, palette, t, userData, userDataHydrated } = useDerse();
  const { isPlaying, togglePlayPause } = useGlobalAudioPlayer();
  const [previewExpired, setPreviewExpired] = useState(false);
  const pausedForGateRef = useRef(false);
  const mandatoryUpdate = useAutoUpdateManager();

  const needsChannelJoin = userDataHydrated && !userData.hasJoinedChannel;

  // Give new users 20 seconds of full preview access before showing the mandatory channel gate
  useEffect(() => {
    if (!needsChannelJoin || previewExpired) return;
    const timer = setTimeout(() => {
      setPreviewExpired(true);
    }, CHANNEL_GATE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [needsChannelJoin, previewExpired]);

  const showChannelGate = !mandatoryUpdate.required && needsChannelJoin && previewExpired;

  // Pause preview playback politely once a mandatory gate appears
  useEffect(() => {
    if ((mandatoryUpdate.required || showChannelGate) && isPlaying && !pausedForGateRef.current) {
      pausedForGateRef.current = true;
      togglePlayPause();
    } else if (!mandatoryUpdate.required && !showChannelGate) {
      pausedForGateRef.current = false;
    }
  }, [mandatoryUpdate.required, showChannelGate, isPlaying, togglePlayPause]);

  if (!userDataHydrated) {
    return (
      <View style={{ flex: 1, backgroundColor: palette.background }}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
      </View>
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

      <Modal
        visible={showChannelGate}
        animationType="fade"
        transparent={false}
        statusBarTranslucent
        onRequestClose={() => {
          // Non-dismissible: user must open Telegram & join to continue
        }}
      >
        <ChannelJoinGate />
      </Modal>

      <Modal
        visible={mandatoryUpdate.required}
        animationType="fade"
        transparent={false}
        statusBarTranslucent
        onRequestClose={() => {
          // Non-dismissible: mandatory update cannot be canceled or dismissed
        }}
      >
        <ForceUpdateGate state={mandatoryUpdate} />
      </Modal>
    </>
  );
}
