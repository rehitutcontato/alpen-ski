import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArmoryDrawer } from './components/ArmoryDrawer';
import { GameHUD } from './components/GameHUD';
import { IosFullscreenGuideModal } from './components/IosFullscreenGuideModal';
import { MobileTouchControls, PortraitRotateGuard } from './components/MobileTouchControls';
import { ModeSelectHub } from './components/ModeSelectHub';
import { SettingsModal } from './components/SettingsModal';
import { SpotifyDock } from './components/SpotifyDock';
import { TopCommandBar } from './components/TopCommandBar';
import { TutorialModal } from './components/TutorialModal';
import { getApparelById, getEquipmentById } from './data/catalog';
import {
  getSpotifyPlaylistById,
  getSpotifyStyleMeta,
  ParsedYouTubeTarget,
  SpotifyPlaylistItem,
} from './data/spotifyCatalog';
import { AlpenEngine } from './engine/AlpenEngine';
import { AudioEngine } from './engine/AudioEngine';
import { useYouTubePlayer } from './hooks/useYouTubePlayer';
import {
  applyHonorAward,
  clearSession,
  hydrateSessionFromDb,
  loadSession,
  recordRunInDb,
  saveSession,
} from './state/sessionStore';
import {
  AudioSettings,
  GraphicsSettings,
  InputState,
  MountainSectorId,
  RunConfig,
  SessionState,
  SpotifyStyleId,
  TelemetrySnapshot,
  TimeOfDay,
  WeatherType,
} from './types/game';
import {
  createWakeLockController,
  detectPlatformInfo,
  enterNativeFullscreen,
  exitNativeFullscreen,
  installInRunTouchGuard,
  installViewportHeightSync,
  isDocumentFullscreen,
  subscribeFullscreenChange,
  tryLockLandscape,
  WakeLockController,
} from './utils/iosPlatform';

const IOS_BANNER_DISMISSED_KEY = 'alpen_ios_banner_dismissed';

const INITIAL_TELEMETRY: TelemetrySnapshot = {
  speedKmh: 0,
  altitudeM: 3842,
  slopeDeg: 18,
  leanDeg: 0,
  gForce: 1.0,
  distanceM: 0,
  elapsedSec: 0,
  airborne: false,
  airtimeSec: 0,
  airSpinDeg: 0,
  airFlipDeg: 0,
  currentGrab: 'none',
  grinding: false,
  grindLabel: '',
  lastTrickLabel: '',
  comboScore: 0,
  comboMultiplier: 1,
  comboPoints: 0,
  comboTimerRatio: 0,
  totalScore: 0,
  honorEarnedRun: 0,
  biomeName: 'Resort Piste',
  surfaceName: 'Pista Compactada',
  courseAheadHint: null,
  gamepadConnected: false,
  cameraMode: 'pov',
  fps: 60,
  missionProgress: 0,
  missionTarget: 0,
  missionLabel: '',
  missionComplete: false,
  crevasseWarning: false,
  bearWarning: false,
  hazardBanner: null,
  crashed: false,
  crashReason: null,
  runFinished: false,
  finishSummary: null,
  liveRankings: [],
  peerCount: 0,
  abilityName: '',
  abilityActive: false,
  abilityKind: 'none',
  abilityRatio: 0,
  abilityOverheated: false,
  abilityHasActiveTrigger: false,
};

