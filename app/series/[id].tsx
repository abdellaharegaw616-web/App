import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  BackHandler,
  FlatList,
  Image,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LessonRow } from '@/src/components/derse/LessonRow';
import { MixedText } from '@/src/components/derse/MixedText';
import { EmptyView, ErrorView, LoadingView } from '@/src/components/derse/StateViews';
import { TopHeaderBar } from '@/src/components/derse/TopHeaderBar';
import { useDerse } from '@/src/context/DerseContext';
import { useDownloads } from '@/src/hooks/useDownloads';
import { FONT_FAMILY } from '@/src/theme/durusTheme';
import { sortLessons } from '@/src/utils/catalogMerge';

export default function SeriesDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { catalog, userData, isLoading, palette, t } = useDerse();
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

  const totalCount = series.lessons.length;
  const completedCount = series.lessons.filter(
    (l) => userData.lessonStates[l.id]?.completed
  ).length;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const pdfLesson = series.lessons.find((l) => l.mediaType === 'document');
  const firstLesson = series.lessons[0];

  const sortedLessons = useMemo(
    () => sortLessons(series.lessons, ascending ? 'oldest' : 'newest'),
    [series.lessons, ascending]
  );

  const handleOpenPdf = () => {
    if (pdfLesson) {
      router.push({
        pathname: '/pdf-viewer',
        params: {
          url: pdfLesson.audioUrl ?? pdfLesson.embedUrl,
          title: pdfLesson.title,
        },
      });
    } else if (firstLesson) {
      router.push({ pathname: '/lesson/[id]', params: { id: firstLesson.id } });
    } else {
      Linking.openURL(`https://t.me/${catalog.channel}`);
    }
  };

  const renderHeader = () => (
    <View style={styles.headerWrap}>
      {/* ← Series back link */}
      <Pressable onPress={() => router.back()} style={styles.backRow}>
        <Ionicons name="arrow-back" size={18} color={palette.primary} />
        <Text style={[styles.backText, { color: palette.primary }]}>{t('seriesTab')}</Text>
      </Pressable>

      {/* Centered White Series Card */}
      <View
        style={[
          styles.heroCard,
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

        <View style={styles.badgeRow}>
          {series.category ? (
            <View style={[styles.catPill, { backgroundColor: palette.primarySoft }]}>
              <Text style={[styles.catPillText, { color: palette.primary }]}>
                {series.category}
              </Text>
            </View>
          ) : null}
          {series.orderingUncertain ? (
            <View style={[styles.catPill, { backgroundColor: '#FEF3C7' }]}>
              <Text style={[styles.catPillText, { color: '#92400E' }]}>
                Ordering needs review
              </Text>
            </View>
          ) : null}
        </View>

        <Text style={[styles.sheikhArabic, { color: palette.primary }]}>
          فضيلة الشيخ أبي ذر حسن الكومبولشي حفظه الله
        </Text>

        <Text style={[styles.heroDesc, { color: palette.textMuted }]}>
          {catalog.channelTitle || t('sheikhName')} • {totalCount} {t('lessonsCount')}
        </Text>

        <View style={[styles.countPill, { backgroundColor: palette.surfaceElevated }]}>
          <Text style={[styles.countPillText, { color: palette.text }]}>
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

        <View style={styles.heroButtons}>
          <Pressable
            onPress={() => downloadSeries(series.id, series.lessons)}
            style={[styles.downloadAllBtn, { backgroundColor: palette.primary }]}
          >
            <Ionicons name="cloud-download-outline" size={18} color="#FFFFFF" />
            <Text style={styles.heroBtnText}>{t('downloadSeries')}</Text>
          </Pressable>

          <Pressable onPress={handleOpenPdf} style={styles.openPdfBtn}>
            <Ionicons name="document-text-outline" size={18} color="#FFFFFF" />
            <Text style={styles.heroBtnText}>{t('openPdf')}</Text>
          </Pressable>
        </View>

        {series.telegramUrl ? (
          <Pressable
            onPress={() => Linking.openURL(series.telegramUrl!)}
            style={styles.tgSourceRow}
          >
            <Ionicons name="paper-plane-outline" size={14} color={palette.primary} />
            <Text style={[styles.tgSourceText, { color: palette.primary }]}>
              {t('openInTelegram')} ({series.telegramUrl.replace('https://', '')})
            </Text>
          </Pressable>
        ) : null}
      </View>

      {/* Lessons (N) + Sort Pill */}
      <View style={styles.listHeaderRow}>
        <Text style={[styles.listTitle, { color: palette.text }]}>
          {t('lessonsCount')} ({totalCount})
        </Text>

        <Pressable
          onPress={() => setAscending((prev) => !prev)}
          style={[
            styles.sortPill,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <Ionicons
            name={ascending ? 'arrow-up' : 'arrow-down'}
            size={14}
            color={palette.primary}
          />
          <Text style={[styles.sortText, { color: palette.primary }]}>
            {ascending ? `1 → ${totalCount || 'N'}` : `${totalCount || 'N'} → 1`}
          </Text>
        </Pressable>
      </View>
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
            index={ascending ? index : totalCount - 1 - index}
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
            actionLabel={series.telegramUrl ? t('openInTelegram') : undefined}
            onAction={series.telegramUrl ? () => Linking.openURL(series.telegramUrl!) : undefined}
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
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  backText: { fontFamily: FONT_FAMILY.bold, fontSize: 15 },
  heroCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    alignItems: 'center',
    gap: 10,
  },
  bookCover: {
    width: 112,
    height: 124,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#D4AF37',
    backgroundColor: '#FFFFFF',
  },
  heroTitle: {
    fontSize: 18,
    lineHeight: 25,
    textAlign: 'center',
  },
  sheikhArabic: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 14,
    textAlign: 'center',
  },
  heroDesc: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  countPill: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 12,
  },
  countPillText: { fontFamily: FONT_FAMILY.bold, fontSize: 12 },
  progressTrack: {
    width: '100%',
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 3 },
  heroButtons: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 4,
  },
  downloadAllBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
  },
  openPdfBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#F59E0B',
  },
  heroBtnText: { color: '#FFFFFF', fontFamily: FONT_FAMILY.bold, fontSize: 14 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
  catPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  catPillText: { fontFamily: FONT_FAMILY.bold, fontSize: 11 },
  tgSourceRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 4 },
  tgSourceText: { fontFamily: FONT_FAMILY.medium, fontSize: 12 },
  listHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  listTitle: { fontFamily: FONT_FAMILY.bold, fontSize: 17 },
  sortPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
  },
  sortText: { fontFamily: FONT_FAMILY.bold, fontSize: 12 },
});
