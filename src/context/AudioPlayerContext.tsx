import { Asset } from 'expo-asset';
import {
  requestNotificationPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
} from 'expo-audio';
import { router } from 'expo-router';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Platform } from 'react-native';
import { getPdfCoverForSeries } from '../data/derse/pdfCovers';
import {
  buildAmrIndex,
  cleanupSliceFile,
  createAmrSlice,
  ensureCachedAudioUri,
  isAmrUrlOrUri,
} from '../services/amrSeekService';
import { DerseLesson } from '../types/derse';
import type { AmrIndex } from '../utils/amrParser';
import {
  isNetworkError,
  isRemoteHttpUrl,
  showDownloadFirstAlert,
} from '../utils/offlineGuard';
import { useDerse } from './DerseContext';

export const PLAYBACK_SPEEDS = [0.75, 1, 1.25, 1.5, 2] as const;
export const SLEEP_TIMER_OPTIONS = [0, 10, 15, 30, 45, 60] as const;

interface AudioPlayerContextValue {
  activeLesson: DerseLesson | null;
  activeSeriesId: string | null;
  playableUri: string | null;
  isLoaded: boolean;
  isPlaying: boolean;
  isBuffering: boolean;
  isPreparing: boolean;
  isSeeking: boolean;
  cacheProgress: number;
  playbackError: string | null;
  offlineBlocked: boolean;
  isExactDuration: boolean;
  currentTime: number;
  duration: number;
  speed: number;
  sleepMinutes: number;
  sleepRemainingSec: number;
  autoPlayNext: boolean;
  setAutoPlayNext: (val: boolean) => void;
  ensureLessonLoaded: (lesson: DerseLesson, seriesId: string, autoPlay?: boolean) => void;
  playLesson: (lesson: DerseLesson, seriesId: string, autoPlay?: boolean) => void;
  togglePlayPause: () => void;
  seekTo: (seconds: number) => Promise<void>;
  skipBy: (deltaSec: number) => Promise<void>;
  setPlaybackSpeed: (rate: number) => void;
  setSleepMinutes: (mins: number) => void;
  stopAndClear: () => void;
  retryLoad: () => void;
}

const AudioPlayerContext = createContext<AudioPlayerContextValue | null>(null);

