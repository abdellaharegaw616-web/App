import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ActivityIndicator, Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { APP_JS_VERSION, GITHUB_LATEST_RELEASE_PAGE } from '../../constants/appVersion';
import { useDerse } from '../../context/DerseContext';
import { applyOtaReload, MandatoryUpdateState } from '../../services/appUpdateService';
import { CARD_ELEVATION, FONT_FAMILY } from '../../theme/durusTheme';

interface ForceUpdateGateProps {
  state: MandatoryUpdateState;
}

export function ForceUpdateGate({ state }: ForceUpdateGateProps) {
  const insets = useSafeAreaInsets();
  const { palette, t } = useDerse();
  const [busy, setBusy] = useState(false);

  const isApk = state.kind === 'apk';

  const handleAction = async () => {
    setBusy(true);
    try {
      if (isApk) {
        await Linking.openURL(state.downloadUrl || GITHUB_LATEST_RELEASE_PAGE);
      } else {
        await applyOtaReload();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: palette.heroBg,
          paddingTop: Math.max(insets.top, 24),
          paddingBottom: Math.max(insets.bottom, 24),
        },
      ]}
    >
      <View style={[styles.orbA, { backgroundColor: palette.heroGlowA }]} />
      <View style={[styles.orbB, { backgroundColor: palette.heroGlowB }]} />

      <View
        style={[
          styles.card,
          CARD_ELEVATION,
          { backgroundColor: palette.surface, borderColor: palette.heroBorder },
        ]}
      >
        <View style={styles.accentStrip}>
          <View style={[styles.accentSeg, { flex: 2, backgroundColor: palette.primary }]} />
          <View style={[styles.accentSeg, { flex: 1, backgroundColor: palette.gold }]} />
          <View style={[styles.accentSeg, { flex: 1.5, backgroundColor: palette.sapphire }]} />
        </View>

        <View style={styles.cardBody}>
          <View style={[styles.logoRing, { borderColor: palette.gold }]}>
            <Image
              source={require('../../../assets/images/sheikh-logo.jpg')}
              style={styles.logoImg}
              resizeMode="cover"
            />
          </View>

          <Text style={[styles.title, { color: palette.text }]}>{t('updateReadyTitle')}</Text>

          <View style={styles.versionRow}>
            <View style={[styles.versionBadge, { backgroundColor: palette.surfaceElevated }]}>
              <Text style={[styles.versionMuted, { color: palette.textMuted }]}>
                v{APP_JS_VERSION}
              </Text>
            </View>
            {state.latestVersion ? (
              <>
                <Ionicons name="arrow-forward" size={14} color={palette.gold} />
                <View style={[styles.versionBadge, { backgroundColor: palette.goldSoft }]}>
                  <Text style={[styles.versionText, { color: palette.gold }]}>
                    {state.latestVersion}
                  </Text>
                </View>
              </>
            ) : null}
          </View>

          <Text style={[styles.body, { color: palette.textMuted }]}>
            {isApk ? t('forceApkUpdateBody') : t('updateReadyBody')}
          </Text>

          <Pressable
            onPress={handleAction}
            disabled={busy}
            style={[styles.updateBtn, CARD_ELEVATION, { backgroundColor: palette.primary }]}
          >
            {busy ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Ionicons
                name={isApk ? 'download-outline' : 'arrow-up-circle'}
                size={21}
                color="#FFFFFF"
              />
            )}
            <Text style={styles.updateBtnText}>
              {isApk ? t('downloadLatestApkBtn') : t('updateNowBtn')}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    position: 'relative',
    overflow: 'hidden',
  },
  orbA: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    top: -90,
    right: -70,
  },
  orbB: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    bottom: -90,
    left: -70,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 24,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  accentStrip: {
    flexDirection: 'row',
    height: 4,
    width: '100%',
  },
  accentSeg: {
    height: '100%',
  },
  cardBody: {
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  logoRing: {
    padding: 3,
    borderRadius: 42,
    borderWidth: 2,
  },
  logoImg: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FFFFFF',
  },
  title: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 20,
    textAlign: 'center',
  },
  versionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  versionBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  versionMuted: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 12,
  },
  versionText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 12.5,
  },
  body: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'center',
  },
  updateBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: 16,
    marginTop: 6,
  },
  updateBtnText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 15.5,
    color: '#FFFFFF',
  },
});
