import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Keyboard, Smartphone, X } from 'lucide-react';

interface TutorialModalProps {
  open: boolean;
  onClose: () => void;
}

const KEYBOARD_COMMANDS: Array<{ keys: string; label: string; desc: string }> = [
  { keys: 'A / D ou ← / →', label: 'Carving e inclinação', desc: 'Inclina as lâminas aplicando o raio real R = R_sc cos(φ) e controla o Boardslide em grinds.' },
  { keys: 'W / ↑', label: 'Impulso e Frontflip', desc: 'Rema em subidas e planos. No ar (após soltar e pressionar novamente), executa Frontflip.' },
  { keys: 'S / ↓', label: 'Cunha, freio e Backflip', desc: 'Reduz velocidade em pista e executa Backflip quando acionado no ar.' },
  { keys: 'Shift', label: 'Tuck e Nosepress', desc: 'Reduz o arrasto aerodinâmico para velocidade máxima; sobre rails executa Nosepress.' },
  { keys: 'Espaço', label: 'Ollie e Pop-Out', desc: 'Salto em rampas, rails ou na Vala Enorme. Sai do grind com impulso extra.' },
  { keys: 'Q / E · 1 / 2 / 3', label: 'Spins e Grabs', desc: 'Q/E executa rotação 360° e 1/2/3 aplica Indy, Mute e Method no ar.' },
  { keys: 'G', label: 'Habilidade do equipamento', desc: 'Ativa Afterburner (Twin-Jet), Zigue-Zague Rápido (Slalom) ou Dash Lateral (Roller-Jet).' },
  { keys: 'Gamepad · C · M · P', label: 'Controle e atalhos', desc: 'Stick analógico e gatilhos suportados. C alterna câmera, M muta e P/Esc pausa.' },
];

export const TutorialModal: React.FC<TutorialModalProps> = ({ open, onClose }) => {
  const [tab, setTab] = useState<'desktop' | 'mobile'>('desktop');

  if (!open) return null;

  return (
    <div className="modal-backdrop">
      <div className="modal-sheet" style={{ width: 'min(860px, 95vw)' }}>
        <div className="modal-header" style={{ flexWrap: 'wrap' }}>
          <div>
            <h2 className="display-title" style={{ fontSize: '1.35rem' }}>
              Controles e sobrevivência
            </h2>
            <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: 2 }}>
              Física de carving, manobras de park e regras da montanha
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="segmented-group" role="tablist" aria-label="Plataforma de controle">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'desktop'}
                className={`segmented-btn ${tab === 'desktop' ? 'is-active' : ''}`}
                onClick={() => setTab('desktop')}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Keyboard size={14} aria-hidden="true" /> Teclado e Gamepad
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'mobile'}
                className={`segmented-btn ${tab === 'mobile' ? 'is-active' : ''}`}
                onClick={() => setTab('mobile')}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Smartphone size={14} aria-hidden="true" /> Mobile Touch
                </span>
              </button>
            </div>

            <button
              type="button"
              className="alpen-btn alpen-btn-icon"
              onClick={onClose}
              aria-label="Fechar controles"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="modal-body custom-scroll">
          {tab === 'desktop' ? (
            <div className="arch-frame">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 1, backgroundColor: 'var(--border)' }}>
                {KEYBOARD_COMMANDS.map((cmd) => (
                  <div key={cmd.label} className="tutorial-cmd-row">
                    <div>
                      <div className="tabular" style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--accent-ice)' }}>
                        {cmd.keys}
                      </div>
                      <div style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--ink)' }}>
                        {cmd.label}
                      </div>
                    </div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)', lineHeight: 1.45 }}>
                      {cmd.desc}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="arch-frame">
              <div className="arch-grid-2">
                <div className="arch-cell" style={{ backgroundColor: 'var(--bg)' }}>
                  <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--accent-ice)', marginBottom: 4 }}>
                    Polegar esquerdo — 100% livre
                  </div>
                  <div style={{ fontWeight: 600, fontSize: '0.95rem', marginBottom: 6 }}>
                    Pad Analógico de Carve
                  </div>
                  <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ink-muted)', lineHeight: 1.5 }}>
                    Deslize para esquerda ou direita para dosar o ângulo da curva sem nenhum botão sobreposto acima dele. Soltar retorna ao centro.
                  </p>
                </div>

                <div className="arch-cell" style={{ backgroundColor: 'var(--bg)' }}>
                  <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--status-amber)', marginBottom: 4 }}>
                    Polegar direito — Arco de 4 slots
                  </div>
                  <div style={{ fontWeight: 600, fontSize: '0.95rem', marginBottom: 6 }}>
                    Ações contextuais solo e ar
                  </div>
                  <ul style={{ margin: 0, paddingLeft: 16, fontSize: '0.82rem', color: 'var(--ink-muted)', lineHeight: 1.55 }}>
                    <li><strong>Na neve:</strong> Ollie (principal), Impulso, Freio e Tuck.</li>
                    <li><strong>Em grinds:</strong> Pop-Out (principal) e Nosepress.</li>
                    <li><strong>No ar:</strong> Grab (alterna Indy/Mute/Method), Spin ◀, Spin ▶ e Flip.</li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Hazard & Win-Win Brief */}
          <div
            className="alpen-surface"
            style={{
              padding: 14,
              borderLeftWidth: 3,
              borderLeftColor: 'var(--status-danger)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, fontSize: '0.88rem', marginBottom: 6 }}>
              <AlertTriangle size={15} color="var(--status-danger)" aria-hidden="true" />
              <span>Vala Enorme, Ursos e Regra Win-Win</span>
            </div>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.82rem', color: 'var(--ink-muted)', lineHeight: 1.55 }}>
              <li>
                <strong style={{ color: 'var(--ink)' }}>Vala Enorme:</strong> Cruze acima de 58 km/h ou salte com Ollie para ganhar +400 honra.
              </li>
              <li>
                <strong style={{ color: 'var(--ink)' }}>Bear Ridge:</strong> Passe rente aos ursos alpinos sem colidir para ganhar +500 honra.
              </li>
              <li>
                <strong style={{ color: 'var(--ink)' }}>Regra Win-Win:</strong> Honra nunca é descontada ao desbloquear equipamentos ou sofrer quedas.
              </li>
            </ul>
          </div>
        </div>

        <div className="modal-footer" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="alpen-btn alpen-btn-primary" onClick={onClose}>
            <CheckCircle2 size={15} aria-hidden="true" />
            <span>Entendido · Voltar às pistas</span>
          </button>
        </div>
      </div>
    </div>
  );
};
