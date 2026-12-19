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
  useGlobalAudioPlayer,
} from '@/src/context/AudioPlayerContext';
import { CARD_ELEVATION, FONT_FAMILY, getCategoryAccent } from '@/src/theme/durusTheme';
import { formatBytes, formatDuration } from '@/src/utils/catalogMerge';
import { isRemoteHttpUrl, showDownloadFirstAlert } from '@/src/utils/offlineGuard';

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
    updateSettings,
  } = useDerse();

  const found = useMemo(() => (id ? findLesson(id) : null), [findLesson, id]);
  const lesson = found?.lesson ?? null;
  const seriesId = found?.seriesId ?? 'other';

  const seriesObj = useMemo(
    () => catalog.series.find((s) => s.id === seriesId) ?? null,
    [catalog.series, seriesId]
  );

  const accent = useMemo(
    () => getCategoryAccent(seriesObj?.category, palette),
    [seriesObj?.category, palette]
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

  const {
    activeLesson,
    playableUri: globalPlayableUri,
    isPlaying: globalIsPlaying,
    isBuffering: globalIsBuffering,
    isPreparing: globalIsPreparing,
    cacheProgress: globalCacheProgress,
    playbackError: globalPlaybackError,
    offlineBlocked: globalOfflineBlocked,
    isExactDuration: globalIsExactDuration,
    currentTime: globalCurrentTime,
    duration: globalDuration,
    speed,
    sleepMinutes,
    sleepRemainingSec,
    autoPlayNext,
    setAutoPlayNext,
    ensureLessonLoaded,
    playLesson,
    togglePlayPause,
    seekTo,
    skipBy,
    setPlaybackSpeed,
    setSleepMinutes,
    retryLoad,
  } = useGlobalAudioPlayer();

  useEffect(() => {
    if (lesson) {
      ensureLessonLoaded(lesson, seriesId, autoplay === '1');
    }
  }, [lesson, seriesId, autoplay, ensureLessonLoaded]);

  const isCurrentActive = Boolean(lesson && activeLesson?.id === lesson.id);
  const playableUri = isCurrentActive ? globalPlayableUri : lesson?.audioUrl ?? null;
  const isPlaying = isCurrentActive ? globalIsPlaying : false;
  const isBuffering = isCurrentActive ? globalIsBuffering : false;
  const isPreparing = isCurrentActive ? globalIsPreparing : false;
  const cacheProgress = isCurrentActive ? globalCacheProgress : 0;
  const playbackError = isCurrentActive ? globalPlaybackError : null;
  const offlineBlocked = isCurrentActive ? globalOfflineBlocked : false;
  const isExactDuration = isCurrentActive ? globalIsExactDuration : false;
  const currentTime = isCurrentActive ? globalCurrentTime : userState?.lastPositionSec ?? 0;
  const duration = isCurrentActive ? globalDuration : lesson?.durationSec ?? 0;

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
      const targetUrl = localUri || pdfLesson.audioUrl || '';
      if (userData.offlineMode && !localUri && isRemoteHttpUrl(targetUrl)) {
        showDownloadFirstAlert({
          kind: 'pdf',
          title: t('offlineDownloadTitle'),
          body: t('offlineDownloadPdfBody'),
          okLabel: t('ok'),
          switchOnlineLabel: t('switchOnline'),
          downloadsLabel: t('goToDownloads'),
          offlineModeActive: true,
          onSwitchOnline: () => {
            updateSettings({ offlineMode: false })
              .then(() => {
                router.push({
                  pathname: '/pdf-viewer',
                  params: { url: targetUrl, title: pdfLesson.title },
                });
              })
              .catch(() => {});
          },
          onOpenDownloads: () => router.push('/(tabs)/downloads'),
        });
        return;
      }
      router.push({
        pathname: '/pdf-viewer',
        params: {
          url: targetUrl,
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
  const isEstimatedDuration = !isExactDuration && knownDuration <= 0 && estimatedDuration > 0;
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
      : 'Offline Ready'
    : imported
    ? t('importedAudioBadge')
    : isAm
    ? 'በመስመር ላይ (Online)'
    : isAr
    ? 'عبر الإنترنت'
    : 'Online';

  const trackLabel =
    currentIdx >= 0 && audioLessons.length > 0
      ? `${currentIdx + 1} / ${audioLessons.length}`
      : `#${lesson.postId}`;

  const cachePct = Math.round(Math.min(1, Math.max(0, cacheProgress)) * 100);
  const showCacheBanner = isPreparing && cachePct < 100;

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <TopHeaderBar showBack />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        scrollEnabled={scrubRatio === null}
      >
        {/* Jewel-Toned Artwork Showcase */}
        <View
          style={[
            styles.stageCard,
            CARD_ELEVATION,
            {
              backgroundColor: palette.heroBg,
              borderColor: palette.heroBorder,
            },
          ]}
        >
          {/* Decorative Ambient Glow Orbs */}
          <View style={[styles.glowOrbA, { backgroundColor: palette.heroGlowA }]} />
          <View style={[styles.glowOrbB, { backgroundColor: palette.heroGlowB }]} />

          {seriesObj?.category ? (
            <View style={[styles.catBadge, { backgroundColor: 'rgba(255,255,255,0.14)' }]}>
              <Ionicons name="sparkles" size={11} color="#FDE68A" />
              <Text style={styles.catBadgeText}>{seriesObj.category}</Text>
            </View>
          ) : null}

          <View style={[styles.artworkHalo, { borderColor: 'rgba(253, 230, 138, 0.35)' }]}>
            <View style={[styles.artworkFrame, { borderColor: '#FBBF24' }]}>
              <Image
                source={require('../../assets/images/sheikh-logo.jpg')}
                style={styles.artworkImg}
                resizeMode="cover"
              />
              <View style={styles.trackPill}>
                <Text style={styles.trackPillText}>{trackLabel}</Text>
              </View>
            </View>
          </View>

          {/* Vibrant Animated Equalizer Bars */}
          <View style={styles.eqRow}>
            {[
              { h: isPlaying ? 20 : 9, c: '#34D399' },
              { h: isPlaying ? 12 : 6, c: '#FBBF24' },
              { h: isPlaying ? 25 : 13, c: '#60A5FA' },
              { h: isPlaying ? 16 : 8, c: '#FB7185' },
              { h: isPlaying ? 22 : 11, c: '#A78BFA' },
              { h: isPlaying ? 14 : 7, c: '#38BDF8' },
              { h: isPlaying ? 19 : 9, c: '#34D399' },
            ].map((bar, i) => (
              <View
                key={i}
                style={[styles.eqBar, { height: bar.h, backgroundColor: bar.c }]}
              />
            ))}
          </View>

          <MixedText weight="bold" style={styles.stageTitle}>
            {lesson.title}
          </MixedText>
          <Text style={styles.stageSheikh} numberOfLines={1}>
            {t('sheikhName')}
          </Text>

          <View style={[styles.metaChipRow, { backgroundColor: 'rgba(255,255,255,0.12)' }]}>
            <Ionicons
              name={downloaded ? 'shield-checkmark' : 'cloud-done-outline'}
              size={13}
              color={downloaded ? '#4ADE80' : '#FDE68A'}
            />
            <Text style={styles.metaChipText}>
              {sizeLabel ? `${sizeLabel} • ` : ''}
              {statusBadge}
            </Text>
          </View>
        </View>

        {/* Preparing / Caching Progress Banner */}
        {showCacheBanner ? (
          <View
            style={[
              styles.cacheBanner,
              { backgroundColor: palette.sapphireSoft, borderColor: palette.sapphire },
            ]}
          >
            <View style={styles.cacheBannerTop}>
              <Ionicons name="cloud-download" size={16} color={palette.sapphire} />
              <Text style={[styles.cacheBannerText, { color: palette.sapphire }]}>
                {isAm
                  ? `ድምጽ ለትክክለኛ ማሳለፊያ በመጫን ላይ… ${cachePct}%`
                  : isAr
                  ? `جارٍ تجهيز الصوت للتقديم الدقيق… ${cachePct}%`
                  : `Preparing audio for instant seeking… ${cachePct}%`}
              </Text>
            </View>
            <View style={[styles.cacheTrack, { backgroundColor: palette.surface }]}>
              <View
                style={[
                  styles.cacheFill,
                  { width: `${cachePct}%`, backgroundColor: palette.sapphire },
                ]}
              />
            </View>
          </View>
        ) : null}

        {/* Offline Download-First or Playback Error Banner */}
        {playbackError ? (
          <View
            style={[
              styles.errorBanner,
              {
                backgroundColor: offlineBlocked ? palette.goldSoft : palette.roseSoft,
                borderColor: offlineBlocked ? palette.gold : palette.rose,
              },
            ]}
          >
            <Ionicons
              name={offlineBlocked ? 'cloud-offline-outline' : 'alert-circle'}
              size={20}
              color={offlineBlocked ? palette.gold : palette.rose}
            />
            <Text
              style={[
                styles.errorBannerText,
                { color: offlineBlocked ? palette.text : palette.rose },
              ]}
              numberOfLines={3}
            >
              {playbackError}
            </Text>
            <Pressable
              onPress={() => {
                if (offlineBlocked && userData.offlineMode) {
                  updateSettings({ offlineMode: false })
                    .then(() => retryLoad())
                    .catch(() => {});
                } else {
                  retryLoad();
                }
              }}
              style={[
                styles.retryBtn,
                { backgroundColor: offlineBlocked ? palette.gold : palette.rose },
              ]}
            >
              <Text style={styles.retryBtnText}>
                {offlineBlocked && userData.offlineMode ? t('switchOnline') : t('retry')}
              </Text>
            </Pressable>
          </View>
        ) : null}

        {/* Dual Action Row: Read Kitab + Mark Complete */}
        <View style={styles.dualActionRow}>
          <Pressable
            onPress={handleReadKitab}
            style={[styles.kitabActionBtn, CARD_ELEVATION, { backgroundColor: accent.color }]}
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
                  ? palette.emeraldSoft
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

        {/* Audio Player Card */}
        {playableUri ? (
          <View
            style={[
              styles.playerCard,
              CARD_ELEVATION,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            {/* Interactive Seek Bar with Floating Time Bubble */}
            <View style={styles.seekWrap}>
              {scrubRatio !== null ? (
                <View
                  style={[
                    styles.scrubBubble,
                    {
                      backgroundColor: palette.gold,
                      left: `${Math.min(82, Math.max(2, Math.round(displayedRatio * 100) - 8))}%`,
                    },
                  ]}
                >
                  <Text style={styles.scrubBubbleText}>{formatDuration(displayedTime)}</Text>
                </View>
              ) : null}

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
                        width: `${Math.round(displayedRatio * 1000) / 10}%`,
                        backgroundColor: palette.primary,
                      },
                    ]}
                  />
                </View>
                <View
                  pointerEvents="none"
                  style={[
                    styles.seekThumbGlow,
                    {
                      left: `${Math.min(97, Math.max(3, Math.round(displayedRatio * 1000) / 10))}%`,
                      backgroundColor: isDark
                        ? 'rgba(251, 191, 36, 0.25)'
                        : 'rgba(217, 119, 6, 0.22)',
                    },
                  ]}
                >
                  <View style={[styles.seekThumb, { backgroundColor: palette.gold }]} />
                </View>
              </View>

              <View style={styles.timeRow}>
                <Text style={[styles.timeTextActive, { color: palette.primary }]}>
                  {formatDuration(displayedTime)}
                </Text>
                <Text style={[styles.timeText, { color: palette.textMuted }]}>
                  {effectiveDuration > 0
                    ? `${isEstimatedDuration ? '~' : ''}${formatDuration(effectiveDuration)}`
                    : '--:--'}
                </Text>
              </View>
            </View>

            {/* 7-Button Color-Coded Transport Bar */}
            <View style={styles.transportRow}>
              <Pressable
                onPress={() => toggleFavorite(lesson.id)}
                style={[
                  styles.sideIconBtn,
                  { backgroundColor: userState?.favorite ? palette.roseSoft : 'transparent' },
                ]}
              >
                <Ionicons
                  name={userState?.favorite ? 'heart' : 'heart-outline'}
                  size={21}
                  color={userState?.favorite ? palette.rose : palette.textMuted}
                />
              </Pressable>

              <Pressable
                disabled={!prevLesson}
                onPress={() => {
                  if (prevLesson) {
                    playLesson(prevLesson, seriesId, isPlaying);
                    router.replace({
                      pathname: '/lesson/[id]',
                      params: { id: prevLesson.id, autoplay: isPlaying ? '1' : '0' },
                    });
                  }
                }}
                style={[styles.sideIconBtn, !prevLesson && { opacity: 0.3 }]}
              >
                <Ionicons name="play-skip-back" size={22} color={palette.text} />
              </Pressable>

              <Pressable
                onPress={() => skipBy(-15)}
                style={[
                  styles.skipPillBtn,
                  { backgroundColor: palette.surfaceElevated, borderColor: palette.border },
                ]}
              >
                <Ionicons name="play-back" size={16} color={palette.primary} />
                <Text style={[styles.skipLabel, { color: palette.primary }]}>-15s</Text>
              </Pressable>

              <View style={[styles.playOuterRing, { borderColor: palette.primarySoft }]}>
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
              </View>

              <Pressable
                onPress={() => skipBy(15)}
                style={[
                  styles.skipPillBtn,
                  { backgroundColor: palette.surfaceElevated, borderColor: palette.border },
                ]}
              >
                <Ionicons name="play-forward" size={16} color={palette.primary} />
                <Text style={[styles.skipLabel, { color: palette.primary }]}>+15s</Text>
              </Pressable>

              <Pressable
                disabled={!nextLesson}
                onPress={() => {
                  if (nextLesson) {
                    playLesson(nextLesson, seriesId, isPlaying);
                    router.replace({
                      pathname: '/lesson/[id]',
                      params: { id: nextLesson.id, autoplay: isPlaying ? '1' : '0' },
                    });
                  }
                }}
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
                style={[styles.sideIconBtn, { backgroundColor: palette.sapphireSoft }]}
              >
                <Ionicons name="share-outline" size={19} color={palette.sapphire} />
              </Pressable>
            </View>

            {/* Compact Speed & Sleep Timer Pills */}
            <View style={styles.dualPillRow}>
              <Pressable
                onPress={handleCycleSpeed}
                style={[
                  styles.settingPill,
                  { backgroundColor: palette.sapphireSoft, borderColor: palette.sapphire },
                ]}
              >
                <Ionicons name="speedometer-outline" size={17} color={palette.sapphire} />
                <Text style={[styles.settingPillText, { color: palette.sapphire }]}>
                  {t('speed')}: {speed}x
                </Text>
              </Pressable>

              <Pressable
                onPress={handleCycleSleep}
                style={[
                  styles.settingPill,
                  { backgroundColor: palette.violetSoft, borderColor: palette.violet },
                ]}
              >
                <Ionicons name="moon-outline" size={17} color={palette.violet} />
                <Text style={[styles.settingPillText, { color: palette.violet }]} numberOfLines={1}>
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
                { backgroundColor: palette.surfaceElevated, borderColor: palette.border },
              ]}
            >
              <View style={styles.autoPlayLeft}>
                <Ionicons name="repeat" size={17} color={palette.emerald} />
                <Text style={[styles.autoPlayLabel, { color: palette.text }]}>
                  {isAm
                    ? 'ቀጣዩን በራሱ-ሰር አጫውት'
                    : isAr
                    ? 'تشغيل الدرس التالي تلقائياً'
                    : 'Auto-play next lesson'}
                </Text>
              </View>
              <Switch
                value={autoPlayNext}
                onValueChange={setAutoPlayNext}
                trackColor={{ false: palette.border, true: palette.emerald }}
                thumbColor="#FFFFFF"
              />
            </View>

            {/* Bookmark & Offline Download Row */}
            <View style={styles.dualPillRow}>
              <Pressable
                onPress={() => toggleBookmark(lesson.id)}
                style={[
                  styles.settingPill,
                  {
                    backgroundColor: userState?.bookmarked ? palette.goldSoft : palette.surfaceElevated,
                    borderColor: userState?.bookmarked ? palette.gold : palette.border,
                  },
                ]}
              >
                <Ionicons
                  name={userState?.bookmarked ? 'bookmark' : 'bookmark-outline'}
                  size={17}
                  color={userState?.bookmarked ? palette.gold : palette.textMuted}
                />
                <Text
                  style={[
                    styles.settingPillText,
                    { color: userState?.bookmarked ? palette.gold : palette.text },
                  ]}
                >
                  {t('bookmark')}
                </Text>
              </Pressable>

              {lesson.audioUrl ? (
                downloaded ? (
                  <Pressable
                    onPress={() => deleteDownload(lesson.id)}
                    style={[
                      styles.settingPill,
                      { backgroundColor: palette.roseSoft, borderColor: palette.rose },
                    ]}
                  >
                    <Ionicons name="trash-outline" size={17} color={palette.rose} />
                    <Text style={[styles.settingPillText, { color: palette.rose }]}>
                      {t('deleteDownload')}
                    </Text>
                  </Pressable>
                ) : (
                  <Pressable
                    onPress={() => downloadLesson(seriesId, lesson)}
                    style={[
                      styles.settingPill,
                      { backgroundColor: palette.emeraldSoft, borderColor: palette.emerald },
                    ]}
                  >
                    <Ionicons name="cloud-download-outline" size={17} color={palette.emerald} />
                    <Text style={[styles.settingPillText, { color: palette.emerald }]}>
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
          <View
            style={[
              styles.card,
              CARD_ELEVATION,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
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
          <View style={styles.notesHeaderRow}>
            <Ionicons name="create-outline" size={18} color={palette.violet} />
            <Text style={[styles.subLabel, { color: palette.text }]}>{t('notesTitle')}</Text>
          </View>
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
  content: { padding: 14, paddingBottom: 42, gap: 12 },
  stageCard: {
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 18,
    alignItems: 'center',
    gap: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  glowOrbA: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 85,
    top: -60,
    left: -50,
  },
  glowOrbB: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    bottom: -55,
    right: -40,
  },
  catBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  catBadgeText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 11,
    color: '#FDE68A',
  },
  artworkHalo: {
    padding: 6,
    borderRadius: 28,
    borderWidth: 1.5,
  },
  artworkFrame: {
    width: 148,
    height: 148,
    borderRadius: 22,
    borderWidth: 2,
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
    top: 8,
    alignSelf: 'center',
    backgroundColor: 'rgba(6, 59, 50, 0.85)',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.5)',
  },
  trackPillText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 10.5,
    color: '#FDE68A',
  },
  eqRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 5,
    height: 26,
    marginTop: 2,
  },
  eqBar: {
    width: 4.5,
    borderRadius: 3,
  },
  stageTitle: {
    fontSize: 17,
    lineHeight: 25,
    textAlign: 'center',
    color: '#FFFFFF',
    paddingHorizontal: 6,
  },
  stageSheikh: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12,
    color: '#A7F3D0',
    textAlign: 'center',
  },
  metaChipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    marginTop: 2,
  },
  metaChipText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 11.5,
    color: '#ECFDF5',
  },
  cacheBanner: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  cacheBannerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cacheBannerText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 12,
    flex: 1,
  },
  cacheTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  cacheFill: {
    height: '100%',
    borderRadius: 3,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  errorBannerText: {
    flex: 1,
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12,
  },
  retryBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontFamily: FONT_FAMILY.bold,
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
  playerCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  seekWrap: {
    position: 'relative',
    paddingTop: 6,
  },
  scrubBubble: {
    position: 'absolute',
    top: -18,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    zIndex: 10,
  },
  scrubBubbleText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 11,
    color: '#FFFFFF',
  },
  seekTouchArea: {
    height: 40,
    justifyContent: 'center',
    position: 'relative',
  },
  seekTrack: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  seekFill: {
    height: 8,
    borderRadius: 4,
  },
  seekThumbGlow: {
    position: 'absolute',
    top: 4,
    width: 32,
    height: 32,
    borderRadius: 16,
    marginLeft: -16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seekThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    elevation: 3,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: -2,
  },
  timeTextActive: { fontFamily: FONT_FAMILY.bold, fontSize: 12.5 },
  timeText: { fontFamily: FONT_FAMILY.medium, fontSize: 12.5 },
  transportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  sideIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipPillBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 14,
    borderWidth: 1,
    gap: 1,
  },
  skipLabel: { fontFamily: FONT_FAMILY.bold, fontSize: 10 },
  playOuterRing: {
    padding: 5,
    borderRadius: 38,
    borderWidth: 3,
  },
  playBtn: {
    width: 62,
    height: 62,
    borderRadius: 31,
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
    paddingVertical: 11,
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
  autoPlayLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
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
  notesHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  subLabel: { fontFamily: FONT_FAMILY.bold, fontSize: 14 },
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
