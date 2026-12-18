import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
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
import { LessonRow } from '@/src/components/derse/LessonRow';
import { MixedText } from '@/src/components/derse/MixedText';
import { EmptyView, ErrorView, LoadingView } from '@/src/components/derse/StateViews';
import { TopHeaderBar } from '@/src/components/derse/TopHeaderBar';
import { useDerse } from '@/src/context/DerseContext';
import { useDownloads } from '@/src/hooks/useDownloads';
import { CARD_ELEVATION, FONT_FAMILY } from '@/src/theme/durusTheme';
import { sortLessons } from '@/src/utils/catalogMerge';

type SeriesFilter = 'all' | 'uncompleted' | 'completed' | 'favorites';

const SERIES_HADITHS = [
  {
    arabic: '«طَلَبُ الْعِلْمِ فَرِيضَةٌ عَلَى كُلِّ مُسْلِمٍ»',
    am: '«ዕውቀትን መፈለግ በእያንዳንዱ ሙስሊም ላይ ግዴታ ነው።»',
    en: 'Seeking knowledge is an obligation upon every Muslim.',
    ar: '«طلب العلم فريضة على كل مسلم»',
  },
  {
    arabic: '«مَنْ يُرِدِ اللَّهُ بِهِ خَيْرًا يُفَقِّهْهُ فِي الدِّينِ»',
    am: '«አላህ መልካም የፈለገለትን ሰው በዲን ላይ ግንዛቤ ይሰጠዋል።»',
    en: 'Whomever Allah wills good for, He grants him understanding of the religion.',
    ar: '«من يرد الله به خيراً يفقهه في الدين»',
  },
];

