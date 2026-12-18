import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useDerse } from '../../context/DerseContext';
import { FONT_FAMILY } from '../../theme/durusTheme';
import { DerseLesson, DownloadProgress } from '../../types/derse';
import { formatBytes, formatDuration } from '../../utils/catalogMerge';
import { MixedText } from './MixedText';

interface LessonRowProps {
  index: number;
  lesson: DerseLesson;
  isDownloaded: boolean;
  downloadProgress?: DownloadProgress;
  onPress: () => void;
  onDownloadPress?: () => void;
  onPausePress?: () => void;
  onResumePress?: () => void;
  onDeleteDownloadPress?: () => void;
}

export const LessonRow = React.memo(function LessonRow({
  index,
  lesson,
  isDownloaded,
  downloadProgress,
  onPress,
}: LessonRowProps) {
  const { palette, userData, toggleFavorite, toggleCompleted } = useDerse();
  const state = userData.lessonStates[lesson.id];
  const isCompleted = Boolean(state?.completed);
  const isFavorite = Boolean(state?.favorite);
  const lastPos = state?.lastPositionSec ?? 0;
  const progressRatio =
    lesson.durationSec && lesson.durationSec > 0
      ? Math.min(1, lastPos / lesson.durationSec)
      : 0;

  const numLabel = String(index + 1).padStart(2, '0');
  const durationText = lesson.durationSec ? formatDuration(lesson.durationSec) : '--:--';

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: palette.surface,
          borderColor: palette.border,
          opacity: pressed ? 0.9 : 1,
        },
      ]}
      accessibilityRole="button"
    >
      {/* Square Number Badge */}
      <View
        style={[
          styles.numBadge,
          { backgroundColor: isCompleted ? palette.success : palette.primarySoft },
        ]}
      >
        {isCompleted ? (
          <Ionicons name="checkmark" size={20} color="#FFFFFF" />
        ) : (
          <Text style={[styles.numText, { color: palette.primary }]}>{numLabel}</Text>
        )}
      </View>

      {/* Title, Duration & Progress */}
      <View style={styles.content}>
        <MixedText weight="bold" style={[styles.title, { color: palette.text }]} numberOfLines={2}>
          {lesson.title}
        </MixedText>

        <View style={styles.metaRow}>
          <View style={[styles.metaPill, { backgroundColor: palette.surfaceElevated }]}>
            <Ionicons name="time-outline" size={12} color={palette.primary} />
            <Text style={[styles.meta, { color: palette.textMuted }]}>{durationText}</Text>
          </View>
          {lesson.sizeBytes ? (
            <View style={[styles.metaPill, { backgroundColor: palette.surfaceElevated }]}>
              <Ionicons name="disc-outline" size={12} color={palette.primary} />
              <Text style={[styles.meta, { color: palette.textMuted }]}>
                {formatBytes(lesson.sizeBytes)}
              </Text>
            </View>
          ) : null}
          {isDownloaded ? (
            <Ionicons name="cloud-done" size={14} color={palette.primary} />
          ) : null}
          {downloadProgress?.status === 'downloading' ? (
            <Text style={[styles.meta, { color: palette.primary }]}>
              {Math.round(downloadProgress.progress * 100)}%
            </Text>
          ) : null}
        </View>

        {progressRatio > 0 ? (
          <View style={[styles.progressTrack, { backgroundColor: palette.surfaceElevated }]}>
            <View
              style={[
                styles.progressFill,
                { width: `${Math.round(progressRatio * 100)}%`, backgroundColor: palette.primary },
              ]}
            />
          </View>
        ) : null}
      </View>

      {/* Star, Check, Play Trio */}
      <View style={styles.actions}>
        <Pressable
          onPress={() => toggleFavorite(lesson.id)}
          hitSlop={8}
          style={styles.iconBtn}
          accessibilityRole="button"
        >
          <Ionicons
            name={isFavorite ? 'star' : 'star-outline'}
            size={20}
            color={isFavorite ? palette.accent : palette.textMuted}
          />
        </Pressable>

        <Pressable
          onPress={() => toggleCompleted(lesson.id)}
          hitSlop={8}
          style={styles.iconBtn}
          accessibilityRole="button"
        >
          <Ionicons
            name={isCompleted ? 'checkmark-circle' : 'checkmark-circle-outline'}
            size={20}
            color={isCompleted ? palette.success : palette.textMuted}
          />
        </Pressable>

        <Pressable
          onPress={onPress}
          style={[styles.playCircle, { backgroundColor: palette.primarySoft }]}
          accessibilityRole="button"
        >
          <Ionicons name="play" size={16} color={palette.primary} />
        </Pressable>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 10,
    gap: 12,
  },
  numBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 15,
  },
  content: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontSize: 15,
    lineHeight: 21,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  meta: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
  },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 2,
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconBtn: {
    padding: 4,
  },
  playCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
