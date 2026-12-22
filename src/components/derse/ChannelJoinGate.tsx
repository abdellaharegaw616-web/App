import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  AppStateStatus,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { APP_JS_VERSION, REQUIRED_CHANNEL_VERIFY_VERSION } from '../../constants/appVersion';
import {
  PENDING_VERIFY_CODE_KEY,
  buildBotStartUrl,
  generateVerifyCode,
  getBotUsername,
  isServerVerificationEnabled,
  verifyMembershipWithServer,
} from '../../constants/channelVerification';
import { useDerse } from '../../context/DerseContext';
import { CARD_ELEVATION, FONT_FAMILY } from '../../theme/durusTheme';
import type { LanguageCode } from '../../types/derse';

const OFFICIAL_CHANNEL_URL = 'https://t.me/UmmahTechEthiopia';
const COMMUNITY_GROUP_URL = 'https://t.me/UmmahTech_Community';

export function ChannelJoinGate() {
  const insets = useSafeAreaInsets();
  const { palette, lang, t, setLanguage, updateSettings } = useDerse();

  const serverVerifyEnabled = isServerVerificationEnabled();
  const [waitingReturn, setWaitingReturn] = useState(false);
  const [checkingServer, setCheckingServer] = useState(false);
  const [verifyFeedback, setVerifyFeedback] = useState<'none' | 'not_verified' | 'offline'>('none');
  const [openFailed, setOpenFailed] = useState(false);
  const [entering, setEntering] = useState(false);

  const pendingAutoEnterRef = useRef(false);
  const wentBackgroundRef = useRef(false);
  const enteringRef = useRef(false);
  const checkingRef = useRef(false);
  const verifyCodeRef = useRef<string>('');
  const enterTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  const clearTimer = useCallback(() => {
    if (enterTimerRef.current) {
      clearTimeout(enterTimerRef.current);
      enterTimerRef.current = null;
    }
  }, []);

  const ensureVerifyCode = useCallback(async () => {
    if (verifyCodeRef.current) return verifyCodeRef.current;
    try {
      const saved = await AsyncStorage.getItem(PENDING_VERIFY_CODE_KEY);
      if (saved && /^[a-f0-9]{16,64}$/.test(saved)) {
        verifyCodeRef.current = saved;
        return saved;
      }
    } catch {
      // Ignore storage read errors and generate a fresh nonce.
    }
    const fresh = generateVerifyCode();
    verifyCodeRef.current = fresh;
    AsyncStorage.setItem(PENDING_VERIFY_CODE_KEY, fresh).catch(() => {});
    return fresh;
  }, []);

  const completeAndEnter = useCallback(
    (delayMs = 450) => {
      if (enteringRef.current) return;
      enteringRef.current = true;
      pendingAutoEnterRef.current = false;
      wentBackgroundRef.current = false;
      clearTimer();

      AsyncStorage.removeItem(PENDING_VERIFY_CODE_KEY).catch(() => {});

      if (mountedRef.current) {
        setWaitingReturn(false);
        setCheckingServer(false);
        setVerifyFeedback('none');
        setEntering(true);
      }

      enterTimerRef.current = setTimeout(() => {
        updateSettings({
          hasJoinedChannel: true,
          channelVerifiedVersion: REQUIRED_CHANNEL_VERIFY_VERSION,
        }).catch(() => {
          enteringRef.current = false;
          if (mountedRef.current) setEntering(false);
        });
      }, delayMs);
    },
    [clearTimer, updateSettings]
  );

  const runServerCheck = useCallback(async () => {
    if (!serverVerifyEnabled || enteringRef.current || checkingRef.current) return;
    checkingRef.current = true;
    if (mountedRef.current) {
      setCheckingServer(true);
      setVerifyFeedback('none');
    }
    try {
      const code = await ensureVerifyCode();
      const result = await verifyMembershipWithServer(code);
      if (!mountedRef.current) return;
      if (result === 'verified') {
        completeAndEnter(350);
      } else if (result === 'network_error') {
        setVerifyFeedback('offline');
      } else {
        setVerifyFeedback('not_verified');
      }
    } finally {
      checkingRef.current = false;
      if (mountedRef.current) setCheckingServer(false);
    }
  }, [completeAndEnter, ensureVerifyCode, serverVerifyEnabled]);

  // Restore any pending server-verification nonce across Android process restarts
  useEffect(() => {
    if (!serverVerifyEnabled) return;
    let cancelled = false;
    AsyncStorage.getItem(PENDING_VERIFY_CODE_KEY)
      .then((saved) => {
        if (cancelled || !saved || !/^[a-f0-9]{16,64}$/.test(saved)) return;
        verifyCodeRef.current = saved;
        setWaitingReturn(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [serverVerifyEnabled]);

  // Unlock after leaving to Telegram and returning (and verifying via server when configured)
  useEffect(() => {
    mountedRef.current = true;
    const sub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (!pendingAutoEnterRef.current) return;

      if (nextState === 'background' || nextState === 'inactive') {
        wentBackgroundRef.current = true;
      } else if (nextState === 'active' && wentBackgroundRef.current) {
        wentBackgroundRef.current = false;
        if (serverVerifyEnabled) {
          void runServerCheck();
        } else {
          completeAndEnter(450);
        }
      }
    });

    return () => {
      mountedRef.current = false;
      sub.remove();
      clearTimer();
    };
  }, [completeAndEnter, clearTimer, runServerCheck, serverVerifyEnabled]);

  const openOfficialChannel = async () => {
    if (enteringRef.current) return;
    setOpenFailed(false);
    setVerifyFeedback('none');
    setWaitingReturn(true);
    pendingAutoEnterRef.current = true;
    wentBackgroundRef.current = false;

    try {
      const targetUrl = serverVerifyEnabled
        ? buildBotStartUrl(await ensureVerifyCode())
        : OFFICIAL_CHANNEL_URL;
      await Linking.openURL(targetUrl);
    } catch {
      pendingAutoEnterRef.current = false;
      setWaitingReturn(false);
      setOpenFailed(true);
    }
  };

  const handleJoinGroup = async () => {
    try {
      await Linking.openURL(COMMUNITY_GROUP_URL);
    } catch {
      setOpenFailed(true);
    }
  };

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: palette.heroBg,
          paddingTop: Math.max(insets.top, 14),
          paddingBottom: Math.max(insets.bottom, 16),
        },
      ]}
    >
      {/* Ambient Background Glow Layers */}
      <View style={[styles.bgOrbTop, { backgroundColor: palette.heroGlowA }]} />
      <View style={[styles.bgOrbBottom, { backgroundColor: palette.heroGlowB }]} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Bar: Language Pills + Version Badge */}
        <View style={styles.topRow}>
          <View style={styles.langRow}>
            {(
              [
                { code: 'am', label: 'አማርኛ' },
                { code: 'ar', label: 'العربية' },
                { code: 'en', label: 'EN' },
              ] as { code: LanguageCode; label: string }[]
            ).map((item) => {
              const active = lang === item.code;
              return (
                <Pressable
                  key={item.code}
                  onPress={() => setLanguage(item.code)}
                  style={[
                    styles.langChip,
                    {
                      backgroundColor: active ? '#FBBF24' : 'rgba(255,255,255,0.1)',
                      borderColor: active ? '#FBBF24' : 'rgba(255,255,255,0.22)',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.langText,
                      { color: active ? '#063B32' : '#ECFDF5' },
                    ]}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.verChip}>
            <Text style={styles.verText}>v{APP_JS_VERSION}</Text>
          </View>
        </View>

        {/* Gold-Framed Islamic Welcome Hero */}
        <View style={styles.heroWrap}>
          <Text style={styles.bismillah}>بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</Text>

          <View style={styles.logoOuterHalo}>
            <View style={styles.logoInnerRing}>
              <Image
                source={require('../../../assets/images/sheikh-logo.jpg')}
                style={styles.logoImg}
                resizeMode="cover"
              />
            </View>
          </View>

          <Text style={styles.salamText}>
            السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ
          </Text>
          <Text style={styles.heroTitle}>{t('gateTitle')}</Text>
          <Text style={styles.heroAppName}>{t('appTitle')}</Text>
          <Text style={styles.heroSubtitle}>{t('gateSubtitle')}</Text>
        </View>

        {/* Elevated Action Card */}
        <View
          style={[
            styles.card,
            CARD_ELEVATION,
            {
              backgroundColor: palette.surface,
              borderColor: palette.heroBorder,
            },
          ]}
        >
          {/* Jewel Accent Top Strip */}
          <View style={styles.cardAccentStrip}>
            <View style={[styles.accentSeg, { flex: 2, backgroundColor: palette.primary }]} />
            <View style={[styles.accentSeg, { flex: 1, backgroundColor: palette.gold }]} />
            <View style={[styles.accentSeg, { flex: 1.5, backgroundColor: palette.sapphire }]} />
            <View style={[styles.accentSeg, { flex: 1, backgroundColor: palette.violet }]} />
          </View>

          <View style={styles.cardBody}>
            {/* Hadith Quote Plaque */}
            <View
              style={[
                styles.hadithPlaque,
                {
                  backgroundColor: palette.goldSoft,
                  borderLeftColor: palette.gold,
                },
              ]}
            >
              <Text style={[styles.hadithText, { color: palette.gold }]}>
                «مَنْ سَلَكَ طَرِيقًا يَلْتَمِسُ فِيهِ عِلْمًا، سَهَّلَ اللَّهُ لَهُ بِهِ طَرِيقًا إِلَى الْجَنَّةِ»
              </Text>
            </View>

            <Text style={[styles.bodyText, { color: palette.text }]}>{t('gateBody')}</Text>

            {/* Step Pill */}
            <View style={[styles.stepPill, { backgroundColor: palette.sapphireSoft }]}>
              <Ionicons name="paper-plane" size={14} color={palette.sapphire} />
              <Text style={[styles.stepText, { color: palette.sapphire }]}>
                {t('gateStepLabel')}
              </Text>
              <View style={[styles.reqTag, { backgroundColor: palette.rose }]}>
                <Text style={styles.reqTagText}>{t('gateRequiredBadge')}</Text>
              </View>
            </View>

            {/* Primary Required Official Channel CTA */}
            <Pressable
              onPress={openOfficialChannel}
              disabled={entering}
              style={({ pressed }) => [
                styles.joinPrimaryBtn,
                CARD_ELEVATION,
                { opacity: pressed ? 0.92 : 1 },
              ]}
            >
              <View style={styles.joinIconWrap}>
                {entering ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Ionicons name="megaphone" size={20} color="#FFFFFF" />
                )}
              </View>
              <View style={styles.btnTextCol}>
                <Text style={styles.joinPrimaryText}>
                  {entering ? t('gateWelcomeIn') : t('gateJoinChannelBtn')}
                </Text>
                <Text style={styles.joinHandle}>
                  {serverVerifyEnabled
                    ? `t.me/${getBotUsername()} → @UmmahTechEthiopia`
                    : 't.me/UmmahTechEthiopia'}
                </Text>
              </View>
              {!entering ? <Ionicons name="arrow-forward-circle" size={24} color="#FDE68A" /> : null}
            </Pressable>

            {/* Manual server re-check button (only when server verifier is enabled) */}
            {serverVerifyEnabled && waitingReturn && !entering ? (
              <Pressable
                onPress={() => {
                  void runServerCheck();
                }}
                disabled={checkingServer}
                style={({ pressed }) => [
                  styles.verifyCheckBtn,
                  {
                    backgroundColor: palette.emeraldSoft,
                    borderColor: palette.emerald,
                    opacity: pressed || checkingServer ? 0.85 : 1,
                  },
                ]}
              >
                {checkingServer ? (
                  <ActivityIndicator size="small" color={palette.emerald} />
                ) : (
                  <Ionicons name="checkmark-done-circle" size={18} color={palette.emerald} />
                )}
                <Text style={[styles.verifyCheckText, { color: palette.emerald }]}>
                  {t('gateCheckStatusBtn')}
                </Text>
              </Pressable>
            ) : null}

            {/* Optional Community Group CTA */}
            <Pressable
              onPress={handleJoinGroup}
              disabled={entering}
              style={({ pressed }) => [
                styles.groupBtn,
                {
                  backgroundColor: palette.violetSoft,
                  borderColor: palette.violet,
                  opacity: pressed ? 0.9 : 1,
                },
              ]}
            >
              <View style={[styles.groupIconWrap, { backgroundColor: palette.surface }]}>
                <Ionicons name="chatbubbles" size={17} color={palette.violet} />
              </View>
              <View style={styles.btnTextCol}>
                <Text style={[styles.groupBtnText, { color: palette.violet }]}>
                  {t('gateJoinGroupBtn')}
                </Text>
                <Text style={[styles.groupHandle, { color: palette.textMuted }]}>
                  t.me/UmmahTech_Community
                </Text>
              </View>
              <Ionicons name="open-outline" size={17} color={palette.violet} />
            </Pressable>

            {/* Live Verification Status Strip */}
            <View
              style={[
                styles.hintBox,
                {
                  backgroundColor:
                    verifyFeedback !== 'none'
                      ? palette.roseSoft
                      : waitingReturn || entering || checkingServer
                      ? palette.emeraldSoft
                      : palette.surfaceElevated,
                  borderColor:
                    verifyFeedback !== 'none'
                      ? palette.rose
                      : waitingReturn || entering || checkingServer
                      ? palette.emerald
                      : palette.border,
                },
              ]}
            >
              {entering || checkingServer || (waitingReturn && verifyFeedback === 'none') ? (
                <ActivityIndicator size="small" color={palette.emerald} />
              ) : verifyFeedback !== 'none' ? (
                <Ionicons name="alert-circle" size={18} color={palette.rose} />
              ) : (
                <Ionicons name="shield-checkmark" size={18} color={palette.primary} />
              )}
              <Text
                style={[
                  styles.hintText,
                  {
                    color:
                      verifyFeedback !== 'none'
                        ? palette.rose
                        : waitingReturn || entering || checkingServer
                        ? palette.text
                        : palette.textMuted,
                  },
                ]}
              >
                {entering
                  ? t('gateWelcomeIn')
                  : checkingServer
                  ? t('gateCheckingHint')
                  : verifyFeedback === 'offline'
                  ? t('gateVerifyOffline')
                  : verifyFeedback === 'not_verified'
                  ? t('gateNotVerifiedYet')
                  : waitingReturn
                  ? t('gateRedirectingHint')
                  : t('gateLockedHint')}
              </Text>
            </View>

            {openFailed ? (
              <Text style={[styles.fallbackNote, { color: palette.rose }]}>
                {t('gateFallbackNote')}
              </Text>
            ) : null}
          </View>
        </View>

        <View style={styles.footerChip}>
          <Ionicons name="checkmark-circle" size={14} color="#FDE68A" />
          <Text style={styles.footerCredit}>UmmahTech Ethiopia • بارك الله فيكم</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
  },
  bgOrbTop: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 140,
    top: -90,
    right: -80,
  },
  bgOrbBottom: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    bottom: -90,
    left: -70,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 14,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  langRow: {
    flexDirection: 'row',
    gap: 6,
  },
  langChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  langText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 11.5,
  },
  verChip: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.35)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  verText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 11,
    color: '#FDE68A',
  },
  heroWrap: {
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
  },
  bismillah: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 15.5,
    color: '#FDE68A',
    marginBottom: 4,
  },
  logoOuterHalo: {
    padding: 6,
    borderRadius: 54,
    borderWidth: 1.5,
    borderColor: 'rgba(253, 230, 138, 0.35)',
    backgroundColor: 'rgba(255,255,255,0.06)',
    marginVertical: 4,
  },
  logoInnerRing: {
    padding: 3,
    borderRadius: 46,
    borderWidth: 2,
    borderColor: '#FBBF24',
  },
  logoImg: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: '#FFFFFF',
  },
  salamText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 13.5,
    color: '#6EE7B7',
    marginTop: 4,
    textAlign: 'center',
  },
  heroTitle: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 21,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  heroAppName: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 15,
    color: '#FDE68A',
    textAlign: 'center',
  },
  heroSubtitle: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    color: '#D1FAE5',
    textAlign: 'center',
    lineHeight: 18,
  },
  card: {
    borderRadius: 24,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  cardAccentStrip: {
    flexDirection: 'row',
    height: 4,
    width: '100%',
  },
  accentSeg: {
    height: '100%',
  },
  cardBody: {
    padding: 16,
    gap: 12,
  },
  hadithPlaque: {
    borderRadius: 14,
    borderLeftWidth: 4,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  hadithText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 13.5,
    lineHeight: 22,
    textAlign: 'center',
  },
  bodyText: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13.5,
    lineHeight: 22,
    textAlign: 'center',
  },
  stepPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 16,
  },
  stepText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 11.5,
  },
  reqTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  reqTagText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 9.5,
    color: '#FFFFFF',
  },
  joinPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: '#0369A1',
    borderWidth: 1.5,
    borderColor: '#38BDF8',
  },
  joinIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnTextCol: {
    flex: 1,
  },
  joinPrimaryText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 14.5,
    color: '#FFFFFF',
  },
  joinHandle: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 11.5,
    color: '#E0F2FE',
    marginTop: 1,
  },
  verifyCheckBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  verifyCheckText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 13,
  },
  groupBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 15,
    borderWidth: 1,
  },
  groupIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupBtnText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 13,
  },
  groupHandle: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 11,
  },
  hintBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    padding: 12,
    borderRadius: 13,
    borderWidth: 1,
  },
  hintText: {
    flex: 1,
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12,
    lineHeight: 18,
  },
  fallbackNote: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 11.5,
    textAlign: 'center',
  },
  footerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.25)',
  },
  footerCredit: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 11.5,
    color: '#ECFDF5',
  },
});
