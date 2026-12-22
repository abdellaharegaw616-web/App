import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { STRINGS } from '../i18n/strings';
import {
  addManualLessonToCatalog,
  getBundledCatalog,
  getInitialCatalog,
  refreshCatalogFromTelegram,
} from '../services/catalogService';
import {
  loadUserData,
  setDownloadedFileRecord,
  setImportedAudio,
  setLanguagePreference,
  setThemePreference,
  setWifiOnlyPreference,
  updateLessonState,
  updateUserSettings,
} from '../services/userStorage';
import { DARK_PALETTE, DurusPalette, LIGHT_PALETTE } from '../theme/durusTheme';
import {
  DerseCatalog,
  DerseLesson,
  DownloadedLessonFile,
  ImportedAudio,
  LanguageCode,
  LessonUserState,
  ThemePreference,
  UserDataStore,
} from '../types/derse';

interface DerseContextValue {
  catalog: DerseCatalog;
  userData: UserDataStore;
  isLoading: boolean;
  userDataHydrated: boolean;
  isRefreshing: boolean;
  lang: LanguageCode;
  isDark: boolean;
  palette: DurusPalette;
  t: (key: string) => string;
  completedCount: number;
  totalLessonsCount: number;
  findLesson: (lessonId: string) => { lesson: DerseLesson; seriesTitle: string; seriesId: string } | null;
  refreshCatalog: () => Promise<'updated' | 'unavailable' | 'error'>;
  toggleBookmark: (lessonId: string) => Promise<void>;
  toggleFavorite: (lessonId: string) => Promise<void>;
  toggleCompleted: (lessonId: string, value?: boolean) => Promise<void>;
  savePosition: (lessonId: string, sec: number, flushUi?: boolean) => Promise<void>;
  saveNote: (lessonId: string, note: string) => Promise<void>;
  attachImportedAudio: (lessonId: string, audio: ImportedAudio | null) => Promise<void>;
  recordDownload: (lessonId: string, record: DownloadedLessonFile | null) => Promise<void>;
  addManualLesson: (params: {
    seriesTitle: string;
    lessonTitle: string;
    postId?: number;
    textNotes?: string;
  }) => Promise<void>;
  setLanguage: (lang: LanguageCode) => Promise<void>;
  setTheme: (theme: ThemePreference) => Promise<void>;
  setWifiOnly: (wifiOnly: boolean) => Promise<void>;
  updateSettings: (
    patch: Partial<
      Pick<
        UserDataStore,
        'largeText' | 'offlineMode' | 'studentName' | 'dailyGoalMinutes' | 'todayStudyMinutes' | 'goals' | 'notifications' | 'hasJoinedChannel' | 'channelVerifiedVersion'
      >
    >
  ) => Promise<void>;
}

const DEFAULT_USER_DATA: UserDataStore = {
  lessonStates: {},
  importedAudio: {},
  downloads: {},
  language: 'am',
  theme: 'system',
  wifiOnly: true,
  offlineMode: false,
  largeText: false,
  studentName: '',
  dailyGoalMinutes: 45,
  todayStudyMinutes: 0,
  goals: [],
  notifications: {
    newLessons: true,
    fatwaUpdates: true,
    khutbahReminders: true,
  },
  hasJoinedChannel: false,
  channelVerifiedVersion: '',
};

const DerseContext = createContext<DerseContextValue | null>(null);

