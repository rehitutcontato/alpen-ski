import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Keyboard,
  Smartphone,
  X,
} from 'lucide-react';

interface TutorialModalProps {
  open: boolean;
  onClose: () => void;
}

const KEY_DETAILS: Array<{ keys: string[]; label: string; desc: string }> = [
  { keys: ['A / ←', 'D / →'], label: 'Carving & Direção', desc: 'Inclina os cantos na neve aplicando o raio ideal R = R_sc·cos(φ).' },
  { keys: ['W / ↑'], label: 'Impulso / Remada', desc: 'Acelera na saída ou em trechos planos usando os bastões.' },
  { keys: ['S / ↓'], label: 'Cunha / Hockey Stop', desc: 'Abre a cunha (pizza) para dosar ritmo ou crava o bordo lateral para frear forte.' },
  { keys: ['Shift'], label: 'Tuck Aerodinâmico', desc: 'Agacha o tronco reduzindo o arrasto de ar pela metade para velocidade máxima.' },
  { keys: ['Espaço'], label: 'Ollie / Salto', desc: 'Impulso vertical antes de rampas, kickers ou da Vala Enorme.' },
  { keys: ['Q', 'E'], label: 'Giro no Ar (180°/360°)', desc: 'Rotaciona no eixo vertical durante saltos. Alinhe o esqui/prancha antes de tocar o chão!' },
  { keys: ['1', '2', '3'], label: 'Grabs Aéreos', desc: '1 = Indy Grab · 2 = Mute Grab · 3 = Method Grab. Multiplica pontos de manobra.' },
  { keys: ['C', 'M', 'P / Esc'], label: 'Câmera · Áudio · Pausa', desc: 'C alterna 1ª Pessoa POV / 3ª Pessoa Chase · M muta · P/Esc pausa.' },
];

export const TutorialModal: React.FC<TutorialModalProps> = ({ open, onClose }) => {
  const [selectedIdx, setSelectedIdx] = useState(0);

  if (!open) return null;

  const active = KEY_DETAILS[selectedIdx];

  return (
    <div className="modal-backdrop">
      <div
        className="alpen-panel custom-scroll"
        style={{
          width: 'min(960px, 96vw)',
          maxHeight: '90dvh',
          overflowY: 'auto',
          padding: 22,
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <div className="alpen-badge" style={{ marginBottom: 6 }}>
              <Compass size={13} color="#38bdf8" />
              <span>SKI ACADEMY · BRIEFING TÉCNICO</span>
            </div>
            <h2 style={{ margin: 0, fontSize: '1.35rem', letterSpacing: '0.02em' }}>
              Controles, Física Alpina & Sobrevivência
            </h2>
          </div>
          <button className="alpen-btn" onClick={onClose} aria-label="Fechar Tutorial">
            <X size={17} />
          </button>
        </div>

        {/* Desktop Schematic + Interactive Key Inspector */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: 14,
          }}
        >
          <div className="alpen-card" style={{ padding: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, color: '#cbd5e1', fontSize: '0.85rem', fontWeight: 600 }}>
              <Keyboard size={16} color="#38bdf8" />
              <span>ESQUEMÁTICO TECLADO (CLIQUE PARA INSPECIONAR)</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {KEY_DETAILS.map((item, idx) => (
                <button
                  key={item.label}
                  onClick={() => setSelectedIdx(idx)}
                  className={`alpen-card ${selectedIdx === idx ? 'active' : ''}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '8px 12px',
                    cursor: 'pointer',
                    textAlign: 'left',
                    color: 'inherit',
                  }}
                >
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {item.keys.map((k) => (
                      <span
                        key={k}
                        className={`keycap ${selectedIdx === idx ? 'highlighted' : ''}`}
                        style={{ height: 32, minWidth: 36, fontSize: '0.72rem' }}
                      >
                        {k}
                      </span>
                    ))}
                  </div>
                  <span style={{ fontSize: '0.83rem', fontWeight: 600 }}>{item.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {/* Active Key Explanation */}
            <div
              className="alpen-card active"
              style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 8 }}
            >
              <div className="mono" style={{ fontSize: '0.72rem', color: '#7dd3fc' }}>
                COMANDO SELECIONADO
              </div>
              <div style={{ fontSize: '1.1rem', fontWeight: 700 }}>{active.label}</div>
              <p style={{ margin: 0, fontSize: '0.88rem', color: '#cbd5e1', lineHeight: 1.5 }}>
                {active.desc}
              </p>
            </div>

            {/* Mobile Landscape Diagram */}
            <div className="alpen-card" style={{ padding: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, fontSize: '0.82rem', fontWeight: 600, color: '#cbd5e1' }}>
                <Smartphone size={15} color="#38bdf8" />
                <span>MODO MOBILE HORIZONTAL (PAISAGEM)</span>
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '10px 12px',
                  borderRadius: 10,
                  border: '1px dashed rgba(148,163,184,0.3)',
                  background: 'rgba(7,9,13,0.65)',
                  fontSize: '0.76rem',
                }}
              >
                <div>
                  <strong style={{ color: '#38bdf8' }}>Polegar Esquerdo</strong>
                  <div style={{ color: 'var(--text-secondary)' }}>Carve Esq/Dir · Impulso · Freio</div>
                </div>
                <div className="mono" style={{ color: 'var(--text-muted)' }}>[ LANDSCAPE ]</div>
                <div style={{ textAlign: 'right' }}>
                  <strong style={{ color: '#f59e0b' }}>Polegar Direito</strong>
                  <div style={{ color: 'var(--text-secondary)' }}>Ollie · Tuck · Spin Q/E · Grab 1/2/3</div>
                </div>
              </div>
            </div>

            {/* Real Ski Drills & Hazards */}
            <div
              className="alpen-card"
              style={{
                padding: 14,
                borderColor: 'rgba(239, 68, 68, 0.4)',
                background: 'rgba(127, 29, 29, 0.16)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#fca5a5', fontWeight: 700, fontSize: '0.86rem', marginBottom: 6 }}>
                <AlertTriangle size={16} color="#ef4444" />
                <span>ALERTA: VALA ENORME & URSOS ALPINOS</span>
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.8rem', color: '#e2e8f0', lineHeight: 1.55 }}>
                <li>
                  <strong>Vala Enorme (Glacier Crevasse):</strong> Fenda glacial gigantesca no km 1.5. Atravesse acima de{' '}
                  <strong>58 km/h</strong> ou salte com <strong>Espaço</strong> para ganhar <strong>+400 Honra</strong>. Devagar no chão = queda fatal!
                </li>
                <li>
                  <strong>Backcountry Bear Ridge:</strong> Ursos patrulham a neve funda. Passe rente sem bater para ganhar{' '}
                  <strong>+500 Honra</strong> ("Quase Urso!").
                </li>
                <li>
                  <strong>Regra Win-Win:</strong> Sua Honra acumula para desbloquear equipamentos e trajes de luxo e{' '}
                  <strong>nunca é descontada</strong>. Tudo fica salvo apenas nesta sessão do navegador.
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button className="alpen-btn alpen-btn-primary" onClick={onClose}>
            <CheckCircle2 size={16} />
            <span>Entendido · Ir para as Pistas</span>
          </button>
        </div>
      </div>
    </div>
  );
};
