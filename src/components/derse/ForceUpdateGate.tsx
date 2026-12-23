import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { APP_JS_VERSION, GITHUB_LATEST_RELEASE_PAGE } from '../../constants/appVersion';
import { useDerse } from '../../context/DerseContext';
import { applyOtaReload, MandatoryUpdateState } from '../../services/appUpdateService';
import {
  ApkDownloadProgress,
  downloadApkInApp,
  launchApkInstaller,
} from '../../services/inAppUpdateService';
import { CARD_ELEVATION, FONT_FAMILY } from '../../theme/durusTheme';

interface ForceUpdateGateProps {
  state: MandatoryUpdateState;
}

type UpdatePhase = 'idle' | 'downloading' | 'ready' | 'installing' | 'error';

function formatMb(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(1);
}

export function ForceUpdateGate({ state }: ForceUpdateGateProps) {
  const insets = useSafeAreaInsets();
  const { palette, t } = useDerse();

  const [phase, setPhase] = useState<UpdatePhase>('idle');
  const [downloadedUri, setDownloadedUri] = useState<string | null>(null);
  const [dlProgress, setDlProgress] = useState<ApkDownloadProgress>({
    progress: 0,
    writtenBytes: 0,
    totalBytes: 0,
  });

  const isApk = state.kind === 'apk';
  const isDirectApkUrl = Boolean(state.downloadUrl && /\.apk(\?|$)/i.test(state.downloadUrl));

  const installFromLocal = async (uri: string) => {
    setPhase('installing');
    const launched = await launchApkInstaller(uri);
    // Keep the button in "ready" state so the user can re-tap Install if they return/cancel
    setPhase(launched ? 'ready' : 'error');
  };

  const handleAction = async () => {
    if (!isApk) {
      setPhase('installing');
      try {
        await applyOtaReload();
      } finally {
        setPhase('idle');
      }
      return;
    }

    // If APK was already downloaded in this session, re-open the installer without re-downloading
    if (downloadedUri) {
      await installFromLocal(downloadedUri);
      return;
    }

    // Download directly in-app (no Chrome!) when GitHub release provides a direct .apk asset
    if (isDirectApkUrl && state.downloadUrl) {
      setPhase('downloading');
      setDlProgress({ progress: 0, writtenBytes: 0, totalBytes: 0 });
      try {
        const localUri = await downloadApkInApp(state.downloadUrl, (p) => {
          setDlProgress(p);
        });
        setDownloadedUri(localUri);
        await installFromLocal(localUri);
      } catch {
        setPhase('error');
      }
      return;
    }

    // Rare fallback only if no direct .apk URL exists in the release payload
    await Linking.openURL(state.downloadUrl || GITHUB_LATEST_RELEASE_PAGE).catch(() => {});
  };

  const pct = Math.round(dlProgress.progress * 100);
  const busy = phase === 'downloading' || phase === 'installing';

  const buttonLabel = !isApk
    ? t('updateNowBtn')
    : phase === 'downloading'
    ? `${t('updateDownloadingLabel')} ${pct}%`
    : phase === 'installing'
    ? t('updateInstallingLabel')
    : phase === 'ready' && downloadedUri
    ? t('updateInstallReadyBtn')
    : phase === 'error'
    ? t('retry')
    : t('updateNowBtn');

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

          {/* In-app live download progress bar */}
          {phase === 'downloading' || (phase === 'ready' && downloadedUri) ? (
            <View style={styles.progressWrap}>
              <View style={[styles.progressTrack, { backgroundColor: palette.surfaceElevated }]}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${phase === 'ready' ? 100 : Math.max(3, pct)}%`,
                      backgroundColor: palette.primary,
                    },
                  ]}
                />
              </View>
              <Text style={[styles.progressMeta, { color: palette.textMuted }]}>
                {phase === 'ready'
                  ? t('updateInstallHint')
                  : dlProgress.totalBytes > 0
                  ? `${formatMb(dlProgress.writtenBytes)} / ${formatMb(dlProgress.totalBytes)} MB (${pct}%)`
                  : `${formatMb(dlProgress.writtenBytes)} MB...`}
              </Text>
            </View>
          ) : null}

          {phase === 'error' ? (
            <Text style={[styles.errorText, { color: palette.rose }]}>
              {t('updateDownloadFailed')}
            </Text>
          ) : null}

          <Pressable
            onPress={() => {
              void handleAction();
            }}
            disabled={busy}
            style={[
              styles.updateBtn,
              CARD_ELEVATION,
              { backgroundColor: palette.primary, opacity: busy ? 0.88 : 1 },
            ]}
          >
            {busy ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Ionicons
                name={
                  phase === 'ready'
                    ? 'checkmark-circle'
                    : isApk
                    ? 'download-outline'
                    : 'arrow-up-circle'
                }
                size={21}
                color="#FFFFFF"
              />
            )}
            <Text style={styles.updateBtnText}>{buttonLabel}</Text>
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
  progressWrap: {
    width: '100%',
    gap: 6,
    marginTop: 2,
  },
  progressTrack: {
    width: '100%',
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressMeta: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12,
    textAlign: 'center',
  },
  errorText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 12,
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
