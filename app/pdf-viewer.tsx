import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Linking,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { ErrorView } from '@/src/components/derse/StateViews';
import { TopHeaderBar } from '@/src/components/derse/TopHeaderBar';
import { useDerse } from '@/src/context/DerseContext';
import { CARD_ELEVATION, FONT_FAMILY } from '@/src/theme/durusTheme';
import { isRemoteHttpUrl } from '@/src/utils/offlineGuard';

type ReaderMode = 'gview' | 'direct';
type ReaderTint = 'light' | 'sepia' | 'night';

export default function PdfViewerScreen() {
  const { url, title } = useLocalSearchParams<{ url?: string; title?: string }>();
  const { palette, lang, userData, updateSettings, t } = useDerse();

  const isRemoteHttp = isRemoteHttpUrl(url);
  const blockedOffline = userData.offlineMode && isRemoteHttp;
  const [mode, setMode] = useState<ReaderMode>(isRemoteHttp ? 'gview' : 'direct');
  const [tint, setTint] = useState<ReaderTint>('light');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const isAm = lang === 'am';
  const isAr = lang === 'ar';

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

  const targetUri = useMemo(() => {
    if (!url) return '';
    if (mode === 'gview' && isRemoteHttp) {
      return `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(url)}`;
    }
    return url;
  }, [url, mode, isRemoteHttp]);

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

  const cycleTint = () => {
    setTint((prev) => (prev === 'light' ? 'sepia' : prev === 'sepia' ? 'night' : 'light'));
  };

  const tintOverlayColor =
    tint === 'sepia'
      ? 'rgba(245, 222, 179, 0.22)'
      : tint === 'night'
      ? 'rgba(8, 20, 18, 0.35)'
      : 'transparent';

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <TopHeaderBar showBack />

      {/* Kitab Reader Toolbar */}
      <View
        style={[
          styles.toolbar,
          CARD_ELEVATION,
          { backgroundColor: palette.surface, borderBottomColor: palette.border },
        ]}
      >
        <View style={[styles.titlePill, { borderColor: palette.primary, backgroundColor: palette.primarySoft }]}>
          <Ionicons name="book" size={14} color={palette.primary} />
          <Text style={[styles.docTitle, { color: palette.primary }]} numberOfLines={1}>
            {title || (isAm ? 'ኪታብ (PDF)' : isAr ? 'الكتاب (PDF)' : 'Kitab (PDF)')}
          </Text>
        </View>

        <View style={styles.toolBtns}>
          {isRemoteHttp ? (
            <Pressable
              onPress={() => {
                setLoadError(false);
                setLoading(true);
                setMode((m) => (m === 'gview' ? 'direct' : 'gview'));
              }}
              style={[styles.modePill, { backgroundColor: palette.surfaceElevated, borderColor: palette.border }]}
              accessibilityRole="button"
            >
              <Ionicons name="document-text-outline" size={14} color={palette.primary} />
              <Text style={[styles.modeText, { color: palette.text }]}>
                {mode === 'gview' ? 'Reader' : 'Direct'}
              </Text>
            </Pressable>
          ) : null}

          <Pressable
            onPress={cycleTint}
            style={[styles.toolBtn, { backgroundColor: palette.surfaceElevated }]}
            accessibilityRole="button"
          >
            <Ionicons name="color-palette-outline" size={16} color={palette.primary} />
          </Pressable>

          <Pressable
            onPress={() => {
              setLoadError(false);
              setLoading(true);
              setReloadKey((k) => k + 1);
            }}
            style={[styles.toolBtn, { backgroundColor: palette.surfaceElevated }]}
            accessibilityRole="button"
          >
            <Ionicons name="refresh-outline" size={16} color={palette.text} />
          </Pressable>

          <Pressable
            onPress={() => Linking.openURL(url)}
            style={[styles.toolBtn, { backgroundColor: '#2563EB' }]}
            accessibilityRole="button"
          >
            <Ionicons name="open-outline" size={16} color="#FFFFFF" />
          </Pressable>

          <Pressable
            onPress={() => Share.share({ message: `${title || 'Kitab'}\n${url}` })}
            style={[styles.toolBtn, { backgroundColor: palette.surfaceElevated }]}
            accessibilityRole="button"
          >
            <Ionicons name="share-outline" size={16} color={palette.text} />
          </Pressable>
        </View>
      </View>

      {/* Reader Surface */}
      <View style={styles.readerWrap}>
        {blockedOffline ? (
          <View style={styles.fallbackBox}>
            <Ionicons name="cloud-offline-outline" size={52} color={palette.gold} />
            <Text style={[styles.fallbackTitle, { color: palette.text }]}>
              {t('offlineDownloadTitle')}
            </Text>
            <Text style={[styles.fallbackSub, { color: palette.textMuted }]}>
              {t('offlineDownloadPdfBody')}
            </Text>
            <View style={styles.fallbackActions}>
              <Pressable
                onPress={() => {
                  updateSettings({ offlineMode: false }).catch(() => {});
                  setLoadError(false);
                  setLoading(true);
                  setReloadKey((k) => k + 1);
                }}
                style={[styles.fallbackBtn, { backgroundColor: palette.primary }]}
              >
                <Ionicons name="wifi" size={16} color="#FFFFFF" />
                <Text style={[styles.fallbackBtnText, { color: '#FFFFFF' }]}>
                  {t('switchOnline')}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/(tabs)/downloads')}
                style={[
                  styles.fallbackBtn,
                  { backgroundColor: palette.surfaceElevated, borderColor: palette.border, borderWidth: 1 },
                ]}
              >
                <Ionicons name="download-outline" size={16} color={palette.text} />
                <Text style={[styles.fallbackBtnText, { color: palette.text }]}>
                  {t('goToDownloads')}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : loadError ? (
          <View style={styles.fallbackBox}>
            <Ionicons name={isRemoteHttp ? 'cloud-offline-outline' : 'document-attach-outline'} size={46} color={isRemoteHttp ? palette.gold : palette.primary} />
            <Text style={[styles.fallbackTitle, { color: palette.text }]}>
              {isRemoteHttp ? t('offlineDownloadTitle') : isAm
                ? 'ፒዲኤፉን በውጫዊ መተግበሪያ ይክፈቱ'
                : isAr
                ? 'افتح الملف في قارئ PDF خارجي'
                : 'Open PDF in External Reader'}
            </Text>
            {isRemoteHttp ? (
              <Text style={[styles.fallbackSub, { color: palette.textMuted }]}>
                {t('offlineDownloadPdfBody')}
              </Text>
            ) : null}
            <View style={styles.fallbackActions}>
              <Pressable
                onPress={() => {
                  setLoadError(false);
                  setLoading(true);
                  setReloadKey((k) => k + 1);
                }}
                style={[styles.fallbackBtn, { backgroundColor: palette.surfaceElevated, borderColor: palette.border, borderWidth: 1 }]}
              >
                <Ionicons name="refresh" size={16} color={palette.text} />
                <Text style={[styles.fallbackBtnText, { color: palette.text }]}>
                  {t('retry')}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => Linking.openURL(url)}
                style={[styles.fallbackBtn, { backgroundColor: palette.primary }]}
              >
                <Ionicons name="open-outline" size={16} color="#FFFFFF" />
                <Text style={[styles.fallbackBtnText, { color: '#FFFFFF' }]}>
                  {isAm ? 'በPDF አፕ ክፈት' : isAr ? 'فتح خارجياً' : 'Open Externally'}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <>
            <WebView
              key={`${targetUri}-${reloadKey}`}
              source={{ uri: targetUri }}
              style={styles.webview}
              originWhitelist={['*']}
              javaScriptEnabled
              domStorageEnabled
              allowFileAccess
              onLoadStart={() => setLoading(true)}
              onLoadEnd={() => setLoading(false)}
              onError={() => {
                setLoading(false);
                setLoadError(true);
              }}
            />
            {tint !== 'light' ? (
              <View
                pointerEvents="none"
                style={[StyleSheet.absoluteFill, { backgroundColor: tintOverlayColor }]}
              />
            ) : null}
            {loading ? (
              <View style={[styles.loadingOverlay, { backgroundColor: palette.background }]}>
                <ActivityIndicator size="large" color={palette.primary} />
                <Text style={[styles.loadingText, { color: palette.textMuted }]}>
                  {isAm ? 'ኪታቡ በመከፈት ላይ...' : isAr ? 'جاري فتح الكتاب...' : 'Loading Kitab...'}
                </Text>
              </View>
            ) : null}
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderBottomWidth: 1,
    gap: 8,
  },
  titlePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
  },
  docTitle: { flex: 1, fontFamily: FONT_FAMILY.bold, fontSize: 12 },
  toolBtns: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  modePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
  },
  modeText: { fontFamily: FONT_FAMILY.bold, fontSize: 11 },
  toolBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  readerWrap: { flex: 1, position: 'relative' },
  webview: { flex: 1 },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: { fontFamily: FONT_FAMILY.medium, fontSize: 13 },
  fallbackBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 16,
  },
  fallbackTitle: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 16,
    textAlign: 'center',
  },
  fallbackSub: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    paddingHorizontal: 12,
  },
  fallbackActions: {
    flexDirection: 'row',
    gap: 12,
  },
  fallbackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 12,
  },
  fallbackBtnText: { fontFamily: FONT_FAMILY.bold, fontSize: 13 },
});