export default function SeriesDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { catalog, userData, isLoading, lang, palette, t } = useDerse();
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
  const [hadithIdx, setHadithIdx] = useState(0);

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

  const totalDurationSec = series.lessons.reduce((sum, l) => sum + (l.durationSec ?? 0), 0);
  const totalHours = Math.floor(totalDurationSec / 3600);
  const totalMins = Math.floor((totalDurationSec % 3600) / 60);
  const totalSizeBytes = series.lessons.reduce((sum, l) => sum + (l.sizeBytes ?? 0), 0);
  const totalMb = Math.round(totalSizeBytes / (1024 * 1024));

  const pdfLesson = series.lessons.find((l) => l.mediaType === 'document');
  const firstLesson =
    series.lessons.find((l) => l.mediaType !== 'document') ?? series.lessons[0];

  const handleOpenPdf = () => {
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

  const currentHadith = SERIES_HADITHS[hadithIdx % SERIES_HADITHS.length];

  const renderHeader = () => (
    <View style={styles.headerWrap}>
      {/* Back Link Row (Sheikh Latamo style) */}
      <Pressable onPress={() => router.back()} style={styles.backLinkRow}>
        <Ionicons name="arrow-back" size={18} color={palette.primary} />
        <Text style={[styles.backLinkText, { color: palette.primary }]}>
          {isAm ? 'ተከታታይ ትምህርቶች' : isAr ? 'الدروس المتسلسلة' : 'Series Lessons'}
        </Text>
      </Pressable>

      {/* Clean Centered Kitab Hero Card (Sheikh Latamo style) */}
      <View
        style={[
          styles.heroCard,
          CARD_ELEVATION,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        <Image
          source={require('../../assets/images/sheikh-logo.jpg')}
          style={styles.bookCover}
          resizeMode="cover"
        />

        <MixedText weight="bold" style={[styles.heroTitle, { color: palette.text }]}>
          {series.title}
        </MixedText>

        <Text style={[styles.sheikhArabic, { color: palette.primary }]}>
          فضيلة الشيخ أبي ذر بن حسن الولوي حفظه الله
        </Text>

        <Text style={[styles.heroSubText, { color: palette.textMuted }]}>
          {isAm
            ? `በሸይኽ አቡ ዘር ሐሰን አል-ኮምቦልቻ የተሰጠ ተከታታይ ደርስ። አጠቃላይ ${audioCount} ክፍሎች${pdfCount > 0 ? ` እና ${pdfCount} PDF` : ''}።`
            : isAr
            ? `دروس متسلسلة للشيخ أبي ذر بن حسن الولوي حفظه الله • ${audioCount} درساً`
            : `Series by ${t('sheikhName')} • ${audioCount} ${t('lessonsCount')}${pdfCount > 0 ? ` • ${pdfCount} PDF` : ''}`}
        </Text>

        <View style={[styles.countPill, { backgroundColor: palette.surfaceElevated }]}>
          <Text style={[styles.countPillText, { color: palette.textMuted }]}>
            {completedCount} / {totalCount} {t('lessonsCount')}
          </Text>
        </View>

        <View style={[styles.progressTrack, { backgroundColor: palette.surfaceElevated }]}>
          <View
            style={[
              styles.progressFill,
              { width: `${progressPct}%`, backgroundColor: palette.primary },
            ]}
          />
        </View>

        {/* Primary Action Buttons */}
        <View style={styles.heroButtons}>
          {audioCount > 0 ? (
            <Pressable
              onPress={() => downloadSeries(series.id, series.lessons)}
              style={[styles.downloadAllBtn, { backgroundColor: palette.primary }]}
            >
              <Ionicons name="cloud-download-outline" size={18} color="#FFFFFF" />
              <Text style={styles.heroBtnText}>
                {isAm ? 'ሁሉንም አውርድ' : isAr ? 'تحميل الكل' : t('downloadSeries')}
              </Text>
            </Pressable>
          ) : firstLesson ? (
            <Pressable
              onPress={() =>
                router.push({ pathname: '/lesson/[id]', params: { id: firstLesson.id } })
              }
              style={[styles.downloadAllBtn, { backgroundColor: palette.primary }]}
            >
              <Ionicons name="play-circle" size={18} color="#FFFFFF" />
              <Text style={styles.heroBtnText}>{t('startLessonOne')}</Text>
            </Pressable>
          ) : null}

          <Pressable onPress={handleOpenPdf} style={styles.openPdfBtn}>
            <Ionicons name="document-text-outline" size={17} color="#FFFFFF" />
            <Text style={styles.heroBtnText}>
              {isAm ? 'ኪታብ (PDF)' : isAr ? 'الكتاب (PDF)' : t('openKitab')}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Section Title + Sort Pill (Sheikh Latamo style) */}
      <View style={styles.sectionHeaderRow}>
        <Text style={[styles.sectionHeaderTitle, { color: palette.text }]}>
          {t('lessonsCount')} ({sortedLessons.length})
        </Text>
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
            downloadProgress={progressMap[item.id]}
            onPress={() =>
              router.push({ pathname: '/lesson/[id]', params: { id: item.id } })
            }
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  listContent: { padding: 14, flexGrow: 1, paddingBottom: 32 },
  headerWrap: { gap: 12, marginBottom: 12 },
  backLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 2,
  },
  backLinkText: { fontFamily: FONT_FAMILY.bold, fontSize: 15 },
  heroCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
    alignItems: 'center',
    gap: 10,
  },
  bookCover: {
    width: 132,
    height: 132,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#D4AF37',
    backgroundColor: '#FFFFFF',
  },
  heroTitle: { fontSize: 18, lineHeight: 26, textAlign: 'center', marginTop: 4 },
  sheikhArabic: { fontFamily: FONT_FAMILY.bold, fontSize: 14, textAlign: 'center' },
  heroSubText: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    lineHeight: 19,
    textAlign: 'center',
  },
  countPill: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 14,
  },
  countPillText: { fontFamily: FONT_FAMILY.bold, fontSize: 12 },
  progressTrack: {
    width: '100%',
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 3 },
  heroButtons: { flexDirection: 'row', gap: 10, width: '100%', marginTop: 4 },
  downloadAllBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 14,
  },
  openPdfBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#F59E0B',
    paddingVertical: 12,
    borderRadius: 14,
  },
  heroBtnText: { color: '#FFFFFF', fontFamily: FONT_FAMILY.bold, fontSize: 13 },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  sectionHeaderTitle: { fontFamily: FONT_FAMILY.bold, fontSize: 16 },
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
});
