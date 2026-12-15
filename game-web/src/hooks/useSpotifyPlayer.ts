import { useCallback, useEffect, useRef, useState } from 'react';
import { getSpotifyPlaylistById } from '../data/spotifyCatalog';

export type SpotifyPlaybackStatus =
  | 'loading'
  | 'ready'
  | 'playing'
  | 'paused'
  | 'blocked'
  | 'fallback';

export interface SpotifyPlaybackUpdate {
  isPaused?: boolean;
  isBuffering?: boolean;
  duration?: number;
  position?: number;
  playingURI?: string;
}

export interface SpotifyEmbedEvent<T = unknown> {
  data: T;
}

export interface SpotifyEmbedController {
  loadUri: (uri: string, preferVideo?: boolean, startAt?: number) => void;
  loadEntity?: (uriOrUrl: string, preferVideo?: boolean, startAt?: number) => void;
  play?: () => void;
  pause?: () => void;
  resume?: () => void;
  togglePlay?: () => void;
  restart?: () => void;
  destroy?: () => void;
  addListener?: (event: string, cb: (e: SpotifyEmbedEvent<any>) => void) => void;
  removeListener?: (event: string, cb: (e: SpotifyEmbedEvent<any>) => void) => void;
}

export interface SpotifyIframeAPI {
  createController: (
    el: HTMLElement,
    opts: { uri?: string; url?: string; width: string; height: string; theme?: 'dark' },
    cb: (controller: SpotifyEmbedController) => void
  ) => void;
}

declare global {
  interface Window {
    onSpotifyIframeApiReady?: (IFrameAPI: SpotifyIframeAPI) => void;
    __alpenSpotifyAPI?: SpotifyIframeAPI;
  }
}

export interface CustomSpotifyTarget {
  uri: string;
  embedUrl: string;
  openUrl: string;
  label: string;
  isShortLink: boolean;
}

interface UseSpotifyPlayerParams {
  playlistId: string;
  customTarget: CustomSpotifyTarget | null;
  muted: boolean;
}

export interface SpotifyPlayerState {
  embedHostRef: React.RefObject<HTMLDivElement | null>;
  status: SpotifyPlaybackStatus;
  isPlaying: boolean;
  isBuffering: boolean;
  apiFallback: boolean;
  fallbackEmbedUrl: string;
  playingUri: string | null;
  errorMessage: string | null;
  togglePlay: () => void;
  requestPlay: () => void;
  pause: () => void;
}

const IGNORED_KEYS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'Escape', 'Tab']);

