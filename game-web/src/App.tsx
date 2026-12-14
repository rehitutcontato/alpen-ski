import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArmoryDrawer } from './components/ArmoryDrawer';
import { GameHUD } from './components/GameHUD';
import { MobileTouchControls, PortraitRotateGuard } from './components/MobileTouchControls';
import { ModeSelectHub } from './components/ModeSelectHub';
import { SettingsModal } from './components/SettingsModal';
import { SpotifyDock } from './components/SpotifyDock';
import { TopCommandBar } from './components/TopCommandBar';
import { TutorialModal } from './components/TutorialModal';
import { getApparelById, getEquipmentById } from './data/catalog';
import { AlpenEngine } from './engine/AlpenEngine';
import { AudioEngine } from './engine/AudioEngine';
import {
  applyHonorAward,
  clearSession,
  loadSession,
  saveSession,
} from './state/sessionStore';
import {
  AudioSettings,
  GraphicsSettings,
  InputState,
  MountainSectorId,
  RunConfig,
  SessionState,
  TelemetrySnapshot,
  TimeOfDay,
  WeatherType,
} from './types/game';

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
};

export const App: React.FC = () => {
  const [session, setSession] = useState<SessionState>(() => loadSession());
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [armoryOpen, setArmoryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [spotifyOpen, setSpotifyOpen] = useState(false);

  const [activeRun, setActiveRun] = useState<RunConfig | null>(null);
  const [paused, setPaused] = useState(false);
  const [portraitDismissed, setPortraitDismissed] = useState(false);
  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>(INITIAL_TELEMETRY);
  const [newlyUnlocked, setNewlyUnlocked] = useState<string[]>([]);
  const [isTouchDevice, setIsTouchDevice] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
  });

  const stageRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<AlpenEngine | null>(null);
  const audioEngineRef = useRef<AudioEngine | null>(null);
  const sessionRef = useRef(session);
  sessionRef.current = session;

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
    return () => {
      audioEngineRef.current?.dispose();
    };
  }, []);

  const updateAndSave = useCallback((updater: (prev: SessionState) => SessionState) => {
    setSession((prev) => {
      const next = updater(prev);
      saveSession(next);
      return next;
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (settingsOpen) {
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
  }, [settingsOpen, armoryOpen, tutorialOpen, spotifyOpen, updateAndSave]);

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
    engineRef.current?.dispose();
    engineRef.current = null;
    setActiveRun(null);
    setPaused(false);
    setPortraitDismissed(false);
    const fresh = clearSession();
    setSession(fresh);
    setSettingsOpen(false);
    setArmoryOpen(false);
  };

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
    setNewlyUnlocked([]);
    setPaused(false);
    setPortraitDismissed(false);
    setTelemetry(INITIAL_TELEMETRY);
    setActiveRun(cfg);
  };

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

          const { next, newlyUnlocked: unlockedNames } = applyHonorAward(
            s,
            res.honorEarned,
            completedMission,
            lbEntry
          );
          setSession(next);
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
    setNewlyUnlocked([]);
    setPaused(false);
    engineRef.current?.restartRun();
  }, []);

  const handleExitToHub = useCallback(() => {
    engineRef.current?.dispose();
    engineRef.current = null;
    setActiveRun(null);
    setPaused(false);
    setPortraitDismissed(false);
  }, []);

  const handleTouchInput = useCallback((partial: Partial<InputState>) => {
    engineRef.current?.setTouchInput(partial);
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

  return (
    <div className="app-shell" data-graphics={session.graphics.preset}>
      <PortraitRotateGuard
        active={Boolean(activeRun) && !portraitDismissed}
        onDismissPortrait={() => setPortraitDismissed(true)}
      />

      {!activeRun && (
        <>
          <TopCommandBar
            session={session}
            inRun={false}
            spotifyOpen={spotifyOpen}
            onOpenTutorial={() => setTutorialOpen(true)}
            onOpenArmory={() => setArmoryOpen(true)}
            onOpenSettings={() => setSettingsOpen(true)}
            onToggleSpotify={() => setSpotifyOpen((v) => !v)}
            onToggleMute={handleToggleMute}
          />
          <ModeSelectHub
            session={session}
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
            newlyUnlocked={newlyUnlocked}
            onTogglePause={handleTogglePause}
            onToggleCamera={handleToggleCamera}
            onToggleMute={handleToggleMute}
            onOpenSettings={handleOpenInRunSettings}
            onRestart={handleRestartRun}
            onExitToHub={handleExitToHub}
          />
          <MobileTouchControls
            visible={showTouchControls && !paused && !telemetry.crashed && !telemetry.runFinished}
            airborne={telemetry.airborne}
            grinding={telemetry.grinding}
            onInput={handleTouchInput}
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
        open={spotifyOpen && !showTouchControls}
        onClose={() => setSpotifyOpen(false)}
      />
    </div>
  );
};

export default App;
