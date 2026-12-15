import React from 'react';
import {
  AlertTriangle,
  Award,
  Camera,
  Disc3,
  Gamepad2,
  Home,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sliders,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { GRAPHICS_PRESETS } from '../data/catalog';
import { SPOTIFY_STYLES } from '../data/spotifyCatalog';
import { GraphicsPreset, RunConfig, SpotifyStyleId, TelemetrySnapshot } from '../types/game';

interface GameHUDProps {
  telemetry: TelemetrySnapshot;
  runConfig: RunConfig;
  graphicsPreset: GraphicsPreset;
  paused: boolean;
  showFps: boolean;
  muted: boolean;
  touchVisible?: boolean;
  compactHud?: boolean;
  showFullscreenBtn?: boolean;
  isFullscreen?: boolean;
  webglLost?: boolean;
  newlyUnlocked: string[];
  activeMusicStyle: SpotifyStyleId;
  activeMusicStyleLabel: string;
  activePlaylistTitle: string;
  musicPlaying: boolean;
  onSelectMusicStyle: (style: SpotifyStyleId) => void;
  onToggleMusicPlay: () => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onOpenSpotifyDeck: () => void;
  onTogglePause: () => void;
  onToggleCamera: () => void;
  onToggleMute: () => void;
  onToggleFullscreen?: () => void;
  onOpenSettings: () => void;
  onRestart: () => void;
  onExitToHub: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = React.memo(
  ({
    telemetry,
    runConfig,
    graphicsPreset,
    paused,
    showFps,
    muted,
    touchVisible = false,
    compactHud = false,
    showFullscreenBtn = false,
    isFullscreen = false,
    webglLost = false,
    newlyUnlocked,
    activeMusicStyle,
    activeMusicStyleLabel,
    activePlaylistTitle,
    musicPlaying,
    onSelectMusicStyle,
    onToggleMusicPlay,
    onPrevTrack,
    onNextTrack,
    onOpenSpotifyDeck,
    onTogglePause,
    onToggleCamera,
    onToggleMute,
    onToggleFullscreen,
    onOpenSettings,
    onRestart,
    onExitToHub,
  }) => {
    const showEndModal = telemetry.crashed || telemetry.runFinished;

    const progressPct =
      telemetry.missionTarget > 0
        ? Math.min(
            100,
            ((runConfig.subEvent === 'freestyle-jam'
              ? telemetry.elapsedSec
              : telemetry.missionProgress) /
              telemetry.missionTarget) *
              100
          )
        : 0;

    // Single prioritized alert slot (never stacks multiple banners over the piste)
    let primaryAlert: {
      tone: 'is-danger' | 'is-warn' | 'is-ok' | 'is-ice';
      icon: React.ReactNode;
      text: string;
    } | null = null;

    if (!telemetry.crashed && !telemetry.runFinished) {
      if (telemetry.crevasseWarning) {
        primaryAlert = {
          tone: 'is-danger',
          icon: <AlertTriangle size={14} color="var(--status-danger)" aria-hidden="true" />,
          text: 'Vala Enorme à frente · Acelere (>58 km/h) ou Ollie',
        };
      } else if (telemetry.nightChaserDistanceM != null) {
        primaryAlert = {
          tone: 'is-danger',
          icon: <AlertTriangle size={14} color="var(--status-danger)" aria-hidden="true" />,
          text: `Urso a ${telemetry.nightChaserDistanceM}m · Mantenha velocidade`,
        };
      } else if (telemetry.bearWarning) {
        primaryAlert = {
          tone: 'is-warn',
          icon: <AlertTriangle size={14} color="var(--status-amber)" aria-hidden="true" />,
          text: 'Urso alpino na rota · Desvie rente (+500 honra)',
        };
      } else if (telemetry.hazardBanner) {
        primaryAlert = {
          tone: 'is-ice',
          icon: <Sparkles size={14} color="var(--accent-ice)" aria-hidden="true" />,
          text: telemetry.hazardBanner,
        };
      } else if (telemetry.grinding) {
        primaryAlert = {
          tone: 'is-ok',
          icon: <Zap size={14} color="var(--status-ok)" aria-hidden="true" />,
          text: `Grind · ${telemetry.grindLabel}`,
        };
      } else if (telemetry.lastTrickLabel) {
        primaryAlert = {
          tone: 'is-warn',
          icon: <Sparkles size={14} color="var(--status-amber)" aria-hidden="true" />,
          text: telemetry.lastTrickLabel,
        };
      } else if (telemetry.airborne) {
        const flipPart = telemetry.airFlipDeg >= 30 ? ` · Flip ${telemetry.airFlipDeg}°` : '';
        const grabPart =
          telemetry.currentGrab !== 'none' ? ` · ${telemetry.currentGrab.toUpperCase()}` : '';
        primaryAlert = {
          tone: 'is-ice',
          icon: null,
          text: `No ar · ${telemetry.airtimeSec.toFixed(1)}s · Giro ${telemetry.airSpinDeg}°${flipPart}${grabPart}`,
        };
      } else if (telemetry.courseAheadHint) {
        primaryAlert = {
          tone: 'is-ice',
          icon: null,
          text: telemetry.courseAheadHint,
        };
      }
    }

    const clampedLean = Math.max(-55, Math.min(55, telemetry.leanDeg));
    const theta = Math.PI * 0.5 - (clampedLean / 55) * (Math.PI * 0.44);
    const dotX = 19 + Math.cos(theta) * 14;
    const dotY = 19 - Math.sin(theta) * 14;
    const highG = telemetry.gForce >= 1.5;

    return (
      <div className={`hud-overlay ${compactHud ? 'hud-overlay--compact' : ''}`}>
        {telemetry.nightChaserDistanceM != null &&
          telemetry.nightChaserDistanceM < 38 &&
          !telemetry.crashed && <div className="danger-vignette-css" />}

        {/* TOP BAR */}
        <div className="hud-top-row">
          {touchVisible ? (
            /* Mobile Compact Top-Left Cluster (frees 100% of bottom edge for thumbs) */
            <div className="hud-box hud-mobile-cluster" style={{ flexDirection: 'column', gap: 4 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
                <span className={`hud-mobile-speed tabular ${telemetry.speedKmh > 105 ? 'is-fast' : ''}`}>
                  {telemetry.speedKmh}
                  <span className="hud-mobile-unit">km/h</span>
                </span>
                <span className="hud-mobile-meta tabular">
                  {telemetry.totalScore.toLocaleString('pt-BR')} pts
                </span>
                <span className="hud-mobile-meta tabular" style={{ color: 'var(--accent-ice)' }}>
                  +{telemetry.honorEarnedRun} HP
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%' }}>
                <span style={{ fontSize: '0.7rem', color: 'var(--ink-muted)', whiteSpace: 'nowrap' }}>
                  {telemetry.biomeName.split('·')[0].trim()}
                </span>
                {telemetry.missionTarget > 0 && (
                  <div className="hud-progress-track" style={{ flex: 1, marginTop: 0 }}>
                    <div className="hud-progress-fill" style={{ width: `${progressPct}%` }} />
                  </div>
                )}
              </div>
              {telemetry.abilityName && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    width: '100%',
                    fontSize: '0.68rem',
                  }}
                >
                  <span
                    style={{
                      color: telemetry.abilityOverheated
                        ? 'var(--status-danger)'
                        : telemetry.abilityActive
                          ? 'var(--accent-ice)'
                          : 'var(--ink-muted)',
                      fontWeight: 600,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {telemetry.abilityName}
                  </span>
                  <span
                    className="tabular"
                    style={{
                      marginLeft: 'auto',
                      color: telemetry.abilityOverheated
                        ? 'var(--status-danger)'
                        : telemetry.abilityKind === 'heat' && telemetry.abilityRatio > 0.7
                          ? 'var(--status-amber)'
                          : 'var(--accent-ice)',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {telemetry.abilityOverheated
                      ? 'SUPERAQUECIDO'
                      : telemetry.abilityKind === 'passive'
                        ? telemetry.abilityActive
                          ? 'ATIVA'
                          : 'PASSIVA'
                        : telemetry.abilityKind === 'glide' && telemetry.abilityActive
                          ? 'PLANANDO'
                          : `${Math.round(telemetry.abilityRatio * 100)}%`}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="hud-box hud-status-card">
              <div style={{ fontSize: '0.72rem', color: 'var(--accent-ice)', fontWeight: 500 }}>
                {telemetry.biomeName} · {telemetry.surfaceName}
              </div>
              <div style={{ fontWeight: 600, fontSize: '0.9rem', marginTop: 2, color: 'var(--ink)' }}>
                {telemetry.missionLabel}
              </div>

              {telemetry.missionTarget > 0 && (
                <div style={{ marginTop: 6 }}>
                  <div
                    className="tabular"
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '0.74rem',
                      color: 'var(--ink-muted)',
                    }}
                  >
                    <span>
                      {runConfig.subEvent === 'freestyle-jam'
                        ? `Tempo ${Math.min(90, Math.floor(telemetry.elapsedSec))} / 90s`
                        : `${telemetry.missionProgress} / ${telemetry.missionTarget}`}
                    </span>
                    <span>{telemetry.elapsedSec.toFixed(1)}s</span>
                  </div>
                  <div className="hud-progress-track">
                    <div className="hud-progress-fill" style={{ width: `${progressPct}%` }} />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Top Right Quick Actions + Competition Ranking */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
            <div className="hud-actions-group hud-interactive">
              {telemetry.gamepadConnected && (
                <span className="hud-chip" style={{ color: 'var(--status-ok)' }} title="Gamepad conectado">
                  <Gamepad2 size={13} aria-hidden="true" />
                  <span className="hud-action-label">Pad</span>
                </span>
              )}
              {showFps && (
                <span
                  className="hud-chip tabular"
                  style={{ color: telemetry.fps >= 45 ? 'var(--status-ok)' : 'var(--status-amber)' }}
                >
                  {telemetry.fps} FPS
                </span>
              )}
              {!touchVisible && (
                <button
                  type="button"
                  className="hud-action-btn"
                  onClick={onOpenSpotifyDeck}
                  title={`Spotify Sound Deck · ${activeMusicStyleLabel}`}
                  aria-label={`Abrir Spotify Sound Deck (${activeMusicStyleLabel})`}
                >
                  <Music size={14} aria-hidden="true" />
                  <span
                    className={`music-live-dot ${muted ? 'is-paused' : musicPlaying ? 'is-playing' : 'is-paused'}`}
                    aria-hidden="true"
                  />
                  <span className="hud-action-label">{activeMusicStyleLabel}</span>
                </button>
              )}
              <button
                type="button"
                className="hud-action-btn"
                onClick={onToggleCamera}
                title="Alternar câmera (C)"
                aria-label="Alternar câmera"
              >
                <Camera size={14} aria-hidden="true" />
                <span className="hud-action-label tabular">
                  {telemetry.cameraMode === 'pov' ? 'POV' : 'Chase'}
                </span>
              </button>
              <button
                type="button"
                className="hud-action-btn"
                onClick={onToggleMute}
                title="Silenciar áudio (M)"
                aria-label={muted ? 'Ativar áudio' : 'Silenciar áudio'}
              >
                {muted ? (
                  <VolumeX size={14} color="var(--status-danger)" aria-hidden="true" />
                ) : (
                  <Volume2 size={14} aria-hidden="true" />
                )}
              </button>
              {showFullscreenBtn && onToggleFullscreen && (
                <button
                  type="button"
                  className="hud-action-btn"
                  onClick={onToggleFullscreen}
                  title={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
                  aria-label={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
                >
                  {isFullscreen ? (
                    <Minimize2 size={14} color="var(--accent-ice)" aria-hidden="true" />
                  ) : (
                    <Maximize2 size={14} aria-hidden="true" />
                  )}
                </button>
              )}
              <button
                type="button"
                className="hud-action-btn"
                onClick={onOpenSettings}
                title="Gráficos e Áudio"
                aria-label="Configurações de Gráficos e Áudio"
              >
                <Sliders size={14} aria-hidden="true" />
                <span className="hud-action-label">{GRAPHICS_PRESETS[graphicsPreset].label}</span>
              </button>
              <button
                type="button"
                className="hud-action-btn"
                onClick={onTogglePause}
                title="Pausar (P ou Esc)"
                aria-label={paused ? 'Retomar descida' : 'Pausar descida'}
              >
                {paused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
              </button>
            </div>

            {runConfig.mode === 'competition' && telemetry.liveRankings.length > 0 && (
              <div className="hud-box hud-ranking-box">
                <div
                  className="tabular"
                  style={{
                    fontSize: '0.68rem',
                    color: 'var(--status-amber)',
                    fontWeight: 600,
                    marginBottom: 4,
                    display: 'flex',
                    justifyContent: 'space-between',
                  }}
                >
                  <span>Ranking ao vivo</span>
                  {telemetry.peerCount > 0 && <span>{telemetry.peerCount} P2P</span>}
                </div>
                {telemetry.liveRankings.slice(0, 4).map((r, i) => (
                  <div
                    key={r.name + i}
                    className="tabular"
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 8,
                      fontSize: '0.74rem',
                      color: r.isSelf ? 'var(--accent-ice)' : 'var(--ink-muted)',
                      fontWeight: r.isSelf ? 600 : 400,
                    }}
                  >
                    <span>
                      #{i + 1} {r.name.slice(0, 12)}
                    </span>
                    <span>{r.score.toLocaleString('pt-BR')}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* CENTER SINGLE-LANE ALERTS (Below top bar, zero clutter) */}
        {(primaryAlert || (telemetry.comboMultiplier > 1 && !telemetry.crashed)) && (
          <div className="hud-alert-lane">
            {primaryAlert && (
              <div className={`hud-alert-pill ${primaryAlert.tone}`}>
                {primaryAlert.icon}
                <span>{primaryAlert.text}</span>
              </div>
            )}

            {telemetry.comboMultiplier > 1 && !telemetry.crashed && (
              <div className="hud-box hud-combo-strip">
                <div
                  className="tabular"
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 12,
                    fontSize: '0.74rem',
                    fontWeight: 600,
                  }}
                >
                  <span style={{ color: telemetry.comboMultiplier >= 4 ? 'var(--status-amber)' : 'var(--accent-ice)' }}>
                    Combo {telemetry.comboMultiplier}x
                  </span>
                  <span style={{ color: 'var(--ink)' }}>
                    +{telemetry.comboPoints.toLocaleString('pt-BR')}
                  </span>
                </div>
                <div className="hud-progress-track" style={{ marginTop: 0 }}>
                  <div
                    className="hud-progress-fill"
                    style={{
                      width: `${Math.round(telemetry.comboTimerRatio * 100)}%`,
                      backgroundColor:
                        telemetry.comboMultiplier >= 4 ? 'var(--status-amber)' : 'var(--accent-ice)',
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* DESKTOP BOTTOM TELEMETRY (Hidden on touch devices so thumbs stay clear) */}
        {!touchVisible && (
          <div className="hud-bottom-row">
            <div className="hud-box hud-telemetry-strip">
              <div>
                <div className="hud-telemetry-label">Velocidade</div>
                <div
                  className="hud-speed-val tabular"
                  style={{ color: telemetry.speedKmh > 105 ? 'var(--accent-ice)' : 'var(--ink)' }}
                >
                  {telemetry.speedKmh}
                  <span style={{ fontSize: '0.74rem', fontWeight: 500, color: 'var(--ink-muted)', marginLeft: 4 }}>
                    km/h
                  </span>
                </div>
              </div>

              <div className="hud-divider" />

              <div>
                <div className="hud-telemetry-label">Altitude</div>
                <div className="hud-telemetry-val tabular">{telemetry.altitudeM} m</div>
              </div>

              <div className="hud-divider" />

              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <svg width="38" height="22" viewBox="0 0 38 22" aria-hidden="true">
                  <path
                    d="M 5 19 A 14 14 0 0 1 33 19"
                    fill="none"
                    stroke="rgba(234, 234, 230, 0.2)"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                  <circle cx={dotX} cy={dotY} r="3.2" fill={highG ? 'var(--status-amber)' : 'var(--accent-ice)'} />
                </svg>
                <div>
                  <div className="hud-telemetry-label">Borda · Força G</div>
                  <div
                    className="hud-telemetry-val tabular"
                    style={{ color: highG ? 'var(--status-amber)' : 'var(--ink)' }}
                  >
                    {Math.abs(telemetry.leanDeg)}° · {telemetry.gForce.toFixed(1)}G
                  </div>
                </div>
              </div>

              <div className="hud-divider" />

              <div>
                <div className="hud-telemetry-label">Distância · Honra</div>
                <div className="hud-telemetry-val tabular" style={{ color: 'var(--accent-ice)' }}>
                  {telemetry.distanceM}m · +{telemetry.honorEarnedRun} HP
                </div>
              </div>

              {telemetry.abilityName && (
                <>
                  <div className="hud-divider" />
                  <div style={{ minWidth: 132 }}>
                    <div
                      className="hud-telemetry-label"
                      style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}
                    >
                      <span>
                        {telemetry.abilityName}
                        {telemetry.abilityHasActiveTrigger && (
                          <span style={{ marginLeft: 4, color: 'var(--accent-ice)', fontWeight: 600 }}>
                            [G]
                          </span>
                        )}
                      </span>
                      <span
                        className="tabular"
                        style={{
                          color: telemetry.abilityOverheated
                            ? 'var(--status-danger)'
                            : telemetry.abilityKind === 'heat' && telemetry.abilityRatio > 0.7
                              ? 'var(--status-amber)'
                              : 'var(--ink)',
                          fontWeight: 600,
                        }}
                      >
                        {telemetry.abilityOverheated
                          ? 'SUPERAQUECIDO'
                          : telemetry.abilityKind === 'passive'
                            ? telemetry.abilityActive
                              ? 'ATIVA'
                              : 'PASSIVA'
                            : telemetry.abilityKind === 'glide' && telemetry.abilityActive
                              ? 'PLANANDO'
                              : `${Math.round(telemetry.abilityRatio * 100)}%`}
                      </span>
                    </div>
                    <div className="hud-progress-track" style={{ marginTop: 5 }}>
                      <div
                        className="hud-progress-fill"
                        style={{
                          width: `${Math.round(telemetry.abilityRatio * 100)}%`,
                          backgroundColor: telemetry.abilityOverheated
                            ? 'var(--status-danger)'
                            : telemetry.abilityKind === 'heat' && telemetry.abilityRatio > 0.7
                              ? 'var(--status-amber)'
                              : telemetry.abilityActive
                                ? 'var(--status-ok)'
                                : 'var(--accent-ice)',
                        }}
                      />
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="hud-box" style={{ padding: '10px 16px', textAlign: 'right' }}>
              <div className="hud-telemetry-label" style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                {telemetry.comboMultiplier > 1 && (
                  <span style={{ color: 'var(--status-amber)', fontWeight: 600 }}>
                    {telemetry.comboMultiplier}x
                  </span>
                )}
                <span>Pontuação</span>
              </div>
              <div className="tabular" style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--ink)' }}>
                {telemetry.totalScore.toLocaleString('pt-BR')}
              </div>
            </div>
          </div>
        )}

        {/* PAUSE MODAL */}
        {paused && !showEndModal && (
          <div className="modal-backdrop hud-interactive">
            <div className="modal-sheet" style={{ width: 'min(380px, 92vw)' }}>
              <div className="modal-header">
                <div>
                  <h2 className="display-title" style={{ fontSize: '1.3rem' }}>
                    Descida pausada
                  </h2>
                  <div className="tabular" style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: 2 }}>
                    {telemetry.biomeName} · {telemetry.distanceM} m
                  </div>
                </div>
              </div>
              <div className="modal-body" style={{ gap: 10 }}>
                <div className="pause-music-strip">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                      <Disc3
                        size={14}
                        color="var(--accent-ice)"
                        className={musicPlaying && !muted ? 'spotify-disc-spin' : ''}
                        aria-hidden="true"
                      />
                      <span
                        style={{
                          fontSize: '0.78rem',
                          fontWeight: 600,
                          color: 'var(--ink)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {activePlaylistTitle}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                      <button
                        type="button"
                        className="alpen-btn alpen-btn-icon"
                        style={{ minWidth: 28, minHeight: 30, padding: 0 }}
                        onClick={onPrevTrack}
                        title="Faixa anterior"
                        aria-label="Faixa anterior"
                      >
                        <SkipBack size={12} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="alpen-btn alpen-btn-icon"
                        style={{ minWidth: 30, minHeight: 30, padding: 0 }}
                        data-music-ignore-unlock="true"
                        onClick={onToggleMusicPlay}
                        title={musicPlaying && !muted ? 'Pausar música' : 'Tocar música'}
                        aria-label={musicPlaying && !muted ? 'Pausar música' : 'Tocar música'}
                      >
                        {musicPlaying && !muted ? (
                          <Pause size={12} aria-hidden="true" />
                        ) : (
                          <Play size={12} aria-hidden="true" />
                        )}
                      </button>
                      <button
                        type="button"
                        className="alpen-btn alpen-btn-icon"
                        style={{ minWidth: 28, minHeight: 30, padding: 0 }}
                        onClick={onNextTrack}
                        title="Próxima faixa"
                        aria-label="Próxima faixa"
                      >
                        <SkipForward size={12} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="alpen-btn"
                        style={{ minHeight: 30, padding: '3px 8px', fontSize: '0.72rem' }}
                        onClick={onOpenSpotifyDeck}
                      >
                        Deck
                      </button>
                    </div>
                  </div>

                  <div className="soundtrack-style-grid" role="group" aria-label="Estilo de música">
                    {SPOTIFY_STYLES.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        className={`soundtrack-style-chip ${activeMusicStyle === st.id ? 'is-active' : ''}`}
                        onClick={() => onSelectMusicStyle(st.id)}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  className="alpen-btn alpen-btn-primary"
                  style={{ minHeight: 44 }}
                  onClick={onTogglePause}
                >
                  <Play size={15} aria-hidden="true" /> Retomar descida
                </button>
                <button
                  type="button"
                  className="alpen-btn"
                  style={{ minHeight: 42 }}
                  onClick={onOpenSettings}
                >
                  <Sliders size={15} aria-hidden="true" /> Gráficos e áudio
                </button>
                <button
                  type="button"
                  className="alpen-btn"
                  style={{ minHeight: 42 }}
                  onClick={onRestart}
                >
                  <RotateCcw size={15} aria-hidden="true" /> Reiniciar pista
                </button>
                <button
                  type="button"
                  className="alpen-btn alpen-btn-danger"
                  style={{ minHeight: 42 }}
                  onClick={onExitToHub}
                >
                  <Home size={15} aria-hidden="true" /> Voltar ao hub
                </button>
              </div>
            </div>
          </div>
        )}

        {/* RUN COMPLETE / CRASH MODAL */}
        {showEndModal && (
          <div className="modal-backdrop hud-interactive">
            <div className="modal-sheet" style={{ width: 'min(440px, 94vw)' }}>
              <div className="modal-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  {telemetry.crashed ? (
                    <AlertTriangle size={24} color="var(--status-danger)" aria-hidden="true" />
                  ) : (
                    <Trophy size={24} color="var(--accent-ice)" aria-hidden="true" />
                  )}
                  <div>
                    <h2 className="display-title" style={{ fontSize: '1.3rem' }}>
                      {telemetry.crashed ? 'Queda na montanha' : 'Descida finalizada'}
                    </h2>
                    <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: 2 }}>
                      {telemetry.crashed ? telemetry.crashReason : telemetry.finishSummary}
                    </div>
                  </div>
                </div>
              </div>

              <div className="modal-body">
                <div className="arch-frame">
                  <div className="arch-grid-2">
                    <div className="arch-cell" style={{ padding: 12 }}>
                      <div className="hud-telemetry-label">Pontuação</div>
                      <div className="tabular" style={{ fontSize: '1.2rem', fontWeight: 700, marginTop: 2 }}>
                        {telemetry.totalScore.toLocaleString('pt-BR')}
                      </div>
                    </div>
                    <div className="arch-cell" style={{ padding: 12 }}>
                      <div className="hud-telemetry-label">Honra ganha</div>
                      <div className="tabular" style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--accent-ice)', marginTop: 2 }}>
                        +{telemetry.honorEarnedRun} HP
                      </div>
                    </div>
                    <div className="arch-cell" style={{ padding: 12 }}>
                      <div className="hud-telemetry-label">Tempo</div>
                      <div className="tabular" style={{ fontSize: '1rem', fontWeight: 600, marginTop: 2 }}>
                        {telemetry.elapsedSec.toFixed(1)}s
                      </div>
                    </div>
                    <div className="arch-cell" style={{ padding: 12 }}>
                      <div className="hud-telemetry-label">Distância</div>
                      <div className="tabular" style={{ fontSize: '1rem', fontWeight: 600, marginTop: 2 }}>
                        {telemetry.distanceM} m
                      </div>
                    </div>
                  </div>
                </div>

                {newlyUnlocked.length > 0 && (
                  <div className="alpen-surface" style={{ padding: 12, borderColor: 'var(--accent-ice-border)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', fontWeight: 600, color: 'var(--accent-ice)' }}>
                      <Award size={15} aria-hidden="true" />
                      <span>Novos itens desbloqueados</span>
                    </div>
                    <div style={{ fontSize: '0.84rem', marginTop: 4, color: 'var(--ink)' }}>
                      {newlyUnlocked.join(' · ')}
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="alpen-btn alpen-btn-primary"
                    style={{ flex: '1 1 160px', minHeight: 44 }}
                    onClick={onRestart}
                  >
                    <RotateCcw size={15} aria-hidden="true" /> Descer novamente
                  </button>
                  <button
                    type="button"
                    className="alpen-btn"
                    style={{ flex: '1 1 140px', minHeight: 44 }}
                    onClick={onExitToHub}
                  >
                    <Home size={15} aria-hidden="true" /> Hub de modos
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* WEBGL CONTEXT LOST RECOVERY (iOS / Safari GPU suspension) */}
        {webglLost && !showEndModal && (
          <div className="modal-backdrop hud-interactive">
            <div className="modal-sheet" style={{ width: 'min(390px, 92vw)' }}>
              <div className="modal-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <AlertTriangle size={20} color="var(--status-amber)" aria-hidden="true" />
                  <h2 className="display-title" style={{ fontSize: '1.2rem' }}>
                    Restaurando gráficos 3D...
                  </h2>
                </div>
              </div>
              <div className="modal-body" style={{ gap: 12 }}>
                <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--ink-muted)', lineHeight: 1.5 }}>
                  O sistema suspendeu temporariamente a GPU WebGL em segundo plano. Aguarde a retomada automática ou reinicie a pista.
                </p>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="alpen-btn alpen-btn-primary"
                    style={{ flex: '1 1 150px', minHeight: 44 }}
                    onClick={onRestart}
                  >
                    <RotateCcw size={15} aria-hidden="true" /> Reiniciar pista
                  </button>
                  <button
                    type="button"
                    className="alpen-btn"
                    style={{ flex: '1 1 130px', minHeight: 44 }}
                    onClick={onExitToHub}
                  >
                    <Home size={15} aria-hidden="true" /> Voltar ao hub
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }
);
