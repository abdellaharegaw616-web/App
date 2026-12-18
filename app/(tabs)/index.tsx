import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MixedText } from '@/src/components/derse/MixedText';
import { SeriesCard } from '@/src/components/derse/SeriesCard';
import { EmptyView, LoadingView } from '@/src/components/derse/StateViews';
import { TopHeaderBar } from '@/src/components/derse/TopHeaderBar';
import { useDerse } from '@/src/context/DerseContext';
import { CARD_ELEVATION, FONT_FAMILY } from '@/src/theme/durusTheme';
import { searchAndSortSeries } from '@/src/utils/catalogMerge';

const DAILY_HADITHS = [
  {
    arabic: '«مَنْ سَلَكَ طَرِيقًا يَلْتَمِسُ فِيهِ عِلْمًا، سَهَّلَ اللَّهُ لَهُ بِهِ طَرِيقًا إِلَى الْجَنَّةِ»',
    am: 'እውቀትን (ሸርዓዊ ዒልምን) ለመፈለግ መንገድ የያዘ ሰው አላህ ወደ ጀነት የሚወስደውን መንገድ ያገራለታል። (ሶሒሕ ሙስሊም)',
    en: 'Whoever takes a path upon which to obtain knowledge, Allah makes the path to Paradise easy for him. (Sahih Muslim)',
    ar: 'من سلك طريقاً يلتمس فيه علماً سهّل الله له به طريقاً إلى الجنة (صحيح مسلم)',
  },
  {
    arabic: '«طَلَبُ الْعِلْمِ فَرِيضَةٌ عَلَى كُلِّ مُسْلِمٍ»',
    am: 'ዒልምን መፈለግ በእያንዳንዱ ሙስሊም ላይ ግዴታ ነው። (ኢብን ማጃህ)',
    en: 'Seeking knowledge is an obligation upon every Muslim. (Ibn Majah)',
    ar: 'طلب العلم فريضة على كل مسلم (رواه ابن ماجه)',
  },
  {
    arabic: '«خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ»',
    am: 'ከእናንተ መካከል በላጩ ቁርኣንን የተማረና ያስተማረ ነው። (ሶሒሕ አል-ቡኻሪ)',
    en: 'The best among you are those who learn the Quran and teach it. (Sahih al-Bukhari)',
    ar: 'خيركم من تعلم القرآن وعلمه (صحيح البخاري)',
  },
];

