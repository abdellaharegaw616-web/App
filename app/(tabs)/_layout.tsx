import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDerse } from '@/src/context/DerseContext';
import { FONT_FAMILY } from '@/src/theme/durusTheme';

function TabIconBadge({
  name,
  color,
  focused,
  bg,
  indicatorColor,
}: {
  name: keyof typeof Ionicons.glyphMap;
  color: string;
  focused: boolean;
  bg: string;
  indicatorColor: string;
}) {
  return (
    <View style={[styles.iconWrap, focused && { backgroundColor: bg }]}>
      {focused ? (
        <View style={[styles.topIndicator, { backgroundColor: indicatorColor }]} />
      ) : null}
      <Ionicons name={name} size={22} color={color} />
    </View>
  );
}

export default function TabLayout() {
  const { palette, t, userData, isDark } = useDerse();
  const insets = useSafeAreaInsets();
  const downloadedCount = Object.keys(userData.downloads).length;
  const bottomPad = Math.max(insets.bottom, 10);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: palette.primary,
        tabBarInactiveTintColor: palette.textMuted,
        tabBarIconStyle: {
          width: 58,
          height: 36,
          alignItems: 'center',
          justifyContent: 'center',
          marginTop: 0,
        },
        tabBarStyle: {
          backgroundColor: isDark ? '#09131F' : palette.surface,
          borderTopColor: isDark ? '#192C42' : palette.border,
          borderTopWidth: 1,
          height: 68 + bottomPad,
          paddingBottom: bottomPad,
          paddingTop: 4,
          elevation: 10,
          shadowColor: '#020617',
          shadowOffset: { width: 0, height: -3 },
          shadowOpacity: isDark ? 0.45 : 0.08,
          shadowRadius: 8,
        },
        tabBarLabelStyle: {
          fontFamily: FONT_FAMILY.bold,
          fontSize: 10.5,
          marginTop: 1,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('tabHome'),
          tabBarActiveTintColor: isDark ? '#34D399' : '#059669',
          tabBarIcon: ({ color, focused }) => (
            <TabIconBadge
              name={focused ? 'home' : 'home-outline'}
              color={String(color)}
              focused={focused}
              bg={isDark ? 'rgba(16, 185, 129, 0.2)' : '#D1FAE5'}
              indicatorColor="#10B981"
            />
          ),
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: t('tabLibrary'),
          tabBarActiveTintColor: isDark ? '#818CF8' : '#4F46E5',
          tabBarIcon: ({ color, focused }) => (
            <TabIconBadge
              name={focused ? 'library' : 'library-outline'}
              color={String(color)}
              focused={focused}
              bg={isDark ? 'rgba(99, 102, 241, 0.22)' : '#E0E7FF'}
              indicatorColor="#6366F1"
            />
          ),
        }}
      />
      <Tabs.Screen
        name="downloads"
        options={{
          title: t('tabDownloads'),
          tabBarActiveTintColor: isDark ? '#2DD4BF' : '#0D9488',
          tabBarBadge: downloadedCount > 0 ? downloadedCount : undefined,
          tabBarBadgeStyle: {
            backgroundColor: '#10B981',
            color: '#FFFFFF',
            fontSize: 10,
            fontFamily: FONT_FAMILY.bold,
          },
          tabBarIcon: ({ color, focused }) => (
            <TabIconBadge
              name={focused ? 'arrow-down-circle' : 'arrow-down-circle-outline'}
              color={String(color)}
              focused={focused}
              bg={isDark ? 'rgba(20, 184, 166, 0.22)' : '#CCFBF1'}
              indicatorColor="#14B8A6"
            />
          ),
        }}
      />
      <Tabs.Screen
        name="fatwa"
        options={{
          title: t('tabFatwa'),
          tabBarActiveTintColor: isDark ? '#A78BFA' : '#7C3AED',
          tabBarIcon: ({ color, focused }) => (
            <TabIconBadge
              name={focused ? 'help-circle' : 'help-circle-outline'}
              color={String(color)}
              focused={focused}
              bg={isDark ? 'rgba(167, 139, 250, 0.22)' : '#EDE9FE'}
              indicatorColor="#8B5CF6"
            />
          ),
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: t('tabMore'),
          tabBarActiveTintColor: isDark ? '#FBBF24' : '#D97706',
          tabBarIcon: ({ color, focused }) => (
            <TabIconBadge
              name={focused ? 'ellipsis-horizontal-circle' : 'ellipsis-horizontal-circle-outline'}
              color={String(color)}
              focused={focused}
              bg={isDark ? 'rgba(251, 191, 36, 0.2)' : '#FEF3C7'}
              indicatorColor="#F59E0B"
            />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconWrap: {
    width: 54,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  topIndicator: {
    position: 'absolute',
    top: -5,
    width: 22,
    height: 3,
    borderRadius: 2,
  },
});
