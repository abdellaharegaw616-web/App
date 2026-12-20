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
import { useDerse } from '../../context/DerseContext';
import { CARD_ELEVATION, FONT_FAMILY } from '../../theme/durusTheme';
import type { LanguageCode } from '../../types/derse';

const OFFICIAL_CHANNEL_URL = 'https://t.me/UmmahTechEthiopia';
const COMMUNITY_GROUP_URL = 'https://t.me/UmmahTech_Community';

export function ChannelJoinGate() {
  const insets = useSafeAreaInsets();
  const { palette, lang, t, setLanguage, updateSettings } = useDerse();

  const [waitingReturn, setWaitingReturn] = useState(false);
  const [openFailed, setOpenFailed] = useState(false);
  const [entering, setEntering] = useState(false);

  const pendingAutoEnterRef = useRef(false);
  const wentBackgroundRef = useRef(false);
  const enteringRef = useRef(false);
  const enterTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  const clearTimer = useCallback(() => {
    if (enterTimerRef.current) {
      clearTimeout(enterTimerRef.current);
      enterTimerRef.current = null;
    }
  }, []);

  const completeAndEnter = useCallback(
    (delayMs = 450) => {
      if (enteringRef.current) return;
      enteringRef.current = true;
      pendingAutoEnterRef.current = false;
      wentBackgroundRef.current = false;
      clearTimer();

      if (mountedRef.current) {
        setWaitingReturn(false);
        setEntering(true);
      }

      enterTimerRef.current = setTimeout(() => {
        updateSettings({ hasJoinedChannel: true }).catch(() => {
          enteringRef.current = false;
          if (mountedRef.current) setEntering(false);
        });
      }, delayMs);
    },
    [clearTimer, updateSettings]
  );

  // Unlock strictly after the user leaves to Telegram and returns to the app
  useEffect(() => {
    mountedRef.current = true;
    const sub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (!pendingAutoEnterRef.current) return;

      if (nextState === 'background' || nextState === 'inactive') {
        wentBackgroundRef.current = true;
      } else if (nextState === 'active' && wentBackgroundRef.current) {
        completeAndEnter(450);
      }
    });

    return () => {
      mountedRef.current = false;
      sub.remove();
      clearTimer();
    };
  }, [completeAndEnter, clearTimer]);

  // Both new users and already-joined members open Telegram to confirm @UmmahTechEthiopia
  // (No instant bypass without actually visiting Telegram.)
  const openOfficialChannel = async () => {
    if (enteringRef.current) return;
    setOpenFailed(false);
    setWaitingReturn(true);
    pendingAutoEnterRef.current = true;
    wentBackgroundRef.current = false;

    try {
      await Linking.openURL(OFFICIAL_CHANNEL_URL);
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
          backgroundColor: palette.background,
          paddingTop: Math.max(insets.top, 12),
          paddingBottom: Math.max(insets.bottom, 16),
        },
      ]}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Language Switcher */}
        <View style={styles.langRow}>
          {(
            [
              { code: 'am', label: 'አማርኛ' },
              { code: 'ar', label: 'العربية' },
              { code: 'en', label: 'English' },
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
                    backgroundColor: active ? palette.primary : palette.surface,
                    borderColor: active ? palette.primary : palette.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.langText,
                    { color: active ? '#FFFFFF' : palette.textMuted },
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Emerald & Gold Welcome Hero */}
        <View
          style={[
            styles.heroCard,
            CARD_ELEVATION,
            { backgroundColor: palette.heroBg, borderColor: palette.heroBorder },
          ]}
        >
          <View style={[styles.orbA, { backgroundColor: palette.heroGlowA }]} />
          <View style={[styles.orbB, { backgroundColor: palette.heroGlowB }]} />

          <Text style={styles.bismillah}>بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</Text>

          <View style={styles.logoHalo}>
            <Image
              source={require('../../../assets/images/sheikh-logo.jpg')}
              style={styles.logoImg}
              resizeMode="cover"
            />
          </View>

          <Text style={styles.salamText}>
            السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ
          </Text>

          <Text style={styles.heroTitle}>{t('gateTitle')}</Text>
          <Text style={styles.heroAppName}>{t('appTitle')}</Text>
          <Text style={styles.heroSubtitle}>{t('gateSubtitle')}</Text>
        </View>

        {/* Hadith Reminder + Warm Invitation Card */}
        <View
          style={[
            styles.bodyCard,
            CARD_ELEVATION,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View style={[styles.hadithStrip, { backgroundColor: palette.goldSoft }]}>
            <Text style={[styles.hadithText, { color: palette.gold }]}>
              «مَنْ سَلَكَ طَرِيقًا يَلْتَمِسُ فِيهِ عِلْمًا، سَهَّلَ اللَّهُ لَهُ بِهِ طَرِيقًا إِلَى الْجَنَّةِ»
            </Text>
          </View>

          <Text style={[styles.bodyText, { color: palette.text }]}>{t('gateBody')}</Text>

          <View style={[styles.stepPill, { backgroundColor: palette.sapphireSoft }]}>
            <Ionicons name="paper-plane" size={15} color={palette.sapphire} />
            <Text style={[styles.stepText, { color: palette.sapphire }]}>
              {t('gateStepLabel')}
            </Text>
          </View>

          {/* Primary Official Channel CTA */}
          <Pressable
            onPress={openOfficialChannel}
            disabled={entering}
            style={[
              styles.joinPrimaryBtn,
              CARD_ELEVATION,
              {
                backgroundColor: '#0284C7',
              },
            ]}
          >
            {entering ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Ionicons name="megaphone" size={20} color="#FFFFFF" />
            )}
            <View style={styles.btnTextCol}>
              <Text style={styles.joinPrimaryText}>
                {entering ? t('gateWelcomeIn') : t('gateJoinChannelBtn')}
              </Text>
              <Text style={styles.joinHandle}>t.me/UmmahTechEthiopia</Text>
            </View>
            {!entering ? <Ionicons name="open-outline" size={18} color="#FFFFFF" /> : null}
          </Pressable>

          {/* Optional Community Group */}
          <Pressable
            onPress={handleJoinGroup}
            disabled={entering}
            style={[
              styles.groupBtn,
              {
                backgroundColor: palette.violetSoft,
                borderColor: palette.violet,
              },
            ]}
          >
            <Ionicons name="chatbubbles-outline" size={18} color={palette.violet} />
            <View style={styles.btnTextCol}>
              <Text style={[styles.groupBtnText, { color: palette.violet }]}>
                {t('gateJoinGroupBtn')}
              </Text>
              <Text style={[styles.groupHandle, { color: palette.textMuted }]}>
                t.me/UmmahTech_Community
              </Text>
            </View>
            <Ionicons name="open-outline" size={16} color={palette.violet} />
          </Pressable>

          {/* Live Status Box */}
          <View
            style={[
              styles.hintBox,
              {
                backgroundColor: waitingReturn || entering ? palette.emeraldSoft : palette.surfaceElevated,
                borderColor: waitingReturn || entering ? palette.emerald : palette.border,
              },
            ]}
          >
            {entering || waitingReturn ? (
              <ActivityIndicator size="small" color={palette.emerald} />
            ) : (
              <Ionicons name="shield-checkmark-outline" size={18} color={palette.textMuted} />
            )}
            <Text
              style={[
                styles.hintText,
                { color: waitingReturn || entering ? palette.text : palette.textMuted },
              ]}
            >
              {entering
                ? t('gateWelcomeIn')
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

          {/* Already Joined? Also routes through Telegram (no blind bypass) */}
          <Pressable
            onPress={openOfficialChannel}
            disabled={entering}
            style={[
              styles.enterBtn,
              {
                backgroundColor: palette.emeraldSoft,
                borderColor: palette.primary,
                borderWidth: 1.5,
              },
            ]}
          >
            {entering ? (
              <ActivityIndicator size="small" color={palette.primary} />
            ) : (
              <Ionicons name="checkmark-done-circle-outline" size={19} color={palette.primary} />
            )}
            <Text style={[styles.enterBtnText, { color: palette.primary }]}>
              {entering ? t('gateWelcomeIn') : t('gateEnterBtn')}
            </Text>
          </Pressable>
        </View>

        <Text style={[styles.footerCredit, { color: palette.textMuted }]}>
          UmmahTech Ethiopia • بارك الله فيكم
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 14,
  },
  langRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  langChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 18,
    borderWidth: 1,
  },
  langText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 12,
  },
  heroCard: {
    borderRadius: 24,
    borderWidth: 1,
    paddingVertical: 20,
    paddingHorizontal: 18,
    alignItems: 'center',
    gap: 6,
    overflow: 'hidden',
    position: 'relative',
  },
  orbA: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 85,
    top: -65,
    right: -45,
  },
  orbB: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    bottom: -60,
    left: -35,
  },
  bismillah: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 15,
    color: '#FDE68A',
    marginBottom: 4,
  },
  logoHalo: {
    padding: 4,
    borderRadius: 44,
    borderWidth: 2,
    borderColor: 'rgba(253, 230, 138, 0.5)',
    marginVertical: 4,
  },
  logoImg: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 2,
    borderColor: '#FBBF24',
    backgroundColor: '#FFFFFF',
  },
  salamText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 13.5,
    color: '#A7F3D0',
    marginTop: 2,
    textAlign: 'center',
  },
  heroTitle: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 19,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  heroAppName: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 14.5,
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
  bodyCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  hadithStrip: {
    borderRadius: 14,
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
    borderRadius: 14,
  },
  stepText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 12,
  },
  joinPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
    paddingHorizontal: 15,
    borderRadius: 16,
  },
  btnTextCol: {
    flex: 1,
  },
  joinPrimaryText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 14,
    color: '#FFFFFF',
  },
  joinHandle: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 11.5,
    color: 'rgba(255,255,255,0.88)',
  },
  groupBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    paddingHorizontal: 15,
    borderRadius: 14,
    borderWidth: 1,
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
    gap: 8,
    padding: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  hintText: {
    flex: 1,
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12,
    lineHeight: 18,
  },
  fallbackNote: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 11.5,
    textAlign: 'center',
  },
  enterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 16,
  },
  enterBtnText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 13.5,
  },
  footerCredit: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 11.5,
    textAlign: 'center',
  },
});