export function DerseProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [catalog, setCatalog] = useState<DerseCatalog>(getBundledCatalog);
  const [userData, setUserData] = useState<UserDataStore>(DEFAULT_USER_DATA);
  const [isLoading, setIsLoading] = useState(false);
  const [userDataHydrated, setUserDataHydrated] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const loadedUser = await loadUserData();
        if (active) {
          setUserData(loadedUser);
          setUserDataHydrated(true);
        }
        const loadedCatalog = await getInitialCatalog();
        if (active && loadedCatalog !== getBundledCatalog()) {
          setCatalog(loadedCatalog);
        }
      } finally {
        if (active) {
          setUserDataHydrated(true);
          setIsLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const isDark =
    userData.theme === 'dark' || (userData.theme === 'system' && systemScheme === 'dark');
  const palette = isDark ? DARK_PALETTE : LIGHT_PALETTE;
  const lang = userData.language;

  const t = useCallback(
    (key: string) => STRINGS[lang][key] ?? STRINGS.en[key] ?? key,
    [lang]
  );

  const lessonIndex = useMemo(() => {
    const map = new Map<string, { lesson: DerseLesson; seriesTitle: string; seriesId: string }>();
    for (const s of catalog.series) {
      for (const l of s.lessons) {
        map.set(l.id, { lesson: l, seriesTitle: s.title, seriesId: s.id });
      }
    }
    return map;
  }, [catalog]);

  const totalLessonsCount = lessonIndex.size;

  const completedCount = useMemo(
    () => Object.values(userData.lessonStates).filter((s) => s.completed).length,
    [userData.lessonStates]
  );

  const findLesson = useCallback(
    (lessonId: string) => lessonIndex.get(lessonId) ?? null,
    [lessonIndex]
  );

  const refreshCatalog = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const res = await refreshCatalogFromTelegram(catalog);
      setCatalog(res.catalog);
      return res.status;
    } finally {
      setIsRefreshing(false);
    }
  }, [catalog]);

  const getState = useCallback(
    (lessonId: string): LessonUserState =>
      userData.lessonStates[lessonId] ?? {
        bookmarked: false,
        favorite: false,
        completed: false,
        lastPositionSec: 0,
        note: '',
        updatedAt: '',
      },
    [userData.lessonStates]
  );

  const toggleBookmark = useCallback(
    async (lessonId: string) => {
      const curr = getState(lessonId);
      const next = await updateLessonState(lessonId, { bookmarked: !curr.bookmarked });
      setUserData(next);
    },
    [getState]
  );

  const toggleFavorite = useCallback(
    async (lessonId: string) => {
      const curr = getState(lessonId);
      const next = await updateLessonState(lessonId, { favorite: !curr.favorite });
      setUserData(next);
    },
    [getState]
  );

  const toggleCompleted = useCallback(
    async (lessonId: string, value?: boolean) => {
      const curr = getState(lessonId);
      const next = await updateLessonState(lessonId, {
        completed: value !== undefined ? value : !curr.completed,
      });
      setUserData(next);
    },
    [getState]
  );

  const savePosition = useCallback(async (lessonId: string, sec: number, flushUi = false) => {
    const next = await updateLessonState(
      lessonId,
      { lastPositionSec: Math.max(0, sec) },
      !flushUi
    );
    if (flushUi) {
      setUserData(next);
    }
  }, []);

  const saveNote = useCallback(async (lessonId: string, note: string) => {
    const next = await updateLessonState(lessonId, { note });
    setUserData(next);
  }, []);

  const attachImportedAudio = useCallback(async (lessonId: string, audio: ImportedAudio | null) => {
    const next = await setImportedAudio(lessonId, audio);
    setUserData(next);
  }, []);

  const recordDownload = useCallback(
    async (lessonId: string, record: DownloadedLessonFile | null) => {
      const next = await setDownloadedFileRecord(lessonId, record);
      setUserData(next);
    },
    []
  );

  const addManualLesson = useCallback(
    async (params: {
      seriesTitle: string;
      lessonTitle: string;
      postId?: number;
      textNotes?: string;
    }) => {
      const next = await addManualLessonToCatalog(catalog, params);
      setCatalog(next);
    },
    [catalog]
  );

  const setLanguage = useCallback(async (language: LanguageCode) => {
    const next = await setLanguagePreference(language);
    setUserData(next);
  }, []);

  const setTheme = useCallback(async (theme: ThemePreference) => {
    const next = await setThemePreference(theme);
    setUserData(next);
  }, []);

  const setWifiOnly = useCallback(async (wifiOnly: boolean) => {
    const next = await setWifiOnlyPreference(wifiOnly);
    setUserData(next);
  }, []);

  const updateSettings = useCallback(
    async (
      patch: Partial<
        Pick<
          UserDataStore,
          'largeText' | 'offlineMode' | 'studentName' | 'dailyGoalMinutes' | 'todayStudyMinutes' | 'goals' | 'notifications' | 'hasJoinedChannel' | 'channelVerifiedVersion'
        >
      >
    ) => {
      const next = await updateUserSettings(patch);
      setUserData(next);
    },
    []
  );

  const value = useMemo<DerseContextValue>(
    () => ({
      catalog,
      userData,
      isLoading,
      userDataHydrated,
      isRefreshing,
      lang,
      isDark,
      palette,
      t,
      completedCount,
      totalLessonsCount,
      findLesson,
      refreshCatalog,
      toggleBookmark,
      toggleFavorite,
      toggleCompleted,
      savePosition,
      saveNote,
      attachImportedAudio,
      recordDownload,
      addManualLesson,
      setLanguage,
      setTheme,
      setWifiOnly,
      updateSettings,
    }),
    [
      catalog,
      userData,
      isLoading,
      userDataHydrated,
      isRefreshing,
      lang,
      isDark,
      palette,
      t,
      completedCount,
      totalLessonsCount,
      findLesson,
      refreshCatalog,
      toggleBookmark,
      toggleFavorite,
      toggleCompleted,
      savePosition,
      saveNote,
      attachImportedAudio,
      recordDownload,
      addManualLesson,
      setLanguage,
      setTheme,
      setWifiOnly,
      updateSettings,
    ]
  );

  return <DerseContext.Provider value={value}>{children}</DerseContext.Provider>;
}

export function useDerse(): DerseContextValue {
  const ctx = useContext(DerseContext);
  if (!ctx) {
    throw new Error('useDerse must be used within DerseProvider');
  }
  return ctx;
}
