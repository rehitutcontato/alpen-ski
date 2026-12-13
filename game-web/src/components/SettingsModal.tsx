import React from 'react';
import { Cpu, Monitor, RotateCcw, Sliders, Smartphone, Sparkles, Volume2, X } from 'lucide-react';
import { GRAPHICS_PRESETS } from '../data/catalog';
import { detectHardwareProfile } from '../engine/HardwareProfile';
import { AudioSettings, GraphicsPreset, GraphicsSettings } from '../types/game';

interface SettingsModalProps {
  open: boolean;
  graphics: GraphicsSettings;
  audio: AudioSettings;
  onClose: () => void;
  onUpdateGraphics: (g: GraphicsSettings) => void;
  onUpdateAudio: (a: AudioSettings) => void;
  onResetSession: () => void;
}

const PRESET_ORDER: GraphicsPreset[] = ['ultra4k', 'ultra', 'alto', 'medio', 'baixo', 'potato'];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  graphics,
  audio,
  onClose,
  onUpdateGraphics,
  onUpdateAudio,
  onResetSession,
}) => {
  const hw = React.useMemo(() => detectHardwareProfile(), []);

  if (!open) return null;

  const activeCfg = GRAPHICS_PRESETS[graphics.preset];
  const dynamicRes = graphics.dynamicResolution ?? true;

  return (
    <div className="modal-backdrop">
      <div
        className="alpen-panel custom-scroll"
        style={{
          width: 'min(700px, 94vw)',
          maxHeight: '90dvh',
          overflowY: 'auto',
          padding: 22,
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sliders size={18} color="#38bdf8" />
            <h2 style={{ margin: 0, fontSize: '1.2rem' }}>Gráficos, Hardware & Áudio</h2>
          </div>
          <button className="alpen-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {/* Detected GPU Banner */}
        <div
          className="alpen-card"
          style={{
            padding: 12,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
            borderColor: 'rgba(56, 189, 248, 0.35)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, flex: '1 1 280px' }}>
            <Cpu size={18} color="#38bdf8" style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#f8fafc' }}>
                {hw.gpuLabel}{' '}
                <span className="mono" style={{ fontSize: '0.72rem', color: '#7dd3fc', fontWeight: 500 }}>
                  · {hw.cores} threads · DPR {hw.dpr.toFixed(1)}x
                </span>
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                Recomendado: <strong style={{ color: '#34d399' }}>{GRAPHICS_PRESETS[hw.recommendedPreset].label}</strong> — {hw.reason}
              </div>
            </div>
          </div>

          {graphics.preset !== hw.recommendedPreset && (
            <button
              className="alpen-btn alpen-btn-primary"
              style={{ padding: '6px 12px', fontSize: '0.76rem' }}
              onClick={() => onUpdateGraphics({ ...graphics, preset: hw.recommendedPreset })}
            >
              <Sparkles size={14} />
              <span>Usar Recomendado ({GRAPHICS_PRESETS[hw.recommendedPreset].label})</span>
            </button>
          )}
        </div>

        {/* Graphics Presets */}
        <div className="alpen-card" style={{ padding: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, fontSize: '0.85rem', fontWeight: 600 }}>
            <Monitor size={15} color="#38bdf8" />
            <span>PRESET GRÁFICO (APLICAÇÃO INSTANTÂNEA)</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(112px, 1fr))', gap: 8 }}>
            {PRESET_ORDER.map((key) => {
              const p = GRAPHICS_PRESETS[key];
              const active = graphics.preset === key;
              const isRec = key === hw.recommendedPreset;
              return (
                <button
                  key={key}
                  className={`alpen-btn ${active ? 'alpen-btn-primary' : ''}`}
                  style={{ flexDirection: 'column', gap: 3, padding: '8px 6px', position: 'relative' }}
                  onClick={() => onUpdateGraphics({ ...graphics, preset: key })}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <span>{p.label}</span>
                    {isRec && (
                      <span
                        className="mono"
                        style={{
                          fontSize: '0.58rem',
                          padding: '1px 4px',
                          borderRadius: 4,
                          background: 'rgba(16, 185, 129, 0.25)',
                          color: '#6ee7b7',
                          border: '1px solid rgba(52, 211, 153, 0.45)',
                        }}
                      >
                        REC
                      </span>
                    )}
                  </div>
                  <span style={{ fontSize: '0.64rem', fontWeight: 500, opacity: active ? 0.92 : 0.68, lineHeight: 1.15 }}>
                    {p.shortTag}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mono" style={{ marginTop: 10, fontSize: '0.73rem', color: '#bae6fd' }}>
            {activeCfg.detail}
          </div>

          {/* Active Spec Summary Grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))',
              gap: 6,
              marginTop: 10,
              padding: 10,
              borderRadius: 8,
              background: 'rgba(2, 6, 23, 0.5)',
              border: '1px solid rgba(148, 163, 184, 0.16)',
            }}
          >
            <div className="mono" style={{ fontSize: '0.68rem' }}>
              <span style={{ color: 'var(--text-muted)' }}>ESCALA DPR: </span>
              <strong style={{ color: '#f8fafc' }}>{Math.round(activeCfg.dprCap * 100)}% (máx {activeCfg.dprCap}x)</strong>
            </div>
            <div className="mono" style={{ fontSize: '0.68rem' }}>
              <span style={{ color: 'var(--text-muted)' }}>TEXTURA / ANISO: </span>
              <strong style={{ color: '#f8fafc' }}>{activeCfg.textureSize}px · {activeCfg.anisotropy}x</strong>
            </div>
            <div className="mono" style={{ fontSize: '0.68rem' }}>
              <span style={{ color: 'var(--text-muted)' }}>MALHA TERRENO: </span>
              <strong style={{ color: '#f8fafc' }}>{activeCfg.terrainSegX}×{activeCfg.terrainSegZ} segs</strong>
            </div>
            <div className="mono" style={{ fontSize: '0.68rem' }}>
              <span style={{ color: 'var(--text-muted)' }}>SOMBRAS: </span>
              <strong style={{ color: '#f8fafc' }}>
                {activeCfg.shadows
                  ? `${activeCfg.shadowSize}px ${activeCfg.shadowSoft ? 'PCFSoft' : 'PCF'}`
                  : activeCfg.contactShadows
                    ? 'AO Contato'
                    : 'Desligado'}
              </strong>
            </div>
            <div className="mono" style={{ fontSize: '0.68rem' }}>
              <span style={{ color: 'var(--text-muted)' }}>PÓS-FX: </span>
              <strong style={{ color: '#f8fafc' }}>
                {activeCfg.enableBloom
                  ? `Bloom${activeCfg.postMsaaSamples > 0 ? ` · MSAA ${activeCfg.postMsaaSamples}x` : ''}`
                  : 'Direto (Zero Fillrate)'}
              </strong>
            </div>
            <div className="mono" style={{ fontSize: '0.68rem' }}>
              <span style={{ color: 'var(--text-muted)' }}>SHADER / IBL: </span>
              <strong style={{ color: '#f8fafc' }}>
                {activeCfg.shaderTier === 'baixo' || activeCfg.shaderTier === 'potato'
                  ? 'Lambert Rápido'
                  : 'PBR Standard'}
                {activeCfg.enableIbl ? ' + Sky IBL' : ''}
                {activeCfg.enableSnowSSS ? ' + SSS' : ''}
              </strong>
            </div>
            <div className="mono" style={{ fontSize: '0.68rem' }}>
              <span style={{ color: 'var(--text-muted)' }}>PARTÍCULAS / FX: </span>
              <strong style={{ color: '#f8fafc' }}>
                {Math.round(activeCfg.particleScale * 100)}%
                {activeCfg.enableDepthSoftParticles ? ' · Soft Depth' : ''}
                {activeCfg.enableGodRays ? ' · God Rays' : ''}
              </strong>
            </div>
            <div className="mono" style={{ fontSize: '0.68rem' }}>
              <span style={{ color: 'var(--text-muted)' }}>ALCANCE / ÁRVORES: </span>
              <strong style={{ color: '#f8fafc' }}>
                {activeCfg.drawDistanceChunks} chunks · {Math.round(activeCfg.treeDensity * 100)}%
              </strong>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 12 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.82rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={dynamicRes}
                onChange={(e) => onUpdateGraphics({ ...graphics, dynamicResolution: e.target.checked })}
              />
              <span>Resolução Dinâmica (Auto-FPS 60)</span>
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.82rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={graphics.showFps}
                onChange={(e) => onUpdateGraphics({ ...graphics, showFps: e.target.checked })}
              />
              <span>Exibir badge de FPS no HUD</span>
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.82rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={graphics.previewTouchUI}
                onChange={(e) => onUpdateGraphics({ ...graphics, previewTouchUI: e.target.checked })}
              />
              <Smartphone size={14} />
              <span>Preview controles Touch (Desktop)</span>
            </label>
          </div>
        </div>

        {/* Audio Sliders */}
        <div className="alpen-card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.85rem', fontWeight: 600 }}>
              <Volume2 size={15} color="#38bdf8" />
              <span>MIXER DE ÁUDIO REAL (MP3 + WEB AUDIO)</span>
            </div>
            <button
              className={`alpen-btn ${audio.muted ? 'alpen-btn-danger' : ''}`}
              style={{ padding: '4px 10px', fontSize: '0.75rem' }}
              onClick={() => onUpdateAudio({ ...audio, muted: !audio.muted })}
            >
              {audio.muted ? 'Silenciado' : 'Ativo'}
            </button>
          </div>

          {[
            { key: 'master' as const, label: 'Volume Geral (Master)' },
            { key: 'sfx' as const, label: 'Efeitos na Neve (Carve / Spray / Glide)' },
            { key: 'ambience' as const, label: 'Ambiência Alpina (Lift & Pista)' },
          ].map((row) => (
            <div key={row.key} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ flex: 1, fontSize: '0.82rem', color: '#cbd5e1' }}>{row.label}</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={audio[row.key]}
                onChange={(e) =>
                  onUpdateAudio({ ...audio, [row.key]: Number(e.target.value) })
                }
                style={{ width: 150, accentColor: '#38bdf8' }}
              />
              <span className="mono" style={{ width: 42, textAlign: 'right', fontSize: '0.78rem' }}>
                {Math.round(audio[row.key] * 100)}%
              </span>
            </div>
          ))}
        </div>

        {/* Session Reset */}
        <div
          className="alpen-card"
          style={{
            padding: 14,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            borderColor: 'rgba(239,68,68,0.35)',
          }}
        >
          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            <strong style={{ color: '#fca5a5' }}>Persistência de Sessão (sessionStorage):</strong> Todo progresso é apagado ao fechar a aba ("saiu perdeu").
          </div>
          <button
            className="alpen-btn alpen-btn-danger"
            style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
            onClick={onResetSession}
          >
            <RotateCcw size={14} />
            <span>Resetar Sessão</span>
          </button>
        </div>
      </div>
    </div>
  );
};
