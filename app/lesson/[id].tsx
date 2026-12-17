import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  BackHandler,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { TopHeaderBar } from '@/src/components/derse/TopHeaderBar';
import { MixedText } from '@/src/components/derse/MixedText';
import { ErrorView, LoadingView } from '@/src/components/derse/StateViews';
import { useDerse } from '@/src/context/DerseContext';
import { useDownloads } from '@/src/hooks/useDownloads';
import {
  PLAYBACK_SPEEDS,
  SLEEP_TIMER_OPTIONS,
  useLessonPlayer,
} from '@/src/hooks/useLessonPlayer';
import { FONT_FAMILY } from '@/src/theme/durusTheme';
import { formatDuration } from '@/src/utils/catalogMerge';

export default function LessonPlayerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const {
    userData,
    isLoading,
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

  const { catalog } = useDerse();
  const seriesLessons = useMemo(
    () => catalog.series.find((s) => s.id === seriesId)?.lessons ?? [],
    [catalog.series, seriesId]
  );
  const currentIdx = useMemo(
    () => seriesLessons.findIndex((l) => l.id === lesson?.id),
    [seriesLessons, lesson?.id]
  );
  const prevLesson = currentIdx > 0 ? seriesLessons[currentIdx - 1] : null;
  const nextLesson =
    currentIdx >= 0 && currentIdx < seriesLessons.length - 1
      ? seriesLessons[currentIdx + 1]
      : null;

  const {
    playableUri,
    isPlaying,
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
  } = useLessonPlayer(lesson);

  const { downloads, progressMap, downloadLesson, deleteDownload } = useDownloads();

  const userState = lesson ? userData.lessonStates[lesson.id] : undefined;
  const imported = lesson ? userData.importedAudio[lesson.id] : undefined;
  const downloaded = lesson ? downloads[lesson.id] : undefined;

  const [noteDraft, setNoteDraft] = useState(userState?.note ?? '');
  const [noteSavedMsg, setNoteSavedMsg] = useState(false);
  const [showEmbed, setShowEmbed] = useState(false);
  const [seekBarWidth, setSeekBarWidth] = useState(280);

  useEffect(() => {
    setNoteDraft(userState?.note ?? '');
  }, [userState?.note]);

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

  const handleOpenInTelegram = async () => {
    const tgDeep = `tg://resolve?domain=Abuzarehassenlmam&post=${lesson.postId}`;
    const canOpen = await Linking.canOpenURL(tgDeep);
    await Linking.openURL(canOpen ? tgDeep : lesson.telegramUrl);
  };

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
    await saveNote(lesson.id, noteDraft);
    setNoteSavedMsg(true);
    setTimeout(() => setNoteSavedMsg(false), 2000);
  };

  const progressRatio = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <TopHeaderBar showBack />
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
      >

      {/* Header Artwork Card & Quick Actions */}
      <View style={[styles.card, styles.artworkCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Image
          source={require('../../assets/images/sheikh-logo.jpg')}
          style={styles.artworkImg}
          resizeMode="cover"
        />
        <View style={[styles.seriesPill, { backgroundColor: palette.primarySoft }]}>
          <Text style={[styles.seriesPillText, { color: palette.primary }]} numberOfLines={1}>
            {found?.seriesTitle ?? t('tabDerse')}
          </Text>
        </View>
        <MixedText weight="bold" style={[styles.title, styles.titleCenter, { color: palette.text }]}>
          {lesson.title}
        </MixedText>
        <Text style={[styles.dateText, { color: palette.textMuted }]}>
          {lesson.date ? lesson.date.slice(0, 10) : `#${lesson.postId}`} •{' '}
          {downloaded ? t('downloaded') : imported ? t('importedAudioBadge') : 'Streaming'}
        </Text>

        <View style={styles.quickRow}>
          <Pressable
            onPress={() => toggleBookmark(lesson.id)}
            style={[
              styles.quickBtn,
              {
                backgroundColor: userState?.bookmarked
                  ? palette.primarySoft
                  : palette.surfaceElevated,
              },
            ]}
          >
            <Ionicons
              name={userState?.bookmarked ? 'bookmark' : 'bookmark-outline'}
              size={18}
              color={userState?.bookmarked ? palette.primary : palette.textMuted}
            />
            <Text style={[styles.quickBtnText, { color: palette.text }]}>{t('bookmark')}</Text>
          </Pressable>

          <Pressable
            onPress={() => toggleFavorite(lesson.id)}
            style={[
              styles.quickBtn,
              {
                backgroundColor: userState?.favorite
                  ? palette.primarySoft
                  : palette.surfaceElevated,
              },
            ]}
          >
            <Ionicons
              name={userState?.favorite ? 'star' : 'star-outline'}
              size={18}
              color={userState?.favorite ? palette.accent : palette.textMuted}
            />
            <Text style={[styles.quickBtnText, { color: palette.text }]}>{t('favorite')}</Text>
          </Pressable>

          <Pressable
            onPress={() => toggleCompleted(lesson.id)}
            style={[
              styles.quickBtn,
              {
                backgroundColor: userState?.completed
                  ? palette.primarySoft
                  : palette.surfaceElevated,
              },
            ]}
          >
            <Ionicons
              name={userState?.completed ? 'checkmark-circle' : 'checkmark-circle-outline'}
              size={18}
              color={userState?.completed ? palette.success : palette.textMuted}
            />
            <Text style={[styles.quickBtnText, { color: palette.text }]}>{t('completed')}</Text>
          </Pressable>
        </View>
      </View>

      {/* Audio Player OR Telegram / Embed Fallback */}
      {playableUri ? (
        <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          {/* Seek Bar */}
          <Pressable
            style={[styles.seekTrack, { backgroundColor: palette.surfaceElevated }]}
            onLayout={(e) => setSeekBarWidth(Math.max(1, e.nativeEvent.layout.width))}
            onPress={(e) => {
              if (duration <= 0) return;
              const x = e.nativeEvent.locationX;
              const ratio = Math.max(0, Math.min(1, x / seekBarWidth));
              seekTo(ratio * duration);
            }}
          >
            <View
              style={[
                styles.seekFill,
                { width: `${Math.round(progressRatio * 100)}%`, backgroundColor: palette.primary },
              ]}
            />
            <View
              style={[
                styles.seekThumb,
                {
                  left: `${Math.min(96, Math.max(0, Math.round(progressRatio * 100)))}%`,
                  backgroundColor: palette.primary,
                },
              ]}
            />
          </Pressable>

          <View style={styles.timeRow}>
            <Text style={[styles.timeText, { color: palette.textMuted }]}>
              {formatDuration(currentTime)}
            </Text>
            <Text style={[styles.timeText, { color: palette.textMuted }]}>
              {formatDuration(duration)}
            </Text>
          </View>

          {/* Transport Controls */}
          <View style={styles.transportRow}>
            <Pressable
              disabled={!prevLesson}
              onPress={() =>
                prevLesson &&
                router.replace({ pathname: '/lesson/[id]', params: { id: prevLesson.id } })
              }
              style={[styles.skipBtn, !prevLesson && { opacity: 0.35 }]}
            >
              <Ionicons name="play-skip-back" size={22} color={palette.text} />
            </Pressable>

            <Pressable onPress={() => skipBy(-15)} style={styles.skipBtn}>
              <Ionicons name="play-back" size={24} color={palette.text} />
              <Text style={[styles.skipLabel, { color: palette.textMuted }]}>-15s</Text>
            </Pressable>

            <Pressable
              onPress={togglePlayPause}
              style={[styles.playBtn, { backgroundColor: palette.primary }]}
            >
              <Ionicons name={isPlaying ? 'pause' : 'play'} size={32} color="#FFFFFF" />
            </Pressable>

            <Pressable onPress={() => skipBy(15)} style={styles.skipBtn}>
              <Ionicons name="play-forward" size={24} color={palette.text} />
              <Text style={[styles.skipLabel, { color: palette.textMuted }]}>+15s</Text>
            </Pressable>

            <Pressable
              disabled={!nextLesson}
              onPress={() =>
                nextLesson &&
                router.replace({ pathname: '/lesson/[id]', params: { id: nextLesson.id } })
              }
              style={[styles.skipBtn, !nextLesson && { opacity: 0.35 }]}
            >
              <Ionicons name="play-skip-forward" size={22} color={palette.text} />
            </Pressable>
          </View>

          {/* Speed */}
          <Text style={[styles.subLabel, { color: palette.textMuted }]}>{t('speed')}</Text>
          <View style={styles.chipRow}>
            {PLAYBACK_SPEEDS.map((r) => {
              const active = speed === r;
              return (
                <Pressable
                  key={r}
                  onPress={() => setPlaybackSpeed(r)}
                  style={[
                    styles.chip,
                    { backgroundColor: active ? palette.primary : palette.surfaceElevated },
                  ]}
                >
                  <Text style={[styles.chipText, { color: active ? '#FFFFFF' : palette.text }]}>
                    {r}x
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Sleep Timer */}
          <Text style={[styles.subLabel, { color: palette.textMuted }]}>
            {t('sleepTimer')}
            {sleepRemainingSec > 0 ? ` (${formatDuration(sleepRemainingSec)})` : ''}
          </Text>
          <View style={styles.chipRow}>
            {SLEEP_TIMER_OPTIONS.map((mins) => {
              const active = sleepMinutes === mins;
              return (
                <Pressable
                  key={mins}
                  onPress={() => setSleepMinutes(mins)}
                  style={[
                    styles.chip,
                    { backgroundColor: active ? palette.accent : palette.surfaceElevated },
                  ]}
                >
                  <Text style={[styles.chipText, { color: active ? '#FFFFFF' : palette.text }]}>
                    {mins === 0 ? t('sleepOff') : `${mins}m`}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Download / Imported Audio Management */}
          {lesson.audioUrl ? (
            <View style={styles.dlRow}>
              {downloaded ? (
                <Pressable
                  onPress={() => deleteDownload(lesson.id)}
                  style={[styles.outlineBtn, { borderColor: palette.danger }]}
                >
                  <Ionicons name="trash-outline" size={18} color={palette.danger} />
                  <Text style={[styles.outlineBtnText, { color: palette.danger }]}>
                    {t('deleteDownload')}
                  </Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={() => downloadLesson(seriesId, lesson)}
                  style={[styles.outlineBtn, { borderColor: palette.primary }]}
                >
                  <Ionicons name="download-outline" size={18} color={palette.primary} />
                  <Text style={[styles.outlineBtnText, { color: palette.primary }]}>
                    {progressMap[lesson.id]?.status === 'downloading'
                      ? `${Math.round(progressMap[lesson.id].progress * 100)}%`
                      : t('downloaded')}
                  </Text>
                </Pressable>
              )}
            </View>
          ) : null}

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
        <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Text style={[styles.fallbackBadge, { color: palette.accent }]}>
            {t('noDirectAudio')}
          </Text>

          {lesson.textNotes ? (
            <MixedText style={[styles.notesBody, { color: palette.text }]}>
              {lesson.textNotes}
            </MixedText>
          ) : null}

          <Pressable
            onPress={handleOpenInTelegram}
            style={[styles.primaryBtn, { backgroundColor: palette.primary }]}
          >
            <Ionicons name="paper-plane" size={18} color="#FFFFFF" />
            <Text style={styles.primaryBtnText}>{t('openInTelegram')}</Text>
          </Pressable>

          <Pressable
            onPress={() => setShowEmbed((prev) => !prev)}
            style={[styles.outlineBtn, { borderColor: palette.primary }]}
          >
            <Ionicons name="globe-outline" size={18} color={palette.primary} />
            <Text style={[styles.outlineBtnText, { color: palette.primary }]}>
              {t('embeddedView')}
            </Text>
          </Pressable>

          <Pressable
            onPress={handleImportAudio}
            style={[styles.outlineBtn, { borderColor: palette.accent }]}
          >
            <Ionicons name="musical-notes-outline" size={18} color={palette.accent} />
            <Text style={[styles.outlineBtnText, { color: palette.accent }]}>
              {t('importAudio')}
            </Text>
          </Pressable>

          {showEmbed ? (
            <View style={[styles.webViewWrap, { borderColor: palette.border }]}>
              <WebView source={{ uri: lesson.embedUrl }} style={styles.webView} />
            </View>
          ) : null}
        </View>
      )}

      {/* Personal Notes */}
      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.subLabel, { color: palette.text }]}>{t('notesTitle')}</Text>
        <TextInput
          value={noteDraft}
          onChangeText={setNoteDraft}
          placeholder={t('notesPlaceholder')}
          placeholderTextColor={palette.textMuted}
          multiline
          style={[
            styles.noteInput,
            { color: palette.text, borderColor: palette.border, backgroundColor: palette.surfaceElevated },
          ]}
        />
        <Pressable
          onPress={handleSaveNote}
          style={[styles.primaryBtn, { backgroundColor: palette.primary }]}
        >
          <Text style={styles.primaryBtnText}>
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
  content: { padding: 16, gap: 14, paddingBottom: 36 },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  artworkCard: {
    alignItems: 'center',
  },
  artworkImg: {
    width: 104,
    height: 112,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#D4AF37',
    backgroundColor: '#FFFFFF',
  },
  seriesPill: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    maxWidth: '90%',
  },
  seriesPillText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 12,
  },
  title: { fontSize: 18, lineHeight: 26 },
  titleCenter: { textAlign: 'center' },
  dateText: { fontFamily: FONT_FAMILY.regular, fontSize: 12 },
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  quickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  quickBtnText: { fontFamily: FONT_FAMILY.medium, fontSize: 13 },
  seekTrack: {
    height: 8,
    borderRadius: 4,
    justifyContent: 'center',
    position: 'relative',
  },
  seekFill: { height: '100%', borderRadius: 4 },
  seekThumb: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderRadius: 7,
    marginLeft: -5,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  timeRow: { flexDirection: 'row', justifyContent: 'space-between' },
  timeText: { fontFamily: FONT_FAMILY.regular, fontSize: 13 },
  transportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 28,
    paddingVertical: 8,
  },
  skipBtn: { alignItems: 'center', padding: 8 },
  skipLabel: { fontFamily: FONT_FAMILY.medium, fontSize: 12 },
  playBtn: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subLabel: { fontFamily: FONT_FAMILY.bold, fontSize: 14 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8 },
  chipText: { fontFamily: FONT_FAMILY.medium, fontSize: 13 },
  dlRow: { marginTop: 4 },
  fallbackBadge: { fontFamily: FONT_FAMILY.bold, fontSize: 14 },
  notesBody: { fontSize: 16, lineHeight: 24 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 12,
  },
  primaryBtnText: { color: '#FFFFFF', fontFamily: FONT_FAMILY.bold, fontSize: 15 },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  outlineBtnText: { fontFamily: FONT_FAMILY.bold, fontSize: 14 },
  webViewWrap: {
    height: 360,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    marginTop: 4,
  },
  webView: { flex: 1 },
  noteInput: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    minHeight: 96,
    textAlignVertical: 'top',
    fontFamily: FONT_FAMILY.regular,
    fontSize: 15,
  },
});
