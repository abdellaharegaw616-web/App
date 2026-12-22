import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDerse } from '../../context/DerseContext';
import { FONT_FAMILY, RAINBOW_SEGMENTS } from '../../theme/durusTheme';

interface WelcomeSplashProps {
  onContinue: () => void;
}

const AUTO_ADVANCE_MS = 4500;

export function WelcomeSplash({ onContinue }: WelcomeSplashProps) {
  const insets = useSafeAreaInsets();
  const { lang, t } = useDerse();

  const [spinSlow] = useState(() => new Animated.Value(0));
  const [spinReverse] = useState(() => new Animated.Value(0));
  const [progress] = useState(() => new Animated.Value(0));
  const [fadeIn] = useState(() => new Animated.Value(0));
  const dismissedRef = useRef(false);

  const handleContinue = () => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    onContinue();
  };

  useEffect(() => {
    Animated.timing(fadeIn, {
      toValue: 1,
      duration: 420,
      useNativeDriver: true,
    }).start();

    const loopA = Animated.loop(
      Animated.timing(spinSlow, {
        toValue: 1,
        duration: 18000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    const loopB = Animated.loop(
      Animated.timing(spinReverse, {
        toValue: 1,
        duration: 24000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    loopA.start();
    loopB.start();

    const barAnim = Animated.timing(progress, {
      toValue: 1,
      duration: AUTO_ADVANCE_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    barAnim.start(({ finished }) => {
      if (finished && !dismissedRef.current) {
        dismissedRef.current = true;
        onContinue();
      }
    });

    return () => {
      loopA.stop();
      loopB.stop();
      barAnim.stop();
    };
  }, [fadeIn, onContinue, progress, spinReverse, spinSlow]);

  const rotateA = spinSlow.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const rotateB = spinReverse.interpolate({
    inputRange: [0, 1],
    outputRange: ['405deg', '45deg'],
  });
  const barWidth = progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  const welcomeLine =
    lang === 'am'
      ? 'እንኳን በደህና መጡ — አላህ እውቀትዎን ይባርክልዎ'
      : lang === 'ar'
      ? 'أهلاً وسهلاً بكم — بارك الله في علمكم'
      : 'Warmly Welcoming You — May Allah Bless Your Knowledge';

  const quoteTranslation =
    lang === 'am'
      ? '«ይህ እውቀት ሃይማኖት ነው፤ ስለዚህ ሃይማኖታችሁን ከማን እንደምትወስዱ ተመልከቱ።» — ኢብን ሲሪን'
      : lang === 'ar'
      ? '«إن هذا العلم دين فانظروا عمن تأخذون دينكم» — الإمام محمد بن سيرين'
      : '"Indeed this knowledge is religion, so look from whom you take your religion." — Ibn Sirin';

  const beginLabel =
    lang === 'am' ? 'መማር ጀምር' : lang === 'ar' ? 'ابدأ التعلم' : 'Begin Learning';

  const pillQuran = lang === 'am' ? 'ቁርኣን' : lang === 'ar' ? 'القرآن' : 'Quran';
  const pillSunnah = lang === 'am' ? 'ሱና' : lang === 'ar' ? 'السنة' : 'Sunnah';
  const pillSalaf = lang === 'am' ? 'ሰለፍ መንሀጅ' : lang === 'ar' ? 'منهج السلف' : 'Salaf Manhaj';

  return (
    <View style={styles.root}>
      {/* Top Rainbow Jewel Bar */}
      <View style={[styles.rainbowBar, { marginTop: Math.max(insets.top, 0) }]}>
        {RAINBOW_SEGMENTS.map((color, idx) => (
          <View key={`${color}-${idx}`} style={[styles.rainbowSeg, { backgroundColor: color }]} />
        ))}
      </View>

      {/* Ambient Forest-Emerald & Blue Orbs */}
      <View style={styles.orbTopRight} />
      <View style={styles.orbMidRight} />
      <View style={styles.orbBottomLeft} />

      {/* Subtle Floating Celestial Accents */}
      <Ionicons name="moon" size={18} color="#FDE68A" style={styles.decoMoon} />
      <Ionicons name="sparkles" size={18} color="#5EEAD4" style={styles.decoSparkTop} />
      <Ionicons name="star" size={13} color="#93C5FD" style={styles.decoStarMid} />
      <Ionicons name="star" size={14} color="#FDE68A" style={styles.decoStarBottom} />

      <Animated.View
        style={[
          styles.content,
          {
            opacity: fadeIn,
            paddingBottom: Math.max(insets.bottom, 22),
          },
        ]}
      >
        {/* Bismillah Gold-Bordered Pill */}
        <View style={styles.bismillahPill}>
          <Ionicons name="moon" size={14} color="#FDE68A" />
          <Text style={styles.bismillahText}>بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</Text>
          <Ionicons name="sparkles" size={14} color="#5EEAD4" />
        </View>

        {/* Layered Rotating Geometric Octagram Emblem */}
        <View style={styles.emblemStage}>
          <Animated.View
            style={[
              styles.geoRingOuter,
              { transform: [{ rotate: rotateA }] },
            ]}
          />
          <Animated.View
            style={[
              styles.geoRingOuterAlt,
              { transform: [{ rotate: rotateB }] },
            ]}
          />
          <Animated.View
            style={[
              styles.geoRingGold,
              { transform: [{ rotate: rotateA }] },
            ]}
          />
          <Animated.View
            style={[
              styles.geoRingMid,
              { transform: [{ rotate: rotateB }] },
            ]}
          />
          <View style={styles.logoCard}>
            <Image
              source={require('../../../assets/images/sheikh-logo.jpg')}
              style={styles.logoImg}
              resizeMode="cover"
            />
          </View>
        </View>

        {/* Salam + Warm Greeting + Sheikh Name */}
        <View style={styles.textBlock}>
          <Text style={styles.salamArabic}>
            السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ
          </Text>
          <Text style={styles.welcomeSub}>{welcomeLine}</Text>
          <Text style={styles.sheikhTitle}>{t('sheikhName')}</Text>
        </View>

        {/* 3 Jewel Topic Pills */}
        <View style={styles.topicRow}>
          <View style={[styles.topicPill, styles.topicEmerald]}>
            <Ionicons name="book" size={13} color="#34D399" />
            <Text style={[styles.topicText, { color: '#6EE7B7' }]}>{pillQuran}</Text>
          </View>
          <View style={[styles.topicPill, styles.topicGold]}>
            <Ionicons name="sparkles" size={13} color="#FBBF24" />
            <Text style={[styles.topicText, { color: '#FDE68A' }]}>{pillSunnah}</Text>
          </View>
          <View style={[styles.topicPill, styles.topicIndigo]}>
            <Ionicons name="compass" size={13} color="#A5B4FC" />
            <Text style={[styles.topicText, { color: '#C7D2FE' }]}>{pillSalaf}</Text>
          </View>
        </View>

        {/* Translucent Quote Plaque with Rainbow Strip */}
        <View style={styles.quoteCard}>
          <View style={styles.quoteAccent}>
            {RAINBOW_SEGMENTS.map((color, idx) => (
              <View key={`q-${idx}`} style={[styles.rainbowSeg, { backgroundColor: color }]} />
            ))}
          </View>
          <View style={styles.quoteInner}>
            <Ionicons name="sparkles" size={18} color="#FDE68A" />
            <Text style={styles.quoteArabic}>
              «إِنَّ هَٰذَا الْعِلْمَ دِينٌ فَانْظُرُوا عَمَّنْ تَأْخُذُونَ دِينَكُمْ»
            </Text>
            <Text style={styles.quoteTrans}>{quoteTranslation}</Text>
          </View>
        </View>

        {/* Bottom Progress Track + Glowing Gold CTA */}
        <View style={styles.bottomArea}>
          <View style={styles.progressTrack}>
            <Animated.View style={[styles.progressFill, { width: barWidth }]} />
          </View>

          <Pressable
            onPress={handleContinue}
            style={({ pressed }) => [
              styles.beginBtn,
              { transform: [{ scale: pressed ? 0.97 : 1 }] },
            ]}
          >
            <Ionicons name="play-circle" size={19} color="#063B32" />
            <Text style={styles.beginText}>{beginLabel}</Text>
            <Ionicons name="arrow-forward" size={17} color="#063B32" />
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#07322A',
    position: 'relative',
    overflow: 'hidden',
  },
  rainbowBar: {
    flexDirection: 'row',
    height: 4,
    width: '100%',
    zIndex: 10,
  },
  rainbowSeg: {
    flex: 1,
    height: '100%',
  },
  orbTopRight: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 140,
    top: -60,
    right: -80,
    backgroundColor: 'rgba(20, 184, 166, 0.22)',
  },
  orbMidRight: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    top: '36%',
    right: -110,
    backgroundColor: 'rgba(30, 64, 175, 0.28)',
  },
  orbBottomLeft: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    bottom: -80,
    left: -70,
    backgroundColor: 'rgba(202, 138, 4, 0.2)',
  },
  decoMoon: {
    position: 'absolute',
    top: 76,
    left: 34,
    opacity: 0.72,
  },
  decoSparkTop: {
    position: 'absolute',
    top: 126,
    right: 36,
    opacity: 0.6,
  },
  decoStarMid: {
    position: 'absolute',
    top: '45%',
    left: 26,
    opacity: 0.75,
  },
  decoStarBottom: {
    position: 'absolute',
    bottom: 128,
    left: 48,
    opacity: 0.8,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingTop: 34,
  },
  bismillahPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 28,
    backgroundColor: 'rgba(6, 59, 50, 0.85)',
    borderWidth: 1.2,
    borderColor: 'rgba(253, 230, 138, 0.48)',
  },
  bismillahText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 16.5,
    color: '#FDE68A',
  },
  emblemStage: {
    width: 196,
    height: 196,
    alignItems: 'center',
    justifyContent: 'center',
  },
  geoRingOuter: {
    position: 'absolute',
    width: 152,
    height: 152,
    borderRadius: 34,
    borderWidth: 1.6,
    borderColor: 'rgba(45, 212, 191, 0.42)',
  },
  geoRingOuterAlt: {
    position: 'absolute',
    width: 146,
    height: 146,
    borderRadius: 32,
    borderWidth: 1.4,
    borderColor: 'rgba(20, 184, 166, 0.35)',
    transform: [{ rotate: '45deg' }],
  },
  geoRingGold: {
    position: 'absolute',
    width: 136,
    height: 136,
    borderRadius: 30,
    borderWidth: 1.4,
    borderColor: 'rgba(251, 191, 36, 0.35)',
  },
  geoRingMid: {
    position: 'absolute',
    width: 126,
    height: 126,
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: 'rgba(94, 234, 212, 0.32)',
  },
  logoCard: {
    width: 112,
    height: 112,
    borderRadius: 26,
    padding: 3,
    backgroundColor: '#052A23',
    borderWidth: 2,
    borderColor: '#FBBF24',
    shadowColor: '#FBBF24',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 8,
    overflow: 'hidden',
  },
  logoImg: {
    width: '100%',
    height: '100%',
    borderRadius: 21,
  },
  textBlock: {
    alignItems: 'center',
    gap: 8,
  },
  salamArabic: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 18,
    color: '#FDE68A',
    textAlign: 'center',
  },
  welcomeSub: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 13.5,
    color: '#ECFDF5',
    textAlign: 'center',
  },
  sheikhTitle: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 18.5,
    lineHeight: 26,
    color: '#FFFFFF',
    textAlign: 'center',
    marginTop: 2,
  },
  topicRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  topicPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 6.5,
    borderRadius: 20,
    borderWidth: 1.1,
  },
  topicEmerald: {
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    borderColor: 'rgba(52, 211, 153, 0.5)',
  },
  topicGold: {
    backgroundColor: 'rgba(251, 191, 36, 0.16)',
    borderColor: 'rgba(251, 191, 36, 0.5)',
  },
  topicIndigo: {
    backgroundColor: 'rgba(99, 102, 241, 0.18)',
    borderColor: 'rgba(129, 140, 248, 0.55)',
  },
  topicText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 11.5,
  },
  quoteCard: {
    width: '100%',
    borderRadius: 22,
    backgroundColor: 'rgba(10, 62, 52, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(167, 243, 208, 0.25)',
    overflow: 'hidden',
  },
  quoteAccent: {
    flexDirection: 'row',
    height: 3.5,
    width: '100%',
  },
  quoteInner: {
    paddingVertical: 16,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 8,
  },
  quoteArabic: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 15.5,
    lineHeight: 26,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  quoteTrans: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12.5,
    lineHeight: 19,
    color: '#D1FAE5',
    textAlign: 'center',
  },
  bottomArea: {
    width: '100%',
    alignItems: 'center',
    gap: 18,
  },
  progressTrack: {
    width: '100%',
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: '#FDE68A',
  },
  beginBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 28,
    backgroundColor: '#FDE68A',
    shadowColor: '#FBBF24',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  beginText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 15,
    color: '#063B32',
  },
});
