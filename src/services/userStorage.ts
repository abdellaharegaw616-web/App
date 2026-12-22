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
const CATALOG_CACHE_KEY = '@durus/derse_catalog_cache_v4';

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
  hasJoinedChannel: false,
  channelVerifiedVersion: '',
};

const DEFAULT_LESSON_STATE: LessonUserState = {
  bookmarked: false,
  favorite: false,
  completed: false,
  lastPositionSec: 0,
  note: '',
  updatedAt: '',
};

let memoryUserData: UserDataStore | null = null;
let loadPromise: Promise<UserDataStore> | null = null;
let persistTimer: ReturnType<typeof setTimeout> | null = null;

function cloneUserData(data: UserDataStore): UserDataStore {
  return {
    ...data,
    lessonStates: { ...data.lessonStates },
    importedAudio: { ...data.importedAudio },
    downloads: { ...data.downloads },
    goals: [...data.goals],
    notifications: { ...data.notifications },
  };
}

export async function loadUserData(): Promise<UserDataStore> {
  if (memoryUserData) return memoryUserData;
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    try {
      const raw = await AsyncStorage.getItem(USER_DATA_KEY);
      if (!raw) {
        memoryUserData = cloneUserData(DEFAULT_USER_DATA);
        return memoryUserData;
      }
      const parsed = JSON.parse(raw) as Partial<UserDataStore>;
      memoryUserData = {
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
        hasJoinedChannel: parsed.hasJoinedChannel ?? false,
        channelVerifiedVersion: parsed.channelVerifiedVersion ?? '',
      };
      return memoryUserData;
    } catch {
      memoryUserData = cloneUserData(DEFAULT_USER_DATA);
      return memoryUserData;
    } finally {
      loadPromise = null;
    }
  })();

  return loadPromise;
}

export async function saveUserData(data: UserDataStore): Promise<void> {
  memoryUserData = data;
  if (persistTimer) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }
  await AsyncStorage.setItem(USER_DATA_KEY, JSON.stringify(data));
}

function scheduleSaveUserData(data: UserDataStore, delayMs = 600): void {
  memoryUserData = data;
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    persistTimer = null;
    AsyncStorage.setItem(USER_DATA_KEY, JSON.stringify(data)).catch(() => {});
  }, delayMs);
}

export async function updateLessonState(
  lessonId: string,
  patch: Partial<LessonUserState>,
  deferDisk = false
): Promise<UserDataStore> {
  const store = await loadUserData();
  const prev = store.lessonStates[lessonId] ?? { ...DEFAULT_LESSON_STATE };
  const next: UserDataStore = {
    ...store,
    lessonStates: {
      ...store.lessonStates,
      [lessonId]: {
        ...prev,
        ...patch,
        updatedAt: new Date().toISOString(),
      },
    },
  };
  if (deferDisk) {
    scheduleSaveUserData(next);
  } else {
    await saveUserData(next);
  }
  return next;
}

export async function setImportedAudio(
  lessonId: string,
  audio: ImportedAudio | null
): Promise<UserDataStore> {
  const store = await loadUserData();
  const nextImported = { ...store.importedAudio };
  if (audio) {
    nextImported[lessonId] = audio;
  } else {
    delete nextImported[lessonId];
  }
  const next: UserDataStore = { ...store, importedAudio: nextImported };
  await saveUserData(next);
  return next;
}

export async function setDownloadedFileRecord(
  lessonId: string,
  record: DownloadedLessonFile | null
): Promise<UserDataStore> {
  const store = await loadUserData();
  const nextDownloads = { ...store.downloads };
  if (record) {
    nextDownloads[lessonId] = record;
  } else {
    delete nextDownloads[lessonId];
  }
  const next: UserDataStore = { ...store, downloads: nextDownloads };
  await saveUserData(next);
  return next;
}

export async function setLanguagePreference(language: LanguageCode): Promise<UserDataStore> {
  const store = await loadUserData();
  const next: UserDataStore = { ...store, language };
  await saveUserData(next);
  return next;
}

export async function setThemePreference(theme: ThemePreference): Promise<UserDataStore> {
  const store = await loadUserData();
  const next: UserDataStore = { ...store, theme };
  await saveUserData(next);
  return next;
}

export async function setWifiOnlyPreference(wifiOnly: boolean): Promise<UserDataStore> {
  const store = await loadUserData();
  const next: UserDataStore = { ...store, wifiOnly };
  await saveUserData(next);
  return next;
}

export async function updateUserSettings(
  patch: Partial<
    Pick<
      UserDataStore,
      'largeText' | 'offlineMode' | 'studentName' | 'dailyGoalMinutes' | 'todayStudyMinutes' | 'goals' | 'notifications' | 'hasJoinedChannel' | 'channelVerifiedVersion'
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
