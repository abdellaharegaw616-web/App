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
    catalog,
    userData,
    completedCount,
    lang,
    isDark,
    palette,
    setLanguage,
    setTheme,
    updateSettings,
  } = useDerse();

  const isOffline = userData.offlineMode;

  return (
    <View
      style={[
        styles.bar,
        {
          paddingTop: Math.max(insets.top, 8),
          backgroundColor: palette.surface,
          borderBottomColor: palette.border,
        },
      ]}
    >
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

        <Image
          source={require('../../../assets/images/sheikh-logo.jpg')}
          style={[styles.emblem, { borderColor: '#D4AF37' }]}
          resizeMode="cover"
        />

        <View style={styles.titleWrap}>
          <Text style={[styles.title, { color: palette.text }]} numberOfLines={1}>
            Salafi Durus
          </Text>
          <View style={styles.subRow}>
            <Pressable
              onPress={() => updateSettings({ offlineMode: !isOffline })}
              style={[
                styles.statusPill,
                {
                  backgroundColor: isOffline
                    ? isDark
                      ? 'rgba(34, 197, 94, 0.18)'
                      : '#DCFCE7'
                    : palette.primarySoft,
                },
              ]}
              accessibilityRole="button"
            >
              <View
                style={[
                  styles.statusDot,
                  {
                    backgroundColor: isOffline
                      ? isDark
                        ? '#4ADE80'
                        : '#16A34A'
                      : palette.primary,
                  },
                ]}
              />
              <Text
                style={[
                  styles.statusText,
                  {
                    color: isOffline
                      ? isDark
                        ? '#4ADE80'
                        : '#15803D'
                      : palette.primary,
                  },
                ]}
              >
                {isOffline ? 'Offline' : 'Online'}
              </Text>
            </Pressable>
            <Text style={[styles.subtitle, { color: palette.textMuted }]} numberOfLines={1}>
              {catalog.channelTitle || 'ሸይኽ አቡ ዘር ሐሰን'}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.right}>
        <View style={[styles.streakPill, { backgroundColor: palette.primarySoft }]}>
          <Ionicons name="checkmark-done-circle" size={14} color={palette.primary} />
          <Text style={[styles.streakText, { color: palette.primary }]}>{completedCount}</Text>
        </View>

        <Pressable
          onPress={onProfilePress ?? (() => router.push('/dashboard'))}
          style={[styles.iconCircle, { backgroundColor: palette.primarySoft }]}
          accessibilityRole="button"
        >
          <Ionicons name="person" size={16} color={palette.primary} />
        </Pressable>

        <Pressable
          onPress={() => {
            const next = lang === 'am' ? 'en' : lang === 'en' ? 'ar' : 'am';
            setLanguage(next);
          }}
          style={[styles.langPill, { backgroundColor: palette.primarySoft }]}
          accessibilityRole="button"
        >
          <Ionicons name="globe-outline" size={14} color={palette.primary} />
          <Text style={[styles.langText, { color: palette.primary }]}>
            {lang === 'am' ? 'አማ' : lang === 'en' ? 'EN' : 'عربي'}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setTheme(isDark ? 'light' : 'dark')}
          style={[styles.iconCircle, { backgroundColor: palette.surfaceElevated }]}
          accessibilityRole="button"
        >
          <Ionicons
            name={isDark ? 'sunny' : 'moon'}
            size={16}
            color={palette.primary}
          />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    gap: 8,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 8,
  },
  emblem: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1.5,
    backgroundColor: '#FFFFFF',
  },
  titleWrap: {
    flex: 1,
  },
  title: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 14,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 1,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 10,
  },
  subtitle: {
    flex: 1,
    fontFamily: FONT_FAMILY.regular,
    fontSize: 11,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
    fontSize: 12,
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
    borderRadius: 14,
  },
  langText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 12,
  },
});
