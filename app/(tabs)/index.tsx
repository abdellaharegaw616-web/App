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
  View,
} from 'react-native';
import { MixedText } from '@/src/components/derse/MixedText';
import { SeriesCard } from '@/src/components/derse/SeriesCard';
import { EmptyView, LoadingView } from '@/src/components/derse/StateViews';
import { TopHeaderBar } from '@/src/components/derse/TopHeaderBar';
import { useDerse } from '@/src/context/DerseContext';
import { FONT_FAMILY } from '@/src/theme/durusTheme';

export default function HomeScreen() {
  const {
    catalog,
    userData,
    isLoading,
    isRefreshing,
    palette,
    t,
    refreshCatalog,
  } = useDerse();

  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const totalLessons = useMemo(
    () => catalog.series.reduce((sum, s) => sum + s.lessons.length, 0),
    [catalog.series]
  );
  const downloadedCount = Object.keys(userData.downloads).length;

  const resumeLesson = useMemo(() => {
    for (const s of catalog.series) {
      for (const l of s.lessons) {
        if ((userData.lessonStates[l.id]?.lastPositionSec ?? 0) > 0) {
          return { lesson: l, pos: userData.lessonStates[l.id].lastPositionSec };
        }
      }
    }
    return null;
  }, [catalog.series, userData.lessonStates]);

  const handleRefresh = async () => {
    setStatusMessage(null);
    const res = await refreshCatalog();
    if (res === 'updated') setStatusMessage(t('refreshSuccess'));
    else if (res === 'unavailable') setStatusMessage(t('refreshUnavailable'));
    else setStatusMessage(t('refreshError'));
  };

  const openChannelInTelegram = async () => {
    const tgUrl = `tg://resolve?domain=${catalog.channel}`;
    const webUrl = `https://t.me/${catalog.channel}`;
    const canOpen = await Linking.canOpenURL(tgUrl);
    await Linking.openURL(canOpen ? tgUrl : webUrl);
  };

  if (isLoading) {
    return <LoadingView message={t('loading')} palette={palette} />;
  }

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <TopHeaderBar />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Sheikh Hero Banner */}
        <View style={[styles.heroCard, { backgroundColor: '#0B4F44' }]}>
          <View style={styles.heroHeaderRow}>
            <Image
              source={require('../../assets/images/sheikh-logo.jpg')}
              style={styles.heroLogo}
              resizeMode="cover"
            />
            <View style={styles.heroHeaderText}>
              <Text style={styles.heroBadge}>Salafi Durus App • {t('tabDerse')}</Text>
              <MixedText weight="bold" style={styles.heroTitle}>
                {catalog.channelTitle || t('sheikhName')}
              </MixedText>
            </View>
          </View>
          {catalog.channelDescription ? (
            <MixedText style={styles.heroDesc} numberOfLines={3}>
              {catalog.channelDescription}
            </MixedText>
          ) : null}

          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statNum}>{catalog.series.length}</Text>
              <Text style={styles.statLabel}>{t('seriesLabel')}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statNum}>{totalLessons}</Text>
              <Text style={styles.statLabel}>{t('lessonsCount')}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statNum}>{downloadedCount}</Text>
              <Text style={styles.statLabel}>{t('offlineLabel')}</Text>
            </View>
          </View>

          <View style={styles.heroActions}>
            <Pressable
              onPress={() => router.push('/(tabs)/library')}
              style={styles.heroPrimaryBtn}
            >
              <Ionicons name="library" size={16} color="#0B4F44" />
              <Text style={styles.heroPrimaryText}>
                {t('browseLibrary')}
              </Text>
            </Pressable>

            <Pressable onPress={openChannelInTelegram} style={styles.heroGhostBtn}>
              <Ionicons name="paper-plane" size={16} color="#FFFFFF" />
              <Text style={styles.heroGhostText}>Telegram</Text>
            </Pressable>
          </View>
        </View>

        {/* Quick Actions */}
        <View style={styles.quickActions}>
          <Pressable
            onPress={handleRefresh}
            disabled={isRefreshing}
            style={[styles.actionCard, { backgroundColor: palette.surface, borderColor: palette.border }]}
          >
            <Ionicons name="refresh" size={20} color={palette.primary} />
            <Text style={[styles.actionLabel, { color: palette.text }]}>
              {isRefreshing ? t('refreshing') : t('refreshCatalog')}
            </Text>
          </Pressable>
        </View>

        {statusMessage ? (
          <View style={[styles.noticeCard, { backgroundColor: palette.surface, borderColor: palette.accent }]}>
            <Ionicons name="information-circle-outline" size={18} color={palette.accent} />
            <Text style={[styles.noticeText, { color: palette.text }]}>{statusMessage}</Text>
          </View>
        ) : null}

        {resumeLesson ? (
          <Pressable
            onPress={() =>
              router.push({ pathname: '/lesson/[id]', params: { id: resumeLesson.lesson.id } })
            }
            style={[
              styles.resumeCard,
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

        {/* Recent / Featured Series */}
        <Text style={[styles.sectionTitle, { color: palette.text }]}>
          {t('featuredSeries')}
        </Text>

        {catalog.series.length === 0 ? (
          <EmptyView
            icon="paper-plane-outline"
            title={t('emptyCatalogTitle')}
            body={t('emptyCatalogBody')}
            palette={palette}
            actionLabel={t('openChannelTelegram')}
            onAction={openChannelInTelegram}
          />
        ) : (
          catalog.series.slice(0, 6).map((s) => (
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
  scrollContent: { padding: 16, gap: 14, paddingBottom: 32 },
  heroCard: {
    borderRadius: 20,
    padding: 18,
    gap: 10,
  },
  heroHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  heroLogo: {
    width: 64,
    height: 64,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#D4AF37',
    backgroundColor: '#FFFFFF',
  },
  heroHeaderText: {
    flex: 1,
    gap: 4,
  },
  heroBadge: {
    color: '#FDE68A',
    fontFamily: FONT_FAMILY.bold,
    fontSize: 12,
    letterSpacing: 0.5,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    lineHeight: 26,
  },
  heroDesc: {
    color: '#D1FAE5',
    fontSize: 13,
    lineHeight: 20,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  statBox: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  statNum: {
    color: '#FFFFFF',
    fontFamily: FONT_FAMILY.bold,
    fontSize: 18,
  },
  statLabel: {
    color: '#D1FAE5',
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
  },
  heroActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  heroPrimaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingVertical: 11,
    borderRadius: 12,
  },
  heroPrimaryText: {
    color: '#0B4F44',
    fontFamily: FONT_FAMILY.bold,
    fontSize: 14,
  },
  heroGhostBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.45)',
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 12,
  },
  heroGhostText: {
    color: '#FFFFFF',
    fontFamily: FONT_FAMILY.bold,
    fontSize: 14,
  },
  quickActions: {
    flexDirection: 'row',
    gap: 10,
  },
  actionCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    paddingHorizontal: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  actionLabel: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 13,
  },
  noticeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  noticeText: {
    flex: 1,
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13,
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
  sectionTitle: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 17,
    marginTop: 4,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  modalTitle: { fontFamily: FONT_FAMILY.bold, fontSize: 18 },
  modalInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FONT_FAMILY.regular,
    fontSize: 15,
  },
  modalTextArea: { minHeight: 80, textAlignVertical: 'top' },
  modalBtns: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 4 },
  modalBtn: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10 },
  modalBtnText: { fontFamily: FONT_FAMILY.bold, fontSize: 14 },
});
