import React, { useState } from 'react';
import { Check, Lock, Sparkles, X } from 'lucide-react';
import { APPAREL_CATALOG, EQUIPMENT_CATALOG } from '../data/catalog';
import { EquipmentCategory, SessionState } from '../types/game';
import { GearViewer3D } from './GearViewer3D';

interface ArmoryDrawerProps {
  open: boolean;
  session: SessionState;
  onClose: () => void;
  onEquipEquipment: (id: string) => void;
  onEquipApparel: (id: string) => void;
}

const CATEGORIES: Array<{ id: EquipmentCategory | 'all'; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'ski', label: 'Esquis' },
  { id: 'snowboard', label: 'Snowboards' },
  { id: 'splitboard', label: 'Splitboards' },
  { id: 'hover', label: 'Hover-Skis' },
  { id: 'jetboard', label: 'Jato' },
  { id: 'skates', label: 'Patins' },
  { id: 'rollerjet', label: 'Roller-Jet' },
  { id: 'snowskate', label: 'Snowskate' },
  { id: 'monoski', label: 'Monoski' },
  { id: 'sawboard', label: 'Saw-Board' },
];

export const ArmoryDrawer: React.FC<ArmoryDrawerProps> = ({
  open,
  session,
  onClose,
  onEquipEquipment,
  onEquipApparel,
}) => {
  const [tab, setTab] = useState<'equipment' | 'apparel'>('equipment');
  const [catFilter, setCatFilter] = useState<EquipmentCategory | 'all'>('all');
  const [previewId, setPreviewId] = useState<string>(EQUIPMENT_CATALOG[0].id);

  if (!open) return null;

  const filteredEq =
    catFilter === 'all'
      ? EQUIPMENT_CATALOG
      : EQUIPMENT_CATALOG.filter((e) => e.category === catFilter);

  return (
    <div className="modal-backdrop">
      <div className="modal-sheet" style={{ width: 'min(1040px, 96vw)' }}>
        <div className="modal-header" style={{ flexWrap: 'wrap' }}>
          <div>
            <h2 className="display-title" style={{ fontSize: '1.35rem' }}>
              Arsenal alpino
            </h2>
            <div className="tabular" style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: 2 }}>
              <strong style={{ color: 'var(--accent-ice)' }}>
                {session.honorPoints.toLocaleString('pt-BR')} honra
              </strong>{' '}
              acumulada · Win-Win sem descontos
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="segmented-group" role="tablist" aria-label="Seções do arsenal">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'equipment'}
                className={`segmented-btn ${tab === 'equipment' ? 'is-active' : ''}`}
                onClick={() => setTab('equipment')}
              >
                Equipamentos ({EQUIPMENT_CATALOG.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'apparel'}
                className={`segmented-btn ${tab === 'apparel' ? 'is-active' : ''}`}
                onClick={() => setTab('apparel')}
              >
                Alta Costura (5)
              </button>
            </div>
            <button
              type="button"
              className="alpen-btn alpen-btn-icon"
              onClick={onClose}
              aria-label="Fechar arsenal"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="modal-body custom-scroll">
          {tab === 'equipment' ? (
            <>
              <div className="segmented-group" role="group" aria-label="Filtrar categoria" style={{ width: 'fit-content' }}>
                {CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={catFilter === c.id}
                    className={`segmented-btn ${catFilter === c.id ? 'is-active' : ''}`}
                    onClick={() => setCatFilter(c.id)}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              {(() => {
                const pv = EQUIPMENT_CATALOG.find((e) => e.id === previewId) ?? EQUIPMENT_CATALOG[0];
                const pvUnlocked =
                  session.unlockedEquipmentIds.includes(pv.id) || session.honorPoints >= pv.honorThreshold;
                const bars: Array<[string, number | undefined]> = [
                  ['Velocidade', pv.ratings?.speed],
                  ['Manobrabilidade', pv.ratings?.handling],
                  ['Estabilidade', pv.ratings?.stability],
                  ['Pulo', pv.ratings?.jump],
                ];
                return (
                  <section
                    aria-label="Visualização 3D do equipamento"
                    style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16, margin: '14px 0' }}
                  >
                    <GearViewer3D item={pv} />
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>{pv.tierLabel}</div>
                      <h3 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--ink)' }}>{pv.name}</h3>
                      <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ink-muted)', lineHeight: 1.45 }}>{pv.description}</p>
                      {pv.ability && (
                        <div style={{ fontSize: '0.8rem', color: 'var(--ink)' }}>
                          <strong style={{ color: 'var(--accent-ice)' }}>
                            <Sparkles size={12} aria-hidden="true" /> {pv.ability.name}
                          </strong>{' '}
                          — {pv.ability.text}
                        </div>
                      )}
                      {pv.ratings &&
                        bars.map(([label, v]) => (
                          <div key={label}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem' }}>
                              <span style={{ color: 'var(--ink-muted)' }}>{label}</span>
                              <span className="tabular">{v}/10</span>
                            </div>
                            <div className="spec-meter-track">
                              <div className={`spec-meter-fill ${(v ?? 0) >= 9 ? 'spec-meter-fill--ice' : ''}`} style={{ width: `${(v ?? 0) * 10}%` }} />
                            </div>
                          </div>
                        ))}
                      <div className="tabular" style={{ fontSize: '0.8rem', color: pvUnlocked ? 'var(--status-ok)' : 'var(--ink)' }}>
                        {pvUnlocked ? 'Liberado' : `Requer ${pv.honorThreshold.toLocaleString('pt-BR')} honra (não é descontada)`}
                      </div>
                    </div>
                  </section>
                );
              })()}

              <div className="armory-grid">
                {filteredEq.map((item) => {
                  const unlocked =
                    session.unlockedEquipmentIds.includes(item.id) ||
                    session.honorPoints >= item.honorThreshold;
                  const equipped = session.equippedEquipmentId === item.id;
                  const pct =
                    item.honorThreshold === 0
                      ? 100
                      : Math.min(100, Math.round((session.honorPoints / item.honorThreshold) * 100));

                  const speedPct = Math.min(100, Math.round((item.stats.topSpeed / 168) * 100));
                  const gripPct = Math.min(100, Math.round((item.stats.edgeGrip / 1.35) * 100));
                  const powderPct = Math.min(100, Math.round((item.stats.powderFloat / 1.55) * 100));

                  return (
                    <article
                      key={item.id}
                      className="arch-cell"
                      style={{
                        backgroundColor: equipped ? '#161a1d' : 'var(--bg)',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: 14,
                        opacity: unlocked ? 1 : 0.78,
                      }}
                    >
                      <div>
                        <button
                          type="button"
                          className="alpen-btn"
                          style={{ width: '100%', marginBottom: 8 }}
                          aria-pressed={previewId === item.id}
                          onClick={() => setPreviewId(item.id)}
                        >
                          {previewId === item.id ? 'Em visualização 3D' : 'Ver em 3D'}
                        </button>
                        <div
                          className="tabular"
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'baseline',
                            gap: 8,
                            fontSize: '0.76rem',
                            color: 'var(--ink-muted)',
                          }}
                        >
                          <span>{item.tierLabel}</span>
                          <span style={{ color: unlocked ? 'var(--status-ok)' : 'var(--ink)', fontWeight: 500 }}>
                            {unlocked ? (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                <Check size={12} aria-hidden="true" /> Liberado
                              </span>
                            ) : (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                <Lock size={11} aria-hidden="true" /> {item.honorThreshold.toLocaleString('pt-BR')} HP
                              </span>
                            )}
                          </span>
                        </div>

                        <h3 style={{ margin: '8px 0 0', fontSize: '1rem', fontWeight: 600, color: 'var(--ink)' }}>
                          {item.name}
                        </h3>
                        <p style={{ margin: '6px 0 12px', fontSize: '0.8rem', color: 'var(--ink-muted)', lineHeight: 1.45 }}>
                          {item.description}
                        </p>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, borderTop: '1px solid var(--border)', paddingTop: 10 }}>
                          {[
                            { label: 'Velocidade final', val: `${item.stats.topSpeed} km/h`, pct: speedPct },
                            { label: 'Aderência de borda', val: `${Math.round(item.stats.edgeGrip * 100)}%`, pct: gripPct },
                            { label: 'Flutuação powder', val: `${Math.round(item.stats.powderFloat * 100)}%`, pct: powderPct },
                          ].map((st) => (
                            <div key={st.label}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', marginBottom: 4 }}>
                                <span style={{ color: 'var(--ink-muted)' }}>{st.label}</span>
                                <span className="tabular" style={{ fontWeight: 500, color: 'var(--ink)' }}>{st.val}</span>
                              </div>
                              <div className="spec-meter-track">
                                <div
                                  className={`spec-meter-fill ${st.pct >= 90 ? 'spec-meter-fill--ice' : ''}`}
                                  style={{ width: `${st.pct}%` }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {!unlocked ? (
                        <div>
                          <div className="spec-meter-track">
                            <div className="spec-meter-fill spec-meter-fill--ice" style={{ width: `${pct}%` }} />
                          </div>
                          <div className="tabular" style={{ fontSize: '0.74rem', color: 'var(--ink-dim)', marginTop: 6 }}>
                            Faltam {Math.max(0, item.honorThreshold - session.honorPoints).toLocaleString('pt-BR')} honra ({pct}%)
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className={`alpen-btn ${equipped ? 'alpen-btn-primary' : ''}`}
                          style={{ width: '100%' }}
                          onClick={() => onEquipEquipment(item.id)}
                          disabled={equipped}
                        >
                          {equipped ? 'Equipado' : 'Equipar'}
                        </button>
                      )}
                    </article>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="armory-grid">
              {APPAREL_CATALOG.map((suit) => {
                const unlocked =
                  session.unlockedApparelIds.includes(suit.id) ||
                  session.honorPoints >= suit.honorThreshold;
                const equipped = session.equippedApparelId === suit.id;

                return (
                  <article
                    key={suit.id}
                    className="arch-cell"
                    style={{
                      backgroundColor: equipped ? '#161a1d' : 'var(--bg)',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 14,
                      opacity: unlocked ? 1 : 0.8,
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span
                            style={{
                              width: 18,
                              height: 18,
                              borderRadius: 2,
                              background: `linear-gradient(135deg, ${suit.primaryColor} 50%, ${suit.accentColor} 50%)`,
                              border: '1px solid var(--border-strong)',
                            }}
                          />
                          <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>{suit.brand}</span>
                        </div>
                        <span className="tabular" style={{ fontSize: '0.76rem', color: unlocked ? 'var(--status-ok)' : 'var(--ink-muted)' }}>
                          {unlocked ? 'Liberado' : `${suit.honorThreshold.toLocaleString('pt-BR')} HP`}
                        </span>
                      </div>

                      <h3 style={{ margin: '10px 0 4px', fontSize: '1rem', fontWeight: 600, color: 'var(--ink)' }}>
                        {suit.name}
                      </h3>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.78rem', color: 'var(--accent-ice)', marginBottom: 8 }}>
                        <Sparkles size={12} aria-hidden="true" />
                        <span>{suit.perkLabel}</span>
                      </div>
                      <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--ink-muted)', lineHeight: 1.45 }}>
                        {suit.description}
                      </p>
                    </div>

                    <button
                      type="button"
                      className={`alpen-btn ${equipped ? 'alpen-btn-primary' : ''}`}
                      style={{ width: '100%' }}
                      disabled={!unlocked || equipped}
                      onClick={() => onEquipApparel(suit.id)}
                    >
                      {!unlocked
                        ? `Requer ${suit.honorThreshold.toLocaleString('pt-BR')} honra`
                        : equipped
                          ? 'Traje em uso'
                          : 'Vestir traje'}
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
