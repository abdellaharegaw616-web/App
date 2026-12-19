import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDerse } from '../context/DerseContext';
import {
  buildAmrIndex,
  cleanupSliceFile,
  createAmrSlice,
  ensureCachedAudioUri,
  isAmrUrlOrUri,
} from '../services/amrSeekService';
import { DerseLesson } from '../types/derse';
import type { AmrIndex } from '../utils/amrParser';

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

  const [cacheProgress, setCacheProgress] = useState<number>(0);
  const [isPreparing, setIsPreparing] = useState<boolean>(false);
  const [isSeeking, setIsSeeking] = useState<boolean>(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState<number>(0);
  const [sourceReady, setSourceReady] = useState<boolean>(false);
  const [isAmrTrack, setIsAmrTrack] = useState<boolean>(false);
  const [exactDurationSec, setExactDurationSec] = useState<number>(0);
  const [seekBaseSec, setSeekBaseSec] = useState<number>(0);
  const [optimisticTime, setOptimisticTime] = useState<number | null>(null);
  const [wantsPlay, setWantsPlay] = useState<boolean>(autoStart);

  const onFinishRef = useRef(onFinish);
  const lessonStatesRef = useRef(userData.lessonStates);
  const speedRef = useRef(speed);
  const autoStartRef = useRef(autoStart);
  const wantsPlayRef = useRef(autoStart);

  const activeLessonIdRef = useRef<string | null>(null);
  const localFileUriRef = useRef<string | null>(null);
  const amrIndexRef = useRef<AmrIndex | null>(null);
  const activeSliceUriRef = useRef<string | null>(null);
  const seekBaseSecRef = useRef<number>(0);
  const pendingSeekSecRef = useRef<number | null>(null);
  const pendingPlayAfterReplaceRef = useRef<boolean>(false);
  const seekGenerationRef = useRef<number>(0);
  const isReplacingRef = useRef<boolean>(false);
  const replaceLockUntilRef = useRef<number>(0);
  const lastSavedSecRef = useRef<number>(-1);
  const finishedLessonIdRef = useRef<string | null>(null);

  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  useEffect(() => {
    lessonStatesRef.current = userData.lessonStates;
  }, [userData.lessonStates]);

  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  useEffect(() => {
    autoStartRef.current = autoStart;
  }, [autoStart]);

  useEffect(() => {
    wantsPlayRef.current = wantsPlay;
  }, [wantsPlay]);

  const playableUri = useMemo(() => {
    if (!lesson) return null;
    const downloaded = userData.downloads[lesson.id];
    if (downloaded?.localUri) return downloaded.localUri;
    const imported = userData.importedAudio[lesson.id];
    if (imported?.uri) return imported.uri;
    return lesson.audioUrl ?? null;
  }, [lesson, userData.downloads, userData.importedAudio]);

  const player = useAudioPlayer(null, {
    updateInterval: 200,
    downloadFirst: false,
    keepAudioSessionActive: true,
  });
  const status = useAudioPlayerStatus(player);

  // Configure background audio playback once
  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: 'doNotMix',
    }).catch(() => {});
  }, []);

  // Clean up any temp slice on unmount
  useEffect(() => {
    return () => {
      const sliceToClean = activeSliceUriRef.current;
      activeSliceUriRef.current = null;
      if (sliceToClean) {
        cleanupSliceFile(sliceToClean).catch(() => {});
      }
    };
  }, []);

  const replaceWithUri = useCallback(
    (uri: string, shouldPlay: boolean) => {
      isReplacingRef.current = true;
      replaceLockUntilRef.current = Date.now() + 900;
      pendingPlayAfterReplaceRef.current = shouldPlay;
      player.replace({ uri });
      if (speedRef.current !== 1) {
        try {
          player.setPlaybackRate(speedRef.current);
        } catch {
          // Will be re-applied when status.isLoaded flips true
        }
      }
      if (shouldPlay) {
        try {
          player.play();
        } catch {
          // Will play when status.isLoaded flips true
        }
      }
    },
    [player]
  );

  // Prepare local/cached audio source + AMR frame index whenever lesson or source URI changes
  useEffect(() => {
    let cancelled = false;
    const currentGen = ++seekGenerationRef.current;
    const prevSlice = activeSliceUriRef.current;
    activeSliceUriRef.current = null;
    if (prevSlice) {
      cleanupSliceFile(prevSlice).catch(() => {});
    }

    localFileUriRef.current = null;
    amrIndexRef.current = null;
    seekBaseSecRef.current = 0;
    lastSavedSecRef.current = -1;
    finishedLessonIdRef.current = null;
    isReplacingRef.current = false;
    pendingPlayAfterReplaceRef.current = false;

    const lessonId = lesson?.id ?? null;
    const isSameLesson = activeLessonIdRef.current === lessonId;
    activeLessonIdRef.current = lessonId;

    queueMicrotask(() => {
      if (cancelled) return;
      setSourceReady(false);
      setIsAmrTrack(false);
      setExactDurationSec(0);
      setSeekBaseSec(0);
      setOptimisticTime(null);
      setPlaybackError(null);
      setIsSeeking(false);
      if (!isSameLesson) {
        setCacheProgress(0);
        setWantsPlay(autoStartRef.current);
      }
    });

    if (!lesson || !playableUri) {
      try {
        player.pause();
      } catch {
        // Ignore
      }
      queueMicrotask(() => {
        if (!cancelled) setIsPreparing(false);
      });
      return;
    }

    queueMicrotask(() => {
      if (!cancelled) setIsPreparing(true);
    });

    (async () => {
      try {
        let localUri = playableUri;
        const isRemote = /^https?:\/\//i.test(playableUri);
        let lastReported = -1;

        if (isRemote) {
          try {
            localUri = await ensureCachedAudioUri(lesson.id, playableUri, (ratio) => {
              if (cancelled) return;
              const pct = Math.round(ratio * 20) / 20;
              if (pct !== lastReported) {
                lastReported = pct;
                setCacheProgress(ratio);
              }
            });
          } catch (cacheErr) {
            if (isAmrUrlOrUri(playableUri)) {
              throw cacheErr;
            }
            // Non-AMR fallback: stream directly if caching fails
            localUri = playableUri;
          }
        } else {
          if (!cancelled) setCacheProgress(1);
        }

        if (cancelled || currentGen !== seekGenerationRef.current) return;

        localFileUriRef.current = localUri;

        // Detect AMR by magic bytes (handles previously downloaded .amr files saved with .mp3 ext)
        const isLocalFile = /^file:\/\//i.test(localUri);
        const amrIndex = isLocalFile ? await buildAmrIndex(localUri) : null;

        if (cancelled || currentGen !== seekGenerationRef.current) return;

        const savedPos = lessonStatesRef.current[lesson.id]?.lastPositionSec ?? 0;
        const startTarget =
          pendingSeekSecRef.current !== null ? pendingSeekSecRef.current : savedPos;
        pendingSeekSecRef.current = null;

        const shouldPlay = autoStartRef.current || wantsPlayRef.current;

        if (amrIndex) {
          amrIndexRef.current = amrIndex;
          setIsAmrTrack(true);
          setExactDurationSec(amrIndex.durationSec);

          const validTarget =
            startTarget > 2 && startTarget < amrIndex.durationSec - 2 ? startTarget : 0;

          if (validTarget > 0) {
            const slice = await createAmrSlice(localUri, amrIndex, validTarget, lesson.id);
            if (cancelled || currentGen !== seekGenerationRef.current) {
              if (slice.isSlice) cleanupSliceFile(slice.uri).catch(() => {});
              return;
            }
            activeSliceUriRef.current = slice.isSlice ? slice.uri : null;
            seekBaseSecRef.current = slice.startSec;
            setSeekBaseSec(slice.startSec);
            replaceWithUri(slice.uri, shouldPlay);
          } else {
            seekBaseSecRef.current = 0;
            setSeekBaseSec(0);
            replaceWithUri(localUri, shouldPlay);
          }
        } else {
          setIsAmrTrack(false);
          seekBaseSecRef.current = 0;
          setSeekBaseSec(0);
          if (startTarget > 2) {
            pendingSeekSecRef.current = startTarget;
          }
          replaceWithUri(localUri, shouldPlay);
        }

        if (!cancelled && currentGen === seekGenerationRef.current) {
          setCacheProgress(1);
          setSourceReady(true);
          setIsPreparing(false);
        }
      } catch (err) {
        if (cancelled || currentGen !== seekGenerationRef.current) return;
        const msg = err instanceof Error ? err.message : 'Unable to load audio';
        setPlaybackError(msg);
        setIsPreparing(false);
        setWantsPlay(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [lesson, playableUri, retryCount, player, replaceWithUri]);

  // Apply pending speed, play, and non-AMR seek when native player finishes loading
  useEffect(() => {
    if (!status.isLoaded) return;

    if (speedRef.current !== 1 && Math.abs((status.playbackRate ?? 1) - speedRef.current) > 0.01) {
      try {
        player.setPlaybackRate(speedRef.current);
      } catch {
        // Ignore
      }
    }

    if (pendingSeekSecRef.current !== null && !amrIndexRef.current) {
      const targetPos = pendingSeekSecRef.current;
      pendingSeekSecRef.current = null;
      if (targetPos > 1 && (status.duration <= 0 || targetPos < status.duration - 2)) {
        player.seekTo(targetPos).catch(() => {});
      }
    }

    if (pendingPlayAfterReplaceRef.current || wantsPlayRef.current) {
      pendingPlayAfterReplaceRef.current = false;
      if (wantsPlayRef.current) {
        queueMicrotask(() => setWantsPlay(false));
      }
      if (!status.playing) {
        try {
          player.play();
        } catch {
          // Ignore
        }
      }
    }

    if (isReplacingRef.current && Date.now() >= replaceLockUntilRef.current) {
      isReplacingRef.current = false;
    }

    if (optimisticTime !== null) {
      const liveTime = seekBaseSecRef.current + (status.currentTime || 0);
      const settled =
        !isReplacingRef.current &&
        (Math.abs(liveTime - optimisticTime) < 1.5 ||
          Date.now() >= replaceLockUntilRef.current + 600);
      if (settled) {
        queueMicrotask(() => {
          setOptimisticTime(null);
          setIsSeeking(false);
        });
      }
    }
  }, [status.isLoaded, status.playing, status.duration, status.currentTime, status.playbackRate, optimisticTime, player]);

  // Ensure seeking/replacing UI settles even when paused (no periodic status events while paused)
  useEffect(() => {
    if (!isSeeking && optimisticTime === null) return;
    if (isPreparing || !sourceReady) return;
    const waitMs = Math.max(400, replaceLockUntilRef.current - Date.now() + 250);
    const timer = setTimeout(() => {
      isReplacingRef.current = false;
      setIsSeeking(false);
      setOptimisticTime(null);
    }, waitMs);
    return () => clearTimeout(timer);
  }, [isSeeking, optimisticTime, isPreparing, sourceReady]);

  const effectiveDuration = useMemo(() => {
    if (exactDurationSec > 0) return exactDurationSec;
    if (status.duration > 0) return seekBaseSec + status.duration;
    return lesson?.durationSec || 0;
  }, [exactDurationSec, seekBaseSec, status.duration, lesson?.durationSec]);

  const rawLiveTime = useMemo(() => {
    if (!sourceReady || isSeeking) return seekBaseSec;
    const t = seekBaseSec + (status.currentTime || 0);
    if (effectiveDuration > 0) return Math.max(0, Math.min(t, effectiveDuration));
    return Math.max(0, t);
  }, [sourceReady, isSeeking, seekBaseSec, status.currentTime, effectiveDuration]);

  const displayedTime = optimisticTime !== null ? optimisticTime : rawLiveTime;

  // Periodically save listening progress (using full timeline seconds)
  useEffect(() => {
    if (!lesson || !sourceReady || !status.isLoaded || isReplacingRef.current || isSeeking) return;
    if (optimisticTime !== null) return;
    const current = Math.floor(seekBaseSecRef.current + (status.currentTime || 0));
    if (current > 0 && Math.abs(current - lastSavedSecRef.current) >= 5) {
      lastSavedSecRef.current = current;
      savePosition(lesson.id, current).catch(() => {});
    }
  }, [lesson, sourceReady, status.isLoaded, status.currentTime, isSeeking, optimisticTime, savePosition]);

  // Mark completed on finish and notify caller (guarded against slice swaps)
  useEffect(() => {
    if (!lesson || !sourceReady || !status.didJustFinish) return;
    if (isReplacingRef.current || Date.now() < replaceLockUntilRef.current) return;
    if (finishedLessonIdRef.current === lesson.id) return;

    const currentFull = seekBaseSecRef.current + (status.currentTime || 0);
    const total = exactDurationSec > 0 ? exactDurationSec : seekBaseSecRef.current + status.duration;
    if (total > 5 && currentFull < total - 3) {
      // Ignore premature finish events from slice replacement
      return;
    }

    finishedLessonIdRef.current = lesson.id;
    toggleCompleted(lesson.id, true).catch(() => {});
    savePosition(lesson.id, 0).catch(() => {});
    onFinishRef.current?.();
  }, [lesson, sourceReady, status.didJustFinish, status.currentTime, status.duration, exactDurationSec, toggleCompleted, savePosition]);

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
          try {
            player.pause();
          } catch {
            // Ignore
          }
          setSleepMinutes(0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [sleepMinutes, player]);

  const retryLoad = useCallback(() => {
    setPlaybackError(null);
    setRetryCount((prev) => prev + 1);
  }, []);

  const togglePlayPause = useCallback(() => {
    if (!playableUri) return;
    if (playbackError) {
      setWantsPlay(true);
      retryLoad();
      return;
    }
    if (status.playing) {
      setWantsPlay(false);
      pendingPlayAfterReplaceRef.current = false;
      player.pause();
      if (lesson && sourceReady) {
        const pos = Math.floor(seekBaseSecRef.current + (status.currentTime || 0));
        savePosition(lesson.id, pos).catch(() => {});
      }
    } else if (sourceReady && status.isLoaded) {
      setWantsPlay(false);
      player.play();
    } else {
      setWantsPlay((prev) => !prev);
    }
  }, [playableUri, playbackError, retryLoad, status.playing, status.isLoaded, status.currentTime, sourceReady, player, lesson, savePosition]);

  const seekTo = useCallback(
    async (seconds: number) => {
      if (!playableUri || !Number.isFinite(seconds)) return;
      const maxDur = effectiveDuration > 0 ? effectiveDuration : seconds;
      const clamped = Math.max(0, Math.min(seconds, maxDur));

      // Lock UI immediately to user's chosen timestamp
      setOptimisticTime(clamped);
      setIsSeeking(true);
      finishedLessonIdRef.current = null;
      lastSavedSecRef.current = Math.floor(clamped);
      replaceLockUntilRef.current = Date.now() + 900;

      if (lesson) {
        savePosition(lesson.id, Math.floor(clamped)).catch(() => {});
      }

      const amrIndex = amrIndexRef.current;
      const localUri = localFileUriRef.current;

      if (!sourceReady || !localUri) {
        pendingSeekSecRef.current = clamped;
        return;
      }

      if (amrIndex) {
        const myGen = ++seekGenerationRef.current;
        const shouldPlay = status.playing || wantsPlayRef.current || pendingPlayAfterReplaceRef.current;
        const prevSlice = activeSliceUriRef.current;

        try {
          const slice = await createAmrSlice(
            localUri,
            amrIndex,
            clamped,
            lesson?.id ?? 'amr'
          );
          if (myGen !== seekGenerationRef.current) {
            if (slice.isSlice) cleanupSliceFile(slice.uri).catch(() => {});
            return;
          }

          activeSliceUriRef.current = slice.isSlice ? slice.uri : null;
          seekBaseSecRef.current = slice.startSec;
          setSeekBaseSec(slice.startSec);
          setOptimisticTime(slice.startSec);
          replaceWithUri(slice.uri, shouldPlay);

          if (prevSlice && prevSlice !== slice.uri) {
            setTimeout(() => {
              cleanupSliceFile(prevSlice).catch(() => {});
            }, 1200);
          }
        } catch (err) {
          if (myGen === seekGenerationRef.current) {
            const msg = err instanceof Error ? err.message : 'Unable to seek audio';
            setPlaybackError(msg);
            setIsSeeking(false);
            setOptimisticTime(null);
          }
        }
        return;
      }

      // Standard MP3 / M4A / OGG direct seeking
      if (!status.isLoaded) {
        pendingSeekSecRef.current = clamped;
        return;
      }
      try {
        await player.seekTo(clamped);
      } catch {
        pendingSeekSecRef.current = clamped;
      } finally {
        setTimeout(() => {
          setIsSeeking(false);
          setOptimisticTime(null);
        }, 350);
      }
    },
    [playableUri, effectiveDuration, lesson, savePosition, sourceReady, status.playing, status.isLoaded, replaceWithUri, player]
  );

  const skipBy = useCallback(
    async (deltaSec: number) => {
      const base = optimisticTime !== null ? optimisticTime : rawLiveTime;
      await seekTo(base + deltaSec);
    },
    [optimisticTime, rawLiveTime, seekTo]
  );

  const setPlaybackSpeed = useCallback(
    (rate: number) => {
      speedRef.current = rate;
      setSpeedState(rate);
      try {
        player.setPlaybackRate(rate);
      } catch {
        // Applied once loaded
      }
    },
    [player]
  );

  const isExactDuration =
    isAmrTrack || (!isAmrTrack && sourceReady && status.isLoaded && status.duration > 0);

  return {
    playableUri,
    isLoaded: sourceReady && status.isLoaded,
    isPlaying: status.playing,
    isBuffering: isPreparing || isSeeking || status.isBuffering || (wantsPlay && !status.playing),
    isPreparing,
    isSeeking,
    cacheProgress,
    playbackError,
    isExactDuration,
    currentTime: displayedTime,
    duration: effectiveDuration,
    speed,
    sleepMinutes,
    sleepRemainingSec,
    togglePlayPause,
    seekTo,
    skipBy,
    setPlaybackSpeed,
    setSleepMinutes: updateSleepMinutes,
    retryLoad,
  };
}
