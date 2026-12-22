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
  const { palette, userData, lang, isDark } = useDerse();
  const state = userData.lessonStates[lesson.id];
  const isCompleted = Boolean(state?.completed);
  const isFavorite = Boolean(state?.favorite);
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

  const activeBg = isDark ? 'rgba(20, 184, 166, 0.14)' : '#EAF2EF';
  const idleCircleBg = isDark ? '#1A2B3D' : '#E7ECE9';
  const greenBrand = isDark ? '#14B8A6' : '#1E6B4F';

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        isActive && {
          backgroundColor: activeBg,
          borderRadius: 18,
          paddingHorizontal: 12,
          borderBottomWidth: 0,
          marginVertical: 4,
        },
        {
          borderBottomColor: palette.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
      accessibilityRole="button"
    >
      {/* Clean Circular Play / Pause / PDF Button */}
      <Pressable
        onPress={onPlayPress ?? onPress}
        hitSlop={6}
        style={[
          styles.playCircle,
          {
            backgroundColor: isActive ? greenBrand : idleCircleBg,
          },
        ]}
      >
        <Ionicons
          name={
            isActive
              ? isPlaying
                ? 'pause'
                : 'play'
              : isPdf
              ? 'document-text'
              : 'play'
          }
          size={20}
          color={isActive ? '#FFFFFF' : isPdf ? palette.accent : palette.text}
        />
      </Pressable>

      {/* Title & Clean Metadata */}
      <View style={styles.content}>
        <View style={styles.titleRow}>
          <MixedText
            weight="bold"
            style={[styles.title, { color: palette.text, flex: 1 }]}
            numberOfLines={2}
          >
            {displayTitle}
          </MixedText>
          {isActive ? (
            <View
              style={[
                styles.statusPill,
                { backgroundColor: isDark ? 'rgba(20, 184, 166, 0.25)' : '#D7E7E0' },
              ]}
            >
              <Text style={[styles.statusPillText, { color: greenBrand }]}>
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
          {isCompleted ? (
            <Ionicons name="checkmark-circle" size={14} color={greenBrand} />
          ) : null}
          {isFavorite ? <Ionicons name="star" size={13} color={palette.gold} /> : null}
          {isDownloading && downloadProgress ? (
            <Text style={[styles.meta, { color: greenBrand }]}>
              • {Math.round(downloadProgress.progress * 100)}%
            </Text>
          ) : null}
        </View>

        {progressRatio > 0 ? (
          <View style={[styles.progressTrack, { backgroundColor: palette.surfaceElevated }]}>
            <View
              style={[
                styles.progressFill,
                { width: `${Math.round(progressRatio * 100)}%`, backgroundColor: greenBrand },
              ]}
            />
          </View>
        ) : null}
      </View>

      {/* Right Download / Pause / Delete Icon */}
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
              ? 'trash'
              : 'download-outline'
          }
          size={21}
          color={isDownloaded ? '#EF4444' : isDownloading ? greenBrand : palette.text}
        />
      </Pressable>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 14,
  },
  playCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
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
    paddingHorizontal: 10,
    paddingVertical: 3.5,
    borderRadius: 12,
  },
  statusPillText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 10.5,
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
