import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useDerse } from '../../context/DerseContext';
import { getPdfCoverForSeries } from '../../data/derse/pdfCovers';
import { CARD_ELEVATION, FONT_FAMILY, getCategoryAccent } from '../../theme/durusTheme';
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
  const pdfCount = series.lessons.filter((l) => l.mediaType === 'document').length;
  const pct = total > 0 ? Math.round((completedCount / total) * 100) : 0;

  const accent = getCategoryAccent(series.category, palette);
  const pdfCover = getPdfCoverForSeries(series.id);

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
          borderLeftColor: accent.color,
          borderLeftWidth: 4,
          opacity: pressed ? 0.92 : 1,
          transform: [{ scale: pressed ? 0.99 : 1 }],
        },
      ]}
      accessibilityRole="button"
    >
      {/* Real PDF Page-1 Cover or Color-Coded Kitab Cover Spine */}
      {pdfCover ? (
        <View style={styles.realBookFrame}>
          <Image source={pdfCover} style={styles.realBookImg} resizeMode="cover" />
          <View style={styles.pdfCorner}>
            <Text style={styles.pdfCornerText}>PDF</Text>
          </View>
        </View>
      ) : (
        <View style={[styles.bookBadge, { backgroundColor: accent.spine }]}>
          <View style={styles.bookGoldRing}>
            <Ionicons name="book" size={18} color="#FDE68A" />
          </View>
          {pdfCount > 0 ? (
            <View style={styles.pdfCorner}>
              <Text style={styles.pdfCornerText}>PDF</Text>
            </View>
          ) : null}
        </View>
      )}

      <View style={styles.body}>
        <MixedText weight="bold" style={[styles.title, { color: palette.text }]} numberOfLines={2}>
          {series.title}
        </MixedText>

        <View style={styles.metaRow}>
          <View style={[styles.countPill, { backgroundColor: accent.soft }]}>
            <Text style={[styles.meta, { color: accent.color }]}>{countLabel}</Text>
          </View>
          {series.category ? (
            <Text style={[styles.catLabel, { color: palette.textMuted }]} numberOfLines={1}>
              {series.category}
            </Text>
          ) : null}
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
                { width: `${pct}%`, backgroundColor: accent.color },
              ]}
            />
          </View>
        ) : null}
      </View>

      <View style={[styles.chevronBox, { backgroundColor: accent.soft }]}>
        <Ionicons name="chevron-forward" size={16} color={accent.color} />
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 13,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 12,
    gap: 12,
  },
  realBookFrame: {
    width: 52,
    height: 70,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#D4AF37',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'visible',
  },
  realBookImg: {
    width: '100%',
    height: '100%',
    borderRadius: 8.5,
  },
  bookBadge: {
    width: 50,
    height: 60,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#D4AF37',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bookGoldRing: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pdfCorner: {
    position: 'absolute',
    bottom: -5,
    backgroundColor: '#F59E0B',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 5,
  },
  pdfCornerText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 7.5,
    color: '#063B32',
  },
  body: {
    flex: 1,
    gap: 6,
  },
  title: {
    fontSize: 14.5,
    lineHeight: 21,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  countPill: {
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 8,
  },
  meta: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 11.5,
  },
  catLabel: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 11,
    flexShrink: 1,
  },
  badge: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 11,
  },
  progressTrack: {
    height: 4.5,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  chevronBox: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
