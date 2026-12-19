import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MixedText } from '@/src/components/derse/MixedText';
import { EmptyView } from '@/src/components/derse/StateViews';
import { TopHeaderBar } from '@/src/components/derse/TopHeaderBar';
import { useDerse } from '@/src/context/DerseContext';
import { useDownloads } from '@/src/hooks/useDownloads';
import { FONT_FAMILY, getCategoryAccent } from '@/src/theme/durusTheme';
import { DerseLesson, DerseSeries, SeriesCategory } from '@/src/types/derse';
import { formatBytes, searchAndSortSeries } from '@/src/utils/catalogMerge';
import { isRemoteHttpUrl, showDownloadFirstAlert } from '@/src/utils/offlineGuard';

type LibrarySegment = 'categories' | 'series' | 'pdf';

interface CategoryTile {
  key: SeriesCategory;
  titleAm: string;
  titleEn: string;
  titleAr: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconBg: string;
  iconColor: string;
}

const CATEGORY_TILES: CategoryTile[] = [
  {
    key: 'Aqeedah / Tawheed',
    titleAm: 'ዐቂዳ እና ተውሒድ',
    titleEn: 'Aqeedah / Tawheed',
    titleAr: 'العقيدة والتوحيد',
    icon: 'shield-checkmark',
    iconBg: '#CCFBF1',
    iconColor: '#0F766E',
  },
  {
    key: 'Hadith',
    titleAm: 'ሐዲስ እና ሙስጠለሕ',
    titleEn: 'Hadith',
    titleAr: 'الحديث والمصطلح',
    icon: 'chatbubble-ellipses',
    iconBg: '#FFEDD5',
    iconColor: '#C2410C',
  },
  {
    key: 'Fiqh',
    titleAm: 'ፊቅህ እና ሕግጋት',
    titleEn: 'Fiqh',
    titleAr: 'الفقه والأحكام',
    icon: 'scale',
    iconBg: '#DBEAFE',
    iconColor: '#1D4ED8',
  },
  {
    key: 'Usul al-Fiqh',
    titleAm: 'ኡሱሉል ፊቅህ',
    titleEn: 'Usul al-Fiqh',
    titleAr: 'أصول الفقه',
    icon: 'git-branch',
    iconBg: '#EDE9FE',
    iconColor: '#6D28D9',
  },
  {
    key: 'Arabic Language',
    titleAm: 'የዓረብኛ ቋንቋ',
    titleEn: 'Arabic Language',
    titleAr: 'اللغة العربية',
    icon: 'language',
    iconBg: '#E0F2FE',
    iconColor: '#0369A1',
  },
  {
    key: 'Tafsir & Tajweed',
    titleAm: 'ተፍሲር እና ተጅዊድ',
    titleEn: 'Tafsir & Tajweed',
    titleAr: 'التفسير والتجويد',
    icon: 'book',
    iconBg: '#DCFCE7',
    iconColor: '#15803D',
  },
  {
    key: 'Manhaj',
    titleAm: 'መንሀጅ እና ረድ',
    titleEn: 'Manhaj',
    titleAr: 'المنهج والردود',
    icon: 'compass',
    iconBg: '#E0E7FF',
    iconColor: '#4338CA',
  },
  {
    key: 'Other Studies',
    titleAm: 'ሌሎች ትምህርቶች',
    titleEn: 'Other Studies',
    titleAr: 'متفرقات',
    icon: 'library',
    iconBg: '#FCE7F3',
    iconColor: '#BE185D',
  },
];

