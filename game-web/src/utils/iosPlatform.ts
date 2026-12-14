export type BrowserKind = 'safari' | 'chrome-ios' | 'google-app' | 'in-app' | 'other';

export interface PlatformInfo {
  isIOS: boolean;
  isIPhone: boolean;
  isIPad: boolean;
  browserKind: BrowserKind;
  isStandalone: boolean;
  isElectronFile: boolean;
  supportsNativeFullscreen: boolean;
}

interface WebkitFullscreenDocument extends Document {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface WebkitFullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

interface NavigatorWithExtras {
  standalone?: boolean;
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
}

interface WakeLockSentinelLike {
  released?: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: string, listener: () => void) => void;
}

export function detectPlatformInfo(): PlatformInfo {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      isIOS: false,
      isIPhone: false,
      isIPad: false,
      browserKind: 'other',
      isStandalone: false,
      isElectronFile: false,
      supportsNativeFullscreen: false,
    };
  }

  const ua = navigator.userAgent || '';
  const platform = navigator.platform || '';
  const maxTouch = navigator.maxTouchPoints || 0;

  const isIPhone = /iPhone|iPod/i.test(ua);
  const isIPadUA = /iPad/i.test(ua);
  const isIPadDesktopMode = platform === 'MacIntel' && maxTouch > 1;
  const isIPad = isIPadUA || isIPadDesktopMode;
  const isIOS = isIPhone || isIPad;

  let browserKind: BrowserKind = 'other';
  if (isIOS) {
    if (/GSA\//i.test(ua)) {
      browserKind = 'google-app';
    } else if (/CriOS\//i.test(ua)) {
      browserKind = 'chrome-ios';
    } else if (
      /FBAN|FBAV|Instagram|Line\/|WhatsApp|TikTok|Snapchat|Twitter|FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(
        ua
      )
    ) {
      browserKind = 'in-app';
    } else if (/Safari/i.test(ua)) {
      browserKind = 'safari';
    } else {
      browserKind = 'in-app';
    }
  }

  const nav = navigator as unknown as NavigatorWithExtras;
  const isStandalone = Boolean(
    nav.standalone === true ||
      window.matchMedia?.('(display-mode: standalone)').matches ||
      window.matchMedia?.('(display-mode: fullscreen)').matches
  );

  const isElectronFile = window.location.protocol === 'file:';

  let supportsNativeFullscreen = false;
  if (!isIPhone && typeof document !== 'undefined') {
    const doc = document as WebkitFullscreenDocument;
    const el = document.documentElement as WebkitFullscreenElement | null;
    const fsEnabled = doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled ?? true;
    supportsNativeFullscreen = Boolean(
      fsEnabled && el && (el.requestFullscreen || el.webkitRequestFullscreen)
    );
  }

  return {
    isIOS,
    isIPhone,
    isIPad,
    browserKind,
    isStandalone,
    isElectronFile,
    supportsNativeFullscreen,
  };
}

export function isDocumentFullscreen(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as WebkitFullscreenDocument;
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
}

export async function enterNativeFullscreen(el?: HTMLElement): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  const target = (el || document.documentElement) as WebkitFullscreenElement;
  if (!target) return false;

  try {
    if (isDocumentFullscreen()) return true;
    if (target.requestFullscreen) {
      try {
        await target.requestFullscreen({ navigationUI: 'hide' });
      } catch {
        await target.requestFullscreen();
      }
      return true;
    }
    if (target.webkitRequestFullscreen) {
      await target.webkitRequestFullscreen();
      return isDocumentFullscreen() || true;
    }
  } catch {
    // Fullscreen rejected or unsupported
  }
  return false;
}

export async function exitNativeFullscreen(): Promise<void> {
  if (typeof document === 'undefined') return;
  const doc = document as WebkitFullscreenDocument;
  try {
    if (doc.fullscreenElement && doc.exitFullscreen) {
      await doc.exitFullscreen();
    } else if (doc.webkitFullscreenElement && doc.webkitExitFullscreen) {
      await doc.webkitExitFullscreen();
    }
  } catch {
    // Ignore exit failure
  }
}

export async function tryLockLandscape(): Promise<boolean> {
  if (typeof screen === 'undefined') return false;
  try {
    const orientation = screen.orientation as unknown as {
      lock?: (mode: string) => Promise<void>;
    };
    if (orientation?.lock) {
      await orientation.lock('landscape');
      return true;
    }
  } catch {
    // Safari iOS & many desktop browsers reject orientation.lock
  }
  return false;
}

export function subscribeFullscreenChange(cb: (active: boolean) => void): () => void {
  if (typeof document === 'undefined') return () => {};
  const handler = () => cb(isDocumentFullscreen());
  document.addEventListener('fullscreenchange', handler);
  document.addEventListener('webkitfullscreenchange', handler);
  return () => {
    document.removeEventListener('fullscreenchange', handler);
    document.removeEventListener('webkitfullscreenchange', handler);
  };
}