export function useSpotifyPlayer({
  playlistId,
  customTarget,
  muted,
}: UseSpotifyPlayerParams): SpotifyPlayerState {
  const activePlaylist = getSpotifyPlaylistById(playlistId);
  const targetUri = customTarget ? customTarget.uri : activePlaylist.uri;
  const targetIsShortLink = customTarget ? customTarget.isShortLink : false;
  const fallbackEmbedUrl = customTarget ? customTarget.embedUrl : activePlaylist.embedUrl;

  const [apiReady, setApiReady] = useState(
    () => typeof window !== 'undefined' && Boolean(window.__alpenSpotifyAPI)
  );
  const [apiFallback, setApiFallback] = useState(false);
  const [status, setStatus] = useState<SpotifyPlaybackStatus>('loading');
  const [isBuffering, setIsBuffering] = useState(false);
  const [playingUri, setPlayingUri] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const embedHostRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<SpotifyEmbedController | null>(null);
  const blockedTimerRef = useRef<number | null>(null);

  const loadedUriRef = useRef<string>(targetUri);
  const targetIsShortLinkRef = useRef<boolean>(targetIsShortLink);
  targetIsShortLinkRef.current = targetIsShortLink;

  const readyRef = useRef(false);
  const isPlayingRef = useRef(false);
  const userPausedRef = useRef(false);
  const hasPlayedCurrentUriRef = useRef(false);
  const switchingRef = useRef(false);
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
        setStatus((prev) => (prev === 'playing' || prev === 'fallback' ? prev : 'blocked'));
      }
    }, 1100);
  }, [clearBlockedTimer]);

  // 1. Load Spotify IFrame API script immediately on game open
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    if (window.__alpenSpotifyAPI) {
      setApiReady(true);
      return;
    }

    const prevReady = window.onSpotifyIframeApiReady;
    window.onSpotifyIframeApiReady = (IFrameAPI) => {
      window.__alpenSpotifyAPI = IFrameAPI;
      setApiReady(true);
      prevReady?.(IFrameAPI);
    };

    let script = document.getElementById('spotify-iframe-api-script') as HTMLScriptElement | null;
    const handleScriptError = () => {
      setApiFallback(true);
      setStatus('fallback');
    };

    if (!script) {
      script = document.createElement('script');
      script.id = 'spotify-iframe-api-script';
      script.src = 'https://open.spotify.com/embed/iframe-api/v1';
      script.async = true;
      script.addEventListener('error', handleScriptError);
      document.body.appendChild(script);
    } else {
      script.addEventListener('error', handleScriptError);
    }

    const timeoutId = window.setTimeout(() => {
      if (!window.__alpenSpotifyAPI) {
        setApiFallback(true);
        setStatus('fallback');
      }
    }, 8000);

    return () => {
      window.clearTimeout(timeoutId);
      script?.removeEventListener('error', handleScriptError);
    };
  }, []);

  // 2. Mount persistent controller inside an imperative child so Spotify's replaceChild never corrupts React 19
  useEffect(() => {
    if (!apiReady || apiFallback || !embedHostRef.current || !window.__alpenSpotifyAPI) {
      return;
    }

    let cancelled = false;
    const wrapper = embedHostRef.current;
    wrapper.innerHTML = '';
    const target = document.createElement('div');
    wrapper.appendChild(target);

    const initialUri = loadedUriRef.current;
    const isShort = targetIsShortLinkRef.current;

    const createOpts = isShort
      ? { url: initialUri, width: '100%', height: '152', theme: 'dark' as const }
      : { uri: initialUri, width: '100%', height: '152', theme: 'dark' as const };

    try {
      window.__alpenSpotifyAPI.createController(target, createOpts, (ctrl) => {
        if (cancelled) {
          ctrl.destroy?.();
          return;
        }
        controllerRef.current = ctrl;

        ctrl.addListener?.('ready', () => {
          if (cancelled) return;
          readyRef.current = true;
          switchingRef.current = false;
          setErrorMessage(null);

          if (!userPausedRef.current && !mutedRef.current && wantAutoPlayRef.current) {
            setStatus('ready');
            try {
              ctrl.play?.();
            } catch {
              // Browser autoplay guard will be cleared on first user gesture
            }
            scheduleBlockedCheck();
          } else {
            setStatus('paused');
          }
        });

        ctrl.addListener?.('playback_started', (e: SpotifyEmbedEvent<{ playingURI?: string }>) => {
          if (cancelled) return;
          setErrorMessage(null);
          if (e?.data?.playingURI) {
            setPlayingUri(e.data.playingURI);
          }
        });

        ctrl.addListener?.('playback_update', (e: SpotifyEmbedEvent<SpotifyPlaybackUpdate>) => {
          if (cancelled) return;
          const d = e?.data;
          if (!d) return;

          setIsBuffering(Boolean(d.isBuffering));
          if (d.playingURI) {
            setPlayingUri(d.playingURI);
          }

          const dur = typeof d.duration === 'number' ? d.duration : 0;
          const pos = typeof d.position === 'number' ? d.position : 0;
          const isRealPlayback =
            d.isPaused === false && (dur > 0 || pos > 0 || d.isBuffering === false);

          if (isRealPlayback) {
            clearBlockedTimer();
            isPlayingRef.current = true;
            hasPlayedCurrentUriRef.current = true;
            switchingRef.current = false;
            userPausedRef.current = false;
            setErrorMessage(null);
            setStatus('playing');
          } else if (d.isPaused === true) {
            isPlayingRef.current = false;

            if (mutedRef.current) {
              setStatus('paused');
              return;
            }

            if (
              hasPlayedCurrentUriRef.current &&
              !switchingRef.current &&
              dur > 0 &&
              pos > 300 &&
              pos < dur - 400
            ) {
              userPausedRef.current = true;
              wantAutoPlayRef.current = false;
              clearBlockedTimer();
              setStatus('paused');
              return;
            }

            if (userPausedRef.current) {
              setStatus('paused');
            } else if (readyRef.current && !switchingRef.current && pos === 0) {
              hasPlayedCurrentUriRef.current = false;
              scheduleBlockedCheck();
            }
          }
        });

        ctrl.addListener?.('error', (e: SpotifyEmbedEvent<{ message?: string }>) => {
          if (cancelled) return;
          switchingRef.current = false;
          setErrorMessage(e?.data?.message || 'Não foi possível carregar este conteúdo do Spotify.');
        });
      });
    } catch {
      setApiFallback(true);
      setStatus('fallback');
    }

    return () => {
      cancelled = true;
      clearBlockedTimer();
      try {
        controllerRef.current?.destroy?.();
      } catch {
        // Ignore teardown issues
      }
      controllerRef.current = null;
      readyRef.current = false;
      isPlayingRef.current = false;
      wrapper.innerHTML = '';
    };
  }, [apiReady, apiFallback, clearBlockedTimer, scheduleBlockedCheck]);

  // 3. Global first-gesture unlock so House starts automatically on the player's very first click/tap/key anywhere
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
      const ctrl = controllerRef.current;
      if (ctrl && readyRef.current && !switchingRef.current) {
        try {
          ctrl.resume?.();
        } catch {
          // Ignore if gesture did not satisfy platform media activation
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
  }, []);

  // 4. Switch playlist / custom link seamlessly and auto-play on next ready event
  useEffect(() => {
    if (targetUri === loadedUriRef.current) return;

    loadedUriRef.current = targetUri;
    readyRef.current = false;
    isPlayingRef.current = false;
    hasPlayedCurrentUriRef.current = false;
    userPausedRef.current = false;
    wantAutoPlayRef.current = !mutedRef.current;
    switchingRef.current = true;
    clearBlockedTimer();
    setIsBuffering(false);
    setErrorMessage(null);
    setStatus(apiFallback ? 'fallback' : 'loading');

    const ctrl = controllerRef.current;
    if (ctrl) {
      try {
        if (targetIsShortLink && ctrl.loadEntity) {
          ctrl.loadEntity(targetUri);
        } else {
          ctrl.loadUri(targetUri);
        }
      } catch {
        switchingRef.current = false;
      }
    }
  }, [targetUri, targetIsShortLink, apiFallback, clearBlockedTimer]);

  // 5. Coordinate with global Mute button (M)
  useEffect(() => {
    if (muted === prevMutedRef.current) return;
    prevMutedRef.current = muted;
    mutedRef.current = muted;

    const ctrl = controllerRef.current;
    if (muted) {
      wasActiveBeforeMuteRef.current = isPlayingRef.current || !userPausedRef.current;
      clearBlockedTimer();
      if (ctrl && readyRef.current && isPlayingRef.current) {
        try {
          ctrl.pause?.();
        } catch {
          // Ignore
        }
      }
      isPlayingRef.current = false;
      setStatus(apiFallback ? 'fallback' : 'paused');
    } else if (wasActiveBeforeMuteRef.current && !userPausedRef.current) {
      wantAutoPlayRef.current = true;
      if (ctrl && readyRef.current && !switchingRef.current) {
        try {
          ctrl.resume?.();
        } catch {
          // Ignore until gesture
        }
      }
    }
  }, [muted, apiFallback, clearBlockedTimer]);

  const pause = useCallback(() => {
    userPausedRef.current = true;
    wantAutoPlayRef.current = false;
    clearBlockedTimer();
    try {
      controllerRef.current?.pause?.();
    } catch {
      // Ignore
    }
    isPlayingRef.current = false;
    setStatus(apiFallback ? 'fallback' : 'paused');
  }, [apiFallback, clearBlockedTimer]);

  const requestPlay = useCallback(() => {
    userPausedRef.current = false;
    wantAutoPlayRef.current = true;
    setErrorMessage(null);
    const ctrl = controllerRef.current;
    if (ctrl && readyRef.current && !switchingRef.current) {
      try {
        ctrl.resume?.();
      } catch {
        // Ignore
      }
    }
  }, []);

  const togglePlay = useCallback(() => {
    if (isPlayingRef.current) {
      pause();
    } else {
      requestPlay();
    }
  }, [pause, requestPlay]);

  return {
    embedHostRef,
    status,
    isPlaying: status === 'playing',
    isBuffering,
    apiFallback,
    fallbackEmbedUrl,
    playingUri,
    errorMessage,
    togglePlay,
    requestPlay,
    pause,
  };
}
