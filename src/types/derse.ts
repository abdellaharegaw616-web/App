export type MediaType = 'audio' | 'voice' | 'document' | 'video' | 'photo' | 'text';

export interface DerseLesson {
  id: string;
  postId: number;
  orderIndex?: number;
  title: string;
  date: string;
  mediaType: MediaType;
  durationSec: number | null;
  sizeBytes: number | null;
  audioUrl: string | null;
  telegramUrl: string;
  embedUrl: string;
  textNotes: string;
}

export type SeriesCategory =
  | 'Aqeedah / Tawheed'
  | 'Hadith'
  | 'Fiqh'
  | 'Usul al-Fiqh'
  | 'Arabic Language'
  | 'Tafsir & Tajweed'
  | 'Manhaj'
  | 'Other Studies';

export interface DerseSeries {
  id: string;
  title: string;
  category?: SeriesCategory;
  telegramUrl?: string;
  orderingUncertain?: boolean;
  lessons: DerseLesson[];
}

export interface DerseCatalog {
  channel: string;
  channelTitle?: string;
  channelDescription?: string;
  previewStatus?: 'available' | 'unavailable';
  fetchedAt: string;
  series: DerseSeries[];
}

export interface ImportedAudio {
  uri: string;
  name: string;
  mimeType?: string;
  sizeBytes?: number;
  importedAt: string;
}

export interface DownloadedLessonFile {
  lessonId: string;
  seriesId: string;
  localUri: string;
  sizeBytes: number;
  downloadedAt: string;
}

export interface LessonUserState {
  bookmarked: boolean;
  favorite: boolean;
  completed: boolean;
  lastPositionSec: number;
  note: string;
  updatedAt: string;
}

export type SortOption = 'newest' | 'oldest' | 'series';
export type LanguageCode = 'am' | 'en' | 'ar';
export type ThemePreference = 'system' | 'light' | 'dark';

export interface StudyGoal {
  id: string;
  title: string;
  current: number;
  target: number;
  unit: string;
}

export interface NotificationPrefs {
  newLessons: boolean;
  fatwaUpdates: boolean;
  khutbahReminders: boolean;
}

export interface UserDataStore {
  lessonStates: Record<string, LessonUserState>;
  importedAudio: Record<string, ImportedAudio>;
  downloads: Record<string, DownloadedLessonFile>;
  language: LanguageCode;
  theme: ThemePreference;
  wifiOnly: boolean;
  offlineMode: boolean;
  largeText: boolean;
  studentName: string;
  dailyGoalMinutes: number;
  todayStudyMinutes: number;
  goals: StudyGoal[];
  notifications: NotificationPrefs;
  hasJoinedChannel?: boolean;
  channelVerifiedVersion?: string;
}

export interface DownloadProgress {
  lessonId: string;
  progress: number; // 0 to 1
  writtenBytes: number;
  totalBytes: number;
  status: 'downloading' | 'paused' | 'completed' | 'error';
  error?: string;
}
