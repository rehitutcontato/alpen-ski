import React from 'react';
import { Monitor, RotateCcw, Sliders, Smartphone, Volume2, X } from 'lucide-react';
import { GRAPHICS_PRESETS } from '../data/catalog';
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

const PRESET_ORDER: GraphicsPreset[] = ['ultra', 'alto', 'medio', 'baixo', 'potato'];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  graphics,
  audio,
  onClose,
  onUpdateGraphics,
  onUpdateAudio,
  onResetSession,
}) => {
  if (!open) return null;

  return (
    <div className="modal-backdrop">
      <div
        className="alpen-panel custom-scroll"
        style={{
          width: 'min(660px, 94vw)',
          maxHeight: '88dvh',
          overflowY: 'auto',
          padding: 22,
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sliders size={18} color="#38bdf8" />
            <h2 style={{ margin: 0, fontSize: '1.2rem' }}>Gráficos, Áudio & Sessão</h2>
          </div>
          <button className="alpen-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {/* Graphics Presets */}
        <div className="alpen-card" style={{ padding: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, fontSize: '0.85rem', fontWeight: 600 }}>
            <Monitor size={15} color="#38bdf8" />
            <span>PRESET GRÁFICO (ANTI-LAG INSTANTÂNEO)</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: 8 }}>
            {PRESET_ORDER.map((key) => {
              const p = GRAPHICS_PRESETS[key];
              const active = graphics.preset === key;
              return (
                <button
                  key={key}
                  className={`alpen-btn ${active ? 'alpen-btn-primary' : ''}`}
                  style={{ flexDirection: 'column', gap: 2, padding: '8px 6px' }}
                  onClick={() => onUpdateGraphics({ ...graphics, preset: key })}
                >
                  <span>{p.label}</span>
                </button>
              );
            })}
          </div>
          <div className="mono" style={{ marginTop: 8, fontSize: '0.73rem', color: 'var(--text-secondary)' }}>
            {GRAPHICS_PRESETS[graphics.preset].detail}
          </div>

          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 12 }}>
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
          <button className="alpen-btn alpen-btn-danger" onClick={onResetSession}>
            <RotateCcw size={14} />
            <span>Resetar Sessão</span>
          </button>
        </div>
      </div>
    </div>
  );
};
