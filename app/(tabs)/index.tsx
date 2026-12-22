import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Image,
  Linking,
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
import { isRemoteHttpUrl, showDownloadFirstAlert } from '@/src/utils/offlineGuard';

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
    updateSettings,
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
        {/* Layered Jewel-Toned Emerald & Gold Hero Banner */}
        <View
          style={[
            styles.heroCard,
            CARD_ELEVATION,
            { backgroundColor: palette.heroBg, borderColor: palette.heroBorder },
          ]}
        >
          <View style={[styles.heroOrbA, { backgroundColor: palette.heroGlowA }]} />
          <View style={[styles.heroOrbB, { backgroundColor: palette.heroGlowB }]} />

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
                {t('sheikhName')}
              </MixedText>
            </View>
            <View style={styles.heroLogoRing}>
              <Image
                source={require('../../assets/images/sheikh-logo.jpg')}
                style={styles.heroLogo}
                resizeMode="cover"
              />
            </View>
          </View>

          {/* 4 Color-Tinted Glass Stat Tiles */}
          <View style={styles.statsRow}>
            <View style={[styles.statBox, { borderColor: 'rgba(251, 191, 36, 0.35)' }]}>
              <Text style={[styles.statNum, { color: '#FDE68A' }]}>{totalLessonsCount}</Text>
              <Text style={styles.statLabel}>{t('lessonsCount')}</Text>
            </View>
            <View style={[styles.statBox, { borderColor: 'rgba(45, 212, 191, 0.35)' }]}>
              <Text style={[styles.statNum, { color: '#5EEAD4' }]}>{catalog.series.length}</Text>
              <Text style={styles.statLabel}>{t('seriesLabel')}</Text>
            </View>
            <View style={[styles.statBox, { borderColor: 'rgba(167, 139, 250, 0.35)' }]}>
              <Text style={[styles.statNum, { color: '#C4B5FD' }]}>{fatwaCount}</Text>
              <Text style={styles.statLabel}>{t('tabFatwa')}</Text>
            </View>
            <View style={[styles.statBox, { borderColor: 'rgba(96, 165, 250, 0.35)' }]}>
              <Text style={[styles.statNum, { color: '#93C5FD' }]}>{pdfCount}</Text>
              <Text style={styles.statLabel}>PDF</Text>
            </View>
          </View>

          {/* Glowing Gold Start Listening + Glass Offline Button */}
          <View style={styles.heroActions}>
            <Pressable
              onPress={() => router.push('/(tabs)/library')}
              style={styles.heroGoldBtn}
            >
              <Ionicons name="play-circle" size={18} color="#063B32" />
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

        {/* Colorful 3-Card Quick Browse Grid */}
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
            <View style={[styles.quickIconBox, { backgroundColor: palette.emeraldSoft }]}>
              <Ionicons name="grid" size={20} color={palette.emerald} />
            </View>
            <Text style={[styles.quickTitle, { color: palette.text }]} numberOfLines={1}>
              {isAm ? 'ምድቦች' : isAr ? 'التصنيفات' : 'Categories'}
            </Text>
            <Text style={[styles.quickSub, { color: palette.emerald }]} numberOfLines={1}>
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
            <View style={[styles.quickIconBox, { backgroundColor: palette.sapphireSoft }]}>
              <Ionicons name="albums" size={20} color={palette.sapphire} />
            </View>
            <Text style={[styles.quickTitle, { color: palette.text }]} numberOfLines={1}>
              {t('seriesLabel')}
            </Text>
            <Text style={[styles.quickSub, { color: palette.sapphire }]} numberOfLines={1}>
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
            <View style={[styles.quickIconBox, { backgroundColor: palette.roseSoft }]}>
              <Ionicons name="document-text" size={20} color={palette.rose} />
            </View>
            <Text style={[styles.quickTitle, { color: palette.text }]} numberOfLines={1}>
              {isAm ? 'ኪታቦች' : isAr ? 'الكتب PDF' : 'Kitab PDFs'}
            </Text>
            <Text style={[styles.quickSub, { color: palette.rose }]} numberOfLines={1}>
              {pdfCount} PDF
            </Text>
          </Pressable>
        </View>

        {/* Continue Listening Card */}
        {resumeLesson ? (
          <Pressable
            onPress={() => {
              const dl = userData.downloads[resumeLesson.lesson.id];
              const imp = userData.importedAudio[resumeLesson.lesson.id];
              if (
                userData.offlineMode &&
                !dl &&
                !imp &&
                isRemoteHttpUrl(resumeLesson.lesson.audioUrl)
              ) {
                showDownloadFirstAlert({
                  kind: 'audio',
                  title: t('offlineDownloadTitle'),
                  body: t('offlineDownloadAudioBody'),
                  okLabel: t('ok'),
                  switchOnlineLabel: t('switchOnline'),
                  downloadsLabel: t('goToDownloads'),
                  offlineModeActive: true,
                  onSwitchOnline: () => {
                    updateSettings({ offlineMode: false })
                      .then(() => {
                        router.push({ pathname: '/lesson/[id]', params: { id: resumeLesson.lesson.id } });
                      })
                      .catch(() => {});
                  },
                  onOpenDownloads: () => router.push('/(tabs)/downloads'),
                });
                return;
              }
              router.push({ pathname: '/lesson/[id]', params: { id: resumeLesson.lesson.id } });
            }}
            style={[
              styles.resumeCard,
              CARD_ELEVATION,
              { backgroundColor: palette.surface, borderColor: palette.emerald },
            ]}
          >
            <View style={[styles.resumePlayCircle, { backgroundColor: palette.emerald }]}>
              <Ionicons name="play" size={16} color="#FFFFFF" />
            </View>
            <View style={styles.resumeTextWrap}>
              <Text style={[styles.resumeLabel, { color: palette.emerald }]}>
                {t('resumeWhereLeft')}
              </Text>
              <MixedText weight="bold" style={[styles.resumeTitle, { color: palette.text }]} numberOfLines={1}>
                {resumeLesson.lesson.title}
              </MixedText>
            </View>
            <Ionicons name="chevron-forward" size={18} color={palette.emerald} />
          </Pressable>
        ) : null}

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
              { backgroundColor: isRefreshing ? palette.gold : palette.success },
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
            style={[
              styles.syncBtn,
              { borderColor: palette.border, backgroundColor: palette.cyanSoft },
            ]}
          >
            <Ionicons name="sync" size={15} color={palette.cyan} />
          </Pressable>
        </View>

        {/* Vibrant Student Dashboard Row */}
        <Pressable
          onPress={() => router.push('/dashboard')}
          style={[
            styles.dashRow,
            CARD_ELEVATION,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              borderLeftColor: palette.violet,
              borderLeftWidth: 4,
            },
          ]}
        >
          <View style={[styles.dashIcon, { backgroundColor: palette.violetSoft }]}>
            <Ionicons name="stats-chart" size={18} color={palette.violet} />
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
          <Ionicons name="chevron-forward" size={18} color={palette.violet} />
        </Pressable>

        {/* Daily Hadith / Knowledge Card */}
        <View
          style={[
            styles.hadithCard,
            CARD_ELEVATION,
            {
              backgroundColor: isDark ? '#17201B' : '#FFFBEB',
              borderColor: isDark ? '#42381A' : '#FCD34D',
            },
          ]}
        >
          <View style={styles.hadithTop}>
            <View
              style={[
                styles.hadithBadge,
                { backgroundColor: isDark ? 'rgba(251, 191, 36, 0.2)' : '#FEF08A' },
              ]}
            >
              <Text
                style={[
                  styles.hadithBadgeText,
                  { color: isDark ? '#FDE68A' : '#854D0E' },
                ]}
              >
                {isAm
                  ? 'የዕለቱ የዒልም መልዕክት'
                  : isAr
                  ? 'حديث اليوم في طلب العلم'
                  : 'Daily Knowledge Hadith'}
              </Text>
            </View>
            <Pressable
              onPress={() => setHadithIdx((i) => i + 1)}
              style={[styles.nextPill, { backgroundColor: palette.primarySoft }]}
            >
              <Text style={[styles.hadithNext, { color: palette.primary }]}>
                {isAm ? 'ቀጣይ ›' : isAr ? 'التالي ›' : 'Next ›'}
              </Text>
            </Pressable>
          </View>

          <Text style={[styles.hadithArabic, { color: isDark ? '#FDE68A' : '#063B32' }]}>
            {currentHadith.arabic}
          </Text>
          <Text style={[styles.hadithTrans, { color: isDark ? '#D1FAE5' : '#334155' }]}>
            {isAm ? currentHadith.am : isAr ? currentHadith.ar : currentHadith.en}
          </Text>
        </View>

        {/* Featured Series */}
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>
            {t('featuredSeries')}
          </Text>
          <Pressable onPress={() => router.push('/(tabs)/library')}>
            <Text style={[styles.seeAllText, { color: palette.primary }]}>
              {isAm ? 'ሁሉንም ›' : isAr ? 'الكل ›' : 'See all ›'}
            </Text>
          </Pressable>
        </View>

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

        {/* Official UmmahTech Ethiopia Community Card */}
        <View
          style={[
            styles.communityCard,
            CARD_ELEVATION,
            { backgroundColor: palette.heroBg, borderColor: palette.heroBorder },
          ]}
        >
          <View style={styles.communityTop}>
            <View style={styles.communityIconBox}>
              <Ionicons name="megaphone" size={20} color="#FDE68A" />
            </View>
            <View style={styles.communityTextWrap}>
              <Text style={styles.communityTitle}>{t('communityBannerTitle')}</Text>
              <Text style={styles.communitySub}>{t('communityBannerSub')}</Text>
            </View>
          </View>
          <View style={styles.communityBtns}>
            <Pressable
              onPress={() => Linking.openURL('https://t.me/UmmahTechEthiopia').catch(() => {})}
              style={styles.communityChannelBtn}
            >
              <Ionicons name="paper-plane" size={14} color="#FFFFFF" />
              <Text style={styles.communityChannelText}>Channel</Text>
            </Pressable>
            <Pressable
              onPress={() => Linking.openURL('https://t.me/UmmahTech_Community').catch(() => {})}
              style={styles.communityGroupBtn}
            >
              <Ionicons name="chatbubbles" size={14} color="#FDE68A" />
              <Text style={styles.communityGroupText}>Group</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 14, gap: 12, paddingBottom: 34 },
  heroCard: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 16,
    gap: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  heroOrbA: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    top: -70,
    right: -40,
  },
  heroOrbB: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    bottom: -60,
    left: -30,
  },
  heroHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroHeaderText: { flex: 1, gap: 4 },
  salamText: { color: '#FDE68A', fontFamily: FONT_FAMILY.bold, fontSize: 11.5 },
  welcomeTitle: { color: '#FFFFFF', fontFamily: FONT_FAMILY.bold, fontSize: 17.5, lineHeight: 24 },
  heroSubDesc: { color: '#A7F3D0', fontSize: 12, lineHeight: 18 },
  heroLogoRing: {
    padding: 3,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: 'rgba(253, 230, 138, 0.45)',
  },
  heroLogo: {
    width: 58,
    height: 58,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#FBBF24',
    backgroundColor: '#FFFFFF',
  },
  statsRow: { flexDirection: 'row', gap: 8 },
  statBox: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.09)',
    borderRadius: 13,
    borderWidth: 1,
    paddingVertical: 10,
    alignItems: 'center',
  },
  statNum: { fontFamily: FONT_FAMILY.bold, fontSize: 17 },
  statLabel: { color: '#ECFDF5', fontFamily: FONT_FAMILY.medium, fontSize: 10.5 },
  heroActions: { flexDirection: 'row', gap: 10 },
  heroGoldBtn: {
    flex: 1.35,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FBBF24',
    paddingVertical: 11.5,
    borderRadius: 13,
  },
  heroGoldText: { color: '#063B32', fontFamily: FONT_FAMILY.bold, fontSize: 13 },
  heroGhostBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingVertical: 11.5,
    borderRadius: 13,
  },
  heroGhostText: { color: '#FFFFFF', fontFamily: FONT_FAMILY.bold, fontSize: 12 },
  quickGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  quickTile: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 13,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 6,
  },
  quickIconBox: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickTitle: { fontFamily: FONT_FAMILY.bold, fontSize: 12.5 },
  quickSub: { fontFamily: FONT_FAMILY.bold, fontSize: 10.5 },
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
    borderRadius: 9,
    borderWidth: 1,
  },
  dashRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1,
    padding: 13,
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
  dashTitle: { fontFamily: FONT_FAMILY.bold, fontSize: 13.5 },
  dashSub: { fontFamily: FONT_FAMILY.regular, fontSize: 11 },
  hadithCard: {
    borderRadius: 20,
    borderWidth: 1.2,
    padding: 16,
    gap: 10,
  },
  hadithTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  hadithBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  hadithBadgeText: { fontFamily: FONT_FAMILY.bold, fontSize: 11 },
  nextPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  hadithNext: { fontFamily: FONT_FAMILY.bold, fontSize: 11.5 },
  hadithArabic: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 16,
    lineHeight: 27,
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  hadithTrans: {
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
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resumeTextWrap: { flex: 1, gap: 2 },
  resumeLabel: { fontFamily: FONT_FAMILY.bold, fontSize: 11 },
  resumeTitle: { fontSize: 14 },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  sectionTitle: { fontFamily: FONT_FAMILY.bold, fontSize: 17 },
  seeAllText: { fontFamily: FONT_FAMILY.bold, fontSize: 13 },
  communityCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 15,
    gap: 12,
    marginTop: 6,
  },
  communityTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  communityIconBox: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: 'rgba(253, 230, 138, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  communityTextWrap: { flex: 1, gap: 2 },
  communityTitle: { fontFamily: FONT_FAMILY.bold, fontSize: 14.5, color: '#FFFFFF' },
  communitySub: { fontFamily: FONT_FAMILY.regular, fontSize: 11.5, color: '#A7F3D0' },
  communityBtns: { flexDirection: 'row', gap: 10 },
  communityChannelBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#0284C7',
  },
  communityChannelText: { fontFamily: FONT_FAMILY.bold, fontSize: 12.5, color: '#FFFFFF' },
  communityGroupBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.45)',
  },
  communityGroupText: { fontFamily: FONT_FAMILY.bold, fontSize: 12.5, color: '#FDE68A' },
});
