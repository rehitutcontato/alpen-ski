import { useState } from 'react';
import { GAME_MODES, SPOTIFY_HOUSE_TRACKS } from '../data/alpenData';

interface ModesDeckFooterSectionProps {
  onOpenDownload: () => void;
}

export function ModesDeckFooterSection({
  onOpenDownload,
}: ModesDeckFooterSectionProps) {
  const [selectedTrackId, setSelectedTrackId] = useState(
    SPOTIFY_HOUSE_TRACKS[0].id,
  );
  const activeTrack =
    SPOTIFY_HOUSE_TRACKS.find((t) => t.id === selectedTrackId) ??
    SPOTIFY_HOUSE_TRACKS[0];

  return (
    <section className="section-block section-block--modes" id="modos">
      <div className="section-header">
        <div>
          <div className="eyebrow-badge">04 · MODOS, HOUSE DECK & COCKPIT</div>
          <h2 className="section-title">
            Três formas de dominar a encosta.
          </h2>
          <p className="section-lead">
            Aprenda fundamentos reais na Ski Academy, dispute segundos no Slalom
            online ou desça ao som de House no modo livre — no PC ou celular
            deitado.
          </p>
        </div>
        <div className="elevation-pill">ZONA 03 · 1.780m → 1.420m</div>
      </div>

      <div className="modes-grid scroll-reveal">
        {GAME_MODES.map((mode) => (
          <article key={mode.id} className="mode-card">
            <div>
              <span className="mode-card__num">{mode.number}</span>
              <h3>{mode.title}</h3>
              <p>{mode.summary}</p>
            </div>
            <div className="mode-card__chips">
              {mode.tags.map((tag) => (
                <span key={tag} className="mode-chip">
                  {tag}
                </span>
              ))}
            </div>
          </article>
        ))}
      </div>

      <div className="cockpit-split scroll-reveal">
        <div className="frost-panel spotify-deck-card">
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                marginBottom: '0.75rem',
              }}
            >
              <span className="mono-tag" style={{ color: 'var(--accent-emerald)' }}>
                SPOTIFY HOUSE DECK · EMBED + PKCE
              </span>
              <span className="tier-chip">{activeTrack.bpm} BPM</span>
            </div>
            <h3 style={{ margin: '0 0 0.4rem', fontSize: '1.3rem' }}>
              Trilha House integrada à descida
            </h3>
            <p
              style={{
                margin: '0 0 1rem',
                color: 'var(--text-secondary)',
                fontSize: '0.88rem',
              }}
            >
              Conecte seu Spotify ou dispare a curadoria House direto do cockpit
              dentro do jogo com mixagem equilibrada contra o som dos esquis.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              {SPOTIFY_HOUSE_TRACKS.map((track) => (
                <button
                  key={track.id}
                  type="button"
                  className={`spotify-track-pill ${
                    track.id === activeTrack.id ? 'is-active' : ''
                  }`}
                  onClick={() => setSelectedTrackId(track.id)}
                >
                  <div>
                    <strong>{track.title}</strong>
                    <span>
                      {track.artist} · {track.vibe}
                    </span>
                  </div>
                  <span style={{ color: 'var(--accent-emerald)' }}>
                    {track.bpm} BPM
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              paddingTop: '0.6rem',
              borderTop: '1px solid var(--hairline)',
              fontFamily: 'var(--font-mono)',
              fontSize: '0.72rem',
              color: 'var(--text-muted)',
            }}
          >
            <span>NO DECK: {activeTrack.title}</span>
            <a
              href="/play/"
              style={{ color: 'var(--accent-emerald)', textDecoration: 'none' }}
            >
              ABRIR DECK NO JOGO →
            </a>
          </div>
        </div>

        <div className="frost-panel">
          <span className="mono-tag">MOBILE LANDSCAPE · MODO DEITADO</span>
          <h3 style={{ margin: '0.35rem 0 0.45rem', fontSize: '1.3rem' }}>
            Cockpit horizontal de console no celular
          </h3>
          <p
            style={{
              margin: '0 0 1.1rem',
              color: 'var(--text-secondary)',
              fontSize: '0.88rem',
            }}
          >
            Interface travada em paisagem com controles táteis nos dois polegares:
            carve analógico à esquerda, freio/salto e câmera à direita.
          </p>

          <div className="mobile-landscape-frame">
            <div className="mobile-landscape-screen">
              <div className="mobile-hud-top">
                <span className="mobile-hud-pill">126 KM/H · CARVE 44°</span>
                <span className="mobile-hud-pill" style={{ color: 'var(--accent-ice)' }}>
                  HONRA 4.280
                </span>
              </div>
              <div className="mobile-hud-bottom">
                <div className="mobile-thumb-pad">CARVE</div>
                <div className="mobile-hud-pill">VALA EM 180M</div>
                <div className="mobile-thumb-pad">JUMP / STOP</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <footer className="alpen-footer">
        <div className="alpen-footer__credit">
          <strong>ALPEN · PARVUS ORIGINALS</strong>
          <span>
            Desenvolvido por Parvus · Simulador alpino browser-first & desktop
            Windows.
          </span>
        </div>

        <div className="alpen-footer__links">
          <a href="/play/">Jogar no Navegador (/play/)</a>
          <button type="button" onClick={onOpenDownload}>
            Baixar para Windows (.exe)
          </button>
          <a href="#summit">Voltar ao Cume ↑</a>
        </div>
      </footer>
    </section>
  );
}