export default function HomeScreen() {
  const {
    catalog,
    userData,
    totalLessonsCount,
    isLoading,
    isRefreshing,
    lang,
    isDark,
    palette,
    t,
    refreshCatalog,
  } = useDerse();

  const isAm = lang === 'am';
  const isAr = lang === 'ar';
  const [query, setQuery] = useState('');
  const [hadithIdx, setHadithIdx] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const downloadedCount = Object.keys(userData.downloads).length;
  const pdfCount = useMemo(
    () =>
      catalog.series.reduce(
        (sum, s) => sum + s.lessons.filter((l) => l.mediaType === 'document').length,
        0
      ),
    [catalog.series]
  );
  const fatwaCount = useMemo(
    () =>
      catalog.series.reduce(
        (sum, s) =>
          sum +
          s.lessons.filter((l) =>
            /ፈትዋ|ጥያቄ|فتوى|fatwa|أجوبة/i.test(`${s.title} ${l.title}`)
          ).length,
        0
      ),
    [catalog.series]
  );

  const resumeLesson = (() => {
    const states = userData.lessonStates;
    for (const s of catalog.series) {
      for (const l of s.lessons) {
        const pos = states[l.id]?.lastPositionSec ?? 0;
        if (pos > 0) {
          return { lesson: l, pos };
        }
      }
    }
    return null;
  })();

  const filteredSeries = useMemo(() => {
    if (!query.trim()) return catalog.series.slice(0, 6);
    return searchAndSortSeries(catalog.series, query, 'series').slice(0, 10);
  }, [catalog.series, query]);

  const handleRefresh = async () => {
    setStatusMessage(null);
    const res = await refreshCatalog();
    if (res === 'updated') setStatusMessage(t('refreshSuccess'));
    else if (res === 'unavailable') setStatusMessage(t('refreshUnavailable'));
    else setStatusMessage(t('refreshError'));
  };

  if (isLoading) {
    return <LoadingView message={t('loading')} palette={palette} />;
  }

  const currentHadith = DAILY_HADITHS[hadithIdx % DAILY_HADITHS.length];

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <TopHeaderBar />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Sheikh Latamo-Style Dark Emerald Greeting Hero */}
        <View style={[styles.heroCard, CARD_ELEVATION, { backgroundColor: '#08332C' }]}>
          <View style={styles.heroHeaderRow}>
            <View style={styles.heroHeaderText}>
              <Text style={styles.salamText}>
                {isAm
                  ? 'አሰላሙ ዐለይኩም ወራሕመቱላሂ ወበረካቱሁ'
                  : isAr
                  ? 'السلام عليكم ورحمة الله وبركاته'
                  : 'Assalamu Alaikum Warahmatullahi Wabarakatuh'}
              </Text>
              <Text style={styles.welcomeTitle}>
                {userData.studentName
                  ? userData.studentName
                  : isAm
                  ? 'እንኳን በደህና መጡ፣ ጧሊበል ዒልም'
                  : isAr
                  ? 'مرحباً بك يا طالب العلم'
                  : 'Welcome, Seeker of Knowledge'}
              </Text>
              <MixedText style={styles.heroSubDesc} numberOfLines={2}>
                {catalog.channelTitle || t('sheikhName')}
              </MixedText>
            </View>
            <Image
              source={require('../../assets/images/sheikh-logo.jpg')}
              style={styles.heroLogo}
              resizeMode="cover"
            />
          </View>

          {/* 4 Stat Tiles */}
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statNum}>{totalLessonsCount}</Text>
              <Text style={styles.statLabel}>{t('lessonsCount')}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statNum}>{catalog.series.length}</Text>
              <Text style={styles.statLabel}>{t('seriesLabel')}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statNum}>{fatwaCount}</Text>
              <Text style={styles.statLabel}>{t('tabFatwa')}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statNum}>{pdfCount}</Text>
              <Text style={styles.statLabel}>PDF</Text>
            </View>
          </View>

          {/* Gold Start Listening + Dark Offline Button */}
          <View style={styles.heroActions}>
            <Pressable
              onPress={() => router.push('/(tabs)/library')}
              style={styles.heroGoldBtn}
            >
              <Ionicons name="play-circle" size={18} color="#08332C" />
              <Text style={styles.heroGoldText}>
                {isAm ? 'ደርስ መከታተል ጀምር' : isAr ? 'ابدأ الاستماع للدروس' : 'Start Listening'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => router.push('/(tabs)/downloads')}
              style={styles.heroGhostBtn}
            >
              <Ionicons name="cloud-done-outline" size={16} color="#FFFFFF" />
              <Text style={styles.heroGhostText}>
                {t('offlineLabel')} ({downloadedCount})
              </Text>
            </Pressable>
          </View>
        </View>

        {/* 3-Card Quick Browse Grid */}
        <View style={styles.quickGrid}>
          <Pressable
            onPress={() =>
              router.push({ pathname: '/(tabs)/library', params: { segment: 'categories' } })
            }
            style={[
              styles.quickTile,
              CARD_ELEVATION,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <View style={[styles.quickIconBox, { backgroundColor: palette.primarySoft }]}>
              <Ionicons name="grid-outline" size={20} color={palette.primary} />
            </View>
            <Text style={[styles.quickTitle, { color: palette.text }]} numberOfLines={1}>
              {isAm ? 'ምድቦች' : isAr ? 'التصنيفات' : 'Categories'}
            </Text>
            <Text style={[styles.quickSub, { color: palette.textMuted }]} numberOfLines={1}>
              {isAm ? '8 ዘርፎች' : isAr ? '8 أقسام' : '8 Topics'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() =>
              router.push({ pathname: '/(tabs)/library', params: { segment: 'series' } })
            }
            style={[
              styles.quickTile,
              CARD_ELEVATION,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <View style={[styles.quickIconBox, { backgroundColor: palette.primarySoft }]}>
              <Ionicons name="albums-outline" size={20} color={palette.primary} />
            </View>
            <Text style={[styles.quickTitle, { color: palette.text }]} numberOfLines={1}>
              {t('seriesLabel')}
            </Text>
            <Text style={[styles.quickSub, { color: palette.textMuted }]} numberOfLines={1}>
              {catalog.series.length} {isAm ? 'ኪታቦች' : isAr ? 'كتاب' : 'Books'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() =>
              router.push({ pathname: '/(tabs)/library', params: { segment: 'pdf' } })
            }
            style={[
              styles.quickTile,
              CARD_ELEVATION,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <View style={[styles.quickIconBox, { backgroundColor: palette.primarySoft }]}>
              <Ionicons name="document-text-outline" size={20} color={palette.primary} />
            </View>
            <Text style={[styles.quickTitle, { color: palette.text }]} numberOfLines={1}>
              {isAm ? 'ኪታቦች' : isAr ? 'الكتب PDF' : 'Kitab PDFs'}
            </Text>
            <Text style={[styles.quickSub, { color: palette.textMuted }]} numberOfLines={1}>
              {pdfCount} PDF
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
          <Ionicons name="search" size={18} color={palette.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('searchPlaceholder')}
            placeholderTextColor={palette.textMuted}
            style={[styles.searchInput, { color: palette.text }]}
          />
          {query ? (
            <Pressable onPress={() => setQuery('')}>
              <Ionicons name="close-circle" size={18} color={palette.textMuted} />
            </Pressable>
          ) : null}
        </View>

        {/* Library Sync Bar */}
        <View
          style={[
            styles.syncBar,
            CARD_ELEVATION,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View
            style={[
              styles.syncDot,
              { backgroundColor: isRefreshing ? '#F59E0B' : palette.success },
            ]}
          />
          <Text style={[styles.syncText, { color: palette.text }]} numberOfLines={1}>
            {statusMessage
              ? statusMessage
              : isRefreshing
              ? t('refreshing')
              : isAm
              ? 'የደርስ ማውጫ • ዝግጁ'
              : isAr
              ? 'مكتبة الدروس • جاهزة'
              : 'Lesson Library • Up to date'}
          </Text>
          <Pressable
            onPress={handleRefresh}
            disabled={isRefreshing}
            style={[styles.syncBtn, { borderColor: palette.border, backgroundColor: palette.primarySoft }]}
          >
            <Ionicons name="sync" size={15} color={palette.primary} />
          </Pressable>
        </View>

        {/* Student Dashboard Row */}
        <Pressable
          onPress={() => router.push('/dashboard')}
          style={[
            styles.dashRow,
            CARD_ELEVATION,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View style={[styles.dashIcon, { backgroundColor: palette.primarySoft }]}>
            <Ionicons name="stats-chart" size={18} color={palette.primary} />
          </View>
          <View style={styles.dashBody}>
            <Text style={[styles.dashTitle, { color: palette.text }]}>
              {isAm
                ? 'ግቦች፣ እድገት & Activity Graph'
                : isAr
                ? 'الأهداف والتقدم وسجل النشاط'
                : 'Goals, Progress & Activity Graph'}
            </Text>
            <Text style={[styles.dashSub, { color: palette.textMuted }]}>
              {isAm
                ? 'የጥናት ሰዓት፣ ሜዳሊያዎች እና ዕለታዊ ግቦች'
                : isAr
                ? 'ساعات الدراسة والأهداف اليومية'
                : 'Study minutes, streaks & daily goals'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
        </Pressable>

        {/* Daily Hadith / Knowledge Card */}
        <View
          style={[
            styles.hadithCard,
            CARD_ELEVATION,
            {
              backgroundColor: isDark ? '#132420' : '#FEFCE8',
              borderColor: isDark ? '#244A42' : '#FDE68A',
            },
          ]}
        >
          <View style={styles.hadithTop}>
            <View
              style={[
                styles.hadithBadge,
                { backgroundColor: isDark ? 'rgba(245, 158, 11, 0.18)' : '#FEF08A' },
              ]}
            >
              <Text
                style={[
                  styles.hadithBadgeText,
                  { color: isDark ? '#FDE68A' : '#854D0E' },
                ]}
              >
                ✨{' '}
                {isAm
                  ? 'የዕለቱ የዒልም መልዕክት'
                  : isAr
                  ? 'حديث اليوم في طلب العلم'
                  : 'Daily Knowledge Hadith'}
              </Text>
            </View>
            <Pressable onPress={() => setHadithIdx((i) => i + 1)}>
              <Text style={[styles.hadithNext, { color: isDark ? '#FDE68A' : '#92400E' }]}>
                {isAm ? 'ቀጣይ ›' : isAr ? 'التالي ›' : 'Next ›'}
              </Text>
            </Pressable>
          </View>

          <Text style={[styles.hadithArabic, { color: isDark ? '#FDE68A' : '#08332C' }]}>
            {currentHadith.arabic}
          </Text>
          <Text style={[styles.hadithTrans, { color: isDark ? '#D1FAE5' : '#475569' }]}>
            {isAm ? currentHadith.am : isAr ? currentHadith.ar : currentHadith.en}
          </Text>
        </View>

        {/* Continue Listening */}
        {resumeLesson ? (
          <Pressable
            onPress={() =>
              router.push({ pathname: '/lesson/[id]', params: { id: resumeLesson.lesson.id } })
            }
            style={[
              styles.resumeCard,
              CARD_ELEVATION,
              { backgroundColor: palette.surface, borderColor: palette.primary },
            ]}
          >
            <View style={[styles.resumePlayCircle, { backgroundColor: palette.primary }]}>
              <Ionicons name="play" size={16} color="#FFFFFF" />
            </View>
            <View style={styles.resumeTextWrap}>
              <Text style={[styles.resumeLabel, { color: palette.primary }]}>
                {t('resumeWhereLeft')}
              </Text>
              <MixedText weight="bold" style={[styles.resumeTitle, { color: palette.text }]} numberOfLines={1}>
                {resumeLesson.lesson.title}
              </MixedText>
            </View>
            <Ionicons name="chevron-forward" size={18} color={palette.primary} />
          </Pressable>
        ) : null}

        {/* Featured Series */}
        <Text style={[styles.sectionTitle, { color: palette.text }]}>
          {t('featuredSeries')}
        </Text>

        {filteredSeries.length === 0 ? (
          <EmptyView
            icon="cloud-download-outline"
            title={t('emptyCatalogTitle')}
            body={t('emptyCatalogBody')}
            palette={palette}
            actionLabel={t('refreshCatalog')}
            onAction={handleRefresh}
          />
        ) : (
          filteredSeries.map((s) => (
            <SeriesCard
              key={s.id}
              series={s}
              onPress={() => router.push({ pathname: '/series/[id]', params: { id: s.id } })}
            />
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 16, gap: 12, paddingBottom: 32 },
  heroCard: { borderRadius: 22, padding: 16, gap: 12 },
  heroHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroHeaderText: { flex: 1, gap: 4 },
  salamText: { color: '#FDE68A', fontFamily: FONT_FAMILY.bold, fontSize: 12 },
  welcomeTitle: { color: '#FFFFFF', fontFamily: FONT_FAMILY.bold, fontSize: 18, lineHeight: 24 },
  heroSubDesc: { color: '#A7F3D0', fontSize: 12, lineHeight: 18 },
  heroLogo: {
    width: 58,
    height: 58,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#D4AF37',
    backgroundColor: '#FFFFFF',
  },
  statsRow: { flexDirection: 'row', gap: 8 },
  statBox: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  statNum: { color: '#FFFFFF', fontFamily: FONT_FAMILY.bold, fontSize: 17 },
  statLabel: { color: '#D1FAE5', fontFamily: FONT_FAMILY.regular, fontSize: 11 },
  heroActions: { flexDirection: 'row', gap: 10 },
  heroGoldBtn: {
    flex: 1.3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FDE68A',
    paddingVertical: 11,
    borderRadius: 12,
  },
  heroGoldText: { color: '#08332C', fontFamily: FONT_FAMILY.bold, fontSize: 13 },
  heroGhostBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    backgroundColor: 'rgba(255,255,255,0.08)',
    paddingVertical: 11,
    borderRadius: 12,
  },
  heroGhostText: { color: '#FFFFFF', fontFamily: FONT_FAMILY.bold, fontSize: 12 },
  quickGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  quickTile: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    alignItems: 'center',
    gap: 6,
  },
  quickIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickTitle: { fontFamily: FONT_FAMILY.bold, fontSize: 13 },
  quickSub: { fontFamily: FONT_FAMILY.regular, fontSize: 11 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    height: 46,
    gap: 8,
  },
  searchInput: { flex: 1, fontFamily: FONT_FAMILY.regular, fontSize: 14 },
  syncBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  syncDot: { width: 8, height: 8, borderRadius: 4 },
  syncText: { flex: 1, fontFamily: FONT_FAMILY.medium, fontSize: 12 },
  syncBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  dashRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    gap: 12,
  },
  dashIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dashBody: { flex: 1, gap: 2 },
  dashTitle: { fontFamily: FONT_FAMILY.bold, fontSize: 14 },
  dashSub: { fontFamily: FONT_FAMILY.regular, fontSize: 11 },
  hadithCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  hadithTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  hadithBadge: {
    backgroundColor: '#FEF08A',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  hadithBadgeText: { color: '#854D0E', fontFamily: FONT_FAMILY.bold, fontSize: 11 },
  hadithNext: { color: '#0F766E', fontFamily: FONT_FAMILY.bold, fontSize: 12 },
  hadithArabic: {
    color: '#0B4F44',
    fontFamily: FONT_FAMILY.bold,
    fontSize: 16,
    lineHeight: 26,
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  hadithTrans: {
    color: '#374151',
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
  },
  resumeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 12,
    gap: 10,
  },
  resumePlayCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resumeTextWrap: { flex: 1, gap: 2 },
  resumeLabel: { fontFamily: FONT_FAMILY.bold, fontSize: 11 },
  resumeTitle: { fontSize: 14 },
  sectionTitle: { fontFamily: FONT_FAMILY.bold, fontSize: 17, marginTop: 4 },
});
