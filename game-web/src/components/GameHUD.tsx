import React from 'react';
import {
  AlertTriangle,
  Award,
  Camera,
  Gamepad2,
  Home,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { GRAPHICS_PRESETS } from '../data/catalog';
import { GraphicsPreset, RunConfig, TelemetrySnapshot } from '../types/game';

interface GameHUDProps {
  telemetry: TelemetrySnapshot;
  runConfig: RunConfig;
  graphicsPreset: GraphicsPreset;
  paused: boolean;
  showFps: boolean;
  muted: boolean;
  touchVisible?: boolean;
  newlyUnlocked: string[];
  onTogglePause: () => void;
  onToggleCamera: () => void;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onRestart: () => void;
  onExitToHub: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = React.memo(({
  telemetry,
  runConfig,
  graphicsPreset,
  paused,
  showFps,
  muted,
  touchVisible = false,
  newlyUnlocked,
  onTogglePause,
  onToggleCamera,
  onToggleMute,
  onOpenSettings,
  onRestart,
  onExitToHub,
}) => {
  const showEndModal = telemetry.crashed || telemetry.runFinished;

  return (
    <div className="hud-overlay">
      {telemetry.nightChaserDistanceM != null && telemetry.nightChaserDistanceM < 38 && !telemetry.crashed && (
        <div className="danger-vignette-css" />
      )}
      {/* TOP BAR: Mission / Mode Status + Quick Action Pills */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
        <div className="alpen-panel hud-interactive" style={{ padding: '10px 14px', minWidth: 220, maxWidth: 380 }}>
          <div className="mono" style={{ fontSize: '0.66rem', color: '#7dd3fc', letterSpacing: '0.06em' }}>
            {telemetry.biomeName.toUpperCase()} · {telemetry.surfaceName.toUpperCase()}
          </div>
          <div style={{ fontWeight: 700, fontSize: '0.92rem', marginTop: 2 }}>
            {telemetry.missionLabel}
          </div>

          {telemetry.missionTarget > 0 && (
            <div style={{ marginTop: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem' }} className="mono">
                <span>
                  {runConfig.subEvent === 'freestyle-jam'
                    ? `TEMPO: ${Math.min(90, Math.floor(telemetry.elapsedSec))} / 90s`
                    : `PROGRESSO: ${telemetry.missionProgress} / ${telemetry.missionTarget}`}
                </span>
                <span>{telemetry.elapsedSec.toFixed(1)}s</span>
              </div>
              <div style={{ height: 4, borderRadius: 99, background: 'rgba(255,255,255,0.1)', marginTop: 4, overflow: 'hidden' }}>
                <div
                  style={{
                    height: '100%',
                    width: `${Math.min(
                      100,
                      ((runConfig.subEvent === 'freestyle-jam'
                        ? telemetry.elapsedSec
                        : telemetry.missionProgress) /
                        telemetry.missionTarget) *
                        100
                    )}%`,
                    background: '#38bdf8',
                    transition: 'width 0.15s ease',
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Center Alerts (Crevasse / Bear / Trick / Hazard Bonus) */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, flex: 1 }}>
          {telemetry.crevasseWarning && !telemetry.crashed && (
            <div
              className="alpen-badge"
              style={{
                background: 'rgba(220, 38, 38, 0.85)',
                borderColor: '#fca5a5',
                color: '#fff',
                padding: '6px 14px',
                fontSize: '0.78rem',
              }}
            >
              <AlertTriangle size={15} />
              <span>VALA ENORME À FRENTE! ACELERE (&gt;58 KM/H) OU SALTE [ESPAÇO]</span>
            </div>
          )}

          {telemetry.nightChaserDistanceM != null && !telemetry.crashed && (
            <div
              className="alpen-badge"
              style={{
                background: 'rgba(185, 28, 28, 0.92)',
                borderColor: '#fecaca',
                color: '#fff',
                padding: '6px 14px',
                fontSize: '0.78rem',
                fontWeight: 700,
              }}
            >
              <AlertTriangle size={15} />
              <span>URSO NA SUA COLA ({telemetry.nightChaserDistanceM}m)! ACELERE [W/SHIFT]</span>
            </div>
          )}

          {telemetry.bearWarning && telemetry.nightChaserDistanceM == null && !telemetry.crashed && (
            <div
              className="alpen-badge"
              style={{
                background: 'rgba(217, 119, 6, 0.85)',
                borderColor: '#fde68a',
                color: '#fff',
                padding: '6px 14px',
                fontSize: '0.78rem',
              }}
            >
              <AlertTriangle size={15} />
              <span>URSO ALPINO NA ROTA! DESVIE RENTE PARA +500 HONRA</span>
            </div>
          )}

          {telemetry.courseAheadHint && !telemetry.crashed && !telemetry.crevasseWarning && !telemetry.bearWarning && (
            <div
              className="alpen-badge"
              style={{
                background: 'rgba(15, 23, 42, 0.85)',
                borderColor: '#38bdf8',
                color: '#e0f2fe',
                padding: '5px 13px',
                fontSize: '0.72rem',
              }}
            >
              <span>{telemetry.courseAheadHint}</span>
            </div>
          )}

          {telemetry.hazardBanner && (
            <div
              className="alpen-badge"
              style={{
                background: 'rgba(14, 165, 233, 0.9)',
                borderColor: '#bae6fd',
                color: '#030712',
                fontWeight: 700,
                padding: '7px 16px',
                fontSize: '0.82rem',
              }}
            >
              <Sparkles size={15} />
              <span>{telemetry.hazardBanner}</span>
            </div>
          )}

          {telemetry.grinding && !telemetry.crashed && (
            <div
              className="alpen-badge"
              style={{
                background: 'rgba(16, 185, 129, 0.9)',
                borderColor: '#a7f3d0',
                color: '#022c22',
                fontWeight: 800,
                padding: '6px 14px',
              }}
            >
              <Zap size={14} />
              <span>GRIND · {telemetry.grindLabel}</span>
            </div>
          )}

          {telemetry.airborne && (
            <div
              className="alpen-badge"
              style={{
                background: 'rgba(15, 23, 42, 0.82)',
                borderColor: '#38bdf8',
                color: '#7dd3fc',
                padding: '5px 12px',
              }}
            >
              <span>
                NO AR · {telemetry.airtimeSec.toFixed(1)}s · GIRO {telemetry.airSpinDeg}°
                {telemetry.airFlipDeg >= 30 ? ` · FLIP ${telemetry.airFlipDeg}°` : ''}
                {telemetry.currentGrab !== 'none' ? ` · ${telemetry.currentGrab.toUpperCase()}` : ''}
              </span>
            </div>
          )}

          {telemetry.comboMultiplier > 1 && !telemetry.crashed && (
            <div
              className="alpen-badge"
              style={{
                background: 'rgba(15, 23, 42, 0.86)',
                borderColor: telemetry.comboMultiplier >= 4 ? '#f59e0b' : '#38bdf8',
                color: '#f8fafc',
                padding: '5px 12px',
                flexDirection: 'column',
                alignItems: 'stretch',
                gap: 4,
                minWidth: 168,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', fontWeight: 700 }}>
                <span style={{ color: telemetry.comboMultiplier >= 4 ? '#fbbf24' : '#7dd3fc' }}>
                  COMBO {telemetry.comboMultiplier}x
                </span>
                <span>+{telemetry.comboPoints.toLocaleString('pt-BR')}</span>
              </div>
              <div style={{ height: 3, borderRadius: 99, background: 'rgba(255,255,255,0.14)', overflow: 'hidden' }}>
                <div
                  style={{
                    height: '100%',
                    width: `${Math.round(telemetry.comboTimerRatio * 100)}%`,
                    background: telemetry.comboMultiplier >= 4 ? '#f59e0b' : '#38bdf8',
                  }}
                />
              </div>
            </div>
          )}

          {telemetry.lastTrickLabel && (
            <div
              className="alpen-badge"
              style={{
                background: 'rgba(245, 158, 11, 0.92)',
                borderColor: '#fef3c7',
                color: '#030712',
                fontWeight: 700,
                padding: '6px 14px',
              }}
            >
              <Sparkles size={14} />
              <span>{telemetry.lastTrickLabel}</span>
            </div>
          )}
        </div>

        {/* Right Controls + Live Competition Rankings */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
          <div className="hud-interactive" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            {telemetry.gamepadConnected && (
              <span className="alpen-badge" title="Gamepad Analógico Conectado" style={{ color: '#34d399', borderColor: 'rgba(52, 211, 153, 0.45)' }}>
                <Gamepad2 size={13} />
                <span>PAD</span>
              </span>
            )}
            {showFps && (
              <span className="alpen-badge" style={{ color: telemetry.fps >= 45 ? '#34d399' : '#fbbf24' }}>
                {telemetry.fps} FPS
              </span>
            )}
            <button className="alpen-btn" style={{ padding: '7px 10px' }} onClick={onToggleCamera} title="Alternar Câmera (C)">
              <Camera size={14} />
              <span className="mono" style={{ fontSize: '0.72rem' }}>
                {telemetry.cameraMode === 'pov' ? 'POV' : 'CHASE'}
              </span>
            </button>
            <button className="alpen-btn" style={{ padding: '7px 10px' }} onClick={onToggleMute} title="Mudo (M)">
              {muted ? <VolumeX size={14} color="#ef4444" /> : <Volume2 size={14} />}
            </button>
            <button
              className="alpen-btn"
              style={{ padding: '7px 10px' }}
              onClick={onOpenSettings}
              title="Gráficos & Áudio"
            >
              <Sliders size={14} />
              <span className="mono" style={{ fontSize: '0.68rem' }}>
                {GRAPHICS_PRESETS[graphicsPreset].label.toUpperCase()}
              </span>
            </button>
            <button className="alpen-btn" style={{ padding: '7px 10px' }} onClick={onTogglePause} title="Pausa (P/Esc)">
              {paused ? <Play size={14} /> : <Pause size={14} />}
            </button>
          </div>

          {runConfig.mode === 'competition' && telemetry.liveRankings.length > 0 && (
            <div className="alpen-panel" style={{ padding: '8px 11px', minWidth: 205 }}>
              <div className="mono" style={{ fontSize: '0.64rem', color: '#fbbf24', marginBottom: 4, display: 'flex', justifyContent: 'space-between' }}>
                <span>RANKING AO VIVO</span>
                {telemetry.peerCount > 0 && <span>{telemetry.peerCount} P2P</span>}
              </div>
              {telemetry.liveRankings.slice(0, 4).map((r, i) => (
                <div
                  key={r.name + i}
                  className="mono"
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 8,
                    fontSize: '0.7rem',
                    color: r.isSelf ? '#38bdf8' : '#cbd5e1',
                    fontWeight: r.isSelf ? 700 : 400,
                  }}
                >
                  <span>
                    #{i + 1} {r.name.slice(0, 12)}
                  </span>
                  <span>{r.score}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* BOTTOM BAR: Brushed Aluminum Telemetry Strip */}
      {touchVisible ? (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-end' }}>
          <div
            className="alpen-panel"
            style={{
              padding: '6px 14px',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              borderRadius: 999,
            }}
          >
            <span className="mono" style={{ fontSize: '0.92rem', fontWeight: 700, color: telemetry.speedKmh > 105 ? '#38bdf8' : '#f8fafc' }}>
              {telemetry.speedKmh} <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>KM/H</span>
            </span>
            <span style={{ opacity: 0.25 }}>|</span>
            <span className="mono" style={{ fontSize: '0.78rem', color: '#cbd5e1' }}>
              {telemetry.altitudeM}m
            </span>
            <span style={{ opacity: 0.25 }}>|</span>
            <span className="mono" style={{ fontSize: '0.78rem', color: '#7dd3fc' }}>
              +{telemetry.honorEarnedRun} HP
            </span>
            {telemetry.comboMultiplier > 1 && (
              <>
                <span style={{ opacity: 0.25 }}>|</span>
                <span className="mono" style={{ fontSize: '0.78rem', fontWeight: 800, color: '#fbbf24' }}>
                  {telemetry.comboMultiplier}x
                </span>
              </>
            )}
            <span style={{ opacity: 0.25 }}>|</span>
            <span className="mono" style={{ fontSize: '0.82rem', fontWeight: 700 }}>
              {telemetry.totalScore.toLocaleString('pt-BR')} PTS
            </span>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12 }}>
          <div
            className="alpen-panel"
            style={{
              padding: '10px 16px',
              display: 'flex',
              alignItems: 'center',
              gap: 18,
            }}
          >
            <div>
              <div className="mono" style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>VELOCIDADE</div>
              <div className="mono" style={{ fontSize: '1.65rem', fontWeight: 700, lineHeight: 1.05, color: telemetry.speedKmh > 105 ? '#38bdf8' : '#f8fafc' }}>
                {telemetry.speedKmh} <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>KM/H</span>
              </div>
            </div>

            <div style={{ width: 1, height: 32, background: 'var(--border-hairline)' }} />

            <div>
              <div className="mono" style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>ALTITUDE</div>
              <div className="mono" style={{ fontSize: '1.05rem', fontWeight: 600 }}>
                {telemetry.altitudeM}m
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {(() => {
                const clampedLean = Math.max(-55, Math.min(55, telemetry.leanDeg));
                const theta = (Math.PI * 0.5) - (clampedLean / 55) * (Math.PI * 0.44);
                const dotX = 19 + Math.cos(theta) * 14;
                const dotY = 19 - Math.sin(theta) * 14;
                const highG = telemetry.gForce >= 1.5;
                return (
                  <svg width="38" height="22" viewBox="0 0 38 22" aria-hidden="true">
                    <path
                      d="M 5 19 A 14 14 0 0 1 33 19"
                      fill="none"
                      stroke="rgba(148, 163, 184, 0.32)"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    <circle
                      cx={dotX}
                      cy={dotY}
                      r="3.4"
                      fill={highG ? '#f59e0b' : '#38bdf8'}
                    />
                  </svg>
                );
              })()}
              <div>
                <div className="mono" style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>INCL. / G</div>
                <div className="mono" style={{ fontSize: '1.05rem', fontWeight: 600, color: telemetry.gForce >= 1.5 ? '#fbbf24' : '#f8fafc' }}>
                  {Math.abs(telemetry.leanDeg)}° · {telemetry.gForce.toFixed(1)}G
                </div>
              </div>
            </div>

            <div>
              <div className="mono" style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>DIST. / HONRA</div>
              <div className="mono" style={{ fontSize: '1.05rem', fontWeight: 600, color: '#7dd3fc' }}>
                {telemetry.distanceM}m · +{telemetry.honorEarnedRun} HP
              </div>
            </div>
          </div>

          <div className="alpen-panel" style={{ padding: '8px 14px', textAlign: 'right' }}>
            <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 6 }}>
              {telemetry.comboMultiplier > 1 && (
                <span
                  className="mono"
                  style={{
                    fontSize: '0.64rem',
                    fontWeight: 800,
                    padding: '1px 6px',
                    borderRadius: 99,
                    background: 'rgba(245, 158, 11, 0.22)',
                    color: '#fbbf24',
                    border: '1px solid rgba(245, 158, 11, 0.5)',
                  }}
                >
                  COMBO {telemetry.comboMultiplier}x
                </span>
              )}
              <span className="mono" style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>PONTUAÇÃO</span>
            </div>
            <div className="mono" style={{ fontSize: '1.35rem', fontWeight: 700 }}>
              {telemetry.totalScore.toLocaleString('pt-BR')}
            </div>
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {paused && !showEndModal && (
        <div className="modal-backdrop hud-interactive">
          <div className="alpen-panel" style={{ padding: 24, width: 'min(380px, 92vw)', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 style={{ margin: 0 }}>Descida Pausada</h2>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              {telemetry.biomeName} · {telemetry.distanceM}m percorridos
            </p>
            <button className="alpen-btn alpen-btn-primary" onClick={onTogglePause}>
              <Play size={16} /> Retomar Descida
            </button>
            <button className="alpen-btn" onClick={onOpenSettings}>
              <Sliders size={16} /> Gráficos & Áudio
            </button>
            <button className="alpen-btn" onClick={onRestart}>
              <RotateCcw size={16} /> Reiniciar Pista
            </button>
            <button className="alpen-btn alpen-btn-danger" onClick={onExitToHub}>
              <Home size={16} /> Voltar ao Hub
            </button>
          </div>
        </div>
      )}

      {/* RUN COMPLETE / CRASH MODAL */}
      {showEndModal && (
        <div className="modal-backdrop hud-interactive">
          <div
            className="alpen-panel"
            style={{
              padding: 24,
              width: 'min(440px, 94vw)',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
              borderColor: telemetry.crashed ? 'rgba(239,68,68,0.5)' : 'rgba(56,189,248,0.5)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {telemetry.crashed ? (
                <AlertTriangle size={28} color="#ef4444" />
              ) : (
                <Trophy size={28} color="#38bdf8" />
              )}
              <div>
                <h2 style={{ margin: 0, fontSize: '1.25rem' }}>
                  {telemetry.crashed ? 'Queda na Montanha!' : 'Descida Finalizada!'}
                </h2>
                <div className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                  {telemetry.crashed ? telemetry.crashReason : telemetry.finishSummary}
                </div>
              </div>
            </div>

            <div
              className="alpen-card"
              style={{
                padding: 12,
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 10,
              }}
            >
              <div>
                <div className="mono" style={{ fontSize: '0.66rem', color: 'var(--text-muted)' }}>PONTUAÇÃO</div>
                <div className="mono" style={{ fontSize: '1.15rem', fontWeight: 700 }}>{telemetry.totalScore}</div>
              </div>
              <div>
                <div className="mono" style={{ fontSize: '0.66rem', color: 'var(--text-muted)' }}>HONRA GANHA</div>
                <div className="mono" style={{ fontSize: '1.15rem', fontWeight: 700, color: '#38bdf8' }}>
                  +{telemetry.honorEarnedRun} HP
                </div>
              </div>
              <div>
                <div className="mono" style={{ fontSize: '0.66rem', color: 'var(--text-muted)' }}>TEMPO</div>
                <div className="mono" style={{ fontSize: '1rem' }}>{telemetry.elapsedSec.toFixed(1)}s</div>
              </div>
              <div>
                <div className="mono" style={{ fontSize: '0.66rem', color: 'var(--text-muted)' }}>DISTÂNCIA</div>
                <div className="mono" style={{ fontSize: '1rem' }}>{telemetry.distanceM}m</div>
              </div>
            </div>

            {newlyUnlocked.length > 0 && (
              <div className="alpen-card active" style={{ padding: 11 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', fontWeight: 700, color: '#7dd3fc' }}>
                  <Award size={15} />
                  <span>NOVOS ITENS DESBLOQUEADOS (WIN-WIN!)</span>
                </div>
                <div style={{ fontSize: '0.8rem', marginTop: 4, color: '#e2e8f0' }}>
                  {newlyUnlocked.join(' · ')}
                </div>
              </div>
            )}

            <div style={{ display: 'flex', gap: 10 }}>
              <button className="alpen-btn alpen-btn-primary" style={{ flex: 1 }} onClick={onRestart}>
                <RotateCcw size={15} /> Descer Novamente
              </button>
              <button className="alpen-btn" style={{ flex: 1 }} onClick={onExitToHub}>
                <Home size={15} /> Hub de Modos
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
