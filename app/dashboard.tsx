import { Ionicons } from '@expo/vector-icons';
import { router, Stack } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  BackHandler,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDerse } from '@/src/context/DerseContext';
import { FONT_FAMILY } from '@/src/theme/durusTheme';

const GOAL_MINUTES_OPTIONS = [15, 30, 45, 60] as const;

export default function StudentDashboardScreen() {
  const insets = useSafeAreaInsets();
  const { catalog, userData, lang, palette, updateSettings } = useDerse();
  const isAm = lang === 'am';
  const isAr = lang === 'ar';

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(userData.studentName);
  const [showNewGoal, setShowNewGoal] = useState(false);
  const [goalTitle, setGoalTitle] = useState('');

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

  const totalLessons = catalog.series.reduce((sum, s) => sum + s.lessons.length, 0);
  const completedCount = Object.values(userData.lessonStates).filter((s) => s.completed).length;
  const downloadedCount = Object.keys(userData.downloads).length;
  const favoritesCount = Object.values(userData.lessonStates).filter((s) => s.favorite).length;

  const dailyPct =
    userData.dailyGoalMinutes > 0
      ? Math.min(100, Math.round((userData.todayStudyMinutes / userData.dailyGoalMinutes) * 100))
      : 0;

  const handleSaveName = async () => {
    await updateSettings({ studentName: nameDraft.trim() });
    setEditingName(false);
  };

  const handleAddGoal = async () => {
    if (!goalTitle.trim()) return;
    const nextGoals = [
      ...userData.goals,
      {
        id: `g-${Date.now()}`,
        title: goalTitle.trim(),
        current: 0,
        target: 1,
        unit: 'lesson',
      },
    ];
    await updateSettings({ goals: nextGoals });
    setGoalTitle('');
    setShowNewGoal(false);
  };

  const incrementGoal = async (goalId: string) => {
    const nextGoals = userData.goals.map((g) =>
      g.id === goalId ? { ...g, current: Math.min(g.target, g.current + 1) } : g
    );
    await updateSettings({ goals: nextGoals });
  };

  const removeGoal = async (goalId: string) => {
    const nextGoals = userData.goals.filter((g) => g.id !== goalId);
    await updateSettings({ goals: nextGoals });
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Header */}
      <View
        style={[
          styles.topBar,
          {
            paddingTop: Math.max(insets.top, 12),
            backgroundColor: palette.surface,
            borderBottomColor: palette.border,
          },
        ]}
      >
        <Pressable onPress={() => router.back()} style={styles.closeBtn}>
          <Ionicons name="close" size={24} color={palette.text} />
        </Pressable>
        <Text style={[styles.topTitle, { color: palette.text }]}>
          {isAm ? 'የተማሪ መለያና ውጤቶች' : isAr ? 'لوحة الطالب والأهداف' : 'Student Dashboard & Goals'}
        </Text>
        <View style={styles.closeBtn} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Student Card */}
        <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <View style={styles.profileRow}>
            <View style={[styles.avatar, { backgroundColor: palette.primarySoft }]}>
              <Ionicons name="person" size={28} color={palette.primary} />
            </View>
            <View style={styles.profileMeta}>
              <View style={styles.nameRow}>
                <Text style={[styles.studentName, { color: palette.text }]}>
                  {userData.studentName ||
                    (isAm ? 'ተማሪ (Guest Student)' : isAr ? 'طالب (ضيف)' : 'Guest Student')}
                </Text>
                <Pressable onPress={() => setEditingName(true)} hitSlop={8}>
                  <Ionicons name="create-outline" size={18} color={palette.primary} />
                </Pressable>
              </View>
              <Text style={[styles.offlineNote, { color: palette.textMuted }]}>
                {isAm
                  ? 'ያለ በይነመረብ በስልክዎ ላይ የሚቀመጥ (Offline Ready)'
                  : isAr
                  ? 'محفوظ محلياً على جهازك بدون إنترنت'
                  : 'Stored locally on your device (Offline Ready)'}
              </Text>
            </View>
          </View>
        </View>

        {/* Daily Study Goal */}
        <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <View style={styles.rowBetween}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>
              {isAm ? 'የዛሬ የደርስ ግብ (Daily Goal)' : isAr ? 'هدف الدراسة اليومي' : 'Daily Study Goal'}
            </Text>
            <View style={[styles.pctPill, { backgroundColor: palette.primarySoft }]}>
              <Text style={[styles.pctText, { color: palette.primary }]}>{dailyPct}%</Text>
            </View>
          </View>

          <Text style={[styles.goalSub, { color: palette.textMuted }]}>
            {userData.todayStudyMinutes} / {userData.dailyGoalMinutes}{' '}
            {isAm ? 'ደቂቃ' : isAr ? 'دقيقة' : 'min'}
          </Text>

          <View style={[styles.progressTrack, { backgroundColor: palette.surfaceElevated }]}>
            <View
              style={[
                styles.progressFill,
                { width: `${dailyPct}%`, backgroundColor: palette.primary },
              ]}
            />
          </View>

          <View style={styles.chipRow}>
            {GOAL_MINUTES_OPTIONS.map((mins) => {
              const active = userData.dailyGoalMinutes === mins;
              return (
                <Pressable
                  key={mins}
                  onPress={() => updateSettings({ dailyGoalMinutes: mins })}
                  style={[
                    styles.minChip,
                    { backgroundColor: active ? palette.primary : palette.surfaceElevated },
                  ]}
                >
                  <Text style={[styles.minChipText, { color: active ? '#FFFFFF' : palette.text }]}>
                    {mins}m
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* 4 Stat Tiles */}
        <View style={styles.statsGrid}>
          <View style={[styles.statTile, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Ionicons name="checkmark-circle" size={22} color={palette.success} />
            <Text style={[styles.statBig, { color: palette.text }]}>{completedCount}</Text>
            <Text style={[styles.statSub, { color: palette.textMuted }]}>
              /{totalLessons}
            </Text>
          </View>

          <View style={[styles.statTile, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Ionicons name="cloud-done" size={22} color={palette.primary} />
            <Text style={[styles.statBig, { color: palette.text }]}>{downloadedCount}</Text>
            <Text style={[styles.statSub, { color: palette.textMuted }]}>
              {isAm ? 'ከመስመር ውጭ' : isAr ? 'بدون نت' : 'Offline'}
            </Text>
          </View>

          <View style={[styles.statTile, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Ionicons name="heart" size={22} color={palette.danger} />
            <Text style={[styles.statBig, { color: palette.text }]}>{favoritesCount}</Text>
            <Text style={[styles.statSub, { color: palette.textMuted }]}>
              {isAm ? 'ተወዳጆች' : isAr ? 'المفضلة' : 'Favorites'}
            </Text>
          </View>

          <View style={[styles.statTile, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Ionicons name="flame" size={22} color="#F59E0B" />
            <Text style={[styles.statBig, { color: palette.text }]}>{completedCount}</Text>
            <Text style={[styles.statSub, { color: palette.textMuted }]}>
              {isAm ? 'ውጤት' : isAr ? 'نقاط' : 'Points'}
            </Text>
          </View>
        </View>

        {/* Today's Goals */}
        <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <View style={styles.rowBetween}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>
              {isAm ? 'የዛሬ ግቦች (Today\'s Goals)' : isAr ? 'أهداف اليوم' : 'Today\'s Goals'}
            </Text>
            <Pressable onPress={() => setShowNewGoal(true)}>
              <Text style={[styles.addGoalLink, { color: palette.primary }]}>
                + {isAm ? 'አዲስ ግብ' : isAr ? 'هدف جديد' : 'New Goal'}
              </Text>
            </Pressable>
          </View>

          {userData.goals.map((g) => {
            const done = g.current >= g.target;
            return (
              <View key={g.id} style={[styles.goalRow, { borderTopColor: palette.border }]}>
                <Ionicons
                  name={done ? 'checkbox' : 'square-outline'}
                  size={20}
                  color={done ? palette.success : palette.textMuted}
                />
                <View style={styles.goalBody}>
                  <Text style={[styles.goalTitle, { color: palette.text }]}>{g.title}</Text>
                  <Text style={[styles.goalSub, { color: palette.textMuted }]}>
                    {g.current} / {g.target} {g.unit}
                  </Text>
                </View>
                <Pressable
                  onPress={() => incrementGoal(g.id)}
                  style={[styles.plusBtn, { backgroundColor: palette.primarySoft }]}
                >
                  <Text style={[styles.plusBtnText, { color: palette.primary }]}>+1</Text>
                </Pressable>
                <Pressable onPress={() => removeGoal(g.id)} hitSlop={8}>
                  <Ionicons name="close" size={18} color={palette.textMuted} />
                </Pressable>
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* Edit Student Name Modal */}
      <Modal visible={editingName} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>
              {isAm ? 'የተማሪ ስም' : isAr ? 'اسم الطالب' : 'Student Name'}
            </Text>
            <TextInput
              value={nameDraft}
              onChangeText={setNameDraft}
              placeholder={isAm ? 'ስምዎን ያስገቡ...' : 'Enter your name...'}
              placeholderTextColor={palette.textMuted}
              style={[styles.modalInput, { color: palette.text, borderColor: palette.border }]}
            />
            <View style={styles.modalBtns}>
              <Pressable onPress={() => setEditingName(false)} style={styles.modalBtn}>
                <Text style={{ color: palette.textMuted }}>{isAm ? 'ሰርዝ' : 'Cancel'}</Text>
              </Pressable>
              <Pressable
                onPress={handleSaveName}
                style={[styles.modalBtn, { backgroundColor: palette.primary }]}
              >
                <Text style={{ color: '#FFFFFF', fontFamily: FONT_FAMILY.bold }}>
                  {isAm ? 'አስቀምጥ' : 'Save'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* New Goal Modal */}
      <Modal visible={showNewGoal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>
              {isAm ? 'አዲስ ግብ ጨምር' : isAr ? 'إضافة هدف جديد' : 'Add New Goal'}
            </Text>
            <TextInput
              value={goalTitle}
              onChangeText={setGoalTitle}
              placeholder={isAm ? 'ምሳሌ፡ 1 ደርስ ማጠናቀቅ' : 'e.g. Complete 1 lesson'}
              placeholderTextColor={palette.textMuted}
              style={[styles.modalInput, { color: palette.text, borderColor: palette.border }]}
            />
            <View style={styles.modalBtns}>
              <Pressable onPress={() => setShowNewGoal(false)} style={styles.modalBtn}>
                <Text style={{ color: palette.textMuted }}>{isAm ? 'ሰርዝ' : 'Cancel'}</Text>
              </Pressable>
              <Pressable
                onPress={handleAddGoal}
                style={[styles.modalBtn, { backgroundColor: palette.primary }]}
              >
                <Text style={{ color: '#FFFFFF', fontFamily: FONT_FAMILY.bold }}>
                  {isAm ? 'አስቀምጥ' : 'Save'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  closeBtn: { width: 32, alignItems: 'center' },
  topTitle: { fontFamily: FONT_FAMILY.bold, fontSize: 17 },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileMeta: { flex: 1, gap: 4 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  studentName: { fontFamily: FONT_FAMILY.bold, fontSize: 17 },
  offlineNote: { fontFamily: FONT_FAMILY.regular, fontSize: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontFamily: FONT_FAMILY.bold, fontSize: 16 },
  pctPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  pctText: { fontFamily: FONT_FAMILY.bold, fontSize: 12 },
  goalSub: { fontFamily: FONT_FAMILY.regular, fontSize: 12 },
  progressTrack: { height: 6, borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 3 },
  chipRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  minChip: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
  minChipText: { fontFamily: FONT_FAMILY.bold, fontSize: 13 },
  statsGrid: { flexDirection: 'row', gap: 8 },
  statTile: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 4,
  },
  statBig: { fontFamily: FONT_FAMILY.bold, fontSize: 18 },
  statSub: { fontFamily: FONT_FAMILY.regular, fontSize: 11, textAlign: 'center' },
  addGoalLink: { fontFamily: FONT_FAMILY.bold, fontSize: 13 },
  goalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  goalBody: { flex: 1, gap: 2 },
  goalTitle: { fontFamily: FONT_FAMILY.medium, fontSize: 14 },
  plusBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  plusBtnText: { fontFamily: FONT_FAMILY.bold, fontSize: 12 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: { borderRadius: 16, borderWidth: 1, padding: 18, gap: 12 },
  modalInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FONT_FAMILY.regular,
    fontSize: 15,
  },
  modalBtns: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  modalBtn: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: 10 },
});
