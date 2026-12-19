import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDerse } from '../context/DerseContext';
import { DerseLesson } from '../types/derse';

export const PLAYBACK_SPEEDS = [0.75, 1, 1.25, 1.5, 2] as const;
export const SLEEP_TIMER_OPTIONS = [0, 10, 15, 30, 45, 60] as const;

export function useLessonPlayer(
  lesson: DerseLesson | null,
  onFinish?: () => void,
  autoStart = false
) {
  const { userData, savePosition, toggleCompleted } = useDerse();
  const [speed, setSpeedState] = useState<number>(1);
  const [sleepMinutes, setSleepMinutes] = useState<number>(0);
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number>(0);
  const restoredForLessonRef = useRef<string | null>(null);
  const lastSavedSecRef = useRef<number>(0);
  const pendingSeekSecRef = useRef<number | null>(null);
  const [optimisticTime, setOptimisticTime] = useState<number | null>(null);
  const onFinishRef = useRef(onFinish);
  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  const playableUri = useMemo(() => {
    if (!lesson) return null;
    const downloaded = userData.downloads[lesson.id];
    if (downloaded?.localUri) return downloaded.localUri;
    const imported = userData.importedAudio[lesson.id];
    if (imported?.uri) return imported.uri;
    return lesson.audioUrl ?? null;
  }, [lesson, userData.downloads, userData.importedAudio]);

  const isRemoteHttp = Boolean(playableUri && /^https?:\/\//i.test(playableUri));
  const [wantsPlay, setWantsPlay] = useState(autoStart);

  const player = useAudioPlayer(
    playableUri ? { uri: playableUri } : null,
    {
      updateInterval: 250,
      downloadFirst: isRemoteHttp,
      keepAudioSessionActive: true,
    }
  );
  const status = useAudioPlayerStatus(player);

  // Configure background audio playback
  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: 'doNotMix',
    }).catch(() => {});
  }, []);

  // Restore saved position and start pending playback when audio loads
  useEffect(() => {
    if (!lesson || !playableUri || !status.isLoaded) return;
    if (restoredForLessonRef.current !== lesson.id) {
      restoredForLessonRef.current = lesson.id;
      const targetPos =
        pendingSeekSecRef.current !== null
          ? pendingSeekSecRef.current
          : userData.lessonStates[lesson.id]?.lastPositionSec ?? 0;
      pendingSeekSecRef.current = null;
      if (targetPos > 2 && (status.duration <= 0 || targetPos < status.duration - 2)) {
        player.seekTo(targetPos).catch(() => {});
      }
      if (speed !== 1) {
        player.setPlaybackRate(speed);
      }
      if (autoStart || wantsPlay) {
        if (wantsPlay) queueMicrotask(() => setWantsPlay(false));
        player.play();
      }
    } else if (pendingSeekSecRef.current !== null) {
      const targetPos = pendingSeekSecRef.current;
      pendingSeekSecRef.current = null;
      player.seekTo(targetPos).catch(() => {});
    }
    if (wantsPlay && !status.playing) {
      queueMicrotask(() => setWantsPlay(false));
      player.play();
    }
  }, [lesson, playableUri, status.isLoaded, status.duration, status.playing, wantsPlay, autoStart, speed, player, userData.lessonStates]);

  // Periodically save position
  useEffect(() => {
    if (!lesson || !status.isLoaded) return;
    const current = Math.floor(status.currentTime || 0);
    if (Math.abs(current - lastSavedSecRef.current) >= 5) {
      lastSavedSecRef.current = current;
      savePosition(lesson.id, current).catch(() => {});
    }
  }, [lesson, status.isLoaded, status.currentTime, savePosition]);

  // Mark completed on finish and notify caller
  useEffect(() => {
    if (!lesson) return;
    if (status.didJustFinish) {
      toggleCompleted(lesson.id, true).catch(() => {});
      savePosition(lesson.id, 0).catch(() => {});
      onFinishRef.current?.();
    }
  }, [lesson, status.didJustFinish, toggleCompleted, savePosition]);

  // Sleep timer countdown
  const updateSleepMinutes = useCallback((mins: number) => {
    setSleepMinutes(mins);
    setSleepRemainingSec(mins > 0 ? mins * 60 : 0);
  }, []);

  useEffect(() => {
    if (sleepMinutes <= 0) return;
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
      setWantsPlay(false);
      player.pause();
      if (lesson) {
        savePosition(lesson.id, Math.floor(status.currentTime || 0)).catch(() => {});
      }
    } else if (status.isLoaded) {
      setWantsPlay(false);
      player.play();
    } else {
      // Source is still downloading/loading; auto-play as soon as status.isLoaded becomes true
      setWantsPlay((prev) => !prev);
    }
  }, [playableUri, status.playing, status.isLoaded, status.currentTime, player, lesson, savePosition]);

  const seekTo = useCallback(
    async (seconds: number) => {
      if (!playableUri || !Number.isFinite(seconds)) return;
      const maxDur = status.duration > 0 ? status.duration : seconds;
      const clamped = Math.max(0, Math.min(seconds, maxDur));
      setOptimisticTime(clamped);
      setTimeout(() => setOptimisticTime(null), 700);
      if (!status.isLoaded) {
        pendingSeekSecRef.current = clamped;
        return;
      }
      try {
        await player.seekTo(clamped);
      } catch {
        pendingSeekSecRef.current = clamped;
      }
      if (lesson) {
        savePosition(lesson.id, Math.floor(clamped)).catch(() => {});
      }
    },
    [playableUri, status.isLoaded, status.duration, player, lesson, savePosition]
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
    isBuffering: status.isBuffering || (wantsPlay && !status.isLoaded),
    currentTime: optimisticTime !== null ? optimisticTime : status.currentTime || 0,
    duration: status.duration || lesson?.durationSec || 0,
    speed,
    sleepMinutes,
    sleepRemainingSec,
    togglePlayPause,
    seekTo,
    skipBy,
    setPlaybackSpeed,
    setSleepMinutes: updateSleepMinutes,
  };
}
