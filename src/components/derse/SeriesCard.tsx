import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useDerse } from '../../context/DerseContext';
import { CARD_ELEVATION, FONT_FAMILY } from '../../theme/durusTheme';
import { DerseSeries } from '../../types/derse';
import { MixedText } from './MixedText';

interface SeriesCardProps {
  series: DerseSeries;
  onPress: () => void;
}

export const SeriesCard = React.memo(function SeriesCard({ series, onPress }: SeriesCardProps) {
  const { palette, userData, t } = useDerse();

  const total = series.lessons.length;
  const completedCount = series.lessons.filter(
    (l) => userData.lessonStates[l.id]?.completed
  ).length;
  const pct = total > 0 ? Math.round((completedCount / total) * 100) : 0;

  const countLabel =
    total === 1 ? `1 ${t('lessonCountOne')}` : `${total} ${t('lessonsCount')}`;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        CARD_ELEVATION,
        {
          backgroundColor: palette.surface,
          borderColor: palette.border,
          opacity: pressed ? 0.9 : 1,
        },
      ]}
      accessibilityRole="button"
    >
      {/* Book Spine Accent */}
      <View style={[styles.bookBadge, { backgroundColor: '#08332C' }]}>
        <View style={styles.bookGoldRing}>
          <Ionicons name="book" size={18} color="#FDE68A" />
        </View>
      </View>

      <View style={styles.body}>
        <MixedText weight="bold" style={[styles.title, { color: palette.text }]} numberOfLines={2}>
          {series.title}
        </MixedText>

        <View style={styles.metaRow}>
          <View style={[styles.countPill, { backgroundColor: palette.primarySoft }]}>
            <Text style={[styles.meta, { color: palette.primary }]}>{countLabel}</Text>
          </View>
          {completedCount > 0 ? (
            <Text style={[styles.badge, { color: palette.success }]}>
              {completedCount}/{total} ({pct}%)
            </Text>
          ) : null}
        </View>

        {completedCount > 0 ? (
          <View style={[styles.progressTrack, { backgroundColor: palette.surfaceElevated }]}>
            <View
              style={[
                styles.progressFill,
                { width: `${pct}%`, backgroundColor: palette.primary },
              ]}
            />
          </View>
        ) : null}
      </View>

      <View style={[styles.chevronBox, { backgroundColor: palette.surfaceElevated }]}>
        <Ionicons name="chevron-forward" size={16} color={palette.primary} />
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 12,
    gap: 12,
  },
  bookBadge: {
    width: 50,
    height: 58,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#D4AF37',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookGoldRing: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    gap: 6,
  },
  title: {
    fontSize: 15,
    lineHeight: 22,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  countPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  meta: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 12,
  },
  badge: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12,
  },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
  chevronBox: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
