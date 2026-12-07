import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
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
import { FONT_FAMILY } from '@/src/theme/durusTheme';
import { DerseLesson, DerseSeries } from '@/src/types/derse';
import { formatBytes, searchAndSortSeries } from '@/src/utils/catalogMerge';

type LibrarySegment = 'categories' | 'series' | 'pdf';

interface CategoryTile {
  key: string;
  titleAm: string;
  titleEn: string;
  titleAr: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconBg: string;
  iconColor: string;
  pattern: RegExp;
}

const CATEGORY_TILES: CategoryTile[] = [
  {
    key: 'aqeedah',
    titleAm: 'ዐቂዳ እና ተውሒድ',
    titleEn: 'Aqeedah & Creed',
    titleAr: 'العقيدة والتوحيد',
    icon: 'shield-checkmark',
    iconBg: '#CCFBF1',
    iconColor: '#0F766E',
    pattern: /ተው[ሒሂ]ድ|ዐቂዳ|አቂዳ|عقيدة|توحيد|aqeedah|tawhid/i,
  },
  {
    key: 'manhaj',
    titleAm: 'መንሀጅ እና ሱንና',
    titleEn: 'Manhaj & Methodology',
    titleAr: 'المنهج والسنة',
    icon: 'compass',
    iconBg: '#E0E7FF',
    iconColor: '#4338CA',
    pattern: /መንሀጅ|ሱንና|منهج|سنة|manhaj|sunnah/i,
  },
  {
    key: 'tafsir',
    titleAm: 'ቁርኣን እና ተፍሲር',
    titleEn: 'Quran & Tafsir',
    titleAr: 'القرآن والتفسير',
    icon: 'book',
    iconBg: '#DCFCE7',
    iconColor: '#15803D',
    pattern: /ተፍሲር|ቁርኣን|تفسير|قرآن|tafsir|quran/i,
  },
  {
    key: 'hadith',
    titleAm: 'የሐዲስ ሳይንስ',
    titleEn: 'Hadith Sciences',
    titleAr: 'علوم الحديث',
    icon: 'chatbubble-ellipses',
    iconBg: '#FFEDD5',
    iconColor: '#C2410C',
    pattern: /ሐዲስ|አርበ|حديث|أربعين|hadith/i,
  },
  {
    key: 'fiqh',
    titleAm: 'ፊቅህ እና ሕግጋት',
    titleEn: 'Fiqh & Rulings',
    titleAr: 'الفقه والأحكام',
    icon: 'scale',
    iconBg: '#DBEAFE',
    iconColor: '#1D4ED8',
    pattern: /ፊቅህ|አሕካም|فقه|أحكام|fiqh/i,
  },
  {
    key: 'khutbah',
    titleAm: 'የጁሙዓ ኹጥባዎች',
    titleEn: 'Friday Sermons',
    titleAr: 'خطب الجمعة',
    icon: 'megaphone',
    iconBg: '#FEE2E2',
    iconColor: '#DC2626',
    pattern: /ኹጥባ|ጁሙዓ|خطبة|khutbah/i,
  },
  {
    key: 'dawa',
    titleAm: 'የአማርኛ ዳዕዋ',
    titleEn: 'Amharic Dawa & Advice',
    titleAr: 'الدعوة والمواعظ',
    icon: 'language',
    iconBg: '#E0F2FE',
    iconColor: '#0369A1',
    pattern: /ዳዕዋ|ምክር|ንግግር|dawa|advice/i,
  },
  {
    key: 'tazkiyah',
    titleAm: 'ልብ አለስላሽ',
    titleEn: 'Heart-Softening',
    titleAr: 'الرقائق وتزكية النفس',
    icon: 'sparkles',
    iconBg: '#FCE7F3',
    iconColor: '#BE185D',
    pattern: /ተዝኪያ|ልብ|ሷሊሒን|رقائق|tazkiyah/i,
  },
];

export default function LibraryScreen() {
  const { catalog, userData, lang, palette, t } = useDerse();
  const { downloads, downloadLesson } = useDownloads();

  const [segment, setSegment] = useState<LibrarySegment>('categories');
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
    if (!selectedCategory) return base;
    return base.filter(
      (s) =>
        selectedCategory.pattern.test(s.title) ||
        s.lessons.some(
          (l) =>
            selectedCategory.pattern.test(l.title) ||
            selectedCategory.pattern.test(l.textNotes)
        )
    );
  }, [catalog.series, query, selectedCategory]);

  const countForCategory = (pattern: RegExp) => {
    let count = 0;
    for (const s of catalog.series) {
      if (pattern.test(s.title)) {
        count += s.lessons.length;
      } else {
        count += s.lessons.filter(
          (l) => pattern.test(l.title) || pattern.test(l.textNotes)
        ).length;
      }
    }
    return count;
  };

  const renderSeriesRow = ({ item }: { item: DerseSeries }) => {
    const completed = item.lessons.filter((l) => userData.lessonStates[l.id]?.completed).length;
    return (
      <Pressable
        onPress={() => router.push({ pathname: '/series/[id]', params: { id: item.id } })}
        style={[styles.seriesCard, { backgroundColor: palette.surface, borderColor: palette.border }]}
      >
        <View style={[styles.bookCover, { backgroundColor: '#0B4F44' }]}>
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
          <Text style={[styles.seriesSub, { color: palette.primary }]}>
            {catalog.channelTitle || 'ሸይኽ አቡ ዘር ሐሰን'}
          </Text>
          <Text style={[styles.seriesCount, { color: palette.textMuted }]}>
            {completed} / {item.lessons.length} {t('lessonsCount')}
          </Text>
        </View>

        <Ionicons name="chevron-forward" size={20} color={palette.textMuted} />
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
              const count = countForCategory(cat.pattern);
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
                    { backgroundColor: palette.surface, borderColor: palette.border },
                  ]}
                >
                  <View style={[styles.catIconCircle, { backgroundColor: cat.iconBg }]}>
                    <Ionicons name={cat.icon} size={22} color={cat.iconColor} />
                  </View>
                  <Text style={[styles.catTitle, { color: palette.text }]} numberOfLines={2}>
                    {lang === 'am' ? cat.titleAm : lang === 'ar' ? cat.titleAr : cat.titleEn}
                  </Text>
                  <Text style={[styles.catCount, { color: palette.textMuted }]}>
                    {count} {t('lessonsCount')}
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
                      onPress={() =>
                        router.push({
                          pathname: '/pdf-viewer',
                          params: {
                            url: item.lesson.audioUrl ?? item.lesson.embedUrl,
                            title: item.lesson.title,
                          },
                        })
                      }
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
  seriesSub: { fontFamily: FONT_FAMILY.medium, fontSize: 12 },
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
