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
}: {
  name: keyof typeof Ionicons.glyphMap;
  color: string;
  focused: boolean;
  bg: string;
}) {
  return (
    <View style={[styles.iconPill, focused && { backgroundColor: bg }]}>
      <Ionicons name={name} size={22} color={color} />
    </View>
  );
}

export default function TabLayout() {
  const { palette, t, userData } = useDerse();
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
          width: 52,
          height: 30,
          alignItems: 'center',
          justifyContent: 'center',
          marginTop: 2,
        },
        tabBarStyle: {
          backgroundColor: palette.surface,
          borderTopColor: palette.border,
          borderTopWidth: 1,
          height: 64 + bottomPad,
          paddingBottom: bottomPad,
          paddingTop: 6,
          elevation: 8,
          shadowColor: '#04523E',
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.08,
          shadowRadius: 8,
        },
        tabBarLabelStyle: {
          fontFamily: FONT_FAMILY.bold,
          fontSize: 10.5,
          marginTop: 2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('tabHome'),
          tabBarActiveTintColor: palette.emerald,
          tabBarIcon: ({ color, focused }) => (
            <TabIconBadge
              name={focused ? 'home' : 'home-outline'}
              color={String(color)}
              focused={focused}
              bg={palette.emeraldSoft}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: t('tabLibrary'),
          tabBarActiveTintColor: palette.sapphire,
          tabBarIcon: ({ color, focused }) => (
            <TabIconBadge
              name={focused ? 'library' : 'library-outline'}
              color={String(color)}
              focused={focused}
              bg={palette.sapphireSoft}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="downloads"
        options={{
          title: t('tabDownloads'),
          tabBarActiveTintColor: palette.gold,
          tabBarBadge: downloadedCount > 0 ? downloadedCount : undefined,
          tabBarBadgeStyle: {
            backgroundColor: palette.rose,
            color: '#FFFFFF',
            fontSize: 10,
            fontFamily: FONT_FAMILY.bold,
          },
          tabBarIcon: ({ color, focused }) => (
            <TabIconBadge
              name={focused ? 'arrow-down-circle' : 'arrow-down-circle-outline'}
              color={String(color)}
              focused={focused}
              bg={palette.goldSoft}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="fatwa"
        options={{
          title: t('tabFatwa'),
          tabBarActiveTintColor: palette.violet,
          tabBarIcon: ({ color, focused }) => (
            <TabIconBadge
              name={focused ? 'help-circle' : 'help-circle-outline'}
              color={String(color)}
              focused={focused}
              bg={palette.violetSoft}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: t('tabMore'),
          tabBarActiveTintColor: palette.indigo,
          tabBarIcon: ({ color, focused }) => (
            <TabIconBadge
              name={focused ? 'grid' : 'grid-outline'}
              color={String(color)}
              focused={focused}
              bg={palette.indigoSoft}
            />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconPill: {
    width: 48,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
