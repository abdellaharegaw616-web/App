import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDerse } from '../../context/DerseContext';
import { FONT_FAMILY, RAINBOW_SEGMENTS } from '../../theme/durusTheme';
import { formatHeaderDate } from '../../utils/hijriDate';

interface TopHeaderBarProps {
  showBack?: boolean;
  onProfilePress?: () => void;
}

export function TopHeaderBar({ showBack = false, onProfilePress }: TopHeaderBarProps) {
  const insets = useSafeAreaInsets();
  const {
    userData,
    completedCount,
    lang,
    isDark,
    palette,
    t,
    setLanguage,
    setTheme,
    updateSettings,
  } = useDerse();

  const isOffline = userData.offlineMode;
  const dateLabel = useMemo(() => formatHeaderDate(), []);

  return (
    <View
      style={[
        styles.outer,
        {
          paddingTop: Math.max(insets.top, 0),
          backgroundColor: palette.surface,
          borderBottomColor: palette.border,
        },
      ]}
    >
      {/* Top Signature Rainbow Jewel Strip */}
      <View style={styles.rainbowBar}>
        {RAINBOW_SEGMENTS.map((color, idx) => (
          <View key={`${color}-${idx}`} style={[styles.rainbowSeg, { backgroundColor: color }]} />
        ))}
      </View>

      <View style={styles.bar}>
        <View style={styles.left}>
          {showBack ? (
            <Pressable
              onPress={() => router.back()}
              style={[
                styles.iconCircle,
                {
                  backgroundColor: isDark ? 'rgba(20, 184, 166, 0.16)' : palette.primarySoft,
                  borderColor: isDark ? 'rgba(20, 184, 166, 0.35)' : 'transparent',
                  borderWidth: isDark ? 1 : 0,
                },
              ]}
              accessibilityRole="button"
            >
              <Ionicons name="arrow-back" size={18} color={palette.primary} />
            </Pressable>
          ) : null}

          <View style={styles.emblemRing}>
            <Image
              source={require('../../../assets/images/sheikh-logo.jpg')}
              style={styles.emblem}
              resizeMode="cover"
            />
          </View>

          <View style={styles.titleWrap}>
            <Text style={[styles.title, { color: palette.text }]} numberOfLines={1}>
              {t('appTitle')}
            </Text>
            <Pressable
              onPress={() => updateSettings({ offlineMode: !isOffline })}
              style={styles.subRow}
              accessibilityRole="button"
            >
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: isOffline ? palette.success : palette.primary },
                ]}
              />
              <Text style={[styles.dateText, { color: palette.textMuted }]} numberOfLines={1}>
                {dateLabel}
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.right}>
          <Pressable
            onPress={() => router.push('/dashboard')}
            style={[
              styles.streakPill,
              {
                backgroundColor: isDark ? 'rgba(245, 158, 11, 0.18)' : palette.goldSoft,
                borderColor: isDark ? 'rgba(245, 158, 11, 0.4)' : 'transparent',
                borderWidth: isDark ? 1 : 0,
              },
            ]}
            accessibilityRole="button"
          >
            <Ionicons name="flame" size={13} color={isDark ? '#FB923C' : '#D97706'} />
            <Text style={[styles.streakText, { color: isDark ? '#FDE68A' : '#B45309' }]}>
              {completedCount}
            </Text>
          </Pressable>

          <Pressable
            onPress={onProfilePress ?? (() => router.push('/dashboard'))}
            style={[
              styles.iconCircle,
              {
                backgroundColor: isDark ? 'rgba(20, 184, 166, 0.16)' : palette.primarySoft,
                borderColor: isDark ? 'rgba(20, 184, 166, 0.35)' : 'transparent',
                borderWidth: isDark ? 1 : 0,
              },
            ]}
            accessibilityRole="button"
          >
            <Ionicons name="person" size={15} color={palette.primary} />
          </Pressable>

          <Pressable
            onPress={() => {
              const next = lang === 'am' ? 'en' : lang === 'en' ? 'ar' : 'am';
              setLanguage(next);
            }}
            style={[
              styles.langPill,
              {
                backgroundColor: isDark ? 'rgba(20, 184, 166, 0.16)' : palette.primarySoft,
                borderColor: isDark ? 'rgba(20, 184, 166, 0.35)' : 'transparent',
                borderWidth: isDark ? 1 : 0,
              },
            ]}
            accessibilityRole="button"
          >
            <Ionicons name="globe-outline" size={13} color={palette.primary} />
            <Text style={[styles.langText, { color: isDark ? '#5EEAD4' : palette.primary }]}>
              {lang === 'am' ? 'አማ' : lang === 'en' ? 'EN' : 'عربي'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setTheme(isDark ? 'light' : 'dark')}
            style={[
              styles.iconCircle,
              {
                backgroundColor: isDark ? 'rgba(251, 191, 36, 0.16)' : palette.indigoSoft,
                borderColor: isDark ? 'rgba(251, 191, 36, 0.35)' : 'transparent',
                borderWidth: isDark ? 1 : 0,
              },
            ]}
            accessibilityRole="button"
          >
            <Ionicons
              name={isDark ? 'sunny' : 'moon'}
              size={15}
              color={isDark ? '#FBBF24' : palette.indigo}
            />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    borderBottomWidth: 1,
    elevation: 3,
    shadowColor: '#020617',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 6,
  },
  rainbowBar: {
    flexDirection: 'row',
    height: 3.5,
    width: '100%',
  },
  rainbowSeg: {
    flex: 1,
    height: '100%',
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 8,
  },
  emblemRing: {
    width: 39,
    height: 39,
    borderRadius: 12,
    borderWidth: 1.8,
    borderColor: '#FBBF24',
    padding: 1.5,
    backgroundColor: '#063B32',
    overflow: 'hidden',
  },
  emblem: {
    width: '100%',
    height: '100%',
    borderRadius: 9,
  },
  titleWrap: {
    flex: 1,
  },
  title: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 13.5,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 1,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  dateText: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 10.5,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 14,
  },
  streakText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 11.5,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 16,
  },
  langText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 11,
  },
});
