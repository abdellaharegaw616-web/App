import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDerse } from '../../context/DerseContext';
import { FONT_FAMILY } from '../../theme/durusTheme';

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

  return (
    <View
      style={[
        styles.outer,
        {
          paddingTop: Math.max(insets.top, 8),
          backgroundColor: palette.surface,
        },
      ]}
    >
      <View style={styles.bar}>
        <View style={styles.left}>
          {showBack ? (
            <Pressable
              onPress={() => router.back()}
              style={[styles.iconCircle, { backgroundColor: palette.primarySoft }]}
              accessibilityRole="button"
            >
              <Ionicons name="arrow-back" size={18} color={palette.primary} />
            </Pressable>
          ) : null}

          <View style={[styles.emblemRing, { borderColor: palette.gold }]}>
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
            <View style={styles.subRow}>
              <Pressable
                onPress={() => updateSettings({ offlineMode: !isOffline })}
                style={[
                  styles.statusPill,
                  {
                    backgroundColor: isOffline ? palette.emeraldSoft : palette.sapphireSoft,
                  },
                ]}
                accessibilityRole="button"
              >
                <View
                  style={[
                    styles.statusDot,
                    {
                      backgroundColor: isOffline ? palette.success : palette.sapphire,
                    },
                  ]}
                />
                <Text
                  style={[
                    styles.statusText,
                    {
                      color: isOffline ? palette.success : palette.sapphire,
                    },
                  ]}
                >
                  {isOffline ? 'Offline' : 'Online'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>

        <View style={styles.right}>
          <Pressable
            onPress={() => router.push('/dashboard')}
            style={[styles.streakPill, { backgroundColor: palette.goldSoft }]}
            accessibilityRole="button"
          >
            <Ionicons name="trophy" size={13} color={palette.gold} />
            <Text style={[styles.streakText, { color: palette.gold }]}>{completedCount}</Text>
          </Pressable>

          <Pressable
            onPress={onProfilePress ?? (() => router.push('/dashboard'))}
            style={[styles.iconCircle, { backgroundColor: palette.violetSoft }]}
            accessibilityRole="button"
          >
            <Ionicons name="person" size={15} color={palette.violet} />
          </Pressable>

          <Pressable
            onPress={() => {
              const next = lang === 'am' ? 'en' : lang === 'en' ? 'ar' : 'am';
              setLanguage(next);
            }}
            style={[styles.langPill, { backgroundColor: palette.cyanSoft }]}
            accessibilityRole="button"
          >
            <Ionicons name="globe-outline" size={13} color={palette.cyan} />
            <Text style={[styles.langText, { color: palette.cyan }]}>
              {lang === 'am' ? 'አማ' : lang === 'en' ? 'EN' : 'عربي'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setTheme(isDark ? 'light' : 'dark')}
            style={[
              styles.iconCircle,
              { backgroundColor: isDark ? palette.goldSoft : palette.indigoSoft },
            ]}
            accessibilityRole="button"
          >
            <Ionicons
              name={isDark ? 'sunny' : 'moon'}
              size={15}
              color={isDark ? palette.gold : palette.indigo}
            />
          </Pressable>
        </View>
      </View>

      {/* Subtle Jewel Accent Divider Bar */}
      <View style={styles.accentBar}>
        <View style={[styles.accentSeg, { flex: 2, backgroundColor: palette.primary }]} />
        <View style={[styles.accentSeg, { flex: 1, backgroundColor: palette.gold }]} />
        <View style={[styles.accentSeg, { flex: 1.5, backgroundColor: palette.sapphire }]} />
        <View style={[styles.accentSeg, { flex: 1, backgroundColor: palette.violet }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    elevation: 2,
    shadowColor: '#04523E',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingBottom: 9,
    gap: 8,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 8,
  },
  emblemRing: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 2,
    padding: 1,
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
    gap: 6,
    marginTop: 2,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: 8,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 9.5,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 12,
  },
  streakText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 11.5,
  },
  iconCircle: {
    width: 31,
    height: 31,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 14,
  },
  langText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 11,
  },
  accentBar: {
    flexDirection: 'row',
    height: 2.5,
    width: '100%',
  },
  accentSeg: {
    height: '100%',
  },
});
