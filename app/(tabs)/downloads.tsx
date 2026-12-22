import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { TopHeaderBar } from '@/src/components/derse/TopHeaderBar';
import { useDerse } from '@/src/context/DerseContext';
import { getPdfCoverForLesson } from '@/src/data/derse/pdfCovers';
import { useDownloads } from '@/src/hooks/useDownloads';
import { FONT_FAMILY } from '@/src/theme/durusTheme';
import { formatBytes } from '@/src/utils/catalogMerge';
import { isRemoteHttpUrl } from '@/src/utils/offlineGuard';

export default function DownloadsScreen() {
  const { userData, setWifiOnly, palette, t, findLesson } = useDerse();
  const { downloads, totalStorageUsedBytes, deleteDownload } = useDownloads();

  const [mediaSegment, setMediaSegment] = useState<'audio' | 'pdf'>('audio');
  const [filterKey, setFilterKey] = useState('all');

  const downloadEntries = Object.values(downloads);
  const audioDownloads = downloadEntries.filter((d) => {
    const info = findLesson(d.lessonId);
    return info?.lesson.mediaType !== 'document';
  });
  const pdfDownloads = downloadEntries.filter((d) => {
    const info = findLesson(d.lessonId);
    return info?.lesson.mediaType === 'document';
  });

  const baseList = mediaSegment === 'audio' ? audioDownloads : pdfDownloads;
  const activeList = baseList.filter((d) => {
    if (filterKey === 'all') return true;
    const info = findLesson(d.lessonId);
    const haystack = `${info?.seriesTitle ?? ''} ${info?.lesson.title ?? ''}`;
    if (filterKey === 'aqeedah') {
      return /ተው[ሒሂ]ድ|ዐቂዳ|አቂዳ|عقيدة|توحيد|aqeedah|tawhid/i.test(haystack);
    }
    if (filterKey === 'manhaj') {
      return /መንሀጅ|ሱንና|منهج|سنة|manhaj|sunnah/i.test(haystack);
    }
    return true;
  });
  const mbText = (totalStorageUsedBytes / (1024 * 1024)).toFixed(1);

  const clearAllDownloads = async () => {
    for (const d of downloadEntries) {
      await deleteDownload(d.lessonId);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <TopHeaderBar />

      <ScrollView contentContainerStyle={styles.content}>
        {/* Storage Used Card */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              borderLeftWidth: 4,
              borderLeftColor: palette.gold,
            },
          ]}
        >
          <View style={styles.storageTopRow}>
            <View>
              <Text style={[styles.storageLabel, { color: palette.textMuted }]}>
                {t('storageUsed')}
              </Text>
              <View style={styles.storageNumRow}>
                <Text style={[styles.storageBig, { color: palette.gold }]}>{mbText}</Text>
                <Text style={[styles.storageUnit, { color: palette.gold }]}> MB</Text>
              </View>
            </View>
            {downloadEntries.length > 0 ? (
              <Pressable
                onPress={clearAllDownloads}
                style={[styles.clearAllBtn, { borderColor: palette.danger, backgroundColor: palette.roseSoft }]}
              >
                <Ionicons name="trash-outline" size={14} color={palette.danger} />
                <Text style={[styles.clearAllText, { color: palette.danger }]}>
                  {t('deleteDownload')}
                </Text>
              </Pressable>
            ) : null}
          </View>
          <View style={[styles.progressTrack, { backgroundColor: palette.surfaceElevated }]}>
            <View
              style={[
                styles.progressFill,
                {
                  backgroundColor: palette.gold,
                  width: `${Math.min(100, Math.max(4, totalStorageUsedBytes > 0 ? 35 : 4))}%`,
                },
              ]}
            />
          </View>
          <Text style={[styles.storageSub, { color: palette.textMuted }]}>
            {audioDownloads.length} {t('lessonsCount')} • {pdfDownloads.length} PDF{' '}
            {t('readyOffline')}
          </Text>
        </View>

        {/* Audio / PDF Books Segment */}
        <View style={[styles.segRow, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Pressable
            onPress={() => setMediaSegment('audio')}
            style={[
              styles.segBtn,
              mediaSegment === 'audio' && { backgroundColor: palette.primary },
            ]}
          >
            <Ionicons
              name="musical-notes"
              size={16}
              color={mediaSegment === 'audio' ? '#FFFFFF' : palette.textMuted}
            />
            <Text
              style={[
                styles.segText,
                { color: mediaSegment === 'audio' ? '#FFFFFF' : palette.textMuted },
              ]}
            >
              {t('audioTab')} ({audioDownloads.length})
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setMediaSegment('pdf')}
            style={[
              styles.segBtn,
              mediaSegment === 'pdf' && { backgroundColor: palette.primary },
            ]}
          >
            <Ionicons
              name="document-text-outline"
              size={16}
              color={mediaSegment === 'pdf' ? '#FFFFFF' : palette.textMuted}
            />
            <Text
              style={[
                styles.segText,
                { color: mediaSegment === 'pdf' ? '#FFFFFF' : palette.textMuted },
              ]}
            >
              {t('pdfBooksTab')} ({pdfDownloads.length})
            </Text>
          </Pressable>
        </View>

        {/* Download on Wi-Fi only */}
        <View style={[styles.wifiCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Ionicons name="wifi" size={22} color={palette.primary} />
          <View style={styles.wifiBody}>
            <Text style={[styles.wifiTitle, { color: palette.text }]}>
              {t('wifiOnlyTitle')}
            </Text>
            <Text style={[styles.wifiSub, { color: palette.textMuted }]}>
              {t('wifiOnlySub')}
            </Text>
          </View>
          <Switch
            value={userData.wifiOnly}
            onValueChange={setWifiOnly}
            trackColor={{ false: palette.border, true: palette.primary }}
            thumbColor="#FFFFFF"
          />
        </View>

        {/* Filter Pills */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillsRow}>
          {[
            { key: 'all', label: t('filterAll') },
            { key: 'aqeedah', label: t('filterAqeedah') },
            { key: 'manhaj', label: t('filterManhaj') },
          ].map((p) => {
            const active = filterKey === p.key;
            return (
              <Pressable
                key={p.key}
                onPress={() => setFilterKey(p.key)}
                style={[
                  styles.pill,
                  {
                    backgroundColor: active ? palette.primary : palette.surface,
                    borderColor: active ? palette.primary : palette.border,
                  },
                ]}
              >
                <Text style={[styles.pillText, { color: active ? '#FFFFFF' : palette.text }]}>
                  {p.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <Text style={[styles.listHeader, { color: palette.text }]}>
          {t('downloadsTitle')} ({activeList.length})
        </Text>

        {activeList.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Ionicons name="cloud-download-outline" size={54} color={palette.textMuted} />
            <Text style={[styles.emptyTitle, { color: palette.text }]}>
              {t('noDownloads')}
            </Text>
            <Text style={[styles.emptyBody, { color: palette.textMuted }]}>
              {t('downloadEmptyBody')}
            </Text>
            <Pressable
              onPress={() => router.push('/(tabs)/library')}
              style={[styles.emptyBtn, { backgroundColor: palette.primary }]}
            >
              <Text style={styles.emptyBtnText}>{t('tabLibrary')}</Text>
            </Pressable>
          </View>
        ) : (
          activeList.map((dl) => {
            const info = findLesson(dl.lessonId);
            const pdfCover =
              info?.lesson.mediaType === 'document'
                ? getPdfCoverForLesson(dl.lessonId)
                : undefined;
            return (
              <View
                key={dl.lessonId}
                style={[styles.dlCard, { backgroundColor: palette.surface, borderColor: palette.border }]}
              >
                {pdfCover ? (
                  <View style={[styles.dlThumbFrame, { borderColor: palette.gold }]}>
                    <Image source={pdfCover} style={styles.dlThumbImg} resizeMode="cover" />
                  </View>
                ) : null}
                <Pressable
                  style={styles.dlMain}
                  onPress={() => {
                    if (info?.lesson.mediaType === 'document') {
                      router.push({
                        pathname: '/pdf-viewer',
                        params: {
                          url: dl.localUri || info.lesson.audioUrl || '',
                          title: info.lesson.title,
                        },
                      });
                    } else if (!isRemoteHttpUrl(dl.localUri)) {
                      router.push({ pathname: '/lesson/[id]', params: { id: dl.lessonId } });
                    }
                  }}
                >
                  <Text style={[styles.dlTitle, { color: palette.text }]} numberOfLines={1}>
                    {info?.lesson.title ?? dl.lessonId}
                  </Text>
                  <Text style={[styles.dlMeta, { color: palette.textMuted }]}>
                    {formatBytes(dl.sizeBytes)}
                  </Text>
                </Pressable>
                <Pressable onPress={() => deleteDownload(dl.lessonId)} style={styles.delBtn}>
                  <Ionicons name="trash-outline" size={20} color={palette.danger} />
                </Pressable>
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  storageLabel: { fontFamily: FONT_FAMILY.medium, fontSize: 13 },
  storageTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  clearAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  clearAllText: { fontFamily: FONT_FAMILY.bold, fontSize: 12 },
  storageNumRow: { flexDirection: 'row', alignItems: 'baseline' },
  storageBig: { fontFamily: FONT_FAMILY.bold, fontSize: 30 },
  storageUnit: { fontFamily: FONT_FAMILY.bold, fontSize: 15 },
  progressTrack: { height: 6, borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 3 },
  storageSub: { fontFamily: FONT_FAMILY.regular, fontSize: 12 },
  segRow: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    padding: 4,
    gap: 6,
  },
  segBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
  },
  segText: { fontFamily: FONT_FAMILY.bold, fontSize: 13 },
  wifiCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  wifiBody: { flex: 1, gap: 2 },
  wifiTitle: { fontFamily: FONT_FAMILY.bold, fontSize: 14 },
  wifiSub: { fontFamily: FONT_FAMILY.regular, fontSize: 12 },
  pillsRow: { gap: 8 },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  pillText: { fontFamily: FONT_FAMILY.medium, fontSize: 13 },
  listHeader: { fontFamily: FONT_FAMILY.bold, fontSize: 17, marginTop: 4 },
  emptyWrap: {
    alignItems: 'center',
    paddingVertical: 28,
    paddingHorizontal: 20,
    gap: 10,
  },
  emptyTitle: { fontFamily: FONT_FAMILY.bold, fontSize: 17, textAlign: 'center' },
  emptyBody: { fontFamily: FONT_FAMILY.regular, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  emptyBtn: {
    marginTop: 6,
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: 14,
  },
  emptyBtnText: { color: '#FFFFFF', fontFamily: FONT_FAMILY.bold, fontSize: 15 },
  dlCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    gap: 10,
  },
  dlThumbFrame: {
    width: 42,
    height: 58,
    borderRadius: 8,
    borderWidth: 1,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  dlThumbImg: {
    width: '100%',
    height: '100%',
  },
  dlMain: { flex: 1, gap: 3 },
  dlTitle: { fontFamily: FONT_FAMILY.medium, fontSize: 15 },
  dlMeta: { fontFamily: FONT_FAMILY.regular, fontSize: 13 },
  delBtn: { padding: 6 },
});
