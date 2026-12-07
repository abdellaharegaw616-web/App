import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  DerseCatalog,
  DownloadedLessonFile,
  ImportedAudio,
  LanguageCode,
  LessonUserState,
  ThemePreference,
  UserDataStore,
} from '../types/derse';

const USER_DATA_KEY = '@durus/derse_user_data_v1';
const CATALOG_CACHE_KEY = '@durus/derse_catalog_cache_v1';

const DEFAULT_GOALS = [
  { id: 'g1', title: 'በቀን 30 ደቂቃ ደርስ ማዳመጥ', current: 0, target: 30, unit: 'min' },
  { id: 'g2', title: '1 ተከታታይ ደርስ ማጠናቀቅ', current: 0, target: 1, unit: 'lesson' },
];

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
  goals: DEFAULT_GOALS,
  notifications: {
    newLessons: true,
    fatwaUpdates: true,
    khutbahReminders: true,
  },
};

const DEFAULT_LESSON_STATE: LessonUserState = {
  bookmarked: false,
  favorite: false,
  completed: false,
  lastPositionSec: 0,
  note: '',
  updatedAt: '',
};

export async function loadUserData(): Promise<UserDataStore> {
  try {
    const raw = await AsyncStorage.getItem(USER_DATA_KEY);
    if (!raw) return { ...DEFAULT_USER_DATA };
    const parsed = JSON.parse(raw) as Partial<UserDataStore>;
    return {
      lessonStates: parsed.lessonStates ?? {},
      importedAudio: parsed.importedAudio ?? {},
      downloads: parsed.downloads ?? {},
      language: parsed.language ?? 'am',
      theme: parsed.theme ?? 'system',
      wifiOnly: parsed.wifiOnly ?? true,
      offlineMode: parsed.offlineMode ?? false,
      largeText: parsed.largeText ?? false,
      studentName: parsed.studentName ?? '',
      dailyGoalMinutes: parsed.dailyGoalMinutes ?? 45,
      todayStudyMinutes: parsed.todayStudyMinutes ?? 0,
      goals: Array.isArray(parsed.goals) && parsed.goals.length > 0 ? parsed.goals : DEFAULT_GOALS,
      notifications: {
        newLessons: parsed.notifications?.newLessons ?? true,
        fatwaUpdates: parsed.notifications?.fatwaUpdates ?? true,
        khutbahReminders: parsed.notifications?.khutbahReminders ?? true,
      },
    };
  } catch {
    return { ...DEFAULT_USER_DATA };
  }
}

export async function saveUserData(data: UserDataStore): Promise<void> {
  await AsyncStorage.setItem(USER_DATA_KEY, JSON.stringify(data));
}

export async function updateLessonState(
  lessonId: string,
  patch: Partial<LessonUserState>
): Promise<UserDataStore> {
  const store = await loadUserData();
  const prev = store.lessonStates[lessonId] ?? { ...DEFAULT_LESSON_STATE };
  store.lessonStates[lessonId] = {
    ...prev,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  await saveUserData(store);
  return store;
}

export async function setImportedAudio(
  lessonId: string,
  audio: ImportedAudio | null
): Promise<UserDataStore> {
  const store = await loadUserData();
  if (audio) {
    store.importedAudio[lessonId] = audio;
  } else {
    delete store.importedAudio[lessonId];
  }
  await saveUserData(store);
  return store;
}

export async function setDownloadedFileRecord(
  lessonId: string,
  record: DownloadedLessonFile | null
): Promise<UserDataStore> {
  const store = await loadUserData();
  if (record) {
    store.downloads[lessonId] = record;
  } else {
    delete store.downloads[lessonId];
  }
  await saveUserData(store);
  return store;
}

export async function setLanguagePreference(language: LanguageCode): Promise<UserDataStore> {
  const store = await loadUserData();
  store.language = language;
  await saveUserData(store);
  return store;
}

export async function setThemePreference(theme: ThemePreference): Promise<UserDataStore> {
  const store = await loadUserData();
  store.theme = theme;
  await saveUserData(store);
  return store;
}

export async function setWifiOnlyPreference(wifiOnly: boolean): Promise<UserDataStore> {
  const store = await loadUserData();
  store.wifiOnly = wifiOnly;
  await saveUserData(store);
  return store;
}

export async function updateUserSettings(
  patch: Partial<
    Pick<
      UserDataStore,
      'largeText' | 'offlineMode' | 'studentName' | 'dailyGoalMinutes' | 'todayStudyMinutes' | 'goals' | 'notifications'
    >
  >
): Promise<UserDataStore> {
  const store = await loadUserData();
  const next: UserDataStore = { ...store, ...patch };
  await saveUserData(next);
  return next;
}

export async function loadCachedCatalog(): Promise<DerseCatalog | null> {
  try {
    const raw = await AsyncStorage.getItem(CATALOG_CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as DerseCatalog;
  } catch {
    return null;
  }
}

export async function saveCachedCatalog(catalog: DerseCatalog): Promise<void> {
  await AsyncStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(catalog));
}
