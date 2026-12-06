import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MixedText } from '@/src/components/derse/MixedText';
import { EmptyView } from '@/src/components/derse/StateViews';
import { TopHeaderBar } from '@/src/components/derse/TopHeaderBar';
import { useDerse } from '@/src/context/DerseContext';
import { FONT_FAMILY } from '@/src/theme/durusTheme';
import { DerseLesson } from '@/src/types/derse';
import { formatDuration } from '@/src/utils/catalogMerge';

export default function FatwaScreen() {
  const { catalog, palette, t } = useDerse();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const fatwaLessons = useMemo(() => {
    const all: { seriesTitle: string; lesson: DerseLesson }[] = [];
    for (const s of catalog.series) {
      for (const l of s.lessons) {
        if (/ፈትዋ|ጥያቄ|فتوى|fatwa|q&a/i.test(`${s.title} ${l.title} ${l.textNotes}`)) {
          all.push({ seriesTitle: s.title, lesson: l });
        }
      }
    }
    const q = query.trim().toLowerCase();
    return all.filter(({ seriesTitle, lesson }) => {
      const text = `${seriesTitle} ${lesson.title} ${lesson.textNotes}`;
      if (filter === 'audio' && !lesson.audioUrl) return false;
      if (
        filter === 'aqeedah' &&
        !/ተው[ሒሂ]ድ|ዐቂዳ|አቂዳ|عقيدة|توحيد|aqeedah/i.test(text)
      ) {
        return false;
      }
      if (filter === 'fiqh' && !/ፊቅህ|አሕካም|فقه|أحكام|fiqh/i.test(text)) {
        return false;
      }
      if (
        filter === 'family' &&
        !/ቤተሰብ|ኒካሕ|ጋብቻ|أسرة|نكاح|زواج|family/i.test(text)
      ) {
        return false;
      }
      if (!q) return true;
      return text.toLowerCase().includes(q);
    });
  }, [catalog.series, query, filter]);

  const openChannel = async () => {
    const tg = `tg://resolve?domain=${catalog.channel}`;
    const can = await Linking.canOpenURL(tg);
    await Linking.openURL(can ? tg : `https://t.me/${catalog.channel}`);
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <TopHeaderBar />

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.headerRow}>
          <Text style={[styles.headerTitle, { color: palette.text }]}>
            {t('fatwaArchive')} ({fatwaLessons.length})
          </Text>
          <Pressable
            onPress={openChannel}
            style={[styles.schedulePill, { backgroundColor: palette.primarySoft, borderColor: palette.border }]}
          >
            <Ionicons name="calendar-outline" size={14} color={palette.primary} />
            <Text style={[styles.scheduleText, { color: palette.primary }]}>
              {t('weeklySchedule')}
            </Text>
          </Pressable>
        </View>

        <View style={[styles.searchBox, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Ionicons name="search" size={18} color={palette.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('filterFatwaPlaceholder')}
            placeholderTextColor={palette.textMuted}
            style={[styles.searchInput, { color: palette.text }]}
          />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillsRow}>
          {[
            { key: 'all', label: t('filterAll') },
            { key: 'audio', label: t('audioTab') },
            { key: 'aqeedah', label: t('filterAqeedah') },
            { key: 'fiqh', label: t('filterFiqh') },
            { key: 'family', label: t('filterFamily') },
          ].map((p) => {
            const active = filter === p.key;
            return (
              <Pressable
                key={p.key}
                onPress={() => setFilter(p.key)}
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

        {fatwaLessons.length === 0 ? (
          <EmptyView
            icon="help-circle-outline"
            title={t('noFatwaYet')}
            body={t('emptyCatalogBody')}
            palette={palette}
            actionLabel={t('openChannelTelegram')}
            onAction={openChannel}
          />
        ) : (
          fatwaLessons.map(({ seriesTitle, lesson }) => {
            const expanded = expandedId === lesson.id;
            return (
              <View
                key={lesson.id}
                style={[styles.fatwaCard, { backgroundColor: palette.surface, borderColor: palette.border }]}
              >
                <Pressable
                  onPress={() => setExpandedId(expanded ? null : lesson.id)}
                  style={styles.fatwaHeader}
                >
                  <View style={[styles.speakerCircle, { backgroundColor: palette.primarySoft }]}>
                    <Ionicons name="volume-high-outline" size={20} color={palette.primary} />
                  </View>
                  <View style={styles.fatwaTitleWrap}>
                    <MixedText weight="bold" style={[styles.fatwaTitle, { color: palette.text }]}>
                      {lesson.title}
                    </MixedText>
                    <Text style={[styles.fatwaMeta, { color: palette.primary }]}>
                      {seriesTitle} •{' '}
                      {lesson.durationSec ? formatDuration(lesson.durationSec) : `#${lesson.postId}`}
                    </Text>
                  </View>
                  <Ionicons
                    name={expanded ? 'chevron-up' : 'chevron-down'}
                    size={20}
                    color={palette.textMuted}
                  />
                </Pressable>

                {expanded ? (
                  <View style={[styles.fatwaBody, { borderTopColor: palette.border }]}>
                    <Text style={[styles.answerLabel, { color: palette.primary }]}>
                      {t('answerLabel')}
                    </Text>
                    {lesson.textNotes ? (
                      <MixedText style={[styles.answerText, { color: palette.text }]}>
                        {lesson.textNotes}
                      </MixedText>
                    ) : null}

                    <View style={styles.fatwaBtns}>
                      <Pressable
                        onPress={() =>
                          router.push({ pathname: '/lesson/[id]', params: { id: lesson.id } })
                        }
                        style={[styles.listenBtn, { backgroundColor: palette.primary }]}
                      >
                        <Ionicons name="volume-high" size={16} color="#FFFFFF" />
                        <Text style={styles.listenText}>
                          {t('listenAnswer')}
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={() =>
                          Share.share({
                            message: `${lesson.title}\n${lesson.telegramUrl}`,
                          })
                        }
                        style={styles.shareBtn}
                      >
                        <Ionicons name="copy-outline" size={16} color={palette.primary} />
                        <Text style={[styles.shareText, { color: palette.primary }]}>
                          {t('copyShare')}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ) : null}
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  headerTitle: { fontFamily: FONT_FAMILY.bold, fontSize: 19 },
  schedulePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
  },
  scheduleText: { fontFamily: FONT_FAMILY.bold, fontSize: 12 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  searchInput: { flex: 1, fontFamily: FONT_FAMILY.regular, fontSize: 14 },
  pillsRow: { gap: 8 },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  pillText: { fontFamily: FONT_FAMILY.medium, fontSize: 13 },
  fatwaCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  fatwaHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  speakerCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fatwaTitleWrap: { flex: 1, gap: 3 },
  fatwaTitle: { fontSize: 15, lineHeight: 21 },
  fatwaMeta: { fontFamily: FONT_FAMILY.medium, fontSize: 12 },
  fatwaBody: {
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  answerLabel: { fontFamily: FONT_FAMILY.bold, fontSize: 13 },
  answerText: { fontSize: 14, lineHeight: 22 },
  fatwaBtns: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  listenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  listenText: { color: '#FFFFFF', fontFamily: FONT_FAMILY.bold, fontSize: 13 },
  shareBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8 },
  shareText: { fontFamily: FONT_FAMILY.bold, fontSize: 13 },
});