export default function LibraryScreen() {
  const { segment: initialSegment } = useLocalSearchParams<{ segment?: string }>();
  const { catalog, userData, lang, palette, t, updateSettings } = useDerse();
  const { downloads, downloadLesson } = useDownloads();

  const [selectedSegment, setSelectedSegment] = useState<LibrarySegment | null>(null);
  const segment: LibrarySegment =
    selectedSegment ??
    (initialSegment === 'pdf' || initialSegment === 'series' ? initialSegment : 'categories');
  const setSegment = (next: LibrarySegment) => setSelectedSegment(next);
  const [query, setQuery] = useState('');
  const [selectedCategoryKey, setSelectedCategoryKey] = useState<string | null>(null);

  const pdfLessons = useMemo(() => {
    const list: { seriesId: string; lesson: DerseLesson }[] = [];
    for (const s of catalog.series) {
      for (const l of s.lessons) {
        if (l.mediaType === 'document') {
          list.push({ seriesId: s.id, lesson: l });
        }
      }
    }
    if (!query.trim()) return list;
    const q = query.trim().toLowerCase();
    return list.filter(
      (item) =>
        item.lesson.title.toLowerCase().includes(q) ||
        item.lesson.textNotes.toLowerCase().includes(q)
    );
  }, [catalog.series, query]);

  const selectedCategory = useMemo(
    () => CATEGORY_TILES.find((c) => c.key === selectedCategoryKey) ?? null,
    [selectedCategoryKey]
  );

  const filteredSeries = useMemo(() => {
    const base = searchAndSortSeries(catalog.series, query, 'series');
    const byCat = selectedCategory
      ? base.filter((s) => (s.category ?? 'Other Studies') === selectedCategory.key)
      : base;
    return [...byCat].sort((a, b) => {
      const aHas = a.lessons.length > 0 ? 0 : 1;
      const bHas = b.lessons.length > 0 ? 0 : 1;
      return aHas - bHas;
    });
  }, [catalog.series, query, selectedCategory]);

  const countForCategory = (catKey: SeriesCategory) => {
    let seriesCount = 0;
    let lessonCount = 0;
    for (const s of catalog.series) {
      if ((s.category ?? 'Other Studies') === catKey) {
        seriesCount += 1;
        lessonCount += s.lessons.length;
      }
    }
    return { seriesCount, lessonCount };
  };

  const renderSeriesRow = ({ item }: { item: DerseSeries }) => {
    const completed = item.lessons.filter((l) => userData.lessonStates[l.id]?.completed).length;
    const accent = getCategoryAccent(item.category, palette);
    return (
      <Pressable
        onPress={() => router.push({ pathname: '/series/[id]', params: { id: item.id } })}
        style={[
          styles.seriesCard,
          {
            backgroundColor: palette.surface,
            borderColor: palette.border,
            borderLeftWidth: 4,
            borderLeftColor: accent.color,
          },
        ]}
      >
        <View style={[styles.bookCover, { backgroundColor: accent.spine }]}>
          <View style={styles.bookCircle}>
            <Ionicons name="book-outline" size={18} color="#FDE68A" />
          </View>
          <Text style={styles.bookCoverText} numberOfLines={2}>
            {item.title}
          </Text>
        </View>

        <View style={styles.seriesBody}>
          <MixedText weight="bold" style={[styles.seriesTitle, { color: palette.text }]} numberOfLines={2}>
            {item.title}
          </MixedText>
          <View style={styles.seriesMetaRow}>
            {item.category ? (
              <View style={[styles.seriesCatPill, { backgroundColor: accent.soft }]}>
                <Text style={[styles.seriesCatText, { color: accent.color }]}>
                  {item.category}
                </Text>
              </View>
            ) : null}
            <Text style={[styles.seriesCount, { color: palette.textMuted }]}>
              {completed} / {item.lessons.length} {t('lessonsCount')}
            </Text>
          </View>
        </View>

        <Ionicons name="chevron-forward" size={20} color={accent.color} />
      </Pressable>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <TopHeaderBar />

      {/* Segmented Control */}
      <View style={styles.segmentWrap}>
        <View style={[styles.segmentBar, { backgroundColor: palette.surfaceElevated }]}>
          {(
            [
              { key: 'categories', label: t('categoriesTab') },
              { key: 'series', label: t('seriesTab') },
              { key: 'pdf', label: `PDF (${pdfLessons.length})` },
            ] as { key: LibrarySegment; label: string }[]
          ).map((tab) => {
            const active = segment === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => setSegment(tab.key)}
                style={[
                  styles.segmentBtn,
                  active && { backgroundColor: palette.surface },
                ]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    { color: active ? palette.primary : palette.textMuted },
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {segment === 'categories' ? (
        <ScrollView contentContainerStyle={styles.gridContent}>
          <View style={styles.grid}>
            {CATEGORY_TILES.map((cat) => {
              const { seriesCount, lessonCount } = countForCategory(cat.key);
              const accent = getCategoryAccent(cat.key, palette);
              return (
                <Pressable
                  key={cat.key}
                  onPress={() => {
                    setQuery('');
                    setSelectedCategoryKey(cat.key);
                    setSegment('series');
                  }}
                  style={[
                    styles.catCard,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.border,
                      borderTopWidth: 3,
                      borderTopColor: accent.color,
                    },
                  ]}
                >
                  <View style={[styles.catIconCircle, { backgroundColor: accent.soft }]}>
                    <Ionicons name={cat.icon} size={22} color={accent.color} />
                  </View>
                  <Text style={[styles.catTitle, { color: palette.text }]} numberOfLines={2}>
                    {lang === 'am' ? cat.titleAm : lang === 'ar' ? cat.titleAr : cat.titleEn}
                  </Text>
                  <Text style={[styles.catCount, { color: accent.color }]}>
                    {seriesCount} {t('seriesLabel')} • {lessonCount} {t('lessonsCount')}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      ) : null}

      {segment === 'series' ? (
        <View style={styles.flex1}>
          <View style={[styles.searchBox, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Ionicons name="search" size={18} color={palette.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={t('filterSeriesPlaceholder')}
              placeholderTextColor={palette.textMuted}
              style={[styles.searchInput, { color: palette.text }]}
            />
          </View>

          {selectedCategory ? (
            <View style={styles.activeFilterWrap}>
              <Pressable
                onPress={() => setSelectedCategoryKey(null)}
                style={[styles.activeFilterChip, { backgroundColor: palette.primarySoft }]}
              >
                <Text style={[styles.activeFilterText, { color: palette.primary }]}>
                  {lang === 'am'
                    ? selectedCategory.titleAm
                    : lang === 'ar'
                    ? selectedCategory.titleAr
                    : selectedCategory.titleEn}{' '}
                  ✕
                </Text>
              </Pressable>
            </View>
          ) : null}

          <FlatList
            data={filteredSeries}
            keyExtractor={(s) => s.id}
            contentContainerStyle={styles.listContent}
            initialNumToRender={12}
            maxToRenderPerBatch={10}
            windowSize={7}
            removeClippedSubviews={true}
            renderItem={renderSeriesRow}
            ListEmptyComponent={
              <EmptyView
                title={t('emptyCatalogTitle')}
                body={t('emptyCatalogBody')}
                palette={palette}
              />
            }
          />
        </View>
      ) : null}

      {segment === 'pdf' ? (
        <View style={styles.flex1}>
          <View style={[styles.searchBox, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Ionicons name="search" size={18} color={palette.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={t('filterPdfPlaceholder')}
              placeholderTextColor={palette.textMuted}
              style={[styles.searchInput, { color: palette.text }]}
            />
          </View>

          <FlatList
            data={pdfLessons}
            keyExtractor={(item) => item.lesson.id}
            contentContainerStyle={styles.listContent}
            initialNumToRender={12}
            maxToRenderPerBatch={10}
            windowSize={7}
            removeClippedSubviews={true}
            renderItem={({ item }) => {
              const dl = Boolean(downloads[item.lesson.id]);
              return (
                <View style={[styles.pdfCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
                  <View style={styles.pdfTop}>
                    <View style={styles.pdfIconBox}>
                      <Ionicons name="document-text" size={24} color="#DC2626" />
                    </View>
                    <View style={styles.pdfMeta}>
                      <MixedText weight="bold" style={[styles.seriesTitle, { color: palette.text }]}>
                        {item.lesson.title}
                      </MixedText>
                      <Text style={[styles.seriesCount, { color: palette.textMuted }]}>
                        {item.lesson.sizeBytes ? formatBytes(item.lesson.sizeBytes) : 'PDF'} •{' '}
                        {item.lesson.date ? item.lesson.date.slice(0, 10) : `#${item.lesson.postId}`}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.pdfBtns}>
                    <Pressable
                      onPress={() => {
                        const localUri = downloads[item.lesson.id]?.localUri;
                        const targetUrl = localUri || item.lesson.audioUrl || item.lesson.embedUrl;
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
                                    params: { url: targetUrl, title: item.lesson.title },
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
                            title: item.lesson.title,
                          },
                        });
                      }}
                      style={[styles.pdfOpenBtn, { backgroundColor: palette.primary }]}
                    >
                      <Ionicons name="open-outline" size={16} color="#FFFFFF" />
                      <Text style={styles.pdfOpenText}>
                        {t('openPdf')}
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => downloadLesson(item.seriesId, item.lesson)}
                      disabled={!item.lesson.audioUrl || dl}
                      style={[styles.pdfSaveBtn, { borderColor: palette.border }]}
                    >
                      <Ionicons name="cloud-download-outline" size={16} color={palette.primary} />
                      <Text style={[styles.pdfSaveText, { color: palette.primary }]}>
                        {dl ? t('downloaded') : t('saveOffline')}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              );
            }}
            ListEmptyComponent={
              <EmptyView
                icon="document-text-outline"
                title={t('noPdfsYet')}
                body={t('emptyCatalogBody')}
                palette={palette}
              />
            }
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex1: { flex: 1 },
  segmentWrap: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 6 },
  segmentBar: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 11,
    alignItems: 'center',
  },
  segmentText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 13,
  },
  gridContent: { padding: 16, paddingBottom: 32 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  catCard: {
    width: '48%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  catIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catTitle: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 15,
    lineHeight: 21,
  },
  catCount: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 4,
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONT_FAMILY.regular,
    fontSize: 14,
  },
  activeFilterWrap: {
    paddingHorizontal: 16,
    paddingTop: 6,
    flexDirection: 'row',
  },
  activeFilterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
  },
  activeFilterText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 12,
  },
  listContent: { padding: 16, gap: 12, flexGrow: 1 },
  seriesCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
  },
  bookCover: {
    width: 68,
    height: 68,
    borderRadius: 12,
    padding: 6,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  bookCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D4AF37',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookCoverText: {
    color: '#D1FAE5',
    fontFamily: FONT_FAMILY.regular,
    fontSize: 9,
    textAlign: 'center',
  },
  seriesBody: { flex: 1, gap: 3 },
  seriesTitle: { fontSize: 15, lineHeight: 21 },
  seriesMetaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  seriesCatPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  seriesCatText: { fontFamily: FONT_FAMILY.bold, fontSize: 11 },
  seriesCount: { fontFamily: FONT_FAMILY.regular, fontSize: 12 },
  pdfCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  pdfTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  pdfIconBox: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pdfMeta: { flex: 1, gap: 4 },
  pdfBtns: { flexDirection: 'row', gap: 10 },
  pdfOpenBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
  },
  pdfOpenText: { color: '#FFFFFF', fontFamily: FONT_FAMILY.bold, fontSize: 13 },
  pdfSaveBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  pdfSaveText: { fontFamily: FONT_FAMILY.bold, fontSize: 13 },
});
