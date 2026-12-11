import { useState } from 'react';
import { ARMORY_CATEGORIES } from '../data/alpenData';

export function ArmoryHonorSection() {
  const [activeCatId, setActiveCatId] = useState<
    (typeof ARMORY_CATEGORIES)[number]['id']
  >('skis');

  const activeCategory =
    ARMORY_CATEGORIES.find((cat) => cat.id === activeCatId) ??
    ARMORY_CATEGORIES[0];

  return (
    <section className="section-block section-block--armory" id="armory">
      <div className="section-header">
        <div>
          <div className="eyebrow-badge">03 · ARMORY & WIN-WIN HONOR SYSTEM</div>
          <h2 className="section-title">
            Do Básico ao Monster. Sem Pay-to-Win.
          </h2>
          <p className="section-lead">
            Desbloqueie equipamentos de engenharia suíça e protótipos de levitação
            apenas acumulando honra na pista — quedas nunca tiram pontos.
          </p>
        </div>
        <div className="elevation-pill">PROGRESSÃO POR DIGNIDADE</div>
      </div>

      <div className="frost-panel scroll-reveal">
        <div className="armory-tabs" role="tablist" aria-label="Categorias de equipamento">
          {ARMORY_CATEGORIES.map((category) => (
            <button
              key={category.id}
              type="button"
              role="tab"
              aria-selected={category.id === activeCategory.id}
              className={`armory-tab ${
                category.id === activeCategory.id ? 'is-active' : ''
              }`}
              onClick={() => setActiveCatId(category.id)}
            >
              {category.label}
            </button>
          ))}
        </div>

        <p
          style={{
            margin: '0 0 1.25rem',
            color: 'var(--text-secondary)',
            fontSize: '0.96rem',
          }}
        >
          {activeCategory.tagline}
        </p>

        <div className="armory-grid">
          {activeCategory.tiers.map((item) => (
            <article
              key={item.name}
              className={`gear-tier-card ${
                item.tier === 'MONSTER' ? 'gear-tier-card--monster' : ''
              }`}
            >
              <div>
                <div className="gear-tier-card__head">
                  <span className="tier-chip">{item.tier}</span>
                  <span className="mono-tag">{item.craftRef}</span>
                </div>
                <h3>{item.name}</h3>
                <p>{item.description}</p>
              </div>

              <div className="gear-stat-bars">
                {item.stats.map((stat) => (
                  <div key={stat.label} className="gear-stat-row">
                    <span>{stat.label}</span>
                    <div className="gear-stat-track">
                      <div
                        className="gear-stat-fill"
                        style={{ width: `${stat.value}%` }}
                      />
                    </div>
                    <span style={{ textAlign: 'right' }}>{stat.value}</span>
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>

        <div className="honor-banner">
          <div>
            <span className="mono-tag" style={{ color: 'var(--accent-emerald)' }}>
              WIN-WIN HONOR SYSTEM
            </span>
            <h3>Errar faz parte da montanha. Sua honra só sobe.</h3>
            <p>
              Em ALPEN não existe microtransação nem punição frustrante de
              pontos. Cada metro em linha limpa, salto 180°/360° ou travessia da
              Vala Enorme soma Honra permanente na sessão.
            </p>
          </div>

          <div className="honor-pillars">
            <div className="honor-pillar">
              <strong>0 DEDUÇÕES</strong>
              <span>Quedas reiniciam seu ritmo, nunca zeram sua conquista.</span>
            </div>
            <div className="honor-pillar">
              <strong>100% MÉRITO</strong>
              <span>Skis, Hover-Skis e grifes liberados por técnica pura.</span>
            </div>
            <div className="honor-pillar">
              <strong>PERKS REAIS</strong>
              <span>Vestuário técnico reduz arrasto e amplia manobras.</span>
            </div>
            <div className="honor-pillar">
              <strong>SAIU PERDEU</strong>
              <span>Persistência local em sessionStorage para runs diretas.</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
