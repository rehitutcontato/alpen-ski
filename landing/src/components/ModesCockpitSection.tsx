import { useState } from 'react';
import { ArrowUpRight, Download, Music2 } from 'lucide-react';
import { GAME_MODES, SPOTIFY_HOUSE_TRACKS } from '@/data/alpenData';

interface ModesCockpitSectionProps {
  onOpenDownload: () => void;
}

export function ModesCockpitSection({
  onOpenDownload,
}: ModesCockpitSectionProps) {
  const [selectedTrackId, setSelectedTrackId] = useState<string>(
    SPOTIFY_HOUSE_TRACKS[0].id,
  );

  const activeTrack =
    SPOTIFY_HOUSE_TRACKS.find((t) => t.id === selectedTrackId) ??
    SPOTIFY_HOUSE_TRACKS[0];

  return (
    <section id="modos" className="chapter-section">
      <div className="alpen-shell">
        <div className="mb-12">
          <h2 className="editorial-head">
            Três modos de descida.{' '}
            <span className="editorial-head__muted">
              Treine na academia de esqui, corra contra rivais ou explore sem fronteiras.
            </span>
          </h2>
        </div>

        <div className="arch-frame">
          <div className="arch-grid-3">
            {GAME_MODES.map((mode) => (
              <article
                key={mode.id}
                className="arch-cell flex flex-col justify-between gap-6"
              >
                <div>
                  <div className="text-[var(--text-sm)] text-[var(--ink-muted)]">
                    {mode.subtitle}
                  </div>
                  <h3 className="cell-title mt-2">{mode.title}</h3>
                  <p className="cell-copy">{mode.summary}</p>
                </div>
                <p className="m-0 border-t border-[var(--border)] pt-4 text-[var(--text-sm)] text-[var(--ink-muted)]">
                  {mode.detail}
                </p>
              </article>
            ))}
          </div>

          <div className="arch-grid-2 border-t border-[var(--border)]">
            {/* Spotify House Deck cell */}
            <div className="arch-cell flex flex-col justify-between gap-6">
              <div>
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-[var(--text-sm)] text-[var(--ink-muted)]">
                    <Music2 size={15} aria-hidden="true" />
                    <span>Spotify House Deck</span>
                  </div>
                  <span className="tabular-nums text-[var(--text-sm)] text-[var(--ink)]">
                    {activeTrack.bpm} BPM
                  </span>
                </div>

                <h3 className="cell-title">Trilha House integrada ao cockpit</h3>
                <p className="cell-copy">
                  Conecte sua conta via OAuth PKCE ou dispare a curadoria House
                  direto no jogo com mixagem equilibrada contra o som dos esquis.
                </p>

                <div className="mt-5 flex flex-col gap-2">
                  {SPOTIFY_HOUSE_TRACKS.map((track) => {
                    const selected = track.id === activeTrack.id;
                    return (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() => setSelectedTrackId(track.id)}
                        className={`audio-row-btn ${selected ? 'is-playing' : ''}`}
                      >
                        <div>
                          <div className="text-[var(--text-sm)] font-medium text-[var(--ink)]">
                            {track.title}
                          </div>
                          <div className="text-[var(--text-sm)] text-[var(--ink-muted)]">
                            {track.artist}
                          </div>
                        </div>
                        <span className="tabular-nums shrink-0 text-[var(--text-sm)] text-[var(--ink-muted)]">
                          {track.bpm} BPM
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[var(--border)] pt-4 text-[var(--text-sm)]">
                <span className="text-[var(--ink-muted)]">
                  {activeTrack.vibe}
                </span>
                <a href="/play/" className="quiet-link shrink-0 text-[var(--ink)]">
                  Abrir no jogo
                  <ArrowUpRight size={14} aria-hidden="true" />
                </a>
              </div>
            </div>

            {/* Mobile Landscape & Windows Desktop cell */}
            <div className="arch-cell flex flex-col justify-between gap-6">
              <div>
                <div className="mb-4 flex items-center justify-between gap-3 text-[var(--text-sm)] text-[var(--ink-muted)]">
                  <span>Browser, Mobile e Desktop</span>
                  <span>Paisagem ergonômica</span>
                </div>

                <h3 className="cell-title">
                  Controles bilaterais no celular ou executável Windows
                </h3>
                <p className="cell-copy">
                  Interface dedicada para celular deitado com polegar esquerdo no
                  carve analógico e direito no salto e hockey stop, ou pacote
                  portátil x64 para Windows.
                </p>

                <div className="mt-5 border border-[var(--border-strong)] bg-[#141414] p-2">
                  <div className="relative aspect-[19.5/9] overflow-hidden border border-[var(--border)] bg-[#0b0b0b]">
                    <img
                      src="./images/hero-pov-descent.png"
                      alt="Prévia do cockpit horizontal de ALPEN no celular em paisagem"
                      className="h-full w-full object-cover opacity-80"
                    />
                    <div
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(16,16,16,0.2) 0%, rgba(16,16,16,0.72) 100%)',
                      }}
                    />
                    <div className="absolute top-3 right-4 left-4 flex items-center justify-between text-[var(--text-sm)]">
                      <span className="tabular-nums bg-[#101010]/85 px-2.5 py-1 text-[var(--ink)]">
                        126 km/h
                      </span>
                      <span className="tabular-nums bg-[#101010]/85 px-2.5 py-1 text-[var(--accent-ice)]">
                        4.280 honra
                      </span>
                    </div>
                    <div className="absolute right-4 bottom-3 left-4 flex items-end justify-between text-[var(--text-sm)]">
                      <span className="flex h-11 w-11 items-center justify-center rounded-full border border-[#5a7382] bg-[#101010]/70 text-[var(--ink)]">
                        Carve
                      </span>
                      <span className="flex h-11 w-11 items-center justify-center rounded-full border border-[#5a7382] bg-[#101010]/70 text-[var(--ink)]">
                        Salto
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
                <span className="text-[var(--text-sm)] text-[var(--ink-muted)]">
                  Versão desktop portátil sem instalador
                </span>
                <button
                  type="button"
                  onClick={onOpenDownload}
                  className="btn-matte btn-matte--sm"
                >
                  <Download size={14} aria-hidden="true" />
                  Baixar Windows (.exe)
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
