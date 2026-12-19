import { useCallback, useState } from 'react';
import { useDerse } from '../context/DerseContext';
import {
  deleteLocalLessonFile,
  getTotalStorageUsed,
  pauseLessonDownload,
  resumeLessonDownload,
  startLessonDownload,
} from '../services/downloadService';
import { DerseLesson, DownloadProgress } from '../types/derse';
import { isNetworkError } from '../utils/offlineGuard';

export function useDownloads() {
  const { userData, recordDownload, t } = useDerse();
  const [progressMap, setProgressMap] = useState<Record<string, DownloadProgress>>({});

  const downloadLesson = useCallback(
    async (seriesId: string, lesson: DerseLesson) => {
      if (!lesson.audioUrl) return;
      setProgressMap((prev) => ({
        ...prev,
        [lesson.id]: {
          lessonId: lesson.id,
          progress: 0,
          writtenBytes: 0,
          totalBytes: lesson.sizeBytes ?? 0,
          status: 'downloading',
        },
      }));

      try {
        const record = await startLessonDownload(seriesId, lesson, (p) => {
          setProgressMap((prev) => ({ ...prev, [lesson.id]: p }));
        });
        await recordDownload(lesson.id, record);
      } catch (err) {
        setProgressMap((prev) => ({
          ...prev,
          [lesson.id]: {
            lessonId: lesson.id,
            progress: 0,
            writtenBytes: 0,
            totalBytes: 0,
            status: 'error',
            error: isNetworkError(err) ? t('offlineDownloadAudioBody') : t('errorGeneric'),
          },
        }));
      }
    },
    [recordDownload, t]
  );

  const pauseDownload = useCallback(async (lessonId: string) => {
    const paused = await pauseLessonDownload(lessonId);
    if (paused) {
      setProgressMap((prev) => ({
        ...prev,
        [lessonId]: {
          ...(prev[lessonId] ?? {
            lessonId,
            progress: 0,
            writtenBytes: 0,
            totalBytes: 0,
          }),
          status: 'paused',
        },
      }));
    }
  }, []);

  const resumeDownload = useCallback(
    async (lessonId: string, seriesId: string) => {
      setProgressMap((prev) => ({
        ...prev,
        [lessonId]: {
          ...(prev[lessonId] ?? {
            lessonId,
            progress: 0,
            writtenBytes: 0,
            totalBytes: 0,
          }),
          status: 'downloading',
        },
      }));
      const record = await resumeLessonDownload(lessonId, seriesId);
      if (record) {
        await recordDownload(lessonId, record);
        setProgressMap((prev) => ({
          ...prev,
          [lessonId]: {
            lessonId,
            progress: 1,
            writtenBytes: record.sizeBytes,
            totalBytes: record.sizeBytes,
            status: 'completed',
          },
        }));
      }
    },
    [recordDownload]
  );

  const deleteDownload = useCallback(
    async (lessonId: string) => {
      const existing = userData.downloads[lessonId];
      if (existing) {
        await deleteLocalLessonFile(existing.localUri);
      }
      await recordDownload(lessonId, null);
      setProgressMap((prev) => {
        const next = { ...prev };
        delete next[lessonId];
        return next;
      });
    },
    [recordDownload, userData.downloads]
  );

  const downloadSeries = useCallback(
    async (seriesId: string, lessons: DerseLesson[]) => {
      for (const lesson of lessons) {
        if (lesson.audioUrl && !userData.downloads[lesson.id]) {
          await downloadLesson(seriesId, lesson);
        }
      }
    },
    [downloadLesson, userData.downloads]
  );

  const totalStorageUsedBytes = getTotalStorageUsed(userData.downloads);

  return {
    downloads: userData.downloads,
    progressMap,
    totalStorageUsedBytes,
    downloadLesson,
    pauseDownload,
    resumeDownload,
    deleteDownload,
    downloadSeries,
  };
}
