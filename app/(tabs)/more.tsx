import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  Image,
  Linking,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { TopHeaderBar } from '@/src/components/derse/TopHeaderBar';
import { useDerse } from '@/src/context/DerseContext';
import { checkAndApplyOtaUpdate } from '@/src/services/appUpdateService';
import { CARD_ELEVATION, FONT_FAMILY } from '@/src/theme/durusTheme';
import { LanguageCode } from '@/src/types/derse';

export default function MoreScreen() {
  const {
    catalog,
    userData,
    lang,
    isDark,
    isRefreshing,
    palette,
    t,
    findLesson,
    setLanguage,
    setTheme,
    refreshCatalog,
    updateSettings,
  } = useDerse();

  const isAm = lang === 'am';
  const isAr = lang === 'ar';
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [otaChecking, setOtaChecking] = useState(false);

  const handleCheckOta = async () => {
    setOtaChecking(true);
    setSyncMessage(t('updateChecking'));
    try {
      const res = await checkAndApplyOtaUpdate({
        silent: false,
        title: t('updateReadyTitle'),
        body: t('updateReadyBody'),
        applyNowLabel: t('retry') === 'Retry' ? 'Update Now' : t('ok'),
        laterLabel: t('cancel'),
      });
      if (res === 'updated') setSyncMessage(t('updateApplied'));
      else if (res === 'up_to_date') setSyncMessage(t('updateLatest'));
      else if (res === 'unavailable') setSyncMessage(t('updateUnavailable'));
      else setSyncMessage(t('refreshError'));
    } finally {
      setOtaChecking(false);
    }
  };

  const completedCount = Object.values(userData.lessonStates).filter((s) => s.completed).length;
  const bookmarkedIds = Object.entries(userData.lessonStates)
    .filter(([, s]) => s.bookmarked || s.favorite)
    .map(([id]) => id);

  const handleRefresh = async () => {
    setSyncMessage(null);
    const res = await refreshCatalog();
    if (res === 'updated') setSyncMessage(t('refreshSuccess'));
    else if (res === 'unavailable') setSyncMessage(t('refreshUnavailable'));
    else setSyncMessage(t('refreshError'));
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <TopHeaderBar />

      <ScrollView contentContainerStyle={styles.content}>
        {/* Student Profile Card */}
        <Pressable
          onPress={() => router.push('/dashboard')}
          style={[
            styles.card,
            CARD_ELEVATION,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View style={styles.rowCenter}>
            <View style={[styles.avatar, { backgroundColor: palette.primarySoft }]}>
              <Ionicons name="person" size={24} color={palette.primary} />
            </View>
            <View style={styles.flex1}>
              <Text style={[styles.boldTitle, { color: palette.text }]}>
                {userData.studentName ||
                  (isAm ? 'ጧሊበል ዒልም (ተማሪ)' : isAr ? 'طالب علم' : 'Seeker of Knowledge')}
              </Text>
              <Text style={[styles.mutedText, { color: palette.textMuted }]}>
                ★ {completedCount} {t('completed')} •{' '}
                {isAm ? 'በስልክዎ ላይ የሚቀመጥ' : isAr ? 'محفوظ محلياً' : 'Saved on device'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
          </View>
        </Pressable>

        {/* Student Dashboard Shortcut */}
        <Pressable
          onPress={() => router.push('/dashboard')}
          style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}
        >
          <View style={styles.rowCenter}>
            <Ionicons name="stats-chart" size={20} color={palette.primary} />
            <Text style={[styles.rowLabel, styles.flex1, { color: palette.text }]}>
              {isAm
                ? 'የተማሪ ዳሽቦርድ፡ ግቦች እና ውጤቶች'
                : isAr
                ? 'لوحة الطالب: الأهداف والنشاط'
                : 'Student Dashboard: Goals & Activity'}
            </Text>
            <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
          </View>
        </Pressable>

        {/* Archive Source Card */}
        <View
          style={[
            styles.card,
            CARD_ELEVATION,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View style={styles.rowCenter}>
            <Image
              source={require('../../assets/images/sheikh-logo.jpg')}
              style={styles.channelLogo}
              resizeMode="cover"
            />
            <View style={styles.flex1}>
              <Text style={[styles.boldTitle, { color: palette.text }]} numberOfLines={2}>
                {catalog.channelTitle || t('sheikhName')}
              </Text>
              <Text style={[styles.mutedText, { color: palette.primary }]}>
                {isAm
                  ? `የተደራጀ የደርስ ማህደር • ${catalog.series.length} ኪታቦች`
                  : isAr
                  ? `أرشيف الدروس المنظم • ${catalog.series.length} سلسلة`
                  : `Organized Audio & Kitab Archive • ${catalog.series.length} series`}
              </Text>
            </View>
          </View>
          <Pressable
            onPress={handleRefresh}
            disabled={isRefreshing}
            style={[styles.telegramBtn, { backgroundColor: palette.primary }]}
          >
            <Ionicons name="cloud-download-outline" size={16} color="#FFFFFF" />
            <Text style={styles.telegramBtnText}>
              {isRefreshing ? t('refreshing') : t('refreshCatalog')}
            </Text>
          </Pressable>
        </View>

        {/* Language Selector */}
        <Text style={[styles.groupTitle, { color: palette.text }]}>{t('languageTitle')}</Text>
        <View style={[styles.card, styles.noPadCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          {(
            [
              { code: 'am', label: 'አማርኛ (Amharic)' },
              { code: 'ar', label: 'العربية (Arabic)' },
              { code: 'en', label: 'English' },
            ] as { code: LanguageCode; label: string }[]
          ).map((item, idx) => {
            const active = lang === item.code;
            return (
              <Pressable
                key={item.code}
                onPress={() => setLanguage(item.code)}
                style={[
                  styles.listRow,
                  idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border },
                ]}
              >
                <Text
                  style={[
                    styles.rowLabel,
                    styles.flex1,
                    { color: active ? palette.primary : palette.text },
                  ]}
                >
                  {item.label}
                </Text>
                {active ? (
                  <Ionicons name="checkmark-circle" size={20} color={palette.primary} />
                ) : null}
              </Pressable>
            );
          })}
        </View>

        {/* Theme & Accessibility */}
        <Text style={[styles.groupTitle, { color: palette.text }]}>{t('themeTitle')}</Text>
        <View style={[styles.card, styles.noPadCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <View style={styles.listRow}>
            <Ionicons name={isDark ? 'moon' : 'sunny'} size={20} color={palette.primary} />
            <Text style={[styles.rowLabel, styles.flex1, { color: palette.text }]}>
              {isDark ? t('themeDark') : t('themeLight')}
            </Text>
            <Switch
              value={isDark}
              onValueChange={(val) => setTheme(val ? 'dark' : 'light')}
              trackColor={{ false: palette.border, true: palette.primary }}
              thumbColor="#FFFFFF"
            />
          </View>
          <View style={[styles.listRow, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border }]}>
            <Text style={[styles.aaIcon, { color: palette.primary }]}>Aa</Text>
            <Text style={[styles.rowLabel, styles.flex1, { color: palette.text }]}>
              {isAm ? 'ትልቅ የጽሑፍ መጠን' : isAr ? 'حجم خط كبير' : 'Large Text Size'}
            </Text>
            <Switch
              value={userData.largeText}
              onValueChange={(val) => updateSettings({ largeText: val })}
              trackColor={{ false: palette.border, true: palette.primary }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        {/* Sync & Refresh */}
        <Text style={[styles.groupTitle, { color: palette.text }]}>
          {isAm ? 'ማመሳሰል እና ማስተካከያ' : isAr ? 'المزامنة والتحديث' : 'Sync & Updates'}
        </Text>
        <View style={[styles.card, styles.noPadCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Pressable onPress={handleRefresh} disabled={isRefreshing} style={styles.listRow}>
            <Ionicons name="sync-outline" size={20} color={palette.primary} />
            <View style={styles.flex1}>
              <Text style={[styles.rowLabel, { color: palette.text }]}>
                {isRefreshing ? t('refreshing') : t('refreshCatalog')}
              </Text>
              <Text style={[styles.mutedText, { color: palette.textMuted }]}>
                {isAm
                  ? 'አዳዲስ ትምህርቶችንና ኪታቦችን ይፈትሹ'
                  : isAr
                  ? 'التحقق من الدروس والكتب الجديدة'
                  : 'Check for new lessons & PDFs'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
          </Pressable>
          <Pressable
            onPress={handleCheckOta}
            disabled={otaChecking}
            style={[styles.listRow, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border }]}
          >
            <Ionicons name="cloud-download-outline" size={20} color={palette.sapphire} />
            <View style={styles.flex1}>
              <Text style={[styles.rowLabel, { color: palette.text }]}>
                {otaChecking ? t('updateChecking') : t('checkForUpdates')}
              </Text>
              <Text style={[styles.mutedText, { color: palette.textMuted }]}>
                {t('autoUpdateSub')}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
          </Pressable>
          {syncMessage ? (
            <Text style={[styles.syncNotice, { color: palette.accent }]}>{syncMessage}</Text>
          ) : null}
        </View>

        {/* Notifications */}
        <Text style={[styles.groupTitle, { color: palette.text }]}>
          {isAm ? 'ማሳወቂያዎች' : isAr ? 'الإشعارات' : 'Notifications'}
        </Text>
        <View style={[styles.card, styles.noPadCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <View style={styles.listRow}>
            <Text style={[styles.rowLabel, styles.flex1, { color: palette.text }]}>
              {isAm ? 'አዳዲስ ደርሶች እና ኪታቦች' : isAr ? 'الدروس والسلاسل الجديدة' : 'New lessons & series'}
            </Text>
            <Switch
              value={userData.notifications.newLessons}
              onValueChange={(val) =>
                updateSettings({ notifications: { ...userData.notifications, newLessons: val } })
              }
              trackColor={{ false: palette.border, true: palette.primary }}
              thumbColor="#FFFFFF"
            />
          </View>
          <View style={[styles.listRow, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border }]}>
            <Text style={[styles.rowLabel, styles.flex1, { color: palette.text }]}>
              {isAm ? 'ፈትዋዎች እና መልሶች' : isAr ? 'الفتاوى والإجابات' : 'Fatwas & Q&A'}
            </Text>
            <Switch
              value={userData.notifications.fatwaUpdates}
              onValueChange={(val) =>
                updateSettings({ notifications: { ...userData.notifications, fatwaUpdates: val } })
              }
              trackColor={{ false: palette.border, true: palette.primary }}
              thumbColor="#FFFFFF"
            />
          </View>
          <View style={[styles.listRow, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border }]}>
            <Text style={[styles.rowLabel, styles.flex1, { color: palette.text }]}>
              {isAm ? 'የጁሙዓ ኹጥባ ማስታወሻ' : isAr ? 'تذكير خطبة الجمعة' : 'Friday Khutbah reminders'}
            </Text>
            <Switch
              value={userData.notifications.khutbahReminders}
              onValueChange={(val) =>
                updateSettings({
                  notifications: { ...userData.notifications, khutbahReminders: val },
                })
              }
              trackColor={{ false: palette.border, true: palette.primary }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        {/* Bookmarks & Favorites */}
        <Text style={[styles.groupTitle, { color: palette.text }]}>{t('bookmarksTitle')}</Text>
        <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          {bookmarkedIds.length === 0 ? (
            <Text style={[styles.mutedText, { color: palette.textMuted }]}>{t('noBookmarks')}</Text>
          ) : (
            bookmarkedIds.map((id) => {
              const info = findLesson(id);
              const st = userData.lessonStates[id];
              return (
                <Pressable
                  key={id}
                  onPress={() => router.push({ pathname: '/lesson/[id]', params: { id } })}
                  style={[styles.bookmarkRow, { borderTopColor: palette.border }]}
                >
                  <View style={styles.flex1}>
                    <Text style={[styles.rowLabel, { color: palette.text }]} numberOfLines={1}>
                      {info?.lesson.title ?? id}
                    </Text>
                    <Text style={[styles.mutedText, { color: palette.textMuted }]}>
                      {st?.favorite ? `★ ${t('favorite')}  ` : ''}
                      {st?.bookmarked ? `🔖 ${t('bookmark')}` : ''}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
                </Pressable>
              );
            })
          )}
        </View>

        {/* Share & About */}
        <Text style={[styles.groupTitle, { color: palette.text }]}>
          {isAm ? 'ስለ መተግበሪያው' : isAr ? 'عن التطبيق' : `About ${t('appTitle')}`}
        </Text>
        <View style={[styles.card, styles.noPadCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Pressable
            onPress={() =>
              Share.share({
                message: `${t('appTitle')} — ${t('sheikhName')}`,
              })
            }
            style={styles.listRow}
          >
            <Ionicons name="share-social-outline" size={20} color={palette.sapphire} />
            <Text style={[styles.rowLabel, styles.flex1, { color: palette.text }]}>
              {isAm ? 'የመተግበሪያውን ሊንክ አጋራ' : isAr ? 'مشاركة التطبيق' : 'Share App Link'}
            </Text>
            <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
          </Pressable>
          <View style={[styles.listRow, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border }]}>
            <Text style={[styles.rowLabel, styles.flex1, { color: palette.text }]}>
              {isAm ? 'ስሪት' : isAr ? 'الإصدار' : 'Version'}
            </Text>
            <Text style={[styles.mutedText, { color: palette.textMuted }]}>v1.0.10</Text>
          </View>
          <View style={[styles.listRow, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border }]}>
            <Text style={[styles.rowLabel, styles.flex1, { color: palette.text }]}>
              {isAm ? 'የግላዊነት ፖሊሲ' : isAr ? 'الخصوصية' : 'Privacy'}
            </Text>
            <Text style={[styles.mutedText, { color: palette.textMuted }]}>
              {isAm ? 'በስልክ ላይ የሚቀመጥ (Private)' : isAr ? 'محلي على الجهاز' : 'On-Device (Private)'}
            </Text>
          </View>
        </View>

        {/* Developer Card */}
        <Text style={[styles.groupTitle, { color: palette.text }]}>
          {isAm ? 'የመተግበሪያው ገንቢ (Developer)' : isAr ? 'المطور' : 'Developer'}
        </Text>
        <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <View style={styles.rowCenter}>
            <View style={[styles.devBadge, { backgroundColor: palette.primarySoft }]}>
              <Text style={[styles.devCode, { color: palette.primary }]}>{'</>'}</Text>
            </View>
            <View style={styles.flex1}>
              <Text style={[styles.boldTitle, { color: palette.text }]}>Abdellah</Text>
              <View style={[styles.rolePill, { backgroundColor: palette.primarySoft }]}>
                <Text style={[styles.roleText, { color: palette.primary }]}>
                  Software Engineering • Full-Stack & AI-Integrated Developer
                </Text>
              </View>
            </View>
          </View>

          <Pressable
            onPress={() => Linking.openURL('mailto:abdellaj636@gmail.com')}
            style={[styles.devContactRow, { borderTopColor: palette.border }]}
          >
            <Ionicons name="mail-outline" size={18} color={palette.primary} />
            <Text style={[styles.rowLabel, styles.flex1, { color: palette.text }]}>
              abdellaj636@gmail.com
            </Text>
            <Ionicons name="open-outline" size={16} color={palette.primary} />
          </Pressable>

          <Pressable
            onPress={() => Linking.openURL('https://t.me/AB65EL')}
            style={[styles.devContactRow, { borderTopColor: palette.border }]}
          >
            <Ionicons name="paper-plane-outline" size={18} color={palette.primary} />
            <Text style={[styles.rowLabel, styles.flex1, { color: palette.text }]}>@AB65EL</Text>
            <Ionicons name="open-outline" size={16} color={palette.primary} />
          </Pressable>

          <Pressable
            onPress={() => Linking.openURL('tel:0945801156')}
            style={[styles.devContactRow, { borderTopColor: palette.border }]}
          >
            <Ionicons name="call-outline" size={18} color={palette.primary} />
            <Text style={[styles.rowLabel, styles.flex1, { color: palette.text }]}>
              0945801156
            </Text>
            <Ionicons name="call" size={16} color={palette.primary} />
          </Pressable>

          <Pressable
            onPress={() => Linking.openURL('https://t.me/UmmahTechEthiopia')}
            style={[styles.devContactRow, { borderTopColor: palette.border }]}
          >
            <Ionicons name="megaphone-outline" size={18} color={palette.sapphire} />
            <View style={styles.flex1}>
              <Text style={[styles.rowLabel, { color: palette.text }]}>
                {isAm ? '📢 የገንቢው ቻናል (UmmahTech Ethiopia)' : isAr ? '📢 قناة المطور (UmmahTech Ethiopia)' : '📢 Official Channel (UmmahTech Ethiopia)'}
              </Text>
              <Text style={[styles.mutedText, { color: palette.sapphire }]}>
                t.me/UmmahTechEthiopia
              </Text>
            </View>
            <Ionicons name="open-outline" size={16} color={palette.sapphire} />
          </Pressable>

          <Pressable
            onPress={() => Linking.openURL('https://t.me/UmmahTech_Community')}
            style={[styles.devContactRow, { borderTopColor: palette.border }]}
          >
            <Ionicons name="chatbubbles-outline" size={18} color={palette.violet} />
            <View style={styles.flex1}>
              <Text style={[styles.rowLabel, { color: palette.text }]}>
                {isAm ? '💬 የማኅበረሰብ ግሩፕ (UmmahTech Community)' : isAr ? '💬 مجموعة المجتمع (UmmahTech Community)' : '💬 Community Group (UmmahTech Community)'}
              </Text>
              <Text style={[styles.mutedText, { color: palette.violet }]}>
                t.me/UmmahTech_Community
              </Text>
            </View>
            <Ionicons name="open-outline" size={16} color={palette.violet} />
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 36 },
  flex1: { flex: 1 },
  rowCenter: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  groupTitle: { fontFamily: FONT_FAMILY.bold, fontSize: 15, marginTop: 4 },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  noPadCard: { padding: 0, overflow: 'hidden' },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  channelLogo: {
    width: 50,
    height: 50,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#D4AF37',
    backgroundColor: '#FFFFFF',
  },
  telegramBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0284C7',
    paddingVertical: 11,
    borderRadius: 12,
  },
  telegramBtnText: { color: '#FFFFFF', fontFamily: FONT_FAMILY.bold, fontSize: 14 },
  boldTitle: { fontFamily: FONT_FAMILY.bold, fontSize: 15 },
  rowLabel: { fontFamily: FONT_FAMILY.medium, fontSize: 14 },
  mutedText: { fontFamily: FONT_FAMILY.regular, fontSize: 12 },
  aaIcon: { fontFamily: FONT_FAMILY.bold, fontSize: 16, width: 22, textAlign: 'center' },
  syncNotice: { fontFamily: FONT_FAMILY.regular, fontSize: 12, paddingHorizontal: 14, paddingBottom: 12 },
  bookmarkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  devBadge: {
    width: 46,
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  devCode: { fontFamily: FONT_FAMILY.bold, fontSize: 16 },
  rolePill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginTop: 4,
  },
  roleText: { fontFamily: FONT_FAMILY.medium, fontSize: 11 },
  devContactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
