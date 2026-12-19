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
  isActive?: boolean;
  isPlaying?: boolean;
  downloadProgress?: DownloadProgress;
  onPress: () => void;
  onPlayPress?: () => void;
  onDownloadPress?: () => void;
  onPausePress?: () => void;
  onResumePress?: () => void;
  onDeleteDownloadPress?: () => void;
}

export const LessonRow = React.memo(function LessonRow({
  index,
  lesson,
  isDownloaded,
  isActive = false,
  isPlaying = false,
  downloadProgress,
  onPress,
  onPlayPress,
  onDownloadPress,
  onPausePress,
  onResumePress,
  onDeleteDownloadPress,
}: LessonRowProps) {
  const { palette, userData, lang } = useDerse();
  const state = userData.lessonStates[lesson.id];
  const isCompleted = Boolean(state?.completed);
  const isPdf = lesson.mediaType === 'document';
  const lastPos = state?.lastPositionSec ?? 0;
  const progressRatio =
    lesson.durationSec && lesson.durationSec > 0
      ? Math.min(1, lastPos / lesson.durationSec)
      : 0;

  const isNumericOnly = /^\d{1,4}$/.test(lesson.title.trim());
  const displayNum = isNumericOnly ? parseInt(lesson.title.trim(), 10) : index + 1;
  const displayTitle = isNumericOnly
    ? lang === 'am'
      ? `ድምፅ ${displayNum}`
      : lang === 'ar'
      ? `الدرس ${displayNum}`
      : `Audio ${displayNum}`
    : lesson.title;

  const durationText =
    lesson.durationSec && lesson.durationSec > 0 ? formatDuration(lesson.durationSec) : null;
  const sizeText = lesson.sizeBytes ? formatBytes(lesson.sizeBytes) : null;
  const isDownloading = downloadProgress?.status === 'downloading';
  const isPaused = downloadProgress?.status === 'paused';

  const handleRightPress = () => {
    if (isDownloading) {
      onPausePress?.();
    } else if (isPaused) {
      onResumePress?.();
    } else if (isDownloaded) {
      onDeleteDownloadPress?.();
    } else {
      onDownloadPress?.();
    }
  };

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        isActive && {
          backgroundColor: palette.surfaceElevated,
          borderRadius: 16,
          paddingHorizontal: 10,
          borderBottomWidth: 0,
          marginVertical: 3,
        },
        {
          borderBottomColor: palette.border,
          opacity: pressed ? 0.75 : 1,
        },
      ]}
      accessibilityRole="button"
    >
      {/* Left Circular Play / PDF / Completed Icon */}
      <Pressable
        onPress={onPlayPress ?? onPress}
        hitSlop={6}
        style={[
          styles.playCircle,
          {
            backgroundColor:
              isActive || isCompleted ? palette.primary : palette.surfaceElevated,
          },
        ]}
      >
        <Ionicons
          name={
            isActive
              ? isPlaying
                ? 'pause'
                : 'play'
              : isCompleted
              ? 'checkmark'
              : isPdf
              ? 'document-text'
              : 'play'
          }
          size={19}
          color={isActive || isCompleted ? '#FFFFFF' : isPdf ? palette.accent : palette.text}
        />
      </Pressable>

      {/* Title & Clean Single-Line Metadata */}
      <View style={styles.content}>
        <View style={styles.titleRow}>
          <MixedText weight="bold" style={[styles.title, { color: palette.text, flex: 1 }]} numberOfLines={2}>
            {displayTitle}
          </MixedText>
          {isActive ? (
            <View style={[styles.statusPill, { backgroundColor: palette.primarySoft }]}>
              <Text style={[styles.statusPillText, { color: palette.primary }]}>
                {isPlaying ? 'Playing' : 'Paused'}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.metaRow}>
          <Ionicons
            name={isPdf ? 'document-outline' : 'headset-outline'}
            size={13}
            color={palette.textMuted}
          />
          {sizeText ? (
            <Text style={[styles.meta, { color: palette.textMuted }]}>{sizeText}</Text>
          ) : null}
          {durationText ? (
            <Text style={[styles.meta, { color: palette.textMuted }]}>
              {sizeText ? `• ${durationText}` : durationText}
            </Text>
          ) : null}
          {isDownloading && downloadProgress ? (
            <Text style={[styles.meta, { color: palette.primary }]}>
              • {Math.round(downloadProgress.progress * 100)}%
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

      {/* Right Download / Offline Icon */}
      <Pressable
        onPress={handleRightPress}
        hitSlop={10}
        style={styles.downloadBtn}
        accessibilityRole="button"
      >
        <Ionicons
          name={
            isDownloading
              ? 'pause-circle-outline'
              : isPaused
              ? 'play-circle-outline'
              : isDownloaded
              ? 'checkmark-circle'
              : 'download-outline'
          }
          size={22}
          color={isDownloaded ? palette.primary : palette.textMuted}
        />
      </Pressable>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    paddingHorizontal: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 14,
  },
  playCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    gap: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  statusPillText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 10,
  },
  title: {
    fontSize: 15,
    lineHeight: 21,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  meta: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12,
  },
  progressTrack: {
    height: 3,
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 4,
  },
  progressFill: {
    height: '100%',
  },
  downloadBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
