import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useEffect } from 'react';
import { BackHandler, Linking, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { TopHeaderBar } from '@/src/components/derse/TopHeaderBar';
import { ErrorView } from '@/src/components/derse/StateViews';
import { useDerse } from '@/src/context/DerseContext';
import { FONT_FAMILY } from '@/src/theme/durusTheme';

export default function PdfViewerScreen() {
  const { url, title } = useLocalSearchParams<{ url?: string; title?: string }>();
  const { palette, t } = useDerse();

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (router.canGoBack()) {
        router.back();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, []);

  if (!url) {
    return (
      <ErrorView
        message={t('errorGeneric')}
        retryLabel={t('back')}
        onRetry={() => router.back()}
        palette={palette}
      />
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <TopHeaderBar showBack />

      <View style={[styles.toolbar, { backgroundColor: palette.surface, borderBottomColor: palette.border }]}>
        <Text style={[styles.docTitle, { color: palette.text }]} numberOfLines={1}>
          {title || 'PDF'}
        </Text>

        <View style={styles.toolBtns}>
          <Pressable
            onPress={() => Linking.openURL(url)}
            style={[styles.toolBtn, { backgroundColor: palette.primary }]}
          >
            <Ionicons name="open-outline" size={16} color="#FFFFFF" />
          </Pressable>

          <Pressable
            onPress={() => Share.share({ message: `${title || 'Kitab'}\n${url}` })}
            style={[styles.toolBtn, { backgroundColor: palette.surfaceElevated }]}
          >
            <Ionicons name="share-outline" size={16} color={palette.text} />
          </Pressable>
        </View>
      </View>

      <WebView source={{ uri: url }} style={styles.webview} startInLoadingState />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  docTitle: { flex: 1, fontFamily: FONT_FAMILY.bold, fontSize: 14 },
  toolBtns: { flexDirection: 'row', gap: 8 },
  toolBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  webview: { flex: 1 },
});
