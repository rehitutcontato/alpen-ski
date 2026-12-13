import { useState } from 'react';
import { RulerFrame } from './AlpenOrnaments';
import { ATMOSPHERE_PRESETS, WEATHER_CONDITIONS } from '@/data/alpenData';

export function AtmosphereStageSection() {
  const [activeAtmoId, setActiveAtmoId] =
    useState<(typeof ATMOSPHERE_PRESETS)[number]['id']>('entardecer');
  const [activeWeatherId, setActiveWeatherId] =
    useState<(typeof WEATHER_CONDITIONS)[number]['id']>('neve-firme');

  const activeAtmo =
    ATMOSPHERE_PRESETS.find((item) => item.id === activeAtmoId) ??
    ATMOSPHERE_PRESETS[0];
  const activeWeather =
    WEATHER_CONDITIONS.find((item) => item.id === activeWeatherId) ??
    WEATHER_CONDITIONS[0];

  return (
    <section id="experiencia" className="chapter-section">
      <div className="alpen-shell">
        <div className="mb-12">
          <h2 className="editorial-head">
            Quatro atmosferas na encosta.{' '}
            <span className="editorial-head__muted">
              Do sol glacial de altitude ao breu total guiado pelo capacete.
            </span>
          </h2>
        </div>

        <RulerFrame>
          <div className="arch-frame">
            <div
              className="arch-grid-4"
              role="tablist"
              aria-label="Atmosferas do simulador"
            >
              {ATMOSPHERE_PRESETS.map((atmo) => {
                const selected = atmo.id === activeAtmo.id;
                return (
                  <button
                    key={atmo.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveAtmoId(atmo.id)}
                    className={`chapter-tab ${selected ? 'is-active' : ''}`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-semibold text-[var(--ink)]">
                        {atmo.name}
                      </span>
                      <span className="tabular-nums text-[var(--text-sm)] text-[var(--ink-dim)]">
                        {atmo.timeLabel}
                      </span>
                    </div>
                    <p className="mt-1.5 mb-0 text-[var(--text-sm)] leading-snug text-[var(--ink-muted)]">
                      {atmo.shortDesc}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="relative aspect-video w-full overflow-hidden border-t border-[var(--border)] bg-[#0c0c0c]">
              <img
                src={activeAtmo.backdropImage}
                alt={`${activeAtmo.name}: ${activeAtmo.shortDesc}`}
                className="h-full w-full object-cover"
              />
              <div
                className="pointer-events-none absolute inset-0"
                style={{ background: activeAtmo.tintOverlay }}
              />
            </div>

            <div className="flex flex-col gap-5 border-t border-[var(--border)] bg-[#131313] p-6 sm:flex-row sm:items-center sm:justify-between sm:px-7 sm:py-5">
              <div>
                <p className="m-0 max-w-[56ch] text-[var(--text-body)] leading-relaxed text-[var(--ink)]">
                  {activeAtmo.description}
                </p>
                <p className="mt-1.5 mb-0 text-[var(--text-sm)] text-[var(--accent-ice)]">
                  {activeWeather.label}: {activeWeather.detail}
                </p>
              </div>

              <div
                className="segmented-group w-fit shrink-0"
                role="group"
                aria-label="Condição climática"
              >
                {WEATHER_CONDITIONS.map((weather) => {
                  const isSelected = weather.id === activeWeather.id;
                  return (
                    <button
                      key={weather.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setActiveWeatherId(weather.id)}
                      className={`segmented-btn ${isSelected ? 'is-active' : ''}`}
                    >
                      {weather.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="arch-grid-3 border-t border-[var(--border)]">
              <div className="arch-cell !py-4">
                <div className="text-[var(--text-sm)] text-[var(--ink-muted)]">
                  Visibilidade na encosta
                </div>
                <div className="tabular-nums mt-1 font-semibold text-[var(--ink)]">
                  {activeAtmo.visibility}
                </div>
              </div>
              <div className="arch-cell !py-4">
                <div className="text-[var(--text-sm)] text-[var(--ink-muted)]">
                  Temperatura de superfície
                </div>
                <div className="tabular-nums mt-1 font-semibold text-[var(--ink)]">
                  {activeAtmo.temperature}
                </div>
              </div>
              <div className="arch-cell !py-4">
                <div className="text-[var(--text-sm)] text-[var(--ink-muted)]">
                  Foco do capacete
                </div>
                <div className="tabular-nums mt-1 font-semibold text-[var(--ink)]">
                  {activeAtmo.headlamp}
                </div>
              </div>
            </div>
          </div>
        </RulerFrame>
      </div>
    </section>
  );
}
