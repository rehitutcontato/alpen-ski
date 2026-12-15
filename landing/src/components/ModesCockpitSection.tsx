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
                    <span>ALPEN Sound Deck</span>
                  </div>
                  <span className="tabular-nums text-[var(--text-sm)] text-[var(--ink)]">
                    {activeTrack.bpm} BPM
                  </span>
                </div>

                <h3 className="cell-title">Músicas completas em House, Funk & Hoodtrap</h3>
                <p className="cell-copy">
                  Playlists espelhadas direto no YouTube IFrame API tocando faixas
                  completas sem corte de 30s desde a abertura, com volume dedicado
                  e atalho para abrir suas listas no Spotify.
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
                <a
                  href={`/play/?style=${activeTrack.style}`}
                  className="quiet-link shrink-0 text-[var(--ink)]"
                >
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
                  Interface dedicada para celular em paisagem com pad analógico de
                  carve livre no polegar esquerdo, arco ergonômico no direito e
                  telemetria compacta no topo, ou pacote portátil x64 para Windows.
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
                          'linear-gradient(180deg, rgba(16,16,16,0.22) 0%, rgba(16,16,16,0.74) 100%)',
                      }}
                    />
                    <div className="absolute top-2.5 right-3 left-3 flex items-center justify-between text-[0.75rem]">
                      <span className="tabular-nums border border-[#2f363c] bg-[#101010]/88 px-2.5 py-1 text-[var(--ink)]">
                        126 km/h · +480 HP
                      </span>
                      <span className="border border-[#2f363c] bg-[#101010]/88 px-2 py-1 text-[var(--accent-ice)]">
                        Pausa
                      </span>
                    </div>
                    <div className="absolute right-3 bottom-2.5 left-3 flex items-end justify-between text-[0.7rem]">
                      <span className="flex h-9 w-28 items-center justify-between rounded-[9px] border border-[#5a7382] bg-[#101010]/85 px-2.5 font-medium text-[var(--ink)]">
                        <span>‹</span>
                        <span className="text-[var(--ink-muted)]">Carve</span>
                        <span>›</span>
                      </span>
                      <div className="relative h-14 w-28">
                        <span className="absolute right-0 bottom-0 flex h-9 w-9 items-center justify-center rounded-[9px] border border-[var(--accent-ice)] bg-[#101010]/85 font-semibold text-[var(--ink)]">
                          Ollie
                        </span>
                        <span className="absolute right-11 bottom-0.5 flex h-8 w-11 items-center justify-center rounded-[8px] border border-[#3a3a3a] bg-[#101010]/85 text-[var(--ink-muted)]">
                          Freio
                        </span>
                        <span className="absolute right-11 bottom-10 flex h-7 w-12 items-center justify-center rounded-[8px] border border-[#5a7382] bg-[#101010]/85 text-[var(--ink)]">
                          Impulso
                        </span>
                      </div>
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
