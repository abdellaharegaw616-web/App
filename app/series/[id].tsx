import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  FlatList,
  Image,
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
import { TopHeaderBar } from '@/src/components/derse/TopHeaderBar';
import { useDerse } from '@/src/context/DerseContext';
import { getPdfCoverForSeries } from '@/src/data/derse/pdfCovers';
import { useDownloads } from '@/src/hooks/useDownloads';
import { PLAYBACK_SPEEDS, useGlobalAudioPlayer } from '@/src/context/AudioPlayerContext';
import { CARD_ELEVATION, FONT_FAMILY, getCategoryAccent } from '@/src/theme/durusTheme';
import { DerseLesson } from '@/src/types/derse';
import { formatDuration, sortLessons } from '@/src/utils/catalogMerge';
import { isRemoteHttpUrl, showDownloadFirstAlert } from '@/src/utils/offlineGuard';

type SeriesFilter = 'all' | 'uncompleted' | 'completed' | 'favorites';

export default function SeriesDetailScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { catalog, userData, isLoading, lang, palette, t, updateSettings } = useDerse();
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

  const globalPlayer = useGlobalAudioPlayer();
  const {
    activeLesson: globalActiveLesson,
    activeSeriesId: globalActiveSeriesId,
    isPlaying: miniPlaying,
    isBuffering: miniBuffering,
    currentTime: miniTime,
    duration: miniDuration,
    speed: miniSpeed,
    playLesson,
    togglePlayPause: miniTogglePlay,
    skipBy: miniSkipBy,
    setPlaybackSpeed: miniSetSpeed,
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
  const accent = useMemo(
    () => getCategoryAccent(series?.category, palette),
    [series?.category, palette]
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
  const totalCount = series.lessons.length;
  const audioCount = series.lessons.filter((l) => l.mediaType !== 'document').length;
  const pdfCount = series.lessons.filter((l) => l.mediaType === 'document').length;
  const completedCount = series.lessons.filter(
    (l) => userData.lessonStates[l.id]?.completed
  ).length;
  const favoritesCount = series.lessons.filter(
    (l) => userData.lessonStates[l.id]?.favorite
  ).length;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const pdfLesson = series.lessons.find((l) => l.mediaType === 'document');
  const seriesCover = getPdfCoverForSeries(series.id);
  const firstLesson =
    series.lessons.find((l) => l.mediaType !== 'document') ?? series.lessons[0];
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
        params: {
          url: targetUrl,
          title: pdfLesson.title,
        },
      });
    } else {
      router.push({ pathname: '/(tabs)/library', params: { segment: 'pdf' } });
    }
  };

  const renderHeader = () => (
    <View style={styles.headerWrap}>
      {/* Clean Minimal Top Row (IlmFelagi style) */}
      <View style={styles.topActionRow}>
        <Pressable
          onPress={() => router.back()}
          style={[styles.circleNavBtn, { backgroundColor: palette.surface, borderColor: palette.border }]}
        >
          <Ionicons name="arrow-back" size={20} color={palette.text} />
        </Pressable>

        <Pressable
          onPress={() => setAscending((prev) => !prev)}
          style={[
            styles.sortPill,
            { backgroundColor: palette.surface, borderColor: palette.border, borderWidth: 1 },
          ]}
        >
          <Ionicons
            name={ascending ? 'arrow-up' : 'arrow-down'}
            size={13}
            color={palette.primary}
          />
          <Text style={[styles.sortText, { color: palette.primary }]}>
            {ascending
              ? isAm
                ? 'ከ 1 → መጨረሻ'
                : isAr
                ? 'من 1 ← الأخير'
                : `1 → ${totalCount}`
              : isAm
              ? 'ከ መጨረሻ → 1'
              : isAr
              ? 'من الأخير ← 1'
              : `${totalCount} → 1`}
          </Text>
        </Pressable>
      </View>

      {/* Clean Kitab Summary with Real PDF Page-1 Cover */}
      <View style={styles.heroClean}>
        <View style={styles.heroTopSplit}>
          {seriesCover ? (
            <Pressable
              onPress={handleOpenPdf}
              style={[styles.seriesCoverCard, CARD_ELEVATION, { borderColor: palette.gold }]}
              accessibilityRole="button"
            >
              <Image source={seriesCover} style={styles.seriesCoverImg} resizeMode="cover" />
              <View style={styles.seriesCoverBadge}>
                <Text style={styles.seriesCoverBadgeText}>PDF</Text>
              </View>
            </Pressable>
          ) : null}

          <View style={styles.heroMetaCol}>
            <MixedText weight="bold" style={[styles.heroTitle, { color: palette.text }]}>
              {series.title}
            </MixedText>

            <View style={styles.metaIconRow}>
              <Ionicons name="person-outline" size={15} color={palette.textMuted} />
              <Text style={[styles.sheikhLine, { color: palette.textMuted }]} numberOfLines={2}>
                {t('sheikhName')}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.pillsRow}>
          {series.category ? (
            <View style={[styles.metaChip, { backgroundColor: accent.soft }]}>
              <Ionicons name="layers-outline" size={13} color={accent.color} />
              <Text style={[styles.metaChipText, { color: accent.color }]}>{series.category}</Text>
            </View>
          ) : null}

          <View style={[styles.metaChip, { backgroundColor: palette.sapphireSoft }]}>
            <Ionicons name="headset-outline" size={13} color={palette.sapphire} />
            <Text style={[styles.metaChipText, { color: palette.sapphire }]}>
              {audioCount} {t('lessonsCount')}
            </Text>
          </View>

          {completedCount > 0 ? (
            <View style={[styles.metaChip, { backgroundColor: palette.emeraldSoft }]}>
              <Ionicons name="checkmark-circle-outline" size={13} color={palette.emerald} />
              <Text style={[styles.metaChipText, { color: palette.emerald }]}>
                {completedCount}/{totalCount} ({progressPct}%)
              </Text>
            </View>
          ) : null}
        </View>

        <View
          style={[
            styles.progressCard,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              borderWidth: 1,
              borderLeftWidth: 4,
              borderLeftColor: accent.color,
            },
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
            <Text style={[styles.progressPctText, { color: accent.color }]}>
              {progressPct}%
            </Text>
          </View>

          <View style={[styles.progressTrack, { backgroundColor: palette.surfaceElevated }]}>
            <View
              style={[
                styles.progressFill,
                { width: `${progressPct}%`, backgroundColor: accent.color },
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
                style={[styles.continueBtn, { backgroundColor: accent.color }]}
              >
                <Ionicons name="play-circle" size={16} color="#FFFFFF" />
                <Text style={styles.continueBtnText}>
                  {isAm ? 'ቀጥል' : isAr ? 'متابعة' : 'Continue'}
                </Text>
              </Pressable>
            </View>
          ) : null}
        </View>

        {/* Full-Width Stacked Action Buttons */}
        <View style={styles.stackedBtns}>
          {audioCount > 0 ? (
            <Pressable
              onPress={() => downloadSeries(series.id, series.lessons)}
              style={[styles.primaryFullBtn, { backgroundColor: palette.primary }]}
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
              style={[styles.primaryFullBtn, { backgroundColor: palette.primary }]}
            >
              <Ionicons name="play-circle-outline" size={18} color="#FFFFFF" />
              <Text style={styles.primaryFullBtnText}>{t('startLessonOne')}</Text>
            </Pressable>
          ) : null}

          <Pressable
            onPress={handleOpenPdf}
            style={[
              styles.outlineFullBtn,
              { backgroundColor: palette.goldSoft, borderColor: palette.gold },
            ]}
          >
            <Ionicons name="document-text-outline" size={17} color={palette.gold} />
            <Text style={[styles.outlineFullBtnText, { color: palette.text }]}>
              {isAm ? 'ኪታቡን ክፈት' : isAr ? 'افتح الكتاب' : t('openKitab')}
            </Text>
            <View style={[styles.volBadge, { borderColor: palette.gold }]}>
              <Text style={[styles.volBadgeText, { color: palette.gold }]}>
                {pdfCount > 0 ? `${pdfCount} PDF` : 'Library'}
              </Text>
            </View>
          </Pressable>
        </View>
      </View>

      {/* Section Title */}
      <View style={styles.sectionHeaderCol}>
        <Text style={[styles.sectionHeaderTitle, { color: palette.text }]}>
          {t('lessonsCount')}
        </Text>
        <Text style={[styles.sectionHeaderSub, { color: palette.textMuted }]}>
          {sortedLessons.length}{' '}
          {isAm ? 'የድምፅ ትምህርቶች' : isAr ? 'دروس صوتية' : t('lessonsCount')}
        </Text>
      </View>

      {/* Search Bar */}
      <View
        style={[
          styles.searchBox,
          CARD_ELEVATION,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        <Ionicons name="search" size={18} color={palette.primary} />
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

      {/* Filter Pills */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {(
          [
            { key: 'all', icon: 'apps', label: `${t('filterAll')} (${totalCount})` },
            { key: 'uncompleted', icon: 'hourglass-outline', label: t('filterUncompleted') },
            { key: 'completed', icon: 'checkmark-circle-outline', label: `${t('filterCompleted')} (${completedCount})` },
            { key: 'favorites', icon: 'star-outline', label: `${t('filterFavorites')} (${favoritesCount})` },
          ] as { key: SeriesFilter; icon: keyof typeof Ionicons.glyphMap; label: string }[]
        ).map((pill) => {
          const active = filter === pill.key;
          return (
            <Pressable
              key={pill.key}
              onPress={() => setFilter(pill.key)}
              style={[
                styles.filterPill,
                {
                  backgroundColor: active ? palette.primary : palette.surface,
                  borderColor: active ? palette.primary : palette.border,
                },
              ]}
            >
              <Ionicons
                name={pill.icon}
                size={14}
                color={active ? '#FFFFFF' : palette.primary}
              />
              <Text style={[styles.filterText, { color: active ? '#FFFFFF' : palette.text }]}>
                {pill.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <TopHeaderBar showBack />

      <FlatList
        data={sortedLessons}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={renderHeader}
        contentContainerStyle={styles.listContent}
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

      {/* Docked Bottom Mini-Player Bar (IlmFelagi style) */}
      {activeLesson ? (
        <View
          style={[
            styles.miniPlayer,
            {
              backgroundColor: palette.surface,
              borderTopColor: palette.border,
              paddingBottom: Math.max(insets.bottom, 10),
            },
          ]}
        >
          <View style={[styles.miniTrack, { backgroundColor: palette.surfaceElevated }]}>
            <View
              style={[
                styles.miniFill,
                {
                  width: `${
                    miniDuration > 0
                      ? Math.min(100, Math.round((miniTime / miniDuration) * 100))
                      : 0
                  }%`,
                  backgroundColor: palette.primary,
                },
              ]}
            />
          </View>

          <View style={styles.miniBody}>
            <Pressable
              onPress={miniTogglePlay}
              style={[styles.miniPlayBtn, { backgroundColor: palette.primary }]}
            >
              {miniBuffering ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons name={miniPlaying ? 'pause' : 'play'} size={20} color="#FFFFFF" />
              )}
            </Pressable>

            <View style={styles.miniRightCol}>
              <Pressable
                onPress={() =>
                  router.push({ pathname: '/lesson/[id]', params: { id: activeLesson.id } })
                }
                style={styles.miniTopInfo}
              >
                <MixedText weight="bold" style={[styles.miniTitle, { color: palette.text }]} numberOfLines={1}>
                  {activeLesson.title}
                </MixedText>
                <Text style={[styles.miniTime, { color: palette.textMuted }]}>
                  {formatDuration(miniTime)} / {miniDuration > 0 ? formatDuration(miniDuration) : '--:--'}
                </Text>
              </Pressable>

              <View style={styles.miniControlsRow}>
                <Pressable
                  disabled={!prevAudio}
                  onPress={() => {
                    if (prevAudio) {
                      playLesson(prevAudio, series.id, true);
                    }
                  }}
                  style={[styles.miniIconBtn, !prevAudio && { opacity: 0.35 }]}
                >
                  <Ionicons name="play-skip-back" size={18} color={palette.text} />
                </Pressable>

                <Pressable onPress={() => miniSkipBy(-15)} style={styles.miniIconBtn}>
                  <Ionicons name="play-back" size={18} color={palette.text} />
                </Pressable>

                <Pressable onPress={() => miniSkipBy(15)} style={styles.miniIconBtn}>
                  <Ionicons name="play-forward" size={18} color={palette.text} />
                </Pressable>

                <Pressable
                  disabled={!nextAudio}
                  onPress={() => {
                    if (nextAudio) {
                      playLesson(nextAudio, series.id, true);
                    }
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

                <Pressable
                  onPress={stopAndClear}
                  style={styles.miniIconBtn}
                >
                  <Ionicons name="close" size={20} color={palette.textMuted} />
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
  listContent: { padding: 16, flexGrow: 1, paddingBottom: 32 },
  headerWrap: { gap: 14, marginBottom: 12 },
  topActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  circleNavBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroClean: {
    gap: 10,
  },
  heroTopSplit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  heroMetaCol: {
    flex: 1,
    gap: 8,
  },
  seriesCoverCard: {
    width: 88,
    height: 122,
    borderRadius: 12,
    borderWidth: 2,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    position: 'relative',
  },
  seriesCoverImg: {
    width: '100%',
    height: '100%',
  },
  seriesCoverBadge: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    backgroundColor: 'rgba(6, 59, 50, 0.9)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  seriesCoverBadgeText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 9,
    color: '#FDE68A',
  },
  heroTitle: { fontSize: 20, lineHeight: 28 },
  metaIconRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sheikhLine: { fontFamily: FONT_FAMILY.medium, fontSize: 13, flex: 1 },
  pillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 16,
  },
  metaChipText: { fontFamily: FONT_FAMILY.bold, fontSize: 12 },
  progressCard: {
    borderRadius: 18,
    padding: 14,
    gap: 10,
    marginTop: 4,
  },
  progressTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressHeading: { fontFamily: FONT_FAMILY.bold, fontSize: 14 },
  progressSub: { fontFamily: FONT_FAMILY.regular, fontSize: 12, marginTop: 2 },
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
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  continueBtnText: { color: '#FFFFFF', fontFamily: FONT_FAMILY.bold, fontSize: 13 },
  stackedBtns: { gap: 10, marginTop: 6 },
  primaryFullBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 28,
  },
  primaryFullBtnText: { color: '#FFFFFF', fontFamily: FONT_FAMILY.bold, fontSize: 15 },
  outlineFullBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 28,
    borderWidth: 1,
  },
  outlineFullBtnText: { fontFamily: FONT_FAMILY.bold, fontSize: 14 },
  volBadge: {
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 2,
    borderRadius: 10,
  },
  volBadgeText: { fontFamily: FONT_FAMILY.bold, fontSize: 11 },
  sectionHeaderCol: { marginTop: 6, gap: 2 },
  sectionHeaderTitle: { fontFamily: FONT_FAMILY.bold, fontSize: 18 },
  sectionHeaderSub: { fontFamily: FONT_FAMILY.regular, fontSize: 12 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    gap: 8,
  },
  searchInput: { flex: 1, fontFamily: FONT_FAMILY.regular, fontSize: 14 },
  sortPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  sortText: { fontFamily: FONT_FAMILY.bold, fontSize: 12 },
  filterRow: { gap: 8 },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 1,
  },
  filterText: { fontFamily: FONT_FAMILY.bold, fontSize: 12 },
  miniPlayer: {
    borderTopWidth: 1,
    elevation: 10,
  },
  miniTrack: { height: 3, width: '100%' },
  miniFill: { height: '100%' },
  miniBody: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingTop: 10,
    gap: 12,
  },
  miniPlayBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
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
  miniTitle: { flex: 1, fontSize: 13 },
  miniTime: { fontFamily: FONT_FAMILY.medium, fontSize: 11 },
  miniControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  miniIconBtn: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  miniSpeedText: { fontFamily: FONT_FAMILY.bold, fontSize: 12 },
});