export const App: React.FC = () => {
  const [session, setSession] = useState<SessionState>(() => loadSession());
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [armoryOpen, setArmoryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [spotifyOpen, setSpotifyOpen] = useState(false);
  const [customSpotify, setCustomSpotify] = useState<ParsedYouTubeTarget | null>(null);
  const [iosGuideOpen, setIosGuideOpen] = useState(false);
  const [iosBannerDismissed, setIosBannerDismissed] = useState(() => {
    try {
      return window.sessionStorage.getItem(IOS_BANNER_DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [compactHud, setCompactHud] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(() => isDocumentFullscreen());
  const [webglLost, setWebglLost] = useState(false);

  const [activeRun, setActiveRun] = useState<RunConfig | null>(null);
  const [paused, setPaused] = useState(false);
  const [portraitDismissed, setPortraitDismissed] = useState(false);
  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>(INITIAL_TELEMETRY);
  const [newlyUnlocked, setNewlyUnlocked] = useState<string[]>([]);
  const [isTouchDevice, setIsTouchDevice] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
  });

  const spotifyPlayer = useYouTubePlayer({
    playlistId: session.preferredPlaylistId,
    customTarget: customSpotify,
    volume: session.audio.master * session.audio.music,
    muted: session.audio.muted,
  });

  const activeStyleMeta = useMemo(
    () => getSpotifyStyleMeta(session.preferredMusicStyle),
    [session.preferredMusicStyle]
  );
  const activePlaylist = useMemo(
    () => getSpotifyPlaylistById(session.preferredPlaylistId),
    [session.preferredPlaylistId]
  );

  const platform = useMemo(() => detectPlatformInfo(), []);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<AlpenEngine | null>(null);
  const audioEngineRef = useRef<AudioEngine | null>(null);
  const wakeLockRef = useRef<WakeLockController | null>(null);
  const pausedByIosGuideRef = useRef(false);
  const userMutatedRef = useRef(false);
  const sessionRef = useRef(session);
  sessionRef.current = session;

  useEffect(() => {
    let cancelled = false;
    void hydrateSessionFromDb().then((hydrated) => {
      if (cancelled || !hydrated || userMutatedRef.current) return;
      setSession(hydrated);
      audioEngineRef.current?.applySettings(hydrated.audio);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(pointer: coarse)');
    const checkTouch = () => {
      setIsTouchDevice(mq.matches || navigator.maxTouchPoints > 0);
    };
    checkTouch();
    mq.addEventListener('change', checkTouch);
    return () => mq.removeEventListener('change', checkTouch);
  }, []);

  useEffect(() => {
    const stopViewportSync = installViewportHeightSync();
    const stopFullscreenWatch = subscribeFullscreenChange(setIsFullscreen);
    const wakeLock = createWakeLockController();
    wakeLockRef.current = wakeLock;
    return () => {
      stopViewportSync();
      stopFullscreenWatch();
      wakeLock.dispose();
      wakeLockRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!activeRun) return;
    return installInRunTouchGuard();
  }, [activeRun]);

  useEffect(() => {
    wakeLockRef.current?.setActive(
      Boolean(activeRun) && !paused && !telemetry.crashed && !telemetry.runFinished
    );
  }, [activeRun, paused, telemetry.crashed, telemetry.runFinished]);

  useEffect(() => {
    if (!activeRun) return;

    const handleBackgroundPause = () => {
      if (document.hidden || !document.hasFocus()) {
        setPaused(true);
        engineRef.current?.setPaused(true);
      }
    };

    const handleVisibility = () => {
      if (document.hidden) {
        setPaused(true);
        engineRef.current?.setPaused(true);
      }
    };

    const handlePageHide = () => {
      setPaused(true);
      engineRef.current?.setPaused(true);
    };

    const handleUserAudioResume = () => {
      void audioEngineRef.current?.resumeIfNeeded();
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('blur', handleBackgroundPause);
    window.addEventListener('pointerdown', handleUserAudioResume, { passive: true, capture: true });
    window.addEventListener('touchstart', handleUserAudioResume, { passive: true, capture: true });

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('blur', handleBackgroundPause);
      window.removeEventListener('pointerdown', handleUserAudioResume, true);
      window.removeEventListener('touchstart', handleUserAudioResume, true);
    };
  }, [activeRun]);

  useEffect(() => {
    return () => {
      audioEngineRef.current?.dispose();
    };
  }, []);

  const updateAndSave = useCallback((updater: (prev: SessionState) => SessionState) => {
    userMutatedRef.current = true;
    setSession((prev) => {
      const next = updater(prev);
      saveSession(next);
      return next;
    });
  }, []);

  const handleCloseIosGuide = useCallback(() => {
    setIosGuideOpen(false);
    if (pausedByIosGuideRef.current) {
      pausedByIosGuideRef.current = false;
      setPaused(false);
      engineRef.current?.setPaused(false);
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (iosGuideOpen) {
        e.stopPropagation();
        handleCloseIosGuide();
      } else if (settingsOpen) {
        e.stopPropagation();
        setSettingsOpen(false);
      } else if (armoryOpen) {
        e.stopPropagation();
        setArmoryOpen(false);
      } else if (tutorialOpen) {
        e.stopPropagation();
        setTutorialOpen(false);
        if (!sessionRef.current.tutorialSeen) {
          updateAndSave((prev) => ({ ...prev, tutorialSeen: true }));
        }
      } else if (spotifyOpen) {
        e.stopPropagation();
        setSpotifyOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [iosGuideOpen, settingsOpen, armoryOpen, tutorialOpen, spotifyOpen, updateAndSave, handleCloseIosGuide]);

  const ensureAudio = useCallback(() => {
    if (!audioEngineRef.current) {
      audioEngineRef.current = new AudioEngine();
    }
    return audioEngineRef.current;
  }, []);

  const handleCloseTutorial = () => {
    setTutorialOpen(false);
    if (!session.tutorialSeen) {
      updateAndSave((prev) => ({ ...prev, tutorialSeen: true }));
    }
  };

  const handleToggleMute = useCallback(() => {
    updateAndSave((prev) => {
      const nextAudio: AudioSettings = { ...prev.audio, muted: !prev.audio.muted };
      audioEngineRef.current?.applySettings(nextAudio);
      return { ...prev, audio: nextAudio };
    });
  }, [updateAndSave]);

  const handleUpdateGraphics = (g: GraphicsSettings) => {
    updateAndSave((prev) => ({ ...prev, graphics: g }));
    engineRef.current?.applyGraphics(g);
  };

  const handleUpdateAudio = (a: AudioSettings) => {
    updateAndSave((prev) => ({ ...prev, audio: a }));
    audioEngineRef.current?.applySettings(a);
  };

  const handleResetSession = () => {
    userMutatedRef.current = true;
    engineRef.current?.dispose();
    engineRef.current = null;
    pausedByIosGuideRef.current = false;
    setActiveRun(null);
    setPaused(false);
    setPortraitDismissed(false);
    setWebglLost(false);
    setCustomSpotify(null);
    const fresh = clearSession();
    setSession(fresh);
    setSettingsOpen(false);
    setArmoryOpen(false);
  };

  const handleSelectMusicStyle = useCallback(
    (style: SpotifyStyleId) => {
      const meta = getSpotifyStyleMeta(style);
      setCustomSpotify(null);
      updateAndSave((prev) => ({
        ...prev,
        preferredMusicStyle: style,
        preferredPlaylistId: meta.defaultPlaylistId,
        audio: prev.audio.muted ? { ...prev.audio, muted: false } : prev.audio,
      }));
      if (sessionRef.current.audio.muted) {
        audioEngineRef.current?.applySettings({ ...sessionRef.current.audio, muted: false });
      }
    },
    [updateAndSave]
  );

  const handleSelectPlaylist = useCallback(
    (playlist: SpotifyPlaylistItem) => {
      setCustomSpotify(null);
      updateAndSave((prev) => ({
        ...prev,
        preferredMusicStyle: playlist.style,
        preferredPlaylistId: playlist.id,
        audio: prev.audio.muted ? { ...prev.audio, muted: false } : prev.audio,
      }));
      if (sessionRef.current.audio.muted) {
        audioEngineRef.current?.applySettings({ ...sessionRef.current.audio, muted: false });
      }
    },
    [updateAndSave]
  );

  const handleToggleMusicPlay = useCallback(() => {
    if (sessionRef.current.audio.muted) {
      updateAndSave((prev) => {
        const nextAudio = { ...prev.audio, muted: false };
        audioEngineRef.current?.applySettings(nextAudio);
        return { ...prev, audio: nextAudio };
      });
      spotifyPlayer.requestPlay();
      return;
    }
    spotifyPlayer.togglePlay();
  }, [spotifyPlayer, updateAndSave]);

  const handleEquipEquipment = (id: string) => {
    updateAndSave((prev) => ({ ...prev, equippedEquipmentId: id }));
    engineRef.current?.setGear(
      getEquipmentById(id),
      getApparelById(sessionRef.current.equippedApparelId)
    );
  };

  const handleEquipApparel = (id: string) => {
    updateAndSave((prev) => ({ ...prev, equippedApparelId: id }));
    engineRef.current?.setGear(
      getEquipmentById(sessionRef.current.equippedEquipmentId),
      getApparelById(id)
    );
  };

  const handleStartRun = (cfg: RunConfig) => {
    const audio = ensureAudio();
    void audio.unlockAndStart(sessionRef.current.audio);
    if (isTouchDevice || sessionRef.current.graphics.previewTouchUI) {
      setSpotifyOpen(false);
    }
    pausedByIosGuideRef.current = false;
    setNewlyUnlocked([]);
    setPaused(false);
    setPortraitDismissed(false);
    setWebglLost(false);
    setTelemetry(INITIAL_TELEMETRY);
    setActiveRun(cfg);
  };

  const handleRequestFullscreen = useCallback(async () => {
    if (platform.supportsNativeFullscreen) {
      if (isDocumentFullscreen()) {
        await exitNativeFullscreen();
      } else {
        const entered = await enterNativeFullscreen(document.documentElement);
        if (entered && isTouchDevice) {
          await tryLockLandscape();
        }
      }
      return;
    }

    if (platform.isIOS && !platform.isStandalone) {
      if (activeRun) {
        setPaused((prev) => {
          if (!prev) pausedByIosGuideRef.current = true;
          return true;
        });
        engineRef.current?.setPaused(true);
      }
      setIosGuideOpen(true);
    }
  }, [platform, isTouchDevice, activeRun]);

  const handleDismissIosBanner = useCallback(() => {
    try {
      window.sessionStorage.setItem(IOS_BANNER_DISMISSED_KEY, '1');
    } catch {
      // Ignore sessionStorage restriction
    }
    setIosBannerDismissed(true);
  }, []);

  const handleOpenIosGuideFromPortrait = useCallback(() => {
    setPaused((prev) => {
      if (!prev) pausedByIosGuideRef.current = true;
      return true;
    });
    engineRef.current?.setPaused(true);
    setIosGuideOpen(true);
  }, []);

  // Mount / Dispose Three.js AlpenEngine when activeRun changes
  useEffect(() => {
    if (!activeRun || !stageRef.current) return;

    const audio = ensureAudio();
    const cur = sessionRef.current;
    const engine = new AlpenEngine({
      container: stageRef.current,
      runConfig: activeRun,
      equipment: getEquipmentById(cur.equippedEquipmentId),
      apparel: getApparelById(cur.equippedApparelId),
      playerName: cur.playerName || 'Piloto Alpino',
      graphics: cur.graphics,
      audioSettings: cur.audio,
      audioEngine: audio,
      callbacks: {
        onTelemetry: (snap) => setTelemetry(snap),
        onPauseToggle: () => {
          setPaused((prev) => {
            const next = !prev;
            engine.setPaused(next);
            return next;
          });
        },
        onMuteToggle: handleToggleMute,
        onContextLostChange: (lost) => setWebglLost(lost),
        onRunComplete: (res) => {
          const s = sessionRef.current;
          const eq = getEquipmentById(s.equippedEquipmentId);
          const lbEntry =
            activeRun.mode === 'competition' && activeRun.subEvent && !res.crashed
              ? {
                  id: `run-${Date.now()}`,
                  name: s.playerName || 'Piloto Alpino',
                  event: activeRun.subEvent,
                  score: res.score,
                  timeSec: activeRun.subEvent === 'slalom-time' ? res.elapsedSec : null,
                  equipmentName: eq.name,
                  isAI: false,
                  timestamp: Date.now(),
                }
              : undefined;

          const completedMission =
            activeRun.mode === 'academy' && activeRun.missionId && res.missionComplete
              ? { id: activeRun.missionId, timeSec: res.elapsedSec }
              : undefined;

          userMutatedRef.current = true;
          const { next, newlyUnlocked: unlockedNames } = applyHonorAward(
            s,
            res.honorEarned,
            completedMission,
            lbEntry
          );
          setSession(next);
          void recordRunInDb({
            timestamp: Date.now(),
            mode: activeRun.mode,
            sector: activeRun.startSector ?? 'resort',
            equipmentId: s.equippedEquipmentId,
            apparelId: s.equippedApparelId,
            score: res.score,
            honorEarned: res.honorEarned,
            elapsedSec: res.elapsedSec,
            crashed: res.crashed,
          });
          if (unlockedNames.length > 0) {
            setNewlyUnlocked(unlockedNames);
          }
        },
      },
    });

    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [activeRun, ensureAudio, handleToggleMute]);

  const handleTogglePause = useCallback(() => {
    setPaused((prev) => {
      const next = !prev;
      engineRef.current?.setPaused(next);
      return next;
    });
  }, []);

  const handleRestartRun = useCallback(() => {
    pausedByIosGuideRef.current = false;
    setNewlyUnlocked([]);
    setPaused(false);
    setWebglLost(false);
    engineRef.current?.restartRun();
  }, []);

  const handleExitToHub = useCallback(() => {
    pausedByIosGuideRef.current = false;
    engineRef.current?.dispose();
    engineRef.current = null;
    setActiveRun(null);
    setPaused(false);
    setPortraitDismissed(false);
    setWebglLost(false);
  }, []);

  const handleTouchInput = useCallback((partial: Partial<InputState>) => {
    engineRef.current?.setTouchInput(partial);
  }, []);

  const handleTouchInteract = useCallback(() => {
    void audioEngineRef.current?.resumeIfNeeded();
  }, []);

  const handleToggleCamera = useCallback(() => {
    engineRef.current?.toggleCameraMode();
  }, []);

  const handleOpenInRunSettings = useCallback(() => {
    setPaused(true);
    engineRef.current?.setPaused(true);
    setSettingsOpen(true);
  }, []);

  const showTouchControls =
    Boolean(activeRun) && (isTouchDevice || session.graphics.previewTouchUI);

  const showFullscreenBtn =
    !platform.isElectronFile &&
    !platform.isStandalone &&
    (platform.supportsNativeFullscreen || platform.isIOS);

  const iosInstallBanner =
    platform.isIOS && !platform.isStandalone && !iosBannerDismissed
      ? {
          kind: platform.browserKind,
          onOpenGuide: () => setIosGuideOpen(true),
          onDismiss: handleDismissIosBanner,
        }
      : null;

  return (
    <div className="app-shell" data-graphics={session.graphics.preset}>
      <PortraitRotateGuard
        active={Boolean(activeRun) && !portraitDismissed}
        platform={platform}
        onOpenIosFullscreenGuide={handleOpenIosGuideFromPortrait}
        onDismissPortrait={() => setPortraitDismissed(true)}
      />

      {!activeRun && (
        <>
          <TopCommandBar
            session={session}
            inRun={false}
            spotifyOpen={spotifyOpen}
            musicStyleLabel={customSpotify ? 'Custom' : activeStyleMeta.shortLabel}
            musicPlaying={spotifyPlayer.isPlaying}
            musicBlocked={spotifyPlayer.status === 'blocked'}
            isStandalone={platform.isStandalone}
            showFullscreenBtn={showFullscreenBtn}
            isFullscreen={isFullscreen}
            onOpenTutorial={() => setTutorialOpen(true)}
            onOpenArmory={() => setArmoryOpen(true)}
            onOpenSettings={() => setSettingsOpen(true)}
            onToggleSpotify={() => setSpotifyOpen((v) => !v)}
            onToggleMute={handleToggleMute}
            onToggleFullscreen={handleRequestFullscreen}
          />
          <ModeSelectHub
            session={session}
            iosInstallBanner={iosInstallBanner}
            musicPlaying={spotifyPlayer.isPlaying}
            musicStatus={spotifyPlayer.status}
            currentTrack={spotifyPlayer.currentTrack}
            customMusicLabel={customSpotify?.label ?? null}
            onUpdatePlayerName={(name) =>
              updateAndSave((prev) => ({ ...prev, playerName: name }))
            }
            onUpdateEnvPrefs={(time: TimeOfDay, weather: WeatherType) =>
              updateAndSave((prev) => ({
                ...prev,
                preferredTime: time,
                preferredWeather: weather,
              }))
            }
            onUpdateSector={(sector: MountainSectorId) =>
              updateAndSave((prev) => ({ ...prev, preferredSector: sector }))
            }
            onSelectMusicStyle={handleSelectMusicStyle}
            onSelectPlaylist={handleSelectPlaylist}
            onToggleMusicPlay={handleToggleMusicPlay}
            onPrevTrack={spotifyPlayer.prevTrack}
            onNextTrack={spotifyPlayer.nextTrack}
            onOpenSpotifyDeck={() => setSpotifyOpen(true)}
            onStartRun={handleStartRun}
            onOpenArmory={() => setArmoryOpen(true)}
          />
        </>
      )}

      {activeRun && (
        <>
          <div ref={stageRef} className="canvas-stage" />
          <GameHUD
            telemetry={telemetry}
            runConfig={activeRun}
            graphicsPreset={session.graphics.preset}
            paused={paused}
            showFps={session.graphics.showFps}
            muted={session.audio.muted}
            touchVisible={showTouchControls}
            compactHud={compactHud}
            showFullscreenBtn={showFullscreenBtn}
            isFullscreen={isFullscreen}
            webglLost={webglLost}
            newlyUnlocked={newlyUnlocked}
            activeMusicStyle={session.preferredMusicStyle}
            activeMusicStyleLabel={customSpotify ? 'Custom' : activeStyleMeta.shortLabel}
            activePlaylistTitle={
              customSpotify
                ? customSpotify.label
                : (spotifyPlayer.currentTrack?.title ?? activePlaylist.title)
            }
            musicPlaying={spotifyPlayer.isPlaying}
            onSelectMusicStyle={handleSelectMusicStyle}
            onToggleMusicPlay={handleToggleMusicPlay}
            onPrevTrack={spotifyPlayer.prevTrack}
            onNextTrack={spotifyPlayer.nextTrack}
            onOpenSpotifyDeck={() => setSpotifyOpen((v) => !v)}
            onTogglePause={handleTogglePause}
            onToggleCamera={handleToggleCamera}
            onToggleMute={handleToggleMute}
            onToggleFullscreen={handleRequestFullscreen}
            onOpenSettings={handleOpenInRunSettings}
            onRestart={handleRestartRun}
            onExitToHub={handleExitToHub}
          />
          <MobileTouchControls
            visible={showTouchControls && !paused && !telemetry.crashed && !telemetry.runFinished}
            airborne={telemetry.airborne}
            grinding={telemetry.grinding}
            hasActiveAbility={telemetry.abilityHasActiveTrigger}
            abilityLabel={telemetry.abilityName}
            abilityActive={telemetry.abilityActive}
            abilityOverheated={telemetry.abilityOverheated}
            abilityRatio={telemetry.abilityRatio}
            onInput={handleTouchInput}
            onInteract={handleTouchInteract}
          />
        </>
      )}

      <TutorialModal open={tutorialOpen} onClose={handleCloseTutorial} />

      <ArmoryDrawer
        open={armoryOpen}
        session={session}
        onClose={() => setArmoryOpen(false)}
        onEquipEquipment={handleEquipEquipment}
        onEquipApparel={handleEquipApparel}
      />

      <SettingsModal
        open={settingsOpen}
        graphics={session.graphics}
        audio={session.audio}
        onClose={() => setSettingsOpen(false)}
        onUpdateGraphics={handleUpdateGraphics}
        onUpdateAudio={handleUpdateAudio}
        onResetSession={handleResetSession}
      />

      <SpotifyDock
        open={spotifyOpen && (!showTouchControls || paused)}
        activeStyle={session.preferredMusicStyle}
        activePlaylist={activePlaylist}
        customTarget={customSpotify}
        musicVolume={session.audio.music}
        muted={session.audio.muted}
        player={spotifyPlayer}
        onSelectStyle={handleSelectMusicStyle}
        onSelectPlaylist={handleSelectPlaylist}
        onLoadCustom={(target) => {
          setCustomSpotify(target);
          if (sessionRef.current.audio.muted) {
            updateAndSave((prev) => ({
              ...prev,
              audio: { ...prev.audio, muted: false },
            }));
          }
        }}
        onClearCustom={() => setCustomSpotify(null)}
        onChangeMusicVolume={(val) =>
          updateAndSave((prev) => ({
            ...prev,
            audio: { ...prev.audio, music: val, muted: val > 0 ? false : prev.audio.muted },
          }))
        }
        onTogglePlay={handleToggleMusicPlay}
        onClose={() => setSpotifyOpen(false)}
      />

      <IosFullscreenGuideModal
        open={iosGuideOpen}
        platform={platform}
        inRun={Boolean(activeRun)}
        compactHud={compactHud}
        onToggleCompactHud={() => setCompactHud((v) => !v)}
        onClose={handleCloseIosGuide}
      />
    </div>
  );
};

export default App;
