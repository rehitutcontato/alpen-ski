import { useState } from 'react';
import { ATMOSPHERE_PRESETS, WEATHER_CONDITIONS } from '../data/alpenData';

export function WorldAtmosphereSection() {
  const [selectedAtmoId, setSelectedAtmoId] = useState<
    (typeof ATMOSPHERE_PRESETS)[number]['id']
  >('entardecer');
  const [selectedWeatherId, setSelectedWeatherId] = useState<
    (typeof WEATHER_CONDITIONS)[number]['id']
  >('neve-firme');

  const activeAtmo =
    ATMOSPHERE_PRESETS.find((item) => item.id === selectedAtmoId) ??
    ATMOSPHERE_PRESETS[0];
  const activeWeather =
    WEATHER_CONDITIONS.find((w) => w.id === selectedWeatherId) ??
    WEATHER_CONDITIONS[0];

  return (
    <section className="section-block section-block--world" id="mundo">
      <div className="section-header">
        <div>
          <div className="eyebrow-badge">02 · MUNDO PROCEDURAL INFINITO</div>
          <h2 className="section-title">
            Montanha sem bordas. Risco real.
          </h2>
          <p className="section-lead">
            Geração determinística em chunks estilo Minecraft com Floating
            Origin e Chunk Pooling: desça para sempre entre florestas de
            pinheiros, fendas glaciais e predadores alpinos.
          </p>
        </div>
        <div className="elevation-pill world-elevation-badge">
          ZONA 02 · 2.680m → 1.780m
        </div>
      </div>

      <div className="world-layout">
        <div className="frost-panel scroll-reveal">
          <div className="mono-tag" style={{ marginBottom: '0.6rem' }}>
            SELETOR INTERATIVO DE ATMOSFERA (4 MODOS)
          </div>

          <div className="atmosphere-switcher" role="tablist" aria-label="Atmosferas do jogo">
            {ATMOSPHERE_PRESETS.map((atmo) => {
              const isActive = atmo.id === activeAtmo.id;
              return (
                <button
                  key={atmo.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`atmo-tab ${isActive ? 'is-active' : ''}`}
                  onClick={() => setSelectedAtmoId(atmo.id)}
                >
                  <strong>{atmo.name}</strong>
                  <span>{atmo.code.split('·')[0].trim()}</span>
                </button>
              );
            })}
          </div>

          <div
            className="atmosphere-viewport"
            style={{ backgroundImage: `url(${activeAtmo.backdropImage})` }}
          >
            <div
              className="atmosphere-viewport__tint"
              style={{ background: activeAtmo.tintGradient }}
            />
            <div className="atmosphere-viewport__content">
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  gap: '0.8rem',
                  alignItems: 'center',
                }}
              >
                <div>
                  <span className="mono-tag" style={{ color: 'var(--accent-ice)' }}>
                    {activeAtmo.code}
                  </span>
                  <h3 style={{ margin: '0.25rem 0 0', fontSize: '1.45rem' }}>
                    {activeAtmo.name} — {activeAtmo.skyNote}
                  </h3>
                </div>

                <div className="weather-pills">
                  {WEATHER_CONDITIONS.map((weather) => (
                    <button
                      key={weather.id}
                      type="button"
                      className={`weather-pill ${
                        selectedWeatherId === weather.id ? 'is-active' : ''
                      }`}
                      onClick={() => setSelectedWeatherId(weather.id)}
                    >
                      {weather.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p
                  style={{
                    margin: '0 0 1rem',
                    maxWidth: '56ch',
                    color: 'var(--text-primary)',
                    fontSize: '0.94rem',
                  }}
                >
                  {activeAtmo.description}{' '}
                  <span style={{ color: 'var(--accent-ice)' }}>
                    [{activeWeather.label}: {activeWeather.detail}]
                  </span>
                </p>

                <div className="atmo-telemetry-grid">
                  <div className="atmo-telemetry-cell">
                    <span>VISIBILIDADE</span>
                    <strong>{activeAtmo.visibility}</strong>
                  </div>
                  <div className="atmo-telemetry-cell">
                    <span>TEMPERATURA</span>
                    <strong>{activeAtmo.temperature}</strong>
                  </div>
                  <div className="atmo-telemetry-cell">
                    <span>HEADLAMP</span>
                    <strong>{activeAtmo.headlamp}</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="hazard-stack scroll-reveal">
          <article className="hazard-card">
            <span className="hazard-card__code">ALERTA DE TERRENO · LETHAL</span>
            <h3>Glacier Crevasse — A Vala Enorme</h3>
            <p>
              Uma fenda glacial colossal atravessa o setor intermediário. Se
              entrar lento demais, a gravidade cobra a conta na hora. É preciso
              linha limpa, velocidade de ataque e salto comprometido para cruzar.
            </p>
          </article>

          <article className="hazard-card hazard-card--amber">
            <span className="hazard-card__code">AMEAÇA BIOLÓGICA · ROAMING</span>
            <h3>Ursos Alpinos na Floresta</h3>
            <p>
              Ursos pardos patrulham clareiras entre pinheiros em alta densidade.
              Leia o terreno, escute o rugido no áudio espacial e desvie em
              carving fechado antes do impacto.
            </p>
          </article>

          <div className="chunk-spec-card">
            <span className="mono-tag">ARQUITETURA ANTI-LAG</span>
            <ul>
              <li>Chunks determinísticos multi-ruído sem memória infinita</li>
              <li>Floating Origin: precisão numérica perfeita após 50+ km</li>
              <li>InstancedMesh para pinheiros, portões e cones de treino</li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
