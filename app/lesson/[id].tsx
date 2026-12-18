import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Image,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MixedText } from '@/src/components/derse/MixedText';
import { ErrorView, LoadingView } from '@/src/components/derse/StateViews';
import { TopHeaderBar } from '@/src/components/derse/TopHeaderBar';
import { useDerse } from '@/src/context/DerseContext';
import { useDownloads } from '@/src/hooks/useDownloads';
import {
  PLAYBACK_SPEEDS,
  SLEEP_TIMER_OPTIONS,
  useLessonPlayer,
} from '@/src/hooks/useLessonPlayer';
import { CARD_ELEVATION, FONT_FAMILY } from '@/src/theme/durusTheme';
import { formatBytes, formatDuration } from '@/src/utils/catalogMerge';

export default function LessonPlayerScreen() {
  const { id, autoplay } = useLocalSearchParams<{ id: string; autoplay?: string }>();
  const {
    catalog,
    userData,
    isLoading,
    lang,
    isDark,
    palette,
    t,
    findLesson,
    toggleBookmark,
    toggleFavorite,
    toggleCompleted,
    saveNote,
    attachImportedAudio,
  } = useDerse();

  const found = useMemo(() => (id ? findLesson(id) : null), [findLesson, id]);
  const lesson = found?.lesson ?? null;
  const seriesId = found?.seriesId ?? 'other';

  const seriesObj = useMemo(
    () => catalog.series.find((s) => s.id === seriesId) ?? null,
    [catalog.series, seriesId]
  );

  const audioLessons = useMemo(
    () => (seriesObj?.lessons ?? []).filter((l) => l.mediaType !== 'document'),
    [seriesObj]
  );
  const pdfLesson = useMemo(
    () => (seriesObj?.lessons ?? []).find((l) => l.mediaType === 'document') ?? null,
    [seriesObj]
  );

  const currentIdx = useMemo(
    () => audioLessons.findIndex((l) => l.id === lesson?.id),
    [audioLessons, lesson?.id]
  );
  const prevLesson = currentIdx > 0 ? audioLessons[currentIdx - 1] : null;
  const nextLesson =
    currentIdx >= 0 && currentIdx < audioLessons.length - 1
      ? audioLessons[currentIdx + 1]
      : null;

  const { downloads, progressMap, downloadLesson, deleteDownload } = useDownloads();

  const userState = lesson ? userData.lessonStates[lesson.id] : undefined;
  const imported = lesson ? userData.importedAudio[lesson.id] : undefined;
  const downloaded = lesson ? downloads[lesson.id] : undefined;

  const [noteDraft, setNoteDraft] = useState<string | null>(null);
  const displayedNote = noteDraft ?? (userState?.note ?? '');
  const [noteSavedMsg, setNoteSavedMsg] = useState(false);
  const [scrubRatio, setScrubRatio] = useState<number | null>(null);
  const [seekWidth, setSeekWidth] = useState(280);
  const [autoPlayNext, setAutoPlayNext] = useState(true);

  const {
    playableUri,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    speed,
    sleepMinutes,
    sleepRemainingSec,
    togglePlayPause,
    seekTo,
    skipBy,
    setPlaybackSpeed,
    setSleepMinutes,
  } = useLessonPlayer(
    lesson,
    () => {
      if (autoPlayNext && nextLesson) {
        router.replace({
          pathname: '/lesson/[id]',
          params: { id: nextLesson.id, autoplay: '1' },
        });
      }
    },
    autoplay === '1'
  );

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (router.canGoBack()) {
        router.back();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, []);

  if (isLoading) {
    return <LoadingView message={t('loading')} palette={palette} />;
  }

  if (!lesson) {
    return (
      <ErrorView
        message={t('errorGeneric')}
        retryLabel={t('back')}
        onRetry={() => router.back()}
        palette={palette}
      />
    );
  }

  const isAm = lang === 'am';
  const isAr = lang === 'ar';

  const handleImportAudio = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['audio/*', 'video/*'],
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    await attachImportedAudio(lesson.id, {
      uri: asset.uri,
      name: asset.name,
      mimeType: asset.mimeType,
      sizeBytes: asset.size,
      importedAt: new Date().toISOString(),
    });
  };

  const handleSaveNote = async () => {
    await saveNote(lesson.id, displayedNote);
    setNoteDraft(null);
    setNoteSavedMsg(true);
    setTimeout(() => setNoteSavedMsg(false), 2000);
  };

  const handleReadKitab = () => {
    if (pdfLesson) {
      const localUri = downloads[pdfLesson.id]?.localUri;
      router.push({
        pathname: '/pdf-viewer',
        params: {
          url: localUri || pdfLesson.audioUrl || '',
          title: pdfLesson.title,
        },
      });
    } else {
      router.push({ pathname: '/(tabs)/library', params: { segment: 'pdf' } });
    }
  };

  const handleCycleSpeed = () => {
    const idx = PLAYBACK_SPEEDS.indexOf(speed as (typeof PLAYBACK_SPEEDS)[number]);
    const next = PLAYBACK_SPEEDS[(idx + 1) % PLAYBACK_SPEEDS.length];
    setPlaybackSpeed(next);
  };

  const handleCycleSleep = () => {
    const idx = SLEEP_TIMER_OPTIONS.indexOf(sleepMinutes as (typeof SLEEP_TIMER_OPTIONS)[number]);
    const next = SLEEP_TIMER_OPTIONS[(idx + 1) % SLEEP_TIMER_OPTIONS.length];
    setSleepMinutes(next);
  };

  const isAmr = Boolean(lesson.audioUrl && /\.amr$/i.test(lesson.audioUrl));
  const estimatedDuration =
    lesson.sizeBytes && lesson.sizeBytes > 0
      ? Math.round(lesson.sizeBytes / (isAmr ? 1600 : 8000))
      : 0;
  const knownDuration = duration > 0 ? duration : lesson.durationSec ?? 0;
  const effectiveDuration = knownDuration > 0 ? knownDuration : estimatedDuration;
  const isEstimatedDuration = knownDuration <= 0 && estimatedDuration > 0;
  const progressRatio =
    effectiveDuration > 0 ? Math.min(1, Math.max(0, currentTime / effectiveDuration)) : 0;
  const displayedRatio = scrubRatio ?? progressRatio;
  const displayedTime =
    scrubRatio !== null && effectiveDuration > 0 ? scrubRatio * effectiveDuration : currentTime;

  const computeRatioFromLocationX = (locationX: number) => {
    if (seekWidth <= 0) return 0;
    return Math.max(0, Math.min(1, locationX / seekWidth));
  };

  const sizeLabel = lesson.sizeBytes ? formatBytes(lesson.sizeBytes) : '';
  const statusBadge = downloaded
    ? isAm
      ? '100% ያለ ኢንተርኔት'
      : isAr
      ? 'محفوظ بدون إنترنت'
      : 'Offline ✓'
    : imported
    ? t('importedAudioBadge')
    : isAm
    ? 'በመስመር ላይ (Online)'
    : isAr
    ? 'عبر الإنترنت'
    : 'Online';

  const trackLabel =
    currentIdx >= 0 && audioLessons.length > 0
      ? `${currentIdx + 1} of ${audioLessons.length}`
      : `#${lesson.postId}`;

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <TopHeaderBar showBack />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        scrollEnabled={scrubRatio === null}
      >
        {/* Centered Artwork & Counter Pill */}
        <View style={styles.artworkWrap}>
          <View style={[styles.artworkFrame, CARD_ELEVATION]}>
            <Image
              source={require('../../assets/images/sheikh-logo.jpg')}
              style={styles.artworkImg}
              resizeMode="cover"
            />
            <View style={styles.trackPill}>
              <Text style={styles.trackPillText}>{trackLabel}</Text>
            </View>
          </View>

          {/* Stylized Equalizer Bars */}
          <View style={styles.eqRow}>
            {[
              { h: isPlaying ? 18 : 10, c: '#10B981' },
              { h: isPlaying ? 12 : 7, c: '#F59E0B' },
              { h: isPlaying ? 22 : 12, c: '#3B82F6' },
              { h: isPlaying ? 14 : 8, c: '#EC4899' },
              { h: isPlaying ? 19 : 11, c: '#8B5CF6' },
            ].map((bar, i) => (
              <View
                key={i}
                style={[styles.eqBar, { height: bar.h, backgroundColor: bar.c }]}
              />
            ))}
          </View>

          <MixedText weight="bold" style={[styles.title, { color: palette.text }]}>
            {lesson.title}
          </MixedText>
          <Text style={[styles.sheikhText, { color: palette.primary }]} numberOfLines={1}>
            {t('sheikhName')}
          </Text>

          <View style={styles.metaLine}>
            <Ionicons
              name={downloaded ? 'shield-checkmark' : 'cloud-outline'}
              size={14}
              color={downloaded ? '#10B981' : palette.primary}
            />
            <Text style={[styles.metaLineText, { color: palette.textMuted }]}>
              {sizeLabel ? `${sizeLabel} • ` : ''}
              {statusBadge}
            </Text>
          </View>
        </View>

        {/* Dual Action Row: Read Kitab + Mark Completed */}
        <View style={styles.dualActionRow}>
          <Pressable
            onPress={handleReadKitab}
            style={[styles.kitabActionBtn, CARD_ELEVATION, { backgroundColor: palette.primary }]}
          >
            <Ionicons name="book" size={16} color="#FFFFFF" />
            <Text style={styles.kitabActionText} numberOfLines={1}>
              {isAm
                ? 'ኪታቡን እያዳመጡ ያንብቡ'
                : isAr
                ? 'اقرأ الكتاب أثناء الاستماع'
                : 'Read Kitab While Listening'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => toggleCompleted(lesson.id)}
            style={[
              styles.completeActionBtn,
              CARD_ELEVATION,
              {
                backgroundColor: userState?.completed
                  ? isDark
                    ? 'rgba(34, 197, 94, 0.16)'
                    : '#ECFDF5'
                  : palette.surface,
                borderColor: userState?.completed ? palette.success : palette.border,
              },
            ]}
          >
            <Ionicons
              name={userState?.completed ? 'checkmark-circle' : 'checkmark-circle-outline'}
              size={17}
              color={userState?.completed ? palette.success : palette.textMuted}
            />
            <Text
              style={[
                styles.completeActionText,
                { color: userState?.completed ? palette.success : palette.text },
              ]}
              numberOfLines={1}
            >
              {userState?.completed
                ? t('completed')
                : isAm
                ? 'ደርሱን አጠናቅቄያለሁ'
                : isAr
                ? 'أتممت الدرس'
                : 'Mark Complete'}
            </Text>
          </Pressable>
        </View>

        {/* Audio Player Controls */}
        {playableUri ? (
          <View style={styles.playerSection}>
            {/* Interactive Seek Bar (Tap & Smooth Drag) */}
            <View
              pointerEvents="box-only"
              style={styles.seekTouchArea}
              onLayout={(e) => setSeekWidth(Math.max(1, e.nativeEvent.layout.width))}
              onStartShouldSetResponder={() => true}
              onMoveShouldSetResponder={() => true}
              onResponderTerminationRequest={() => false}
              onResponderGrant={(e) => {
                const ratio = computeRatioFromLocationX(e.nativeEvent.locationX);
                setScrubRatio(ratio);
              }}
              onResponderMove={(e) => {
                const ratio = computeRatioFromLocationX(e.nativeEvent.locationX);
                setScrubRatio(ratio);
              }}
              onResponderRelease={(e) => {
                const ratio = computeRatioFromLocationX(e.nativeEvent.locationX);
                setScrubRatio(null);
                if (effectiveDuration > 0) {
                  seekTo(ratio * effectiveDuration);
                }
              }}
              onResponderTerminate={() => {
                setScrubRatio(null);
              }}
            >
              <View style={[styles.seekTrack, { backgroundColor: palette.surfaceElevated }]}>
                <View
                  style={[
                    styles.seekFill,
                    {
                      width: `${Math.round(displayedRatio * 100)}%`,
                      backgroundColor: palette.primary,
                    },
                  ]}
                />
              </View>
              <View
                pointerEvents="none"
                style={[
                  styles.seekThumb,
                  { left: `${Math.min(95, Math.max(0, Math.round(displayedRatio * 100)))}%` },
                ]}
              />
            </View>

            <View style={styles.timeRow}>
              <Text style={[styles.timeText, { color: palette.textMuted }]}>
                {formatDuration(displayedTime)}
              </Text>
              <Text style={[styles.timeText, { color: palette.textMuted }]}>
                {effectiveDuration > 0
                  ? `${isEstimatedDuration ? '~' : ''}${formatDuration(effectiveDuration)}`
                  : '--:--'}
              </Text>
            </View>

            {/* 7-Button Transport Bar */}
            <View style={styles.transportRow}>
              <Pressable
                onPress={() => toggleFavorite(lesson.id)}
                style={styles.sideIconBtn}
              >
                <Ionicons
                  name={userState?.favorite ? 'heart' : 'heart-outline'}
                  size={22}
                  color={userState?.favorite ? '#EF4444' : palette.textMuted}
                />
              </Pressable>

              <Pressable
                disabled={!prevLesson}
                onPress={() =>
                  prevLesson &&
                  router.replace({
                    pathname: '/lesson/[id]',
                    params: { id: prevLesson.id, autoplay: isPlaying ? '1' : '0' },
                  })
                }
                style={[styles.sideIconBtn, !prevLesson && { opacity: 0.3 }]}
              >
                <Ionicons name="play-skip-back" size={22} color={palette.text} />
              </Pressable>

              <Pressable
                onPress={() => skipBy(-15)}
                style={[styles.skipPillBtn, CARD_ELEVATION, { backgroundColor: palette.surface, borderColor: palette.border }]}
              >
                <Ionicons name="play-back" size={18} color={palette.text} />
                <Text style={[styles.skipLabel, { color: palette.textMuted }]}>-15s</Text>
              </Pressable>

              <Pressable
                onPress={togglePlayPause}
                style={[styles.playBtn, CARD_ELEVATION, { backgroundColor: palette.primary }]}
              >
                {isBuffering ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Ionicons name={isPlaying ? 'pause' : 'play'} size={30} color="#FFFFFF" />
                )}
              </Pressable>

              <Pressable
                onPress={() => skipBy(15)}
                style={[styles.skipPillBtn, CARD_ELEVATION, { backgroundColor: palette.surface, borderColor: palette.border }]}
              >
                <Ionicons name="play-forward" size={18} color={palette.text} />
                <Text style={[styles.skipLabel, { color: palette.textMuted }]}>+15s</Text>
              </Pressable>

              <Pressable
                disabled={!nextLesson}
                onPress={() =>
                  nextLesson &&
                  router.replace({
                    pathname: '/lesson/[id]',
                    params: { id: nextLesson.id, autoplay: isPlaying ? '1' : '0' },
                  })
                }
                style={[styles.sideIconBtn, !nextLesson && { opacity: 0.3 }]}
              >
                <Ionicons name="play-skip-forward" size={22} color={palette.text} />
              </Pressable>

              <Pressable
                onPress={() =>
                  Share.share({
                    message: `${lesson.title}\n${lesson.audioUrl ?? ''}`,
                  })
                }
                style={styles.sideIconBtn}
              >
                <Ionicons name="share-outline" size={21} color={palette.textMuted} />
              </Pressable>
            </View>

            {/* Compact Speed & Sleep Timer Pills */}
            <View style={styles.dualPillRow}>
              <Pressable
                onPress={handleCycleSpeed}
                style={[
                  styles.settingPill,
                  CARD_ELEVATION,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <Ionicons name="speedometer-outline" size={18} color={palette.primary} />
                <Text style={[styles.settingPillText, { color: palette.text }]}>
                  {t('speed')}: {speed}x
                </Text>
              </Pressable>

              <Pressable
                onPress={handleCycleSleep}
                style={[
                  styles.settingPill,
                  CARD_ELEVATION,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <Ionicons name="moon-outline" size={18} color={palette.primary} />
                <Text style={[styles.settingPillText, { color: palette.text }]} numberOfLines={1}>
                  {t('sleepTimer')}:{' '}
                  {sleepMinutes === 0
                    ? t('sleepOff')
                    : sleepRemainingSec > 0
                    ? formatDuration(sleepRemainingSec)
                    : `${sleepMinutes}m`}
                </Text>
              </Pressable>
            </View>

            {/* Auto-Play Next Row */}
            <View
              style={[
                styles.autoPlayRow,
                CARD_ELEVATION,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <Text style={[styles.autoPlayLabel, { color: palette.text }]}>
                {isAm
                  ? 'ቀጣዩን በራሱ-ሰር አጫውት'
                  : isAr
                  ? 'تشغيل الدرس التالي تلقائياً'
                  : 'Auto-play next lesson'}
              </Text>
              <Switch
                value={autoPlayNext}
                onValueChange={setAutoPlayNext}
                trackColor={{ false: palette.border, true: palette.primary }}
                thumbColor="#FFFFFF"
              />
            </View>

            {/* Bookmark & Offline Download Row */}
            <View style={styles.dualPillRow}>
              <Pressable
                onPress={() => toggleBookmark(lesson.id)}
                style={[
                  styles.settingPill,
                  CARD_ELEVATION,
                  {
                    backgroundColor: userState?.bookmarked ? palette.primarySoft : palette.surface,
                    borderColor: userState?.bookmarked ? palette.primary : palette.border,
                  },
                ]}
              >
                <Ionicons
                  name={userState?.bookmarked ? 'bookmark' : 'bookmark-outline'}
                  size={17}
                  color={userState?.bookmarked ? palette.primary : palette.textMuted}
                />
                <Text style={[styles.settingPillText, { color: palette.text }]}>
                  {t('bookmark')}
                </Text>
              </Pressable>

              {lesson.audioUrl ? (
                downloaded ? (
                  <Pressable
                    onPress={() => deleteDownload(lesson.id)}
                    style={[
                      styles.settingPill,
                      CARD_ELEVATION,
                      { backgroundColor: palette.surface, borderColor: palette.danger },
                    ]}
                  >
                    <Ionicons name="trash-outline" size={17} color={palette.danger} />
                    <Text style={[styles.settingPillText, { color: palette.danger }]}>
                      {t('deleteDownload')}
                    </Text>
                  </Pressable>
                ) : (
                  <Pressable
                    onPress={() => downloadLesson(seriesId, lesson)}
                    style={[
                      styles.settingPill,
                      CARD_ELEVATION,
                      { backgroundColor: palette.surface, borderColor: palette.primary },
                    ]}
                  >
                    <Ionicons name="cloud-download-outline" size={17} color={palette.primary} />
                    <Text style={[styles.settingPillText, { color: palette.primary }]}>
                      {progressMap[lesson.id]?.status === 'downloading'
                        ? `${Math.round(progressMap[lesson.id].progress * 100)}%`
                        : isAm
                        ? 'አውርድ'
                        : isAr
                        ? 'تحميل'
                        : 'Download'}
                    </Text>
                  </Pressable>
                )
              ) : null}
            </View>

            {imported ? (
              <Pressable
                onPress={() => attachImportedAudio(lesson.id, null)}
                style={[styles.outlineBtn, { borderColor: palette.danger }]}
              >
                <Ionicons name="close-circle-outline" size={18} color={palette.danger} />
                <Text style={[styles.outlineBtnText, { color: palette.danger }]}>
                  {t('removeImportedAudio')} ({imported.name})
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <View style={[styles.card, CARD_ELEVATION, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            {lesson.textNotes ? (
              <MixedText style={[styles.notesBody, { color: palette.text }]}>
                {lesson.textNotes}
              </MixedText>
            ) : null}

            <Pressable
              onPress={handleImportAudio}
              style={[styles.outlineBtn, { borderColor: palette.accent }]}
            >
              <Ionicons name="musical-notes-outline" size={18} color={palette.accent} />
              <Text style={[styles.outlineBtnText, { color: palette.accent }]}>
                {t('importAudio')}
              </Text>
            </Pressable>
          </View>
        )}

        {/* Personal Notes */}
        <View
          style={[
            styles.card,
            CARD_ELEVATION,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <Text style={[styles.subLabel, { color: palette.text }]}>{t('notesTitle')}</Text>
          <TextInput
            value={displayedNote}
            onChangeText={setNoteDraft}
            placeholder={t('notesPlaceholder')}
            placeholderTextColor={palette.textMuted}
            multiline
            style={[
              styles.noteInput,
              {
                color: palette.text,
                backgroundColor: palette.surfaceElevated,
                borderColor: palette.border,
              },
            ]}
          />
          <Pressable
            onPress={handleSaveNote}
            style={[styles.saveNoteBtn, { backgroundColor: palette.primary }]}
          >
            <Text style={styles.saveNoteText}>
              {noteSavedMsg ? t('noteSaved') : t('saveNote')}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 40, gap: 14 },
  artworkWrap: {
    alignItems: 'center',
    paddingTop: 4,
    gap: 8,
  },
  artworkFrame: {
    width: 172,
    height: 172,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#D4AF37',
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#0A4942',
  },
  artworkImg: {
    width: '100%',
    height: '100%',
  },
  trackPill: {
    position: 'absolute',
    top: 10,
    alignSelf: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  trackPillText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 11,
    color: '#FFFFFF',
  },
  eqRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
    height: 24,
    marginTop: 4,
  },
  eqBar: {
    width: 4,
    borderRadius: 2,
  },
  title: {
    fontSize: 18,
    lineHeight: 26,
    textAlign: 'center',
    paddingHorizontal: 10,
  },
  sheikhText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 13,
    textAlign: 'center',
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaLineText: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12,
  },
  dualActionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  kitabActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 14,
  },
  kitabActionText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 12,
    color: '#FFFFFF',
    flexShrink: 1,
  },
  completeActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  completeActionText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 12,
    flexShrink: 1,
  },
  playerSection: {
    gap: 12,
  },
  seekTouchArea: {
    height: 32,
    justifyContent: 'center',
    position: 'relative',
    marginTop: 4,
  },
  seekTrack: {
    height: 7,
    borderRadius: 4,
    overflow: 'hidden',
  },
  seekFill: {
    height: 7,
    borderRadius: 4,
  },
  seekThumb: {
    position: 'absolute',
    top: 6,
    width: 20,
    height: 20,
    borderRadius: 10,
    marginLeft: -10,
    backgroundColor: '#F59E0B',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    elevation: 3,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: -4,
  },
  timeText: { fontFamily: FONT_FAMILY.medium, fontSize: 12 },
  transportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  sideIconBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipPillBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
    gap: 1,
  },
  skipLabel: { fontFamily: FONT_FAMILY.bold, fontSize: 10 },
  playBtn: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dualPillRow: {
    flexDirection: 'row',
    gap: 10,
  },
  settingPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  settingPillText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 12,
    flexShrink: 1,
  },
  autoPlayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
  },
  autoPlayLabel: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 13,
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  subLabel: { fontFamily: FONT_FAMILY.bold, fontSize: 13 },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  outlineBtnText: { fontFamily: FONT_FAMILY.bold, fontSize: 13 },
  notesBody: { fontSize: 14, lineHeight: 22 },
  noteInput: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    minHeight: 84,
    textAlignVertical: 'top',
    fontFamily: FONT_FAMILY.regular,
    fontSize: 14,
  },
  saveNoteBtn: {
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  saveNoteText: { fontFamily: FONT_FAMILY.bold, fontSize: 14, color: '#FFFFFF' },
});