export function installViewportHeightSync(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  const root = document.documentElement;
  const info = detectPlatformInfo();
  if (info.isIOS) {
    root.setAttribute('data-ios', 'true');
  } else {
    root.removeAttribute('data-ios');
  }
  if (info.isStandalone) {
    root.setAttribute('data-standalone', 'true');
  } else {
    root.removeAttribute('data-standalone');
  }

  const timers: number[] = [];

  const syncNow = () => {
    const vv = window.visualViewport;
    const h = Math.max(200, Math.round(vv?.height ?? window.innerHeight));
    const w = Math.max(280, Math.round(vv?.width ?? window.innerWidth));
    root.style.setProperty('--app-height', `${h}px`);
    root.style.setProperty('--app-width', `${w}px`);
  };

  const syncWithReflows = () => {
    syncNow();
    for (const delay of [100, 280, 500]) {
      const id = window.setTimeout(syncNow, delay);
      timers.push(id);
    }
  };

  const onVisibility = () => {
    if (!document.hidden) {
      syncWithReflows();
    }
  };

  syncNow();

  window.addEventListener('resize', syncNow, { passive: true });
  window.addEventListener('orientationchange', syncWithReflows, { passive: true });
  window.addEventListener('pageshow', syncWithReflows, { passive: true });
  window.addEventListener('focus', syncNow, { passive: true });
  document.addEventListener('fullscreenchange', syncWithReflows);
  document.addEventListener('webkitfullscreenchange', syncWithReflows);
  document.addEventListener('visibilitychange', onVisibility);

  const vv = window.visualViewport;
  if (vv) {
    vv.addEventListener('resize', syncNow, { passive: true });
    vv.addEventListener('scroll', syncNow, { passive: true });
  }

  return () => {
    for (const id of timers) {
      window.clearTimeout(id);
    }
    window.removeEventListener('resize', syncNow);
    window.removeEventListener('orientationchange', syncWithReflows);
    window.removeEventListener('pageshow', syncWithReflows);
    window.removeEventListener('focus', syncNow);
    document.removeEventListener('fullscreenchange', syncWithReflows);
    document.removeEventListener('webkitfullscreenchange', syncWithReflows);
    document.removeEventListener('visibilitychange', onVisibility);
    if (vv) {
      vv.removeEventListener('resize', syncNow);
      vv.removeEventListener('scroll', syncNow);
    }
  };
}

export function installInRunTouchGuard(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  if (window.scrollY !== 0 || window.scrollX !== 0) {
    window.scrollTo(0, 0);
  }

  const preventGesture = (e: Event) => {
    e.preventDefault();
  };

  const onTouchMove = (e: TouchEvent) => {
    const rawTarget = e.target;
    const el =
      rawTarget instanceof Element
        ? rawTarget
        : (rawTarget as Node | null)?.parentElement ?? null;

    if (
      el &&
      (el.closest('.modal-body, .hub-scroll, .custom-scroll') ||
        el.closest('input[type="range"]'))
    ) {
      return;
    }
    e.preventDefault();
  };

  document.addEventListener('gesturestart', preventGesture, { passive: false });
  document.addEventListener('gesturechange', preventGesture, { passive: false });
  document.addEventListener('gestureend', preventGesture, { passive: false });
  document.addEventListener('touchmove', onTouchMove, { passive: false });

  return () => {
    document.removeEventListener('gesturestart', preventGesture);
    document.removeEventListener('gesturechange', preventGesture);
    document.removeEventListener('gestureend', preventGesture);
    document.removeEventListener('touchmove', onTouchMove);
  };
}

export interface WakeLockController {
  setActive: (active: boolean) => void;
  dispose: () => void;
}

export function createWakeLockController(): WakeLockController {
  let activeWanted = false;
  let sentinel: WakeLockSentinelLike | null = null;
  let disposed = false;

  const acquire = async () => {
    if (disposed || !activeWanted || typeof document === 'undefined' || document.hidden) {
      return;
    }
    const nav = navigator as unknown as NavigatorWithExtras;
    if (!nav.wakeLock?.request) return;
    try {
      if (sentinel && !sentinel.released) return;
      sentinel = await nav.wakeLock.request('screen');
      sentinel.addEventListener?.('release', () => {
        sentinel = null;
      });
    } catch {
      // Ignore WakeLock permission/battery saver denial
    }
  };

  const release = async () => {
    const cur = sentinel;
    sentinel = null;
    if (cur) {
      try {
        await cur.release();
      } catch {
        // Ignore release error
      }
    }
  };

  const onVisibility = () => {
    if (!document.hidden && activeWanted) {
      void acquire();
    } else if (document.hidden) {
      void release();
    }
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibility);
  }

  return {
    setActive(active: boolean) {
      activeWanted = active;
      if (active) {
        void acquire();
      } else {
        void release();
      }
    },
    dispose() {
      disposed = true;
      activeWanted = false;
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibility);
      }
      void release();
    },
  };
}