export function AudioPlayerProvider({ children }: { children: React.ReactNode }) {
  const { catalog, userData, savePosition, toggleCompleted, updateSettings, t } = useDerse();

  const [activeLesson, setActiveLesson] = useState<DerseLesson | null>(null);
  const [activeSeriesId, setActiveSeriesId] = useState<string | null>(null);
  const [speed, setSpeedState] = useState<number>(1);
  const [sleepMinutes, setSleepMinutesState] = useState<number>(0);
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number>(0);
  const [autoPlayNext, setAutoPlayNext] = useState<boolean>(true);

  const [cacheProgress, setCacheProgress] = useState<number>(0);
  const [isPreparing, setIsPreparing] = useState<boolean>(false);
  const [isSeeking, setIsSeeking] = useState<boolean>(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [offlineBlocked, setOfflineBlocked] = useState<boolean>(false);
  const [sourceReady, setSourceReady] = useState<boolean>(false);
  const [isAmrTrack, setIsAmrTrack] = useState<boolean>(false);
  const [exactDurationSec, setExactDurationSec] = useState<number>(0);
  const [seekBaseSec, setSeekBaseSec] = useState<number>(0);
  const [optimisticTime, setOptimisticTime] = useState<number | null>(null);
  const [wantsPlay, setWantsPlay] = useState<boolean>(false);

  const player = useAudioPlayer(null, {
    updateInterval: 200,
    downloadFirst: false,
    keepAudioSessionActive: true,
  });
  const status = useAudioPlayerStatus(player);

  const catalogRef = useRef(catalog);
  const userDataRef = useRef(userData);
  const activeLessonRef = useRef<DerseLesson | null>(null);
  const activeSeriesIdRef = useRef<string | null>(null);
  const speedRef = useRef(speed);
  const autoPlayNextRef = useRef(autoPlayNext);
  const wantsPlayRef = useRef(wantsPlay);
  const statusRef = useRef(status);

  const opIdRef = useRef(0);
  const notifPermRequestedRef = useRef(false);
  const lockScreenActiveRef = useRef(false);
  const lastLockScreenKeyRef = useRef<string>('');
  const localFileUriRef = useRef<string | null>(null);
  const amrIndexRef = useRef<AmrIndex | null>(null);
  const activeSliceUriRef = useRef<string | null>(null);
  const seekBaseSecRef = useRef<number>(0);
  const pendingSeekSecRef = useRef<number | null>(null);
  const pendingPlayAfterReplaceRef = useRef<boolean>(false);
  const replaceLockUntilRef = useRef<number>(0);
  const lastSavedSecRef = useRef<number>(-1);
  const finishedLessonIdRef = useRef<string | null>(null);
  const startLoadingLessonRef = useRef<
    ((lesson: DerseLesson, seriesId: string, autoPlay: boolean, forceReload?: boolean) => Promise<void>) | null
  >(null);

  useEffect(() => {
    catalogRef.current = catalog;
  }, [catalog]);

  useEffect(() => {
    userDataRef.current = userData;
  }, [userData]);

  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  useEffect(() => {
    autoPlayNextRef.current = autoPlayNext;
  }, [autoPlayNext]);

  useEffect(() => {
    wantsPlayRef.current = wantsPlay;
  }, [wantsPlay]);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  // Configure background playback once
  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: 'doNotMix',
    }).catch(() => { });
  }, []);

  // Clean up slice and lock screen notification on app unmount
  useEffect(() => {
    return () => {
      try {
        player.clearLockScreenControls();
      } catch {
        // Ignore if player already released
      }
      lockScreenActiveRef.current = false;
      const slice = activeSliceUriRef.current;
      activeSliceUriRef.current = null;
      if (slice) cleanupSliceFile(slice).catch(() => { });
    };
  }, [player]);

  // Keep Android/iOS lock screen & notification shade media player in sync
  // Activate synchronously on the first play so Android promotes the foreground
  // media service before any async work or backgrounding; use updateLockScreenMetadata
  // afterward so AudioControlsService never tears down and rebuilds the MediaSession.
  const activateOrUpdateLockScreen = useCallback(
    (lesson: DerseLesson | null, seriesId: string | null) => {
      if (!lesson) {
        if (lockScreenActiveRef.current) {
          lockScreenActiveRef.current = false;
          try {
            player.clearLockScreenControls();
          } catch {
            // Ignore
          }
        }
        return;
      }

      const nextKey = `${lesson.id}|${seriesId ?? ''}`;
      if (lockScreenActiveRef.current && lastLockScreenKeyRef.current === nextKey) {
        return;
      }

      const seriesTitle =
        (seriesId ? catalogRef.current.series.find((s) => s.id === seriesId)?.title : undefined) ||
        t('sheikhName');

      const baseMetadata = {
        title: lesson.title,
        artist: t('appTitle'),
        albumTitle: seriesTitle,
      };

      const options = {
        showSeekForward: true,
        showSeekBackward: true,
        seekForwardIntervalSeconds: 15,
        seekBackwardIntervalSeconds: 15,
        isLiveStream: false,
      };

      // 1. Activate synchronously (or update metadata in-place without destroying MediaSession)
      try {
        if (!lockScreenActiveRef.current) {
          player.setActiveForLockScreen(true, baseMetadata, options);
          lockScreenActiveRef.current = true;
        } else {
          player.updateLockScreenMetadata(baseMetadata);
        }
        lastLockScreenKeyRef.current = nextKey;
      } catch {
        lockScreenActiveRef.current = false;
        lastLockScreenKeyRef.current = '';
      }

      // 2. Request notification permission non-blocking once on Android 13+
      if (Platform.OS === 'android' && !notifPermRequestedRef.current) {
        notifPermRequestedRef.current = true;
        requestNotificationPermissionsAsync().catch(() => { });
      }

      // 3. Resolve offline artwork asynchronously, then update metadata in-place
      (async () => {
        try {
          const seriesCoverMod = seriesId ? getPdfCoverForSeries(seriesId) : undefined;
          const artModule =
            typeof seriesCoverMod === 'number'
              ? seriesCoverMod
              : require('../../assets/images/sheikh-logo.jpg');
          const asset = Asset.fromModule(artModule);
          if (!asset.localUri) {
            await asset.downloadAsync();
          }
          const candidate = asset.localUri || asset.uri;
          if (!candidate || !/^(https?|file):\/\//i.test(candidate)) return;
          if (activeLessonRef.current?.id !== lesson.id || !lockScreenActiveRef.current) return;
          player.updateLockScreenMetadata({
            ...baseMetadata,
            artworkUrl: candidate,
          });
        } catch {
          // Artwork is optional; notification controls stay visible without it
        }
      })();
    },
    [player, t]
  );

  useEffect(() => {
    if (!activeLesson) return;
    if (!sourceReady && !status.playing) return;
    activateOrUpdateLockScreen(activeLesson, activeSeriesId);
  }, [activeLesson, activeSeriesId, sourceReady, status.playing, activateOrUpdateLockScreen]);

  const resolvePlayableUri = useCallback((lesson: DerseLesson | null): string | null => {
    if (!lesson) return null;
    const ud = userDataRef.current;
    const downloaded = ud.downloads[lesson.id];
    if (downloaded?.localUri) return downloaded.localUri;
    const imported = ud.importedAudio[lesson.id];
    if (imported?.uri) return imported.uri;
    return lesson.audioUrl ?? null;
  }, []);

  const playableUri = useMemo(() => {
    if (!activeLesson) return null;
    const downloaded = userData.downloads[activeLesson.id];
    if (downloaded?.localUri) return downloaded.localUri;
    const imported = userData.importedAudio[activeLesson.id];
    if (imported?.uri) return imported.uri;
    return activeLesson.audioUrl ?? null;
  }, [activeLesson, userData.downloads, userData.importedAudio]);

  // Intercept any raw ExoPlayer network/host errors (never display "Unable to resolve host...")
  useEffect(() => {
    if (!status.error) return;
    const isNet =
      isNetworkError(status.error) || isRemoteHttpUrl(resolvePlayableUri(activeLessonRef.current));
    queueMicrotask(() => {
      setOfflineBlocked(isNet);
      setPlaybackError(isNet ? t('offlineDownloadAudioBody') : t('errorGeneric'));
      setIsPreparing(false);
      setIsSeeking(false);
      setWantsPlay(false);
    });
  }, [status.error, resolvePlayableUri, t]);

  const safePause = useCallback(() => {
    try {
      player.pause();
    } catch {
      // Ignore if player not ready
    }
  }, [player]);

  const applyReplace = useCallback(
    (uri: string, shouldPlay: boolean) => {
      replaceLockUntilRef.current = Date.now() + 850;
      pendingPlayAfterReplaceRef.current = shouldPlay;
      setWantsPlay(shouldPlay);
      player.replace({ uri });
      if (speedRef.current !== 1) {
        try {
          player.setPlaybackRate(speedRef.current);
        } catch {
          // Will apply on load
        }
      }
    },
    [player]
  );

  const startLoadingLesson = useCallback(
    async (lesson: DerseLesson, seriesId: string, autoPlay: boolean, forceReload = false) => {
      const current = activeLessonRef.current;
      if (
        !forceReload &&
        current &&
        current.id === lesson.id &&
        activeSeriesIdRef.current === seriesId
      ) {
        if (autoPlay && !statusRef.current.playing) {
          setWantsPlay(true);
          pendingPlayAfterReplaceRef.current = true;
          try {
            player.play();
          } catch {
            // Plays once loaded
          }
        }
        return;
      }

      const myOp = ++opIdRef.current;

      // Immediately pause previous lesson to stop any overlap
      safePause();
      if (current && lastSavedSecRef.current > 0) {
        savePosition(current.id, lastSavedSecRef.current, true).catch(() => { });
      }

      const oldSlice = activeSliceUriRef.current;
      activeSliceUriRef.current = null;
      if (oldSlice) {
        cleanupSliceFile(oldSlice).catch(() => { });
      }

      activeLessonRef.current = lesson;
      activeSeriesIdRef.current = seriesId;
      localFileUriRef.current = null;
      amrIndexRef.current = null;
      seekBaseSecRef.current = 0;
      pendingSeekSecRef.current = null;
      pendingPlayAfterReplaceRef.current = autoPlay;
      lastSavedSecRef.current = -1;
      finishedLessonIdRef.current = null;

      setActiveLesson(lesson);
      setActiveSeriesId(seriesId);
      setSourceReady(false);
      setIsAmrTrack(false);
      setExactDurationSec(0);
      setSeekBaseSec(0);
      setOptimisticTime(null);
      setPlaybackError(null);
      setOfflineBlocked(false);
      setIsSeeking(false);
      setCacheProgress(0);
      setWantsPlay(autoPlay);

      const uri = resolvePlayableUri(lesson);
      if (!uri) {
        setIsPreparing(false);
        return;
      }

      if (userDataRef.current.offlineMode && isRemoteHttpUrl(uri)) {
        setIsPreparing(false);
        setWantsPlay(false);
        pendingPlayAfterReplaceRef.current = false;
        setOfflineBlocked(true);
        setPlaybackError(t('offlineDownloadAudioBody'));
        if (autoPlay) {
          showDownloadFirstAlert({
            kind: 'audio',
            title: t('offlineDownloadTitle'),
            body: t('offlineDownloadAudioBody'),
            okLabel: t('ok'),
            switchOnlineLabel: t('switchOnline'),
            downloadsLabel: t('goToDownloads'),
            offlineModeActive: true,
            onSwitchOnline: () => {
              updateSettings({ offlineMode: false })
                .then(() => {
                  startLoadingLessonRef.current?.(lesson, seriesId, true, true).catch(() => { });
                })
                .catch(() => { });
            },
            onOpenDownloads: () => router.push('/(tabs)/downloads'),
          });
        }
        return;
      }

      setIsPreparing(true);

      try {
        let localUri = uri;
        const isRemote = /^https?:\/\//i.test(uri);
        let lastReported = -1;

        if (isRemote) {
          try {
            localUri = await ensureCachedAudioUri(lesson.id, uri, (ratio) => {
              if (myOp !== opIdRef.current) return;
              const step = Math.round(ratio * 20) / 20;
              if (step !== lastReported) {
                lastReported = step;
                setCacheProgress(ratio);
              }
            });
          } catch (cacheErr) {
            if (isAmrUrlOrUri(uri)) {
              throw cacheErr;
            }
            localUri = uri;
          }
        } else {
          if (myOp === opIdRef.current) setCacheProgress(1);
        }

        if (myOp !== opIdRef.current) return;

        localFileUriRef.current = localUri;

        const isLocalFile = /^file:\/\//i.test(localUri);
        const amrIndex = isLocalFile ? await buildAmrIndex(localUri) : null;

        if (myOp !== opIdRef.current) return;

        const savedPos = userDataRef.current.lessonStates[lesson.id]?.lastPositionSec ?? 0;
        const target =
          pendingSeekSecRef.current !== null ? pendingSeekSecRef.current : savedPos;
        pendingSeekSecRef.current = null;

        const shouldPlay = pendingPlayAfterReplaceRef.current || wantsPlayRef.current;

        if (amrIndex) {
          amrIndexRef.current = amrIndex;
          setIsAmrTrack(true);
          setExactDurationSec(amrIndex.durationSec);

          const validTarget = target > 2 && target < amrIndex.durationSec - 2 ? target : 0;
          if (validTarget > 0) {
            const slice = await createAmrSlice(localUri, amrIndex, validTarget, lesson.id);
            if (myOp !== opIdRef.current) {
              if (slice.isSlice) cleanupSliceFile(slice.uri).catch(() => { });
              return;
            }
            activeSliceUriRef.current = slice.isSlice ? slice.uri : null;
            seekBaseSecRef.current = slice.startSec;
            setSeekBaseSec(slice.startSec);
            applyReplace(slice.uri, shouldPlay);
          } else {
            seekBaseSecRef.current = 0;
            setSeekBaseSec(0);
            applyReplace(localUri, shouldPlay);
          }
        } else {
          setIsAmrTrack(false);
          seekBaseSecRef.current = 0;
          setSeekBaseSec(0);
          if (target > 2) {
            pendingSeekSecRef.current = target;
          }
          applyReplace(localUri, shouldPlay);
        }

        if (myOp === opIdRef.current) {
          setCacheProgress(1);
          setSourceReady(true);
          setIsPreparing(false);
        }
      } catch (err) {
        if (myOp !== opIdRef.current) return;
        const offlineFail =
          userDataRef.current.offlineMode || isRemoteHttpUrl(uri) || isNetworkError(err);
        if (offlineFail) {
          setOfflineBlocked(true);
          setPlaybackError(t('offlineDownloadAudioBody'));
          showDownloadFirstAlert({
            kind: 'audio',
            title: t('offlineDownloadTitle'),
            body: t('offlineDownloadAudioBody'),
            okLabel: t('ok'),
            switchOnlineLabel: t('switchOnline'),
            downloadsLabel: t('goToDownloads'),
            offlineModeActive: userDataRef.current.offlineMode,
            onSwitchOnline: () => {
              updateSettings({ offlineMode: false })
                .then(() => {
                  startLoadingLessonRef.current?.(lesson, seriesId, true, true).catch(() => { });
                })
                .catch(() => { });
            },
            onOpenDownloads: () => router.push('/(tabs)/downloads'),
          });
        } else {
          setOfflineBlocked(false);
          setPlaybackError(t('errorGeneric'));
        }
        setIsPreparing(false);
        setWantsPlay(false);
        pendingPlayAfterReplaceRef.current = false;
      }
    },
    [player, safePause, savePosition, resolvePlayableUri, applyReplace, t, updateSettings]
  );

  useEffect(() => {
    startLoadingLessonRef.current = startLoadingLesson;
  }, [startLoadingLesson]);

  const ensureLessonLoaded = useCallback(
    (lesson: DerseLesson, seriesId: string, autoPlay = false) => {
      startLoadingLesson(lesson, seriesId, autoPlay, false).catch(() => { });
    },
    [startLoadingLesson]
  );

  const playLesson = useCallback(
    (lesson: DerseLesson, seriesId: string, autoPlay = true) => {
      startLoadingLesson(lesson, seriesId, autoPlay, false).catch(() => { });
    },
    [startLoadingLesson]
  );

  const retryLoad = useCallback(() => {
    const lesson = activeLessonRef.current;
    const sid = activeSeriesIdRef.current;
    if (!lesson || !sid) return;
    startLoadingLesson(lesson, sid, true, true).catch(() => { });
  }, [startLoadingLesson]);

  const stopAndClear = useCallback(() => {
    opIdRef.current += 1;
    safePause();
    const cur = activeLessonRef.current;
    if (cur && lastSavedSecRef.current > 0) {
      savePosition(cur.id, lastSavedSecRef.current, true).catch(() => { });
    }
    const oldSlice = activeSliceUriRef.current;
    activeSliceUriRef.current = null;
    if (oldSlice) cleanupSliceFile(oldSlice).catch(() => { });
    activeLessonRef.current = null;
    activeSeriesIdRef.current = null;
    localFileUriRef.current = null;
    amrIndexRef.current = null;
    seekBaseSecRef.current = 0;
    pendingPlayAfterReplaceRef.current = false;
    lockScreenActiveRef.current = false;
    lastLockScreenKeyRef.current = '';
    try {
      player.clearLockScreenControls();
    } catch {
      // Ignore
    }
    try {
      player.replace(null);
    } catch {
      // Ignore
    }
    setActiveLesson(null);
    setActiveSeriesId(null);
    setSourceReady(false);
    setIsPreparing(false);
    setIsSeeking(false);
    setOptimisticTime(null);
    setSeekBaseSec(0);
    setExactDurationSec(0);
    setWantsPlay(false);
    setPlaybackError(null);
    setOfflineBlocked(false);
  }, [player, safePause, savePosition]);

  // Apply speed, non-AMR pending seek, and pending play whenever native player reaches ready state
  useEffect(() => {
    if (!status.isLoaded || !sourceReady) return;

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
        player.seekTo(targetPos).catch(() => { });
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

    if (optimisticTime !== null) {
      const liveTime = seekBaseSecRef.current + (status.currentTime || 0);
      const settled =
        Math.abs(liveTime - optimisticTime) < 1.5 ||
        Date.now() >= replaceLockUntilRef.current + 350;
      if (settled) {
        queueMicrotask(() => {
          setOptimisticTime(null);
          setIsSeeking(false);
        });
      }
    }
  }, [
    sourceReady,
    status.isLoaded,
    status.playing,
    status.duration,
    status.currentTime,
    status.playbackRate,
    optimisticTime,
    player,
  ]);

  // Guarantee seeking indicator settles even while paused
  useEffect(() => {
    if (!isSeeking && optimisticTime === null) return;
    if (isPreparing || !sourceReady) return;
    const waitMs = Math.max(350, replaceLockUntilRef.current - Date.now() + 200);
    const timer = setTimeout(() => {
      setIsSeeking(false);
      setOptimisticTime(null);
    }, waitMs);
    return () => clearTimeout(timer);
  }, [isSeeking, optimisticTime, isPreparing, sourceReady]);

  const effectiveDuration = useMemo(() => {
    if (exactDurationSec > 0) return exactDurationSec;
    if (status.duration > 0) return seekBaseSec + status.duration;
    return activeLesson?.durationSec || 0;
  }, [exactDurationSec, seekBaseSec, status.duration, activeLesson?.durationSec]);

  const rawLiveTime = useMemo(() => {
    if (!sourceReady || isSeeking) return seekBaseSec;
    const t = seekBaseSec + (status.currentTime || 0);
    if (effectiveDuration > 0) return Math.max(0, Math.min(t, effectiveDuration));
    return Math.max(0, t);
  }, [sourceReady, isSeeking, seekBaseSec, status.currentTime, effectiveDuration]);

  const displayedTime = optimisticTime !== null ? optimisticTime : rawLiveTime;

  // Save listening progress quietly every 5 seconds (no full-tree re-render!)
  useEffect(() => {
    if (!activeLesson || !sourceReady || !status.isLoaded || isSeeking) return;
    if (optimisticTime !== null) return;
    const current = Math.floor(seekBaseSecRef.current + (status.currentTime || 0));
    if (current > 0 && Math.abs(current - lastSavedSecRef.current) >= 5) {
      lastSavedSecRef.current = current;
      savePosition(activeLesson.id, current, false).catch(() => { });
    }
  }, [activeLesson, sourceReady, status.isLoaded, status.currentTime, isSeeking, optimisticTime, savePosition]);

  // Mark completed & auto-advance to next lesson in series
  useEffect(() => {
    if (!activeLesson || !sourceReady || !status.didJustFinish) return;
    if (Date.now() < replaceLockUntilRef.current) return;
    if (finishedLessonIdRef.current === activeLesson.id) return;

    const currentFull = seekBaseSecRef.current + (status.currentTime || 0);
    const total = exactDurationSec > 0 ? exactDurationSec : seekBaseSecRef.current + status.duration;
    if (total > 5 && currentFull < total - 3) {
      return;
    }

    finishedLessonIdRef.current = activeLesson.id;
    lastSavedSecRef.current = 0;
    toggleCompleted(activeLesson.id, true).catch(() => { });
    savePosition(activeLesson.id, 0, true).catch(() => { });

    if (autoPlayNextRef.current && activeSeriesIdRef.current) {
      const series = catalogRef.current.series.find((s) => s.id === activeSeriesIdRef.current);
      if (series) {
        const audioList = series.lessons.filter((l) => l.mediaType !== 'document');
        const idx = audioList.findIndex((l) => l.id === activeLesson.id);
        const next = idx >= 0 && idx < audioList.length - 1 ? audioList[idx + 1] : null;
        if (next) {
          startLoadingLesson(next, series.id, true, true).catch(() => { });
        }
      }
    }
  }, [
    activeLesson,
    sourceReady,
    status.didJustFinish,
    status.currentTime,
    status.duration,
    exactDurationSec,
    toggleCompleted,
    savePosition,
    startLoadingLesson,
  ]);

  // Sleep timer countdown
  const setSleepMinutes = useCallback((mins: number) => {
    setSleepMinutesState(mins);
    setSleepRemainingSec(mins > 0 ? mins * 60 : 0);
  }, []);

  useEffect(() => {
    if (sleepMinutes <= 0) return;
    const interval = setInterval(() => {
      setSleepRemainingSec((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          safePause();
          setSleepMinutesState(0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [sleepMinutes, safePause]);

  const togglePlayPause = useCallback(() => {
    const lesson = activeLessonRef.current;
    if (!lesson || !resolvePlayableUri(lesson)) return;
    if (playbackError) {
      retryLoad();
      return;
    }
    if (statusRef.current.playing || pendingPlayAfterReplaceRef.current) {
      pendingPlayAfterReplaceRef.current = false;
      setWantsPlay(false);
      safePause();
      if (sourceReady) {
        const pos = Math.floor(seekBaseSecRef.current + (statusRef.current.currentTime || 0));
        lastSavedSecRef.current = pos;
        savePosition(lesson.id, pos, true).catch(() => { });
      }
    } else if (sourceReady && statusRef.current.isLoaded) {
      setWantsPlay(false);
      try {
        player.play();
      } catch {
        setWantsPlay(true);
      }
    } else {
      pendingPlayAfterReplaceRef.current = !pendingPlayAfterReplaceRef.current;
      setWantsPlay(pendingPlayAfterReplaceRef.current);
    }
  }, [resolvePlayableUri, playbackError, retryLoad, safePause, sourceReady, savePosition, player]);

  const seekTo = useCallback(
    async (seconds: number) => {
      const lesson = activeLessonRef.current;
      if (!lesson || !resolvePlayableUri(lesson) || !Number.isFinite(seconds)) return;

      const maxDur = effectiveDuration > 0 ? effectiveDuration : seconds;
      const clamped = Math.max(0, Math.min(seconds, maxDur));

      // Cancel any in-flight load/seek & PAUSE old audio immediately so zero overlap!
      const myOp = ++opIdRef.current;
      const shouldPlay =
        statusRef.current.playing ||
        wantsPlayRef.current ||
        pendingPlayAfterReplaceRef.current;

      safePause();
      setOptimisticTime(clamped);
      setIsSeeking(true);
      finishedLessonIdRef.current = null;
      lastSavedSecRef.current = Math.floor(clamped);
      replaceLockUntilRef.current = Date.now() + 850;
      savePosition(lesson.id, Math.floor(clamped), true).catch(() => { });

      const localUri = localFileUriRef.current;
      const amrIndex = amrIndexRef.current;

      if (!sourceReady || !localUri) {
        pendingSeekSecRef.current = clamped;
        pendingPlayAfterReplaceRef.current = shouldPlay;
        setWantsPlay(shouldPlay);
        return;
      }

      if (amrIndex) {
        // If already near current slice base, seek to 0 directly without re-slicing
        if (Math.abs(clamped - seekBaseSecRef.current) < 0.25 && statusRef.current.isLoaded) {
          try {
            await player.seekTo(0);
          } catch {
            // Ignore
          }
          if (myOp === opIdRef.current) {
            if (shouldPlay) {
              try {
                player.play();
              } catch {
                setWantsPlay(true);
              }
            }
            setIsSeeking(false);
            setOptimisticTime(null);
          }
          return;
        }

        const prevSlice = activeSliceUriRef.current;
        try {
          const slice = await createAmrSlice(localUri, amrIndex, clamped, lesson.id);
          if (myOp !== opIdRef.current) {
            if (slice.isSlice) cleanupSliceFile(slice.uri).catch(() => { });
            return;
          }
          activeSliceUriRef.current = slice.isSlice ? slice.uri : null;
          seekBaseSecRef.current = slice.startSec;
          setSeekBaseSec(slice.startSec);
          setOptimisticTime(slice.startSec);
          applyReplace(slice.uri, shouldPlay);

          if (prevSlice && prevSlice !== slice.uri) {
            setTimeout(() => {
              cleanupSliceFile(prevSlice).catch(() => { });
            }, 900);
          }
        } catch (err) {
          if (myOp === opIdRef.current) {
            setPlaybackError(isNetworkError(err) ? t('offlineDownloadAudioBody') : t('errorGeneric'));
            if (isNetworkError(err)) setOfflineBlocked(true);
            setIsSeeking(false);
            setOptimisticTime(null);
          }
        }
        return;
      }

      // Standard MP3 / M4A / OGG direct seeking
      if (!statusRef.current.isLoaded) {
        pendingSeekSecRef.current = clamped;
        pendingPlayAfterReplaceRef.current = shouldPlay;
        return;
      }
      try {
        await player.seekTo(clamped);
        if (myOp === opIdRef.current && shouldPlay) {
          player.play();
        }
      } catch {
        pendingSeekSecRef.current = clamped;
      } finally {
        if (myOp === opIdRef.current) {
          setTimeout(() => {
            setIsSeeking(false);
            setOptimisticTime(null);
          }, 250);
        }
      }
    },
    [resolvePlayableUri, effectiveDuration, safePause, savePosition, sourceReady, player, applyReplace, t]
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
        // Applied on load
      }
    },
    [player]
  );

  const isExactDuration =
    isAmrTrack || (!isAmrTrack && sourceReady && status.isLoaded && status.duration > 0);

  const value = useMemo<AudioPlayerContextValue>(
    () => ({
      activeLesson,
      activeSeriesId,
      playableUri,
      isLoaded: sourceReady && status.isLoaded,
      isPlaying: status.playing,
      isBuffering: isPreparing || isSeeking || status.isBuffering || (wantsPlay && !status.playing),
      isPreparing,
      isSeeking,
      cacheProgress,
      playbackError,
      offlineBlocked,
      isExactDuration,
      currentTime: displayedTime,
      duration: effectiveDuration,
      speed,
      sleepMinutes,
      sleepRemainingSec,
      autoPlayNext,
      setAutoPlayNext,
      ensureLessonLoaded,
      playLesson,
      togglePlayPause,
      seekTo,
      skipBy,
      setPlaybackSpeed,
      setSleepMinutes,
      stopAndClear,
      retryLoad,
    }),
    [
      activeLesson,
      activeSeriesId,
      playableUri,
      sourceReady,
      status.isLoaded,
      status.playing,
      status.isBuffering,
      isPreparing,
      isSeeking,
      wantsPlay,
      cacheProgress,
      playbackError,
      offlineBlocked,
      isExactDuration,
      displayedTime,
      effectiveDuration,
      speed,
      sleepMinutes,
      sleepRemainingSec,
      autoPlayNext,
      ensureLessonLoaded,
      playLesson,
      togglePlayPause,
      seekTo,
      skipBy,
      setPlaybackSpeed,
      setSleepMinutes,
      stopAndClear,
      retryLoad,
    ]
  );

  return <AudioPlayerContext.Provider value={value}>{children}</AudioPlayerContext.Provider>;
}

export function useGlobalAudioPlayer(): AudioPlayerContextValue {
  const ctx = useContext(AudioPlayerContext);
  if (!ctx) {
    throw new Error('useGlobalAudioPlayer must be used within AudioPlayerProvider');
  }
  return ctx;
}
