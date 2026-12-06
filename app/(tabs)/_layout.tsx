import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';
import { useDerse } from '@/src/context/DerseContext';
import { FONT_FAMILY } from '@/src/theme/durusTheme';

export default function TabLayout() {
  const { palette, t, userData } = useDerse();
  const downloadedCount = Object.keys(userData.downloads).length;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: palette.primary,
        tabBarInactiveTintColor: palette.textMuted,
        tabBarStyle: {
          backgroundColor: palette.surface,
          borderTopColor: palette.border,
          height: 64,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontFamily: FONT_FAMILY.medium,
          fontSize: 11,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('tabHome'),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home-outline" size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: t('tabLibrary'),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="library-outline" size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="downloads"
        options={{
          title: t('tabDownloads'),
          tabBarBadge: downloadedCount > 0 ? downloadedCount : undefined,
          tabBarBadgeStyle: { backgroundColor: palette.primary, color: '#FFFFFF', fontSize: 10 },
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="arrow-down-circle-outline" size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="fatwa"
        options={{
          title: t('tabFatwa'),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="help-circle-outline" size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: t('tabMore'),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="ellipsis-horizontal-circle-outline" size={size} color={String(color)} />
          ),
        }}
      />
    </Tabs>
  );
}
