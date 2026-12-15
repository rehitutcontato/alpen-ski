import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getSpotifyPlaylistById,
  MusicTrackItem,
  ParsedYouTubeTarget,
} from '../data/spotifyCatalog';

export type MusicPlaybackStatus =
  | 'loading'
  | 'ready'
  | 'playing'
  | 'paused'
  | 'blocked'
  | 'error';

export interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo?: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  mute: () => void;
  unMute: () => void;
  isMuted?: () => boolean;
  setVolume: (volume: number) => void;
  getVolume?: () => number;
  getDuration: () => number;
  getCurrentTime: () => number;
  getPlayerState?: () => number;
  getVideoData?: () => { video_id?: string; title?: string; author?: string };
  loadVideoById: (videoId: string, startSeconds?: number) => void;
  cueVideoById?: (videoId: string, startSeconds?: number) => void;
  loadPlaylist: (
    opts:
      | string[]
      | { list: string; listType?: 'playlist'; index?: number; startSeconds?: number }
  ) => void;
  cuePlaylist?: (opts: { list: string; listType?: 'playlist'; index?: number }) => void;
  nextVideo: () => void;
  previousVideo: () => void;
  getIframe?: () => HTMLIFrameElement;
  destroy: () => void;
}

interface YTNamespace {
  Player: new (
    el: HTMLElement | string,
    options: {
      width?: string | number;
      height?: string | number;
      videoId?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (e: { target: YTPlayerInstance }) => void;
        onStateChange?: (e: { target: YTPlayerInstance; data: number }) => void;
        onError?: (e: { target: YTPlayerInstance; data: number }) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState?: {
    UNSTARTED: number;
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface UseYouTubePlayerParams {
  playlistId: string;
  customTarget: ParsedYouTubeTarget | null;
  volume: number; // 0..1 effective music volume (master * music)
  muted: boolean;
}

export interface YouTubePlayerState {
  embedHostRef: React.RefObject<HTMLDivElement | null>;
  status: MusicPlaybackStatus;
  isPlaying: boolean;
  isBuffering: boolean;
  currentTrack: MusicTrackItem | null;
  trackIndex: number;
  totalTracks: number;
  shuffle: boolean;
  currentTimeSec: number;
  durationSec: number;
  errorMessage: string | null;
  togglePlay: () => void;
  requestPlay: () => void;
  pause: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  selectTrack: (index: number) => void;
  toggleShuffle: () => void;
}

const IGNORED_KEYS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'Escape', 'Tab']);

export function useYouTubePlayer({
  playlistId,
  customTarget,
  volume,
  muted,
}: UseYouTubePlayerParams): YouTubePlayerState {
  const activePlaylist = getSpotifyPlaylistById(playlistId);
  const tracks = activePlaylist.tracks;
  const targetKey = customTarget
    ? `custom:${customTarget.kind}:${customTarget.id}`
    : `playlist:${activePlaylist.id}`;

  const [apiReady, setApiReady] = useState(
    () => typeof window !== 'undefined' && Boolean(window.YT?.Player)
  );
  const [status, setStatus] = useState<MusicPlaybackStatus>('loading');
  const [isBuffering, setIsBuffering] = useState(false);
  const [trackIndex, setTrackIndex] = useState(0);
  const [shuffle, setShuffle] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [durationSec, setDurationSec] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const embedHostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const readyRef = useRef(false);
  const isPlayingRef = useRef(false);
  const userPausedRef = useRef(false);
  const hasPlayedRef = useRef(false);
  const switchingRef = useRef(false);
  const consecutiveErrorsRef = useRef(0);
  const blockedTimerRef = useRef<number | null>(null);
  const skipTimerRef = useRef<number | null>(null);
  const loadedTargetKeyRef = useRef<string>(targetKey);

  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;
  const customTargetRef = useRef(customTarget);
  customTargetRef.current = customTarget;
  const trackIndexRef = useRef(trackIndex);
  trackIndexRef.current = trackIndex;
  const shuffleRef = useRef(shuffle);
  shuffleRef.current = shuffle;

  const volumeRef = useRef(volume);
  volumeRef.current = volume;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const wantAutoPlayRef = useRef(!muted);
  const prevMutedRef = useRef(muted);
  const wasActiveBeforeMuteRef = useRef(!muted);

  const clearBlockedTimer = useCallback(() => {
    if (blockedTimerRef.current !== null) {
      window.clearTimeout(blockedTimerRef.current);
      blockedTimerRef.current = null;
    }
  }, []);

  const clearSkipTimer = useCallback(() => {
    if (skipTimerRef.current !== null) {
      window.clearTimeout(skipTimerRef.current);
      skipTimerRef.current = null;
    }
  }, []);

  const scheduleBlockedCheck = useCallback(() => {
    clearBlockedTimer();
    blockedTimerRef.current = window.setTimeout(() => {
      blockedTimerRef.current = null;
      if (
        !isPlayingRef.current &&
        !userPausedRef.current &&
        !mutedRef.current &&
        !switchingRef.current
      ) {
        setStatus((prev) =>
          prev === 'playing' || prev === 'error' ? prev : 'blocked'
        );
      }
    }, 1300);
  }, [clearBlockedTimer]);

  const applyPlayerAudio = useCallback((p: YTPlayerInstance) => {
    const pct = Math.max(0, Math.min(100, Math.round(volumeRef.current * 100)));
    try {
      p.setVolume(pct);
      if (mutedRef.current || pct === 0) {
        p.mute();
      } else {
        p.unMute();
      }
    } catch {
      // Ignore before ready
    }
  }, []);

  const loadTargetOnPlayer = useCallback(
    (p: YTPlayerInstance, indexToPlay: number, autoStart: boolean) => {
      const custom = customTargetRef.current;
      const list = tracksRef.current;
      clearSkipTimer();
      clearBlockedTimer();
      isPlayingRef.current = false;
      hasPlayedRef.current = false;
      switchingRef.current = true;
      setCurrentTimeSec(0);
      setDurationSec(0);
      setErrorMessage(null);
      setStatus('loading');
      applyPlayerAudio(p);

      try {
        if (custom) {
          if (custom.kind === 'playlist') {
            if (autoStart) {
              p.loadPlaylist({ list: custom.id, listType: 'playlist', index: 0 });
            } else if (p.cuePlaylist) {
              p.cuePlaylist({ list: custom.id, listType: 'playlist', index: 0 });
              switchingRef.current = false;
              setStatus('paused');
            }
          } else if (autoStart) {
            p.loadVideoById(custom.id);
          } else if (p.cueVideoById) {
            p.cueVideoById(custom.id);
            switchingRef.current = false;
            setStatus('paused');
          }
          return;
        }

        const safeIdx = Math.max(0, Math.min(list.length - 1, indexToPlay));
        const track = list[safeIdx];
        if (!track) return;

        if (autoStart) {
          p.loadVideoById(track.videoId);
          scheduleBlockedCheck();
        } else if (p.cueVideoById) {
          p.cueVideoById(track.videoId);
          switchingRef.current = false;
          setStatus('paused');
        }
      } catch {
        switchingRef.current = false;
      }
    },
    [applyPlayerAudio, clearBlockedTimer, clearSkipTimer, scheduleBlockedCheck]
  );

  const selectTrack = useCallback(
    (idx: number) => {
      const list = tracksRef.current;
      if (list.length === 0) return;
      const safeIdx = ((idx % list.length) + list.length) % list.length;
      consecutiveErrorsRef.current = 0;
      userPausedRef.current = false;
      wantAutoPlayRef.current = !mutedRef.current;
      trackIndexRef.current = safeIdx;
      setTrackIndex(safeIdx);

      const p = playerRef.current;
      if (p && readyRef.current) {
        loadTargetOnPlayer(p, safeIdx, !mutedRef.current);
      }
    },
    [loadTargetOnPlayer]
  );

  const nextTrack = useCallback(() => {
    const custom = customTargetRef.current;
    const p = playerRef.current;
    if (custom) {
      if (p && readyRef.current) {
        try {
          if (custom.kind === 'playlist') {
            p.nextVideo();
          } else {
            p.seekTo(0, true);
            p.playVideo();
          }
        } catch {
          // Ignore
        }
      }
      return;
    }

    const list = tracksRef.current;
    if (list.length === 0) return;
    let nextIdx = (trackIndexRef.current + 1) % list.length;
    if (shuffleRef.current && list.length > 1) {
      let rand = Math.floor(Math.random() * list.length);
      if (rand === trackIndexRef.current) {
        rand = (rand + 1) % list.length;
      }
      nextIdx = rand;
    }
    selectTrack(nextIdx);
  }, [selectTrack]);

  const prevTrack = useCallback(() => {
    const custom = customTargetRef.current;
    const p = playerRef.current;
    if (custom) {
      if (p && readyRef.current) {
        try {
          if (custom.kind === 'playlist') {
            p.previousVideo();
          } else {
            p.seekTo(0, true);
            p.playVideo();
          }
        } catch {
          // Ignore
        }
      }
      return;
    }

    const list = tracksRef.current;
    if (list.length === 0) return;
    if (p && readyRef.current) {
      try {
        if (p.getCurrentTime() > 4) {
          p.seekTo(0, true);
          return;
        }
      } catch {
        // Continue to previous index
      }
    }
    const prevIdx = (trackIndexRef.current - 1 + list.length) % list.length;
    selectTrack(prevIdx);
  }, [selectTrack]);

  const nextTrackRef = useRef(nextTrack);
  nextTrackRef.current = nextTrack;

  // 1. Load YouTube IFrame API immediately on mount
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    if (window.YT?.Player) {
      setApiReady(true);
      return;
    }

    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      setApiReady(true);
      prevReady?.();
    };

    if (!document.getElementById('youtube-iframe-api-script')) {
      const script = document.createElement('script');
      script.id = 'youtube-iframe-api-script';
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        setStatus('error');
        setErrorMessage('Falha ao carregar o player YouTube.');
      };
      document.body.appendChild(script);
    }
  }, []);

  // 2. Mount persistent YouTube iframe once with strict-origin-when-cross-origin Referer policy
  useEffect(() => {
    if (!apiReady || !embedHostRef.current || !window.YT?.Player) return;

    let cancelled = false;
    const wrapper = embedHostRef.current;
    wrapper.innerHTML = '';

    const initialTrack = tracksRef.current[trackIndexRef.current] ?? tracksRef.current[0];
    const initialCustom = customTargetRef.current;
    const initialVideoId =
      initialCustom?.kind === 'video' ? initialCustom.id : initialTrack.videoId;

    const originParam =
      window.location.protocol === 'http:' || window.location.protocol === 'https:'
        ? `&origin=${encodeURIComponent(window.location.origin)}`
        : '';

    const iframe = document.createElement('iframe');
    iframe.id = 'alpen-yt-player';
    iframe.title = 'ALPEN Sound Deck';
    iframe.width = '100%';
    iframe.height = '158';
    iframe.setAttribute('frameborder', '0');
    iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    iframe.setAttribute(
      'allow',
      'autoplay; encrypted-media; picture-in-picture; fullscreen'
    );
    iframe.setAttribute('allowfullscreen', '');
    iframe.src = `https://www.youtube.com/embed/${initialVideoId}?enablejsapi=1&playsinline=1&rel=0&controls=1&modestbranding=1&iv_load_policy=3${originParam}`;
    wrapper.appendChild(iframe);

    try {
      const ytPlayer = new window.YT.Player(iframe, {
        events: {
          onReady: (e) => {
            if (cancelled) {
              e.target.destroy();
              return;
            }
            playerRef.current = e.target;
            readyRef.current = true;
            switchingRef.current = false;
            applyPlayerAudio(e.target);

            const custom = customTargetRef.current;
            if (custom?.kind === 'playlist') {
              loadTargetOnPlayer(e.target, 0, !mutedRef.current && !userPausedRef.current);
              return;
            }

            if (!userPausedRef.current && !mutedRef.current && wantAutoPlayRef.current) {
              setStatus('ready');
              try {
                e.target.playVideo();
              } catch {
                // Handled by first-gesture unlock
              }
              scheduleBlockedCheck();
            } else {
              setStatus('paused');
            }
          },
          onStateChange: (e) => {
            if (cancelled) return;
            const code = e.data;

            if (code === 1) {
              // PLAYING
              clearBlockedTimer();
              consecutiveErrorsRef.current = 0;
              isPlayingRef.current = true;
              hasPlayedRef.current = true;
              switchingRef.current = false;
              userPausedRef.current = false;
              setIsBuffering(false);
              setErrorMessage(null);
              setStatus('playing');
              try {
                const dur = e.target.getDuration();
                const cur = e.target.getCurrentTime();
                if (Number.isFinite(dur) && dur > 0) setDurationSec(dur);
                if (Number.isFinite(cur) && cur >= 0) setCurrentTimeSec(cur);
              } catch {
                // Ignore
              }
            } else if (code === 3) {
              // BUFFERING
              setIsBuffering(true);
              try {
                const dur = e.target.getDuration();
                if (Number.isFinite(dur) && dur > 0) setDurationSec(dur);
              } catch {
                // Ignore
              }
            } else if (code === 2) {
              // PAUSED
              isPlayingRef.current = false;
              setIsBuffering(false);
              if (mutedRef.current || userPausedRef.current) {
                setStatus('paused');
                return;
              }
              if (hasPlayedRef.current && !switchingRef.current) {
                userPausedRef.current = true;
                wantAutoPlayRef.current = false;
                clearBlockedTimer();
                setStatus('paused');
              } else if (readyRef.current && !switchingRef.current) {
                scheduleBlockedCheck();
              }
            } else if (code === 0) {
              // ENDED
              isPlayingRef.current = false;
              setIsBuffering(false);
              const custom = customTargetRef.current;
              if (custom?.kind === 'playlist') {
                return;
              }
              nextTrackRef.current();
            } else if (code === 5) {
              // CUED
              switchingRef.current = false;
              if (!userPausedRef.current && !mutedRef.current && wantAutoPlayRef.current) {
                try {
                  e.target.playVideo();
                  scheduleBlockedCheck();
                } catch {
                  // Ignore
                }
              }
            }
          },
          onError: () => {
            if (cancelled) return;
            isPlayingRef.current = false;
            setIsBuffering(false);
            clearBlockedTimer();

            const custom = customTargetRef.current;
            const list = tracksRef.current;
            if (!custom && list.length > 1 && consecutiveErrorsRef.current < list.length) {
              consecutiveErrorsRef.current += 1;
              switchingRef.current = true;
              clearSkipTimer();
              skipTimerRef.current = window.setTimeout(() => {
                skipTimerRef.current = null;
                if (!cancelled) {
                  nextTrackRef.current();
                }
              }, 350);
              return;
            }

            switchingRef.current = false;
            setStatus('error');
            setErrorMessage(
              'Conteúdo bloqueado para embed neste navegador. Use "Abrir no YouTube" ou "Spotify".'
            );
          },
        },
      });
      if (cancelled) {
        ytPlayer.destroy();
      } else {
        playerRef.current = ytPlayer;
      }
    } catch {
      setStatus('error');
      setErrorMessage('Falha ao inicializar player YouTube.');
    }

    return () => {
      cancelled = true;
      clearBlockedTimer();
      clearSkipTimer();
      try {
        playerRef.current?.destroy();
      } catch {
        // Ignore teardown issues
      }
      playerRef.current = null;
      readyRef.current = false;
      isPlayingRef.current = false;
      wrapper.innerHTML = '';
    };
  }, [apiReady, applyPlayerAudio, clearBlockedTimer, clearSkipTimer, loadTargetOnPlayer, scheduleBlockedCheck]);

  // 3. Global first-gesture unlock so full tracks start on player's very first click/tap/key
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleFirstGesture = (e: Event) => {
      if (mutedRef.current || userPausedRef.current || isPlayingRef.current) return;
      if (e.type === 'keydown' && e instanceof KeyboardEvent && IGNORED_KEYS.has(e.key)) {
        return;
      }

      const rawTarget = e.target;
      const el =
        rawTarget instanceof Element
          ? rawTarget
          : (rawTarget as Node | null)?.parentElement ?? null;
      if (el?.closest('[data-music-ignore-unlock="true"]')) {
        return;
      }

      wantAutoPlayRef.current = true;
      const p = playerRef.current;
      if (p && readyRef.current && !switchingRef.current) {
        try {
          applyPlayerAudio(p);
          p.playVideo();
        } catch {
          // Ignore
        }
      }
    };

    window.addEventListener('pointerdown', handleFirstGesture, { capture: true, passive: true });
    window.addEventListener('touchstart', handleFirstGesture, { capture: true, passive: true });
    window.addEventListener('keydown', handleFirstGesture, { capture: true, passive: true });

    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture, true);
      window.removeEventListener('touchstart', handleFirstGesture, true);
      window.removeEventListener('keydown', handleFirstGesture, true);
    };
  }, [applyPlayerAudio]);

  // 4. Switch playlist / custom YouTube target cleanly
  useEffect(() => {
    if (targetKey === loadedTargetKeyRef.current) return;
    loadedTargetKeyRef.current = targetKey;
    consecutiveErrorsRef.current = 0;
    userPausedRef.current = false;
    wantAutoPlayRef.current = !mutedRef.current;
    trackIndexRef.current = 0;
    setTrackIndex(0);

    const p = playerRef.current;
    if (p && readyRef.current) {
      loadTargetOnPlayer(p, 0, !mutedRef.current);
    }
  }, [targetKey, loadTargetOnPlayer]);

  // 5. Real-time volume & mute coordination
  useEffect(() => {
    const p = playerRef.current;
    if (p && readyRef.current) {
      applyPlayerAudio(p);
    }

    if (muted === prevMutedRef.current) return;
    prevMutedRef.current = muted;
    mutedRef.current = muted;

    if (muted) {
      wasActiveBeforeMuteRef.current = isPlayingRef.current || !userPausedRef.current;
      clearBlockedTimer();
      if (p && readyRef.current && isPlayingRef.current) {
        try {
          p.pauseVideo();
        } catch {
          // Ignore
        }
      }
      isPlayingRef.current = false;
      setStatus('paused');
    } else if (wasActiveBeforeMuteRef.current && !userPausedRef.current) {
      wantAutoPlayRef.current = true;
      if (p && readyRef.current && !switchingRef.current) {
        try {
          applyPlayerAudio(p);
          p.playVideo();
          scheduleBlockedCheck();
        } catch {
          // Ignore
        }
      }
    }
  }, [volume, muted, applyPlayerAudio, clearBlockedTimer, scheduleBlockedCheck]);

  // 6. Progress clock while playing
  useEffect(() => {
    if (status !== 'playing') return;
    const id = window.setInterval(() => {
      const p = playerRef.current;
      if (!p || !readyRef.current) return;
      try {
        const cur = p.getCurrentTime();
        const dur = p.getDuration();
        if (Number.isFinite(cur) && cur >= 0) setCurrentTimeSec(cur);
        if (Number.isFinite(dur) && dur > 0) setDurationSec(dur);
      } catch {
        // Ignore
      }
    }, 500);
    return () => window.clearInterval(id);
  }, [status]);

  const pause = useCallback(() => {
    userPausedRef.current = true;
    wantAutoPlayRef.current = false;
    clearBlockedTimer();
    clearSkipTimer();
    try {
      playerRef.current?.pauseVideo();
    } catch {
      // Ignore
    }
    isPlayingRef.current = false;
    setStatus('paused');
  }, [clearBlockedTimer, clearSkipTimer]);

  const requestPlay = useCallback(() => {
    userPausedRef.current = false;
    wantAutoPlayRef.current = true;
    consecutiveErrorsRef.current = 0;
    setErrorMessage(null);
    const p = playerRef.current;
    if (p && readyRef.current) {
      try {
        applyPlayerAudio(p);
        p.playVideo();
        scheduleBlockedCheck();
      } catch {
        // Ignore
      }
    }
  }, [applyPlayerAudio, scheduleBlockedCheck]);

  const togglePlay = useCallback(() => {
    if (isPlayingRef.current) {
      pause();
    } else {
      requestPlay();
    }
  }, [pause, requestPlay]);

  const toggleShuffle = useCallback(() => {
    setShuffle((s) => !s);
  }, []);

  const currentTrack = customTarget ? null : (tracks[trackIndex] ?? tracks[0] ?? null);

  return {
    embedHostRef,
    status,
    isPlaying: status === 'playing',
    isBuffering,
    currentTrack,
    trackIndex,
    totalTracks: customTarget ? 1 : tracks.length,
    shuffle,
    currentTimeSec,
    durationSec,
    errorMessage,
    togglePlay,
    requestPlay,
    pause,
    nextTrack,
    prevTrack,
    selectTrack,
    toggleShuffle,
  };
}
