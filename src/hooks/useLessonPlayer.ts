import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDerse } from '../context/DerseContext';
import { DerseLesson } from '../types/derse';

export const PLAYBACK_SPEEDS = [0.75, 1, 1.25, 1.5, 2] as const;
export const SLEEP_TIMER_OPTIONS = [0, 10, 15, 30, 45, 60] as const;

export function useLessonPlayer(lesson: DerseLesson | null) {
  const { userData, savePosition, toggleCompleted } = useDerse();
  const [speed, setSpeedState] = useState<number>(1);
  const [sleepMinutes, setSleepMinutes] = useState<number>(0);
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number>(0);
  const restoredForLessonRef = useRef<string | null>(null);
  const lastSavedSecRef = useRef<number>(0);

  const playableUri = useMemo(() => {
    if (!lesson) return null;
    const downloaded = userData.downloads[lesson.id];
    if (downloaded?.localUri) return downloaded.localUri;
    const imported = userData.importedAudio[lesson.id];
    if (imported?.uri) return imported.uri;
    return lesson.audioUrl ?? null;
  }, [lesson, userData.downloads, userData.importedAudio]);

  const player = useAudioPlayer(playableUri ? { uri: playableUri } : null);
  const status = useAudioPlayerStatus(player);

  // Configure background audio playback
  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: 'doNotMix',
    }).catch(() => {});
  }, []);

  // Restore saved position when audio loads
  useEffect(() => {
    if (!lesson || !playableUri || !status.isLoaded) return;
    if (restoredForLessonRef.current === lesson.id) return;
    restoredForLessonRef.current = lesson.id;
    const savedPos = userData.lessonStates[lesson.id]?.lastPositionSec ?? 0;
    if (savedPos > 2 && status.duration > 0 && savedPos < status.duration - 2) {
      player.seekTo(savedPos).catch(() => {});
    }
  }, [lesson, playableUri, status.isLoaded, status.duration, player, userData.lessonStates]);

  // Periodically save position
  useEffect(() => {
    if (!lesson || !status.isLoaded) return;
    const current = Math.floor(status.currentTime || 0);
    if (Math.abs(current - lastSavedSecRef.current) >= 5) {
      lastSavedSecRef.current = current;
      savePosition(lesson.id, current).catch(() => {});
    }
  }, [lesson, status.isLoaded, status.currentTime, savePosition]);

  // Mark completed on finish
  useEffect(() => {
    if (!lesson) return;
    if (status.didJustFinish) {
      toggleCompleted(lesson.id, true).catch(() => {});
      savePosition(lesson.id, 0).catch(() => {});
    }
  }, [lesson, status.didJustFinish, toggleCompleted, savePosition]);

  // Sleep timer countdown
  useEffect(() => {
    if (sleepMinutes <= 0) {
      setSleepRemainingSec(0);
      return;
    }
    setSleepRemainingSec(sleepMinutes * 60);
    const interval = setInterval(() => {
      setSleepRemainingSec((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          player.pause();
          setSleepMinutes(0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [sleepMinutes, player]);

  const togglePlayPause = useCallback(() => {
    if (!playableUri) return;
    if (status.playing) {
      player.pause();
      if (lesson) {
        savePosition(lesson.id, Math.floor(status.currentTime || 0)).catch(() => {});
      }
    } else {
      player.play();
    }
  }, [playableUri, status.playing, status.currentTime, player, lesson, savePosition]);

  const seekTo = useCallback(
    async (seconds: number) => {
      if (!playableUri) return;
      const clamped = Math.max(0, Math.min(seconds, status.duration || seconds));
      await player.seekTo(clamped);
      if (lesson) {
        savePosition(lesson.id, Math.floor(clamped)).catch(() => {});
      }
    },
    [playableUri, status.duration, player, lesson, savePosition]
  );

  const skipBy = useCallback(
    async (deltaSec: number) => {
      const next = (status.currentTime || 0) + deltaSec;
      await seekTo(next);
    },
    [status.currentTime, seekTo]
  );

  const setPlaybackSpeed = useCallback(
    (rate: number) => {
      setSpeedState(rate);
      player.setPlaybackRate(rate);
    },
    [player]
  );

  return {
    playableUri,
    isLoaded: status.isLoaded,
    isPlaying: status.playing,
    isBuffering: status.isBuffering,
    currentTime: status.currentTime || 0,
    duration: status.duration || lesson?.durationSec || 0,
    speed,
    sleepMinutes,
    sleepRemainingSec,
    togglePlayPause,
    seekTo,
    skipBy,
    setPlaybackSpeed,
    setSleepMinutes,
  };
}
