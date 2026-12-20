import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GITHUB_LATEST_RELEASE_PAGE } from '../../constants/appVersion';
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
        <View style={[styles.iconCircle, { backgroundColor: palette.emeraldSoft }]}>
          <Ionicons
            name={isApk ? 'cloud-download' : 'refresh-circle'}
            size={42}
            color={palette.primary}
          />
        </View>

        <Text style={[styles.title, { color: palette.text }]}>{t('updateReadyTitle')}</Text>

        {state.latestVersion ? (
          <View style={[styles.versionBadge, { backgroundColor: palette.goldSoft }]}>
            <Text style={[styles.versionText, { color: palette.gold }]}>
              {state.latestVersion}
            </Text>
          </View>
        ) : null}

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
            <Ionicons name={isApk ? 'download-outline' : 'arrow-up-circle'} size={20} color="#FFFFFF" />
          )}
          <Text style={styles.updateBtnText}>
            {isApk ? t('downloadLatestApkBtn') : t('updateNowBtn')}
          </Text>
        </Pressable>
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
    width: 240,
    height: 240,
    borderRadius: 120,
    top: -80,
    right: -60,
  },
  orbB: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    bottom: -80,
    left: -60,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 24,
    borderWidth: 1.5,
    padding: 24,
    alignItems: 'center',
    gap: 14,
  },
  iconCircle: {
    width: 78,
    height: 78,
    borderRadius: 39,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 20,
    textAlign: 'center',
  },
  versionBadge: {
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 12,
  },
  versionText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 13,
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
