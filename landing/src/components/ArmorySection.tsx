import { useState } from 'react';
import { ARMORY_CATEGORIES, HONOR_PILLARS } from '@/data/alpenData';

export function ArmorySection() {
  const [activeCatId, setActiveCatId] =
    useState<(typeof ARMORY_CATEGORIES)[number]['id']>('ski');

  const activeCategory =
    ARMORY_CATEGORIES.find((cat) => cat.id === activeCatId) ??
    ARMORY_CATEGORIES[0];

  const gridClass =
    activeCategory.items.length === 3 ? 'arch-grid-3' : 'arch-grid-2';

  return (
    <section id="arsenal" className="chapter-section">
      <div className="alpen-shell">
        <div className="mb-12">
          <h2 className="editorial-head">
            Do básico ao protótipo.{' '}
            <span className="editorial-head__muted">
              Desbloqueie equipamentos e alta costura alpina por mérito na pista.
            </span>
          </h2>
        </div>

        <div className="arch-frame">
          <div
            className="flex flex-wrap border-b border-[var(--border)] bg-[#101010]"
            role="tablist"
            aria-label="Categorias do arsenal"
          >
            {ARMORY_CATEGORIES.map((category) => {
              const selected = category.id === activeCategory.id;
              return (
                <button
                  key={category.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveCatId(category.id)}
                  className={`chapter-tab flex-1 basis-[150px] border-r border-b border-[var(--border)] last:border-r-0 sm:border-b-0 ${
                    selected ? 'is-active' : ''
                  }`}
                >
                  <span className="font-semibold">{category.label}</span>
                </button>
              );
            })}
          </div>

          <div className="border-b border-[var(--border)] bg-[#131313] px-6 py-4">
            <p className="m-0 text-[var(--text-body)] text-[var(--ink-muted)]">
              {activeCategory.tagline}
            </p>
          </div>

          <div className={gridClass}>
            {activeCategory.items.map((item) => (
              <article
                key={item.id}
                className="arch-cell flex flex-col justify-between gap-6"
              >
                <div>
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-[var(--text-sm)] text-[var(--ink-muted)]">
                    <span>{item.tierLabel}</span>
                    <span className="tabular-nums font-medium text-[var(--ink)]">
                      {item.honorThreshold === 0
                        ? 'Liberado'
                        : `${item.honorThreshold.toLocaleString('pt-BR')} honra`}
                    </span>
                  </div>

                  <h3 className="cell-title mt-3">{item.name}</h3>
                  <p className="cell-copy">{item.description}</p>
                </div>

                <div className="flex flex-col gap-3 border-t border-[var(--border)] pt-4">
                  {item.stats.map((stat) => (
                    <div key={stat.label}>
                      <div className="mb-1 flex items-center justify-between text-[var(--text-sm)]">
                        <span className="text-[var(--ink-muted)]">
                          {stat.label}
                        </span>
                        <span className="tabular-nums font-medium text-[var(--ink)]">
                          {stat.display}
                        </span>
                      </div>
                      <div className="spec-meter-track">
                        <div
                          className={`spec-meter-fill ${
                            stat.pct >= 94 ? 'spec-meter-fill--ice' : ''
                          }`}
                          style={{ width: `${stat.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </div>

          <div className="arch-grid-4 border-t border-[var(--border)]">
            {HONOR_PILLARS.map((pillar) => (
              <div key={pillar.title} className="arch-cell arch-cell--elevated">
                <h3 className="cell-title">{pillar.title}</h3>
                <p className="mt-1.5 mb-0 text-[var(--text-sm)] leading-relaxed text-[var(--ink-muted)]">
                  {pillar.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
