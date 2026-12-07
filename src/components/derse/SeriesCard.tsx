import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useDerse } from '../../context/DerseContext';
import { FONT_FAMILY } from '../../theme/durusTheme';
import { DerseSeries } from '../../types/derse';
import { MixedText } from './MixedText';

interface SeriesCardProps {
  series: DerseSeries;
  onPress: () => void;
}

export const SeriesCard = React.memo(function SeriesCard({ series, onPress }: SeriesCardProps) {
  const { palette, userData, t } = useDerse();

  const completedCount = series.lessons.filter(
    (l) => userData.lessonStates[l.id]?.completed
  ).length;

  const countLabel =
    series.lessons.length === 1
      ? `1 ${t('lessonCountOne')}`
      : `${series.lessons.length} ${t('lessonsCount')}`;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: palette.surface,
          borderColor: palette.border,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
      accessibilityRole="button"
    >
      <View style={[styles.iconWrap, { backgroundColor: palette.primarySoft }]}>
        <Ionicons name="library-outline" size={24} color={palette.primary} />
      </View>
      <View style={styles.body}>
        <MixedText weight="bold" style={[styles.title, { color: palette.text }]} numberOfLines={2}>
          {series.title}
        </MixedText>
        <View style={styles.metaRow}>
          <Text style={[styles.meta, { color: palette.textMuted }]}>{countLabel}</Text>
          {completedCount > 0 ? (
            <Text style={[styles.badge, { color: palette.success }]}>
              • {completedCount}/{series.lessons.length} {t('completed')}
            </Text>
          ) : null}
        </View>
      </View>
      <Ionicons name="chevron-forward" size={20} color={palette.textMuted} />
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 12,
    gap: 14,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontSize: 17,
    lineHeight: 24,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  meta: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 14,
  },
  badge: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 13,
  },
});
