import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  FlatList,
  Image,
  LayoutChangeEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LessonRow } from '@/src/components/derse/LessonRow';
import { MixedText } from '@/src/components/derse/MixedText';
import { EmptyView, ErrorView, LoadingView } from '@/src/components/derse/StateViews';
import {
  PLAYBACK_SPEEDS,
  useGlobalAudioPlayer,
} from '@/src/context/AudioPlayerContext';
import { useDerse } from '@/src/context/DerseContext';
import { getPdfCoverForSeries } from '@/src/data/derse/pdfCovers';
import { useDownloads } from '@/src/hooks/useDownloads';
import { CARD_ELEVATION, FONT_FAMILY } from '@/src/theme/durusTheme';
import { DerseLesson } from '@/src/types/derse';
import { formatDuration, sortLessons } from '@/src/utils/catalogMerge';
import { isRemoteHttpUrl, showDownloadFirstAlert } from '@/src/utils/offlineGuard';

type SeriesFilter = 'all' | 'uncompleted' | 'completed' | 'favorites';
const QUICK_SLEEP_OPTIONS = [0, 15, 30, 60] as const;

export default function SeriesDetailScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { catalog, userData, isLoading, lang, isDark, palette, t, updateSettings } = useDerse();
  const {
    downloads,
    progressMap,
    downloadLesson,
    pauseDownload,
    resumeDownload,
    deleteDownload,
    downloadSeries,
  } = useDownloads();

  const [ascending, setAscending] = useState(true);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<SeriesFilter>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [miniTrackWidth, setMiniTrackWidth] = useState(1);
  const [dragRatio, setDragRatio] = useState<number | null>(null);
  const trackWidthRef = useRef(1);

  const globalPlayer = useGlobalAudioPlayer();
  const {
    activeLesson: globalActiveLesson,
    activeSeriesId: globalActiveSeriesId,
    isPlaying: miniPlaying,
    isBuffering: miniBuffering,
    currentTime: miniTime,
    duration: miniDuration,
    speed: miniSpeed,
    sleepMinutes,
    playLesson,
    togglePlayPause: miniTogglePlay,
    seekTo: miniSeekTo,
    skipBy: miniSkipBy,
    setPlaybackSpeed: miniSetSpeed,
    setSleepMinutes,
    stopAndClear,
  } = globalPlayer;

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

  const series = useMemo(
    () => catalog.series.find((s) => s.id === id),
    [catalog.series, id]
  );

  const sortedLessons = useMemo(() => {
    if (!series) return [];
    const ordered = sortLessons(series.lessons, ascending ? 'oldest' : 'newest');
    const q = query.trim().toLowerCase();
    return ordered.filter((l) => {
      const st = userData.lessonStates[l.id];
      if (filter === 'completed' && !st?.completed) return false;
      if (filter === 'uncompleted' && st?.completed) return false;
      if (filter === 'favorites' && !st?.favorite) return false;
      if (!q) return true;
      return l.title.toLowerCase().includes(q) || l.textNotes.toLowerCase().includes(q);
    });
  }, [series, ascending, query, filter, userData.lessonStates]);

  const audioList = useMemo(
    () => (series ? series.lessons.filter((l) => l.mediaType !== 'document') : []),
    [series]
  );

  const activeLesson: DerseLesson | null = useMemo(
    () =>
      globalActiveLesson && globalActiveSeriesId === series?.id
        ? globalActiveLesson
        : null,
    [globalActiveLesson, globalActiveSeriesId, series?.id]
  );

  const activeAudioIdx = useMemo(
    () => (activeLesson ? audioList.findIndex((l) => l.id === activeLesson.id) : -1),
    [activeLesson, audioList]
  );
  const prevAudio = activeAudioIdx > 0 ? audioList[activeAudioIdx - 1] : null;
  const nextAudio =
    activeAudioIdx >= 0 && activeAudioIdx < audioList.length - 1
      ? audioList[activeAudioIdx + 1]
      : null;

  const seriesDownloadedLessons = useMemo(
    () => (series ? series.lessons.filter((l) => Boolean(downloads[l.id])) : []),
    [series, downloads]
  );

  if (isLoading) {
    return <LoadingView message={t('loading')} palette={palette} />;
  }

  if (!series) {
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
  const greenBrand = isDark ? '#14B8A6' : '#1E6B4F';
  const totalCount = series.lessons.length;
  const audioCount = audioList.length;
  const pdfCount = series.lessons.filter((l) => l.mediaType === 'document').length;
  const completedCount = series.lessons.filter(
    (l) => userData.lessonStates[l.id]?.completed
  ).length;
  const favoritesCount = series.lessons.filter(
    (l) => userData.lessonStates[l.id]?.favorite
  ).length;

  // Compute progress smoothly using completed + current listening position
  const firstListeningRatio = (() => {
    for (const l of audioList) {
      const pos = userData.lessonStates[l.id]?.lastPositionSec ?? 0;
      const dur = l.durationSec ?? 0;
      if (pos > 0 && dur > 0) return Math.min(1, pos / dur);
    }
    return 0;
  })();
  const progressPct =
    totalCount > 0
      ? Math.min(
          100,
          Math.max(
            completedCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0,
            Math.round(((completedCount + firstListeningRatio) / totalCount) * 100)
          )
        )
      : 0;

  const pdfLesson = series.lessons.find((l) => l.mediaType === 'document');
  const seriesCover = getPdfCoverForSeries(series.id);
  const firstLesson = audioList[0] ?? series.lessons[0];
  const resumeTarget =
    audioList.find((l) => (userData.lessonStates[l.id]?.lastPositionSec ?? 0) > 0) ??
    audioList.find((l) => !userData.lessonStates[l.id]?.completed) ??
    firstLesson;

  const handleOpenPdf = () => {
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
        params: { url: targetUrl, title: pdfLesson.title },
      });
    } else {
      router.push({ pathname: '/(tabs)/library', params: { segment: 'pdf' } });
    }
  };

  const handleCycleSleep = () => {
    const idx = QUICK_SLEEP_OPTIONS.indexOf(
      sleepMinutes as (typeof QUICK_SLEEP_OPTIONS)[number]
    );
    const next = QUICK_SLEEP_OPTIONS[(idx + 1) % QUICK_SLEEP_OPTIONS.length];
    setSleepMinutes(next);
  };

  const handleDeleteAllSeriesDownloads = () => {
    if (seriesDownloadedLessons.length === 0) return;
    Alert.alert(
      t('deleteDownload'),
      isAm
        ? `የወረዱ ${seriesDownloadedLessons.length} ፋይሎችን መሰረዝ ይፈልጋሉ?`
        : isAr
        ? `هل تريد حذف ${seriesDownloadedLessons.length} ملفات محملة؟`
        : `Delete all ${seriesDownloadedLessons.length} downloaded lessons in this series?`,
      [
        { text: t('cancel'), style: 'cancel' },
        {
          text: t('deleteDownload'),
          style: 'destructive',
          onPress: () => {
            void Promise.all(seriesDownloadedLessons.map((l) => deleteDownload(l.id)));
          },
        },
      ]
    );
  };

  const activeDisplayTitle = activeLesson
    ? /^\d{1,4}$/.test(activeLesson.title.trim())
      ? `${isAm ? 'ድምፅ' : isAr ? 'الدرس' : 'Audio'} ${parseInt(activeLesson.title.trim(), 10)}`
      : activeLesson.title
    : '';

  const liveProgressRatio =
    dragRatio !== null
      ? dragRatio
      : miniDuration > 0
      ? Math.max(0, Math.min(1, miniTime / miniDuration))
      : 0;
  const shownMiniTime =
    dragRatio !== null && miniDuration > 0 ? dragRatio * miniDuration : miniTime;

  const handleTrackLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0) {
      trackWidthRef.current = w;
      setMiniTrackWidth(w);
    }
  };

  const ratioFromLocationX = (x: number) =>
    Math.max(0, Math.min(1, x / Math.max(trackWidthRef.current, 1)));

  const renderHeader = () => (
    <View style={styles.headerWrap}>
      {/* Big Centered Full-Width Kitab Cover Showcase (exact match to reference!) */}
      <Pressable
        onPress={handleOpenPdf}
        style={({ pressed }) => [
          styles.coverShowcase,
          CARD_ELEVATION,
          {
            backgroundColor: seriesCover ? '#FFFFFF' : '#07322A',
            borderColor: palette.border,
            opacity: pressed ? 0.94 : 1,
          },
        ]}
        accessibilityRole="button"
      >
        {seriesCover ? (
          <Image source={seriesCover} style={styles.coverShowcaseImg} resizeMode="contain" />
        ) : (
          <View style={styles.fallbackShowcase}>
            <View style={styles.fallbackRing}>
              <Image
                source={require('@/assets/images/sheikh-logo.jpg')}
                style={styles.fallbackLogo}
                resizeMode="cover"
              />
            </View>
            <MixedText weight="bold" style={styles.fallbackTitle} numberOfLines={2}>
              {series.title}
            </MixedText>
          </View>
        )}
      </Pressable>

      {/* Bold Left-Aligned Series Title + Sheikh + Category Metadata */}
      <View style={styles.infoBlock}>
        <MixedText weight="bold" style={[styles.heroTitle, { color: palette.text }]}>
          {series.title}
        </MixedText>

        <View style={styles.metaIconRow}>
          <Ionicons name="person-outline" size={16} color={palette.textMuted} />
          <Text style={[styles.metaLine, { color: palette.textMuted }]} numberOfLines={1}>
            {t('sheikhName')}
          </Text>
        </View>

        {series.category ? (
          <View style={styles.metaIconRow}>
            <Ionicons name="document-text-outline" size={15} color={palette.textMuted} />
            <Text style={[styles.metaLine, { color: palette.textMuted }]} numberOfLines={1}>
              {series.category}
            </Text>
          </View>
        ) : null}

        <View style={styles.pillsRow}>
          {series.category ? (
            <View
              style={[
                styles.softPill,
                { backgroundColor: isDark ? palette.surfaceElevated : '#E9EFEC' },
              ]}
            >
              <Ionicons name="shapes-outline" size={14} color={palette.textMuted} />
              <Text style={[styles.softPillText, { color: palette.text }]}>{series.category}</Text>
            </View>
          ) : null}

          <View
            style={[
              styles.softPill,
              { backgroundColor: isDark ? palette.surfaceElevated : '#E9EFEC' },
            ]}
          >
            <Ionicons name="headset-outline" size={14} color={palette.textMuted} />
            <Text style={[styles.softPillText, { color: palette.text }]}>
              {audioCount} {t('lessonsCount')}
            </Text>
          </View>
        </View>
      </View>

      {/* Soft Rounded "Your progress" Card */}
      <View
        style={[
          styles.progressCard,
          { backgroundColor: isDark ? palette.surface : '#EEF2F0' },
        ]}
      >
        <View style={styles.progressTopRow}>
          <View>
            <Text style={[styles.progressHeading, { color: palette.text }]}>
              {isAm ? 'የእርስዎ እድገት' : isAr ? 'تقدمك' : 'Your progress'}
            </Text>
            <Text style={[styles.progressSub, { color: palette.textMuted }]}>
              {isAm
                ? 'ካቆሙበት ይቀጥሉ'
                : isAr
                ? 'أكمل من حيث توقفت'
                : 'Continue where you left off'}
            </Text>
          </View>
          <Text style={[styles.progressPctText, { color: greenBrand }]}>{progressPct}%</Text>
        </View>

        <View
          style={[
            styles.progressTrack,
            { backgroundColor: isDark ? palette.surfaceElevated : '#D5E4DC' },
          ]}
        >
          <View
            style={[
              styles.progressFill,
              {
                width: `${Math.max(progressPct > 0 ? 3 : 0, progressPct)}%`,
                backgroundColor: greenBrand,
              },
            ]}
          />
        </View>

        {resumeTarget ? (
          <View style={styles.continueRow}>
            <Pressable
              onPress={() => {
                if (resumeTarget.mediaType !== 'document') {
                  playLesson(resumeTarget, series.id, true);
                } else {
                  router.push({ pathname: '/lesson/[id]', params: { id: resumeTarget.id } });
                }
              }}
              style={[styles.continueBtn, { backgroundColor: greenBrand }]}
            >
              <Ionicons name="play-circle" size={16} color="#FFFFFF" />
              <Text style={styles.continueBtnText}>
                {isAm ? 'ቀጥል' : isAr ? 'متابعة' : 'Continue'}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      {/* Stacked Full-Width Pill Buttons (Exact Match to Reference!) */}
      <View style={styles.stackedBtns}>
        {audioCount > 0 ? (
          <Pressable
            onPress={() => downloadSeries(series.id, series.lessons)}
            style={[styles.primaryFullBtn, { backgroundColor: greenBrand }]}
          >
            <Ionicons name="download-outline" size={18} color="#FFFFFF" />
            <Text style={styles.primaryFullBtnText}>
              {isAm ? 'ሁሉንም አውርድ' : isAr ? 'تحميل الكل' : t('downloadSeries')}
            </Text>
          </Pressable>
        ) : firstLesson ? (
          <Pressable
            onPress={() =>
              router.push({ pathname: '/lesson/[id]', params: { id: firstLesson.id } })
            }
            style={[styles.primaryFullBtn, { backgroundColor: greenBrand }]}
          >
            <Ionicons name="play-circle-outline" size={18} color="#FFFFFF" />
            <Text style={styles.primaryFullBtnText}>{t('startLessonOne')}</Text>
          </Pressable>
        ) : null}

        <Pressable
          onPress={handleOpenPdf}
          style={[
            styles.outlineFullBtn,
            {
              backgroundColor: palette.surface,
              borderColor: isDark ? palette.border : '#C5CFCB',
            },
          ]}
        >
          <Ionicons name="document-text" size={17} color={greenBrand} />
          <Text style={[styles.outlineFullBtnText, { color: palette.text }]}>
            {isAm ? 'ኪታቡን ክፈት' : isAr ? 'افتح الكتاب' : t('openKitab')}
          </Text>
          <View
            style={[
              styles.volBadge,
              { borderColor: isDark ? palette.border : '#9AA9A3' },
            ]}
          >
            <Text style={[styles.volBadgeText, { color: palette.textMuted }]}>
              {pdfCount > 0 ? `vol ${pdfCount}` : 'Library'}
            </Text>
          </View>
        </Pressable>
      </View>

      {/* Clean Lessons Header with Bulk Delete & Download Circle Icons */}
      <View style={styles.lessonsHeaderRow}>
        <View style={styles.lessonsHeaderLeft}>
          <Text style={[styles.lessonsTitle, { color: palette.text }]}>
            {isAm ? 'ትምህርቶች' : isAr ? 'الدروس' : 'Lessons'}
          </Text>
          <Text style={[styles.lessonsSub, { color: palette.textMuted }]}>
            {audioCount} {isAm ? 'የድምፅ ትምህርቶች' : isAr ? 'دروس صوتية' : t('lessonsCount')}
          </Text>
        </View>

        <View style={styles.lessonsHeaderActions}>
          <Pressable
            onPress={() => setShowFilters((v) => !v)}
            hitSlop={6}
            style={styles.headerIconBtn}
            accessibilityRole="button"
          >
            <Ionicons
              name={showFilters ? 'search' : 'search-outline'}
              size={20}
              color={showFilters ? greenBrand : palette.textMuted}
            />
          </Pressable>

          <Pressable
            onPress={() => setAscending((prev) => !prev)}
            hitSlop={6}
            style={styles.headerIconBtn}
            accessibilityRole="button"
          >
            <Ionicons
              name={ascending ? 'arrow-up' : 'arrow-down'}
              size={19}
              color={palette.textMuted}
            />
          </Pressable>

          {seriesDownloadedLessons.length > 0 ? (
            <Pressable
              onPress={handleDeleteAllSeriesDownloads}
              hitSlop={6}
              style={styles.headerIconBtn}
              accessibilityRole="button"
            >
              <Ionicons name="trash" size={20} color="#EF4444" />
            </Pressable>
          ) : null}

          {audioCount > 0 ? (
            <Pressable
              onPress={() => downloadSeries(series.id, series.lessons)}
              hitSlop={6}
              style={[styles.dlAllCircle, { backgroundColor: palette.text }]}
              accessibilityRole="button"
            >
              <Ionicons name="arrow-down" size={16} color={palette.background} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Expandable Search & Filter Pills (keeps top view ultra-clean!) */}
      {showFilters || query.length > 0 || filter !== 'all' ? (
        <View style={styles.filtersWrap}>
          <View
            style={[
              styles.searchBox,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <Ionicons name="search" size={17} color={palette.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={t('searchLessonPlaceholder')}
              placeholderTextColor={palette.textMuted}
              style={[styles.searchInput, { color: palette.text }]}
            />
            {query ? (
              <Pressable onPress={() => setQuery('')}>
                <Ionicons name="close-circle" size={18} color={palette.textMuted} />
              </Pressable>
            ) : null}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}
          >
            {(
              [
                { key: 'all', label: `${t('filterAll')} (${totalCount})` },
                { key: 'uncompleted', label: t('filterUncompleted') },
                { key: 'completed', label: `${t('filterCompleted')} (${completedCount})` },
                { key: 'favorites', label: `${t('filterFavorites')} (${favoritesCount})` },
              ] as { key: SeriesFilter; label: string }[]
            ).map((pill) => {
              const active = filter === pill.key;
              return (
                <Pressable
                  key={pill.key}
                  onPress={() => setFilter(pill.key)}
                  style={[
                    styles.filterPill,
                    {
                      backgroundColor: active ? greenBrand : palette.surface,
                      borderColor: active ? greenBrand : palette.border,
                    },
                  ]}
                >
                  <Text style={[styles.filterText, { color: active ? '#FFFFFF' : palette.text }]}>
                    {pill.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Minimal Top Bar: Back Left + Sleep Timer Right (Exact Match to Reference!) */}
      <View
        style={[
          styles.minimalHeader,
          {
            paddingTop: Math.max(insets.top, 10),
            backgroundColor: palette.background,
          },
        ]}
      >
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          style={styles.navIconBtn}
          accessibilityRole="button"
        >
          <Ionicons name="arrow-back" size={24} color={palette.text} />
        </Pressable>

        <Pressable
          onPress={handleCycleSleep}
          hitSlop={10}
          style={[
            styles.navIconBtn,
            sleepMinutes > 0 && {
              flexDirection: 'row',
              width: 'auto',
              paddingHorizontal: 10,
              borderRadius: 16,
              backgroundColor: isDark ? 'rgba(20, 184, 166, 0.2)' : '#D7E7E0',
              gap: 4,
            },
          ]}
          accessibilityRole="button"
        >
          <Ionicons
            name={sleepMinutes > 0 ? 'alarm' : 'alarm-outline'}
            size={23}
            color={sleepMinutes > 0 ? greenBrand : palette.text}
          />
          {sleepMinutes > 0 ? (
            <Text style={[styles.sleepBadgeText, { color: greenBrand }]}>{sleepMinutes}m</Text>
          ) : null}
        </Pressable>
      </View>

      <FlatList
        data={sortedLessons}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={renderHeader}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: activeLesson ? 120 : 34 },
        ]}
        initialNumToRender={12}
        maxToRenderPerBatch={10}
        windowSize={7}
        removeClippedSubviews={true}
        renderItem={({ item, index }) => (
          <LessonRow
            index={ascending ? index : sortedLessons.length - 1 - index}
            lesson={item}
            isDownloaded={Boolean(downloads[item.id])}
            isActive={activeLesson?.id === item.id}
            isPlaying={activeLesson?.id === item.id && miniPlaying}
            downloadProgress={progressMap[item.id]}
            onPress={() =>
              router.push({ pathname: '/lesson/[id]', params: { id: item.id } })
            }
            onPlayPress={() => {
              if (item.mediaType === 'document') {
                router.push({ pathname: '/lesson/[id]', params: { id: item.id } });
              } else if (activeLesson?.id === item.id) {
                miniTogglePlay();
              } else {
                playLesson(item, series.id, true);
              }
            }}
            onDownloadPress={() => downloadLesson(series.id, item)}
            onPausePress={() => pauseDownload(item.id)}
            onResumePress={() => resumeDownload(item.id, series.id)}
            onDeleteDownloadPress={() => deleteDownload(item.id)}
          />
        )}
        ListEmptyComponent={
          <EmptyView
            title={t('emptyCatalogTitle')}
            body={t('emptyCatalogBody')}
            palette={palette}
            actionLabel={t('back')}
            onAction={() => router.back()}
          />
        }
      />

      {/* Sleek Docked Bottom Mini-Player with Interactive Top Seek Bar & Thumb Dot */}
      {activeLesson ? (
        <View
          style={[
            styles.miniPlayer,
            {
              backgroundColor: isDark ? '#0B1726' : '#DCE0DC',
              paddingBottom: Math.max(insets.bottom, 10),
            },
          ]}
        >
          {/* Interactive Scrubber Track + Thumb Dot */}
          <View
            style={styles.miniSeekTouch}
            onLayout={handleTrackLayout}
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => true}
            onResponderGrant={(e) => {
              setDragRatio(ratioFromLocationX(e.nativeEvent.locationX));
            }}
            onResponderMove={(e) => {
              setDragRatio(ratioFromLocationX(e.nativeEvent.locationX));
            }}
            onResponderRelease={(e) => {
              const finalRatio = ratioFromLocationX(e.nativeEvent.locationX);
              setDragRatio(null);
              if (miniDuration > 0) {
                void miniSeekTo(finalRatio * miniDuration);
              }
            }}
          >
            <View
              style={[
                styles.miniTrack,
                { backgroundColor: isDark ? '#1B3047' : '#C3CCC6' },
              ]}
            >
              <View
                style={[
                  styles.miniFill,
                  {
                    width: `${Math.round(liveProgressRatio * 1000) / 10}%`,
                    backgroundColor: greenBrand,
                  },
                ]}
              />
            </View>
            <View
              style={[
                styles.miniThumb,
                {
                  backgroundColor: greenBrand,
                  left: Math.max(
                    0,
                    Math.min(miniTrackWidth - 12, liveProgressRatio * miniTrackWidth - 6)
                  ),
                },
              ]}
            />
          </View>

          <View style={styles.miniBody}>
            <Pressable
              onPress={miniTogglePlay}
              style={[styles.miniPlayBtn, { backgroundColor: greenBrand }]}
            >
              {miniBuffering ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons name={miniPlaying ? 'pause' : 'play'} size={22} color="#FFFFFF" />
              )}
            </Pressable>

            <View style={styles.miniRightCol}>
              <Pressable
                onPress={() =>
                  router.push({ pathname: '/lesson/[id]', params: { id: activeLesson.id } })
                }
                style={styles.miniTopInfo}
              >
                <MixedText
                  weight="bold"
                  style={[styles.miniTitle, { color: palette.text }]}
                  numberOfLines={1}
                >
                  {activeDisplayTitle}
                </MixedText>
                <Text style={[styles.miniTime, { color: palette.textMuted }]}>
                  {formatDuration(shownMiniTime)} /{' '}
                  {miniDuration > 0 ? formatDuration(miniDuration) : '--:--'}
                </Text>
              </Pressable>

              <View style={styles.miniControlsRow}>
                <Pressable
                  disabled={!prevAudio}
                  onPress={() => {
                    if (prevAudio) playLesson(prevAudio, series.id, true);
                  }}
                  style={[styles.miniIconBtn, !prevAudio && { opacity: 0.35 }]}
                >
                  <Ionicons name="play-skip-back" size={18} color={palette.text} />
                </Pressable>

                <Pressable onPress={() => miniSkipBy(-15)} style={styles.miniIconBtn}>
                  <Ionicons name="refresh-outline" size={19} color={palette.text} />
                  <Text style={[styles.skipMiniNum, { color: palette.text }]}>15</Text>
                </Pressable>

                <Pressable onPress={() => miniSkipBy(15)} style={styles.miniIconBtn}>
                  <Ionicons
                    name="refresh-outline"
                    size={19}
                    color={palette.text}
                    style={{ transform: [{ scaleX: -1 }] }}
                  />
                  <Text style={[styles.skipMiniNum, { color: palette.text }]}>15</Text>
                </Pressable>

                <Pressable
                  disabled={!nextAudio}
                  onPress={() => {
                    if (nextAudio) playLesson(nextAudio, series.id, true);
                  }}
                  style={[styles.miniIconBtn, !nextAudio && { opacity: 0.35 }]}
                >
                  <Ionicons name="play-skip-forward" size={18} color={palette.text} />
                </Pressable>

                <Pressable
                  onPress={() => {
                    const idx = PLAYBACK_SPEEDS.indexOf(
                      miniSpeed as (typeof PLAYBACK_SPEEDS)[number]
                    );
                    miniSetSpeed(PLAYBACK_SPEEDS[(idx + 1) % PLAYBACK_SPEEDS.length]);
                  }}
                  style={styles.miniIconBtn}
                >
                  <Text style={[styles.miniSpeedText, { color: palette.text }]}>{miniSpeed}x</Text>
                </Pressable>

                <Pressable onPress={stopAndClear} style={styles.miniIconBtn}>
                  <Ionicons name="close" size={21} color={palette.text} />
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  minimalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 6,
  },
  navIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sleepBadgeText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 11.5,
  },
  listContent: { paddingHorizontal: 16, paddingTop: 6, flexGrow: 1 },
  headerWrap: { gap: 16, marginBottom: 10 },
  coverShowcase: {
    width: '100%',
    height: 292,
    borderRadius: 26,
    borderWidth: 1,
    padding: 12,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverShowcaseImg: {
    width: '100%',
    height: '100%',
    borderRadius: 16,
  },
  fallbackShowcase: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 20,
  },
  fallbackRing: {
    padding: 4,
    borderRadius: 56,
    borderWidth: 2,
    borderColor: '#FBBF24',
  },
  fallbackLogo: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#FFFFFF',
  },
  fallbackTitle: {
    color: '#FDE68A',
    fontSize: 18,
    textAlign: 'center',
  },
  infoBlock: { gap: 7 },
  heroTitle: { fontSize: 23, lineHeight: 31 },
  metaIconRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  metaLine: { fontFamily: FONT_FAMILY.medium, fontSize: 13.5, flex: 1 },
  pillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  softPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 18,
  },
  softPillText: { fontFamily: FONT_FAMILY.bold, fontSize: 12.5 },
  progressCard: {
    borderRadius: 22,
    padding: 16,
    gap: 12,
  },
  progressTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressHeading: { fontFamily: FONT_FAMILY.bold, fontSize: 14.5 },
  progressSub: { fontFamily: FONT_FAMILY.regular, fontSize: 12.5, marginTop: 2 },
  progressPctText: { fontFamily: FONT_FAMILY.bold, fontSize: 15 },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 3 },
  continueRow: { alignItems: 'flex-end' },
  continueBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 22,
  },
  continueBtnText: { color: '#FFFFFF', fontFamily: FONT_FAMILY.bold, fontSize: 13.5 },
  stackedBtns: { gap: 12 },
  primaryFullBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: 30,
  },
  primaryFullBtnText: { color: '#FFFFFF', fontFamily: FONT_FAMILY.bold, fontSize: 15.5 },
  outlineFullBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 30,
    borderWidth: 1,
  },
  outlineFullBtnText: { fontFamily: FONT_FAMILY.bold, fontSize: 14.5 },
  volBadge: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: 12,
  },
  volBadgeText: { fontFamily: FONT_FAMILY.bold, fontSize: 11.5 },
  lessonsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  lessonsHeaderLeft: { gap: 2 },
  lessonsTitle: { fontFamily: FONT_FAMILY.bold, fontSize: 21 },
  lessonsSub: { fontFamily: FONT_FAMILY.regular, fontSize: 12.5 },
  lessonsHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerIconBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dlAllCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filtersWrap: { gap: 10 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    gap: 8,
  },
  searchInput: { flex: 1, fontFamily: FONT_FAMILY.regular, fontSize: 14 },
  filterRow: { gap: 8 },
  filterPill: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 18,
    borderWidth: 1,
  },
  filterText: { fontFamily: FONT_FAMILY.bold, fontSize: 12 },
  miniPlayer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    elevation: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.14,
    shadowRadius: 8,
  },
  miniSeekTouch: {
    height: 18,
    justifyContent: 'center',
    marginTop: -9,
    position: 'relative',
  },
  miniTrack: {
    height: 3.5,
    width: '100%',
  },
  miniFill: {
    height: '100%',
  },
  miniThumb: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
    top: 3,
  },
  miniBody: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingTop: 4,
    gap: 12,
  },
  miniPlayBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniRightCol: { flex: 1, gap: 6 },
  miniTopInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  miniTitle: { flex: 1, fontSize: 14 },
  miniTime: { fontFamily: FONT_FAMILY.medium, fontSize: 11.5 },
  miniControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  miniIconBtn: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
  },
  skipMiniNum: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 9.5,
  },
  miniSpeedText: { fontFamily: FONT_FAMILY.bold, fontSize: 13 },
});
