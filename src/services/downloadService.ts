import * as FileSystem from 'expo-file-system/legacy';
import { DerseLesson, DownloadProgress, DownloadedLessonFile } from '../types/derse';

const DERSE_ROOT = `${FileSystem.documentDirectory ?? ''}derse/`;
const activeResumables = new Map<string, FileSystem.DownloadResumable>();

function sanitizeSegment(segment: string): string {
  return segment.replace(/[^a-zA-Z0-9_-]/g, '_');
}

function inferExtension(url: string): string {
  const clean = url.split('?')[0];
  const match = clean.match(/\.(amr|mp3|m4a|ogg|opus|wav|aac|mp4|pdf)$/i);
  return match ? `.${match[1].toLowerCase()}` : '.mp3';
}

export function getLessonTargetUri(seriesId: string, lesson: DerseLesson): string {
  const safeSeries = sanitizeSegment(seriesId || 'other');
  const safeLesson = sanitizeSegment(lesson.id);
  const ext = lesson.audioUrl ? inferExtension(lesson.audioUrl) : '.mp3';
  return `${DERSE_ROOT}${safeSeries}/${safeLesson}${ext}`;
}

export async function ensureSeriesDir(seriesId: string): Promise<void> {
  const safeSeries = sanitizeSegment(seriesId || 'other');
  const dirUri = `${DERSE_ROOT}${safeSeries}/`;
  const info = await FileSystem.getInfoAsync(dirUri);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(dirUri, { intermediates: true });
  }
}

export async function startLessonDownload(
  seriesId: string,
  lesson: DerseLesson,
  onProgress: (progress: DownloadProgress) => void
): Promise<DownloadedLessonFile> {
  if (!lesson.audioUrl) {
    throw new Error('Lesson has no direct audioUrl');
  }

  await ensureSeriesDir(seriesId);
  const targetUri = getLessonTargetUri(seriesId, lesson);

  const resumable = FileSystem.createDownloadResumable(
    lesson.audioUrl,
    targetUri,
    {},
    (dp) => {
      const total = dp.totalBytesExpectedToWrite > 0 ? dp.totalBytesExpectedToWrite : 0;
      const ratio = total > 0 ? Math.min(1, dp.totalBytesWritten / total) : 0;
      onProgress({
        lessonId: lesson.id,
        progress: ratio,
        writtenBytes: dp.totalBytesWritten,
        totalBytes: total,
        status: 'downloading',
      });
    }
  );

  activeResumables.set(lesson.id, resumable);
  const result = await resumable.downloadAsync();
  activeResumables.delete(lesson.id);

  if (!result || !result.uri) {
    throw new Error('Download failed');
  }

  const info = await FileSystem.getInfoAsync(result.uri);
  const sizeBytes = info.exists && 'size' in info && typeof info.size === 'number' ? info.size : 0;

  onProgress({
    lessonId: lesson.id,
    progress: 1,
    writtenBytes: sizeBytes,
    totalBytes: sizeBytes,
    status: 'completed',
  });

  return {
    lessonId: lesson.id,
    seriesId,
    localUri: result.uri,
    sizeBytes,
    downloadedAt: new Date().toISOString(),
  };
}

export async function pauseLessonDownload(lessonId: string): Promise<boolean> {
  const resumable = activeResumables.get(lessonId);
  if (!resumable) return false;
  await resumable.pauseAsync();
  return true;
}

export async function resumeLessonDownload(
  lessonId: string,
  seriesId: string
): Promise<DownloadedLessonFile | null> {
  const resumable = activeResumables.get(lessonId);
  if (!resumable) return null;
  const result = await resumable.resumeAsync();
  activeResumables.delete(lessonId);
  if (!result || !result.uri) return null;
  const info = await FileSystem.getInfoAsync(result.uri);
  const sizeBytes = info.exists && 'size' in info && typeof info.size === 'number' ? info.size : 0;
  return {
    lessonId,
    seriesId,
    localUri: result.uri,
    sizeBytes,
    downloadedAt: new Date().toISOString(),
  };
}

export async function deleteLocalLessonFile(localUri: string): Promise<void> {
  try {
    await FileSystem.deleteAsync(localUri, { idempotent: true });
  } catch {
    // Ignore missing file errors
  }
}

export async function fileExistsLocally(localUri: string): Promise<boolean> {
  try {
    const info = await FileSystem.getInfoAsync(localUri);
    return info.exists;
  } catch {
    return false;
  }
}

export function getTotalStorageUsed(downloads: Record<string, DownloadedLessonFile>): number {
  return Object.values(downloads).reduce((sum, item) => sum + (item.sizeBytes || 0), 0);
}
