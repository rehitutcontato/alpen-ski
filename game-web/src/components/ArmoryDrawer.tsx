import React, { useState } from 'react';
import { Award, Check, Lock, Shield, Sparkles, X } from 'lucide-react';
import { APPAREL_CATALOG, EQUIPMENT_CATALOG } from '../data/catalog';
import { EquipmentCategory, SessionState } from '../types/game';

interface ArmoryDrawerProps {
  open: boolean;
  session: SessionState;
  onClose: () => void;
  onEquipEquipment: (id: string) => void;
  onEquipApparel: (id: string) => void;
}

const CATEGORIES: Array<{ id: EquipmentCategory | 'all'; label: string }> = [
  { id: 'all', label: 'Todos (12)' },
  { id: 'ski', label: 'Esquis' },
  { id: 'snowboard', label: 'Snowboards' },
  { id: 'splitboard', label: 'Splitboards' },
  { id: 'hover', label: 'Hover-Skis' },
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

  if (!open) return null;

  const filteredEq =
    catFilter === 'all'
      ? EQUIPMENT_CATALOG
      : EQUIPMENT_CATALOG.filter((e) => e.category === catFilter);

  return (
    <div className="modal-backdrop">
      <div
        className="alpen-panel custom-scroll"
        style={{
          width: 'min(1040px, 96vw)',
          maxHeight: '90dvh',
          overflowY: 'auto',
          padding: 22,
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <div className="alpen-badge" style={{ marginBottom: 6 }}>
              <Award size={13} color="#38bdf8" />
              <span>WIN-WIN HONOR ARMORY · SEM CUSTO / ZERO PAY-TO-WIN</span>
            </div>
            <h2 style={{ margin: 0, fontSize: '1.3rem' }}>
              Arsenal Alpino — {session.honorPoints.toLocaleString('pt-BR')} Honra Acumulada
            </h2>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              className={`alpen-btn ${tab === 'equipment' ? 'alpen-btn-primary' : ''}`}
              onClick={() => setTab('equipment')}
            >
              Equipamentos (12)
            </button>
            <button
              className={`alpen-btn ${tab === 'apparel' ? 'alpen-btn-primary' : ''}`}
              onClick={() => setTab('apparel')}
            >
              Vestuário de Luxo (5)
            </button>
            <button className="alpen-btn" onClick={onClose}>
              <X size={16} />
            </button>
          </div>
        </div>

        {tab === 'equipment' ? (
          <>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  className={`alpen-btn ${catFilter === c.id ? 'alpen-btn-primary' : ''}`}
                  style={{ padding: '6px 12px', fontSize: '0.78rem' }}
                  onClick={() => setCatFilter(c.id)}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(265px, 1fr))',
                gap: 12,
              }}
            >
              {filteredEq.map((item) => {
                const unlocked =
                  session.unlockedEquipmentIds.includes(item.id) ||
                  session.honorPoints >= item.honorThreshold;
                const equipped = session.equippedEquipmentId === item.id;
                const pct =
                  item.honorThreshold === 0
                    ? 100
                    : Math.min(100, Math.round((session.honorPoints / item.honorThreshold) * 100));

                return (
                  <div
                    key={item.id}
                    className={`alpen-card ${equipped ? 'active' : ''}`}
                    style={{
                      padding: 14,
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 10,
                      opacity: unlocked ? 1 : 0.78,
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <span
                          className="mono"
                          style={{
                            fontSize: '0.68rem',
                            color: item.accentColor,
                            textTransform: 'uppercase',
                          }}
                        >
                          {item.tierLabel}
                        </span>
                        {unlocked ? (
                          <span className="alpen-badge" style={{ color: '#34d399', borderColor: 'rgba(52,211,153,0.4)' }}>
                            <Check size={11} /> Desbloqueado
                          </span>
                        ) : (
                          <span className="alpen-badge">
                            <Lock size={11} /> {item.honorThreshold} HP
                          </span>
                        )}
                      </div>

                      <div style={{ fontWeight: 700, fontSize: '1.02rem' }}>{item.name}</div>
                      <p style={{ margin: '6px 0 10px', fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                        {item.description}
                      </p>

                      {/* Stat Bars */}
                      <div className="mono" style={{ fontSize: '0.7rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, color: '#cbd5e1' }}>
                        <div>VEL MÁX: {item.stats.topSpeed} km/h</div>
                        <div>RAIO R_sc: {item.stats.carveRadiusM}m</div>
                        <div>BORDA: {Math.round(item.stats.edgeGrip * 100)}%</div>
                        <div>POWDER: {Math.round(item.stats.powderFloat * 100)}%</div>
                      </div>
                    </div>

                    {!unlocked ? (
                      <div>
                        <div style={{ height: 5, borderRadius: 99, background: 'rgba(255,255,255,0.08)', overflow: 'hidden', marginBottom: 6 }}>
                          <div style={{ width: `${pct}%`, height: '100%', background: item.accentColor }} />
                        </div>
                        <div className="mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                          Faltam {Math.max(0, item.honorThreshold - session.honorPoints)} de Honra ({pct}%)
                        </div>
                      </div>
                    ) : (
                      <button
                        className={`alpen-btn ${equipped ? 'alpen-btn-primary' : ''}`}
                        onClick={() => onEquipEquipment(item.id)}
                        disabled={equipped}
                      >
                        {equipped ? 'Equipado' : 'Equipar'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
              gap: 12,
            }}
          >
            {APPAREL_CATALOG.map((suit) => {
              const unlocked =
                session.unlockedApparelIds.includes(suit.id) ||
                session.honorPoints >= suit.honorThreshold;
              const equipped = session.equippedApparelId === suit.id;

              return (
                <div
                  key={suit.id}
                  className={`alpen-card ${equipped ? 'active' : ''}`}
                  style={{ padding: 15, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span
                          style={{
                            width: 22,
                            height: 22,
                            borderRadius: 6,
                            background: `linear-gradient(135deg, ${suit.primaryColor} 50%, ${suit.accentColor} 50%)`,
                            border: '1px solid rgba(255,255,255,0.35)',
                          }}
                        />
                        <span className="mono" style={{ fontSize: '0.72rem', color: '#cbd5e1' }}>
                          {suit.brand}
                        </span>
                      </div>
                      {unlocked ? (
                        <span className="alpen-badge" style={{ color: '#34d399' }}>
                          <Shield size={11} /> Liberado
                        </span>
                      ) : (
                        <span className="alpen-badge">
                          <Lock size={11} /> {suit.honorThreshold} HP
                        </span>
                      )}
                    </div>

                    <div style={{ fontWeight: 700, fontSize: '1.05rem', marginBottom: 6 }}>{suit.name}</div>
                    <div className="alpen-badge" style={{ marginBottom: 8, color: '#fde68a', borderColor: 'rgba(245,158,11,0.35)' }}>
                      <Sparkles size={11} color="#f59e0b" />
                      <span>{suit.perkLabel}</span>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                      {suit.description}
                    </p>
                  </div>

                  <button
                    className={`alpen-btn ${equipped ? 'alpen-btn-primary' : ''}`}
                    disabled={!unlocked || equipped}
                    onClick={() => onEquipApparel(suit.id)}
                  >
                    {!unlocked ? `Requer ${suit.honorThreshold} Honra` : equipped ? 'Traje em Uso' : 'Vestir Traje'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
