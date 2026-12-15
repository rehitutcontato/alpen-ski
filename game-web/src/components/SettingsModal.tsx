import React from 'react';
import { ChevronDown, Cpu, RotateCcw, Sparkles, Volume2, X } from 'lucide-react';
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
  const [confirmReset, setConfirmReset] = React.useState(false);

  React.useEffect(() => {
    if (!open) {
      setConfirmReset(false);
    }
  }, [open]);

  React.useEffect(() => {
    if (!confirmReset) return;
    const timer = window.setTimeout(() => setConfirmReset(false), 4500);
    return () => window.clearTimeout(timer);
  }, [confirmReset]);

  if (!open) return null;

  const activeCfg = GRAPHICS_PRESETS[graphics.preset];
  const dynamicRes = graphics.dynamicResolution ?? true;

  return (
    <div className="modal-backdrop">
      <div className="modal-sheet" style={{ width: 'min(700px, 95vw)' }}>
        <div className="modal-header">
          <h2 className="display-title" style={{ fontSize: '1.3rem' }}>
            Gráficos e áudio
          </h2>
          <button
            type="button"
            className="alpen-btn alpen-btn-icon"
            onClick={onClose}
            aria-label="Fechar configurações"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="modal-body custom-scroll">
          {/* Hardware Detection Strip */}
          <div
            className="alpen-surface"
            style={{
              padding: 13,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, flex: '1 1 260px' }}>
              <Cpu size={17} color="var(--accent-ice)" style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
              <div>
                <div style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--ink)' }}>
                  {hw.gpuLabel}
                  <span className="tabular" style={{ fontSize: '0.78rem', fontWeight: 400, color: 'var(--ink-muted)' }}>
                    {' '}· {hw.cores} threads · DPR {hw.dpr.toFixed(1)}x
                  </span>
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: 2 }}>
                  Perfil recomendado: <strong style={{ color: 'var(--status-ok)' }}>{GRAPHICS_PRESETS[hw.recommendedPreset].label}</strong> — {hw.reason}
                </div>
              </div>
            </div>

            {graphics.preset !== hw.recommendedPreset && (
              <button
                type="button"
                className="alpen-btn alpen-btn-primary"
                onClick={() => onUpdateGraphics({ ...graphics, preset: hw.recommendedPreset })}
              >
                <Sparkles size={14} aria-hidden="true" />
                <span>Usar recomendado</span>
              </button>
            )}
          </div>

          {/* Graphics Presets */}
          <div>
            <div className="hub-section-label">
              <span>Perfil gráfico</span>
              <span className="hub-section-sub">Aplicação instantânea</span>
            </div>

            <div className="preset-grid" role="radiogroup" aria-label="Perfil gráfico">
              {PRESET_ORDER.map((key) => {
                const p = GRAPHICS_PRESETS[key];
                const active = graphics.preset === key;
                const isRec = key === hw.recommendedPreset;
                return (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`preset-btn ${active ? 'is-active' : ''}`}
                    onClick={() => onUpdateGraphics({ ...graphics, preset: key })}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4, width: '100%' }}>
                      <span style={{ fontSize: '0.84rem', fontWeight: 600, color: active ? 'var(--ink)' : 'inherit' }}>
                        {p.label}
                      </span>
                      {isRec && (
                        <span style={{ fontSize: '0.68rem', color: 'var(--status-ok)', fontWeight: 600 }}>
                          Rec.
                        </span>
                      )}
                    </div>
                    <span style={{ fontSize: '0.72rem', color: 'var(--ink-dim)', lineHeight: 1.25 }}>
                      {p.shortTag.split('·')[0].trim()}
                    </span>
                  </button>
                );
              })}
            </div>

            <p style={{ margin: '10px 0 0', fontSize: '0.82rem', color: 'var(--ink-muted)', lineHeight: 1.45 }}>
              {activeCfg.detail}
            </p>

            <details style={{ marginTop: 10 }}>
              <summary
                style={{
                  fontSize: '0.78rem',
                  color: 'var(--accent-ice)',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <ChevronDown size={14} aria-hidden="true" />
                <span>Especificações técnicas do perfil</span>
              </summary>
              <div
                className="alpen-surface tabular"
                style={{
                  marginTop: 8,
                  padding: 12,
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
                  gap: 8,
                  fontSize: '0.76rem',
                  color: 'var(--ink-muted)',
                }}
              >
                <div>Escala DPR: <strong style={{ color: 'var(--ink)' }}>máx {activeCfg.dprCap}x</strong></div>
                <div>Textura / Aniso: <strong style={{ color: 'var(--ink)' }}>{activeCfg.textureSize}px · {activeCfg.anisotropy}x</strong></div>
                <div>Malha: <strong style={{ color: 'var(--ink)' }}>{activeCfg.terrainSegX}×{activeCfg.terrainSegZ} segs</strong></div>
                <div>Sombras: <strong style={{ color: 'var(--ink)' }}>{activeCfg.shadows ? `${activeCfg.shadowSize}px` : activeCfg.contactShadows ? 'Contato AO' : 'Desligado'}</strong></div>
                <div>Pós-FX: <strong style={{ color: 'var(--ink)' }}>{activeCfg.enableBloom ? `Bloom · MSAA ${activeCfg.postMsaaSamples}x` : 'Render direto'}</strong></div>
                <div>Alcance: <strong style={{ color: 'var(--ink)' }}>{activeCfg.drawDistanceChunks} chunks · {Math.round(activeCfg.treeDensity * 100)}% árvores</strong></div>
              </div>
            </details>

            <div style={{ marginTop: 12, borderTop: '1px solid var(--border)', paddingTop: 6 }}>
              <label className="alpen-switch-row">
                <span>Resolução dinâmica (Auto-60 FPS)</span>
                <span className={`alpen-switch ${dynamicRes ? 'is-on' : ''}`}>
                  <input
                    type="checkbox"
                    checked={dynamicRes}
                    onChange={(e) => onUpdateGraphics({ ...graphics, dynamicResolution: e.target.checked })}
                  />
                  <span className="alpen-switch__thumb" />
                </span>
              </label>

              <label className="alpen-switch-row">
                <span>Exibir contador de FPS durante a descida</span>
                <span className={`alpen-switch ${graphics.showFps ? 'is-on' : ''}`}>
                  <input
                    type="checkbox"
                    checked={graphics.showFps}
                    onChange={(e) => onUpdateGraphics({ ...graphics, showFps: e.target.checked })}
                  />
                  <span className="alpen-switch__thumb" />
                </span>
              </label>

              <label className="alpen-switch-row">
                <span>Simular controles touch no desktop</span>
                <span className={`alpen-switch ${graphics.previewTouchUI ? 'is-on' : ''}`}>
                  <input
                    type="checkbox"
                    checked={graphics.previewTouchUI}
                    onChange={(e) => onUpdateGraphics({ ...graphics, previewTouchUI: e.target.checked })}
                  />
                  <span className="alpen-switch__thumb" />
                </span>
              </label>
            </div>
          </div>

          {/* Audio Mixer */}
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 16 }}>
            <div className="hub-section-label">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                <Volume2 size={15} color="var(--accent-ice)" aria-hidden="true" />
                Mixer de áudio
              </span>
              <button
                type="button"
                className={`alpen-btn ${audio.muted ? 'alpen-btn-danger' : ''}`}
                style={{ minHeight: 32, padding: '4px 10px', fontSize: '0.76rem' }}
                onClick={() => onUpdateAudio({ ...audio, muted: !audio.muted })}
              >
                {audio.muted ? 'Silenciado' : 'Ativo'}
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {[
                { key: 'master' as const, label: 'Volume geral' },
                { key: 'music' as const, label: 'Trilha sonora (YouTube · Música Completa)' },
                { key: 'sfx' as const, label: 'Efeitos na neve (carve, spray e grind)' },
                { key: 'ambience' as const, label: 'Ambiência alpina (teleférico e vento)' },
              ].map((row) => (
                <div key={row.key} className="audio-mixer-row">
                  <label htmlFor={`audio-${row.key}`} style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
                    {row.label}
                  </label>
                  <input
                    id={`audio-${row.key}`}
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={audio[row.key]}
                    onChange={(e) => onUpdateAudio({ ...audio, [row.key]: Number(e.target.value) })}
                    className="alpen-range"
                  />
                  <span className="tabular" style={{ textAlign: 'right', fontSize: '0.82rem', color: 'var(--ink)' }}>
                    {Math.round(audio[row.key] * 100)}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
            Progresso salvo no dispositivo (IndexedDB · sem login).
          </div>
          <button
            type="button"
            className="alpen-btn alpen-btn-danger"
            onClick={() => {
              if (!confirmReset) {
                setConfirmReset(true);
                return;
              }
              setConfirmReset(false);
              onResetSession();
            }}
          >
            <RotateCcw size={14} aria-hidden="true" />
            <span>{confirmReset ? 'Confirmar exclusão?' : 'Apagar progresso'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
