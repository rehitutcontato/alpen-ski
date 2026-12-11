import React, { useState } from 'react';
import {
  CheckCircle2,
  CloudSnow,
  Compass,
  Flag,
  GraduationCap,
  Moon,
  Play,
  Radio,
  Shield,
  Sun,
  Sunset,
  Trophy,
  Users,
} from 'lucide-react';
import {
  ACADEMY_MISSIONS,
  getApparelById,
  getEquipmentById,
} from '../data/catalog';
import {
  CompetitionSubEvent,
  GameMode,
  MissionId,
  RunConfig,
  SessionState,
  TimeOfDay,
  WeatherType,
} from '../types/game';

interface ModeSelectHubProps {
  session: SessionState;
  onUpdatePlayerName: (name: string) => void;
  onUpdateEnvPrefs: (time: TimeOfDay, weather: WeatherType) => void;
  onStartRun: (config: RunConfig) => void;
  onOpenArmory: () => void;
}

const TIME_OPTIONS: Array<{ id: TimeOfDay; label: string; desc: string; icon: React.ReactNode }> = [
  { id: 'dia', label: 'Dia Alpino', desc: 'Sol nítido de altitude', icon: <Sun size={15} color="#fbbf24" /> },
  { id: 'entardecer', label: 'Entardecer', desc: 'Hora dourada cênica', icon: <Sunset size={15} color="#fb923c" /> },
  { id: 'noite-iluminada', label: 'Noite Iluminada', desc: 'Refletores de pista', icon: <Moon size={15} color="#60a5fa" /> },
  { id: 'noite-tenebrosa', label: 'Noite Tenebrosa', desc: 'Lanterna de capacete', icon: <Moon size={15} color="#94a3b8" /> },
];

const WEATHER_OPTIONS: Array<{ id: WeatherType; label: string; desc: string }> = [
  { id: 'sol', label: 'Céu Limpo', desc: 'Visibilidade máxima' },
  { id: 'neve-firme', label: 'Neve Firme', desc: 'Placas de gelo vivo' },
  { id: 'nevasca', label: 'Nevasca', desc: 'Vento forte e neblina' },
];

const SUB_EVENTS: Array<{ id: CompetitionSubEvent; label: string; desc: string }> = [
  { id: 'slalom-time', label: 'Slalom Cronometrado', desc: '18 portões contra o relógio + rivais' },
  { id: 'freestyle-jam', label: 'Freestyle Trick Jam', desc: '90s de saltos, giros e grabs máximos' },
  { id: 'endless-attack', label: 'Endless Score Attack', desc: 'Sobrevivência infinita & ranking ao vivo' },
];

export const ModeSelectHub: React.FC<ModeSelectHubProps> = ({
  session,
  onUpdatePlayerName,
  onUpdateEnvPrefs,
  onStartRun,
  onOpenArmory,
}) => {
  const [activeTab, setActiveTab] = useState<GameMode>('academy');
  const [selectedMission, setSelectedMission] = useState<MissionId>('M1');
  const [subEvent, setSubEvent] = useState<CompetitionSubEvent>('slalom-time');
  const [roomCode, setRoomCode] = useState('ALPEN-01');

  const eq = getEquipmentById(session.equippedEquipmentId);
  const ap = getApparelById(session.equippedApparelId);

  const eventLeaderboard = session.leaderboard
    .filter((e) => e.event === subEvent)
    .sort((a, b) =>
      subEvent === 'slalom-time'
        ? (a.timeSec ?? 999) - (b.timeSec ?? 999)
        : b.score - a.score
    )
    .slice(0, 6);

  const launch = () => {
    onStartRun({
      mode: activeTab,
      missionId: activeTab === 'academy' ? selectedMission : undefined,
      subEvent: activeTab === 'competition' ? subEvent : undefined,
      roomCode: activeTab === 'competition' ? roomCode : undefined,
      timeOfDay: activeTab === 'academy' ? 'dia' : session.preferredTime,
      weather: activeTab === 'academy' ? 'sol' : session.preferredWeather,
    });
  };

  const backdropImg =
    activeTab === 'free' && session.preferredTime === 'entardecer'
      ? './images/scroll-resort-golden.png'
      : activeTab === 'free' &&
          (session.preferredTime === 'noite-iluminada' || session.preferredTime === 'noite-tenebrosa')
        ? './images/scroll-night-headlamp.png'
        : './images/hero-pov-descent.png';

  return (
    <main className="hub-scroll" style={{ position: 'relative' }}>
      <div
        className="hub-backdrop"
        style={{ backgroundImage: `url(${backdropImg})` }}
        aria-hidden="true"
      />
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          maxWidth: 1180,
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        {/* Mode Switcher Tabs */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 10,
          }}
        >
          {[
            {
              id: 'academy' as const,
              title: '1. Aprendizado (Ski Academy)',
              sub: `${session.completedMissions.length}/6 Missões · Treino Real`,
              icon: <GraduationCap size={18} color="#38bdf8" />,
            },
            {
              id: 'competition' as const,
              title: '2. Competição & Online',
              sub: 'Rivais IA + P2P WebRTC / Multi-Aba',
              icon: <Trophy size={18} color="#f59e0b" />,
            },
            {
              id: 'free' as const,
              title: '3. Free Mode (Infinito)',
              sub: '5 Biomas · Vala Enorme · Clima & Luz',
              icon: <Compass size={18} color="#10b981" />,
            },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`alpen-card ${activeTab === tab.id ? 'active' : ''}`}
              style={{
                padding: '14px 16px',
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                textAlign: 'left',
                color: 'inherit',
                cursor: 'pointer',
              }}
            >
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 10,
                  background: 'rgba(255,255,255,0.06)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {tab.icon}
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>{tab.title}</div>
                <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                  {tab.sub}
                </div>
              </div>
            </button>
          ))}
        </div>

        {/* Mode Content + Right Launch Column */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1.85fr) minmax(290px, 1fr)',
            gap: 16,
            alignItems: 'start',
          }}
        >
          {/* Left Panel: Mode Specific Options */}
          <section className="alpen-panel" style={{ padding: 18 }}>
            {activeTab === 'academy' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Ski Academy — Progressão Alpina</h2>
                    <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                      Domine técnica real da cunha às manobras de park e ganhe Honra para liberar o arsenal.
                    </p>
                  </div>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
                    gap: 10,
                  }}
                >
                  {ACADEMY_MISSIONS.map((m) => {
                    const done = session.completedMissions.includes(m.id);
                    const selected = selectedMission === m.id;
                    return (
                      <button
                        key={m.id}
                        onClick={() => setSelectedMission(m.id)}
                        className={`alpen-card ${selected ? 'active' : ''}`}
                        style={{
                          padding: 13,
                          textAlign: 'left',
                          color: 'inherit',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span className="alpen-badge">{m.code}</span>
                          <span className="mono" style={{ fontSize: '0.72rem', color: done ? '#34d399' : '#38bdf8', display: 'flex', alignItems: 'center', gap: 4 }}>
                            {done && <CheckCircle2 size={13} />}
                            +{m.honorReward} HP
                          </span>
                        </div>
                        <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>{m.title}</div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                          {m.briefing}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {activeTab === 'competition' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Competição & P2P Online</h2>
                  <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                    Entre sem senha apenas com seu nome, corra contra fantasmas de IA e desafie amigos via código de sala WebRTC ou outra aba.
                  </p>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10 }}>
                  <div>
                    <label className="mono" style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', display: 'block', marginBottom: 5 }}>
                      NOME DE PILOTO (SEM LOGIN)
                    </label>
                    <input
                      className="alpen-input"
                      value={session.playerName}
                      maxLength={20}
                      onChange={(e) => onUpdatePlayerName(e.target.value)}
                      placeholder="Piloto Alpino"
                    />
                  </div>
                  <div>
                    <label className="mono" style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', display: 'block', marginBottom: 5 }}>
                      CÓDIGO DA SALA P2P (PEERJS + MULTI-ABA)
                    </label>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input
                        className="alpen-input mono"
                        value={roomCode}
                        maxLength={14}
                        onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                        placeholder="ALPEN-01"
                      />
                      <span className="alpen-badge" title="Sincronização P2P + BroadcastChannel pronta">
                        <Radio size={13} color="#10b981" /> P2P
                      </span>
                    </div>
                  </div>
                </div>

                {/* Sub-Events */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: 10 }}>
                  {SUB_EVENTS.map((ev) => (
                    <button
                      key={ev.id}
                      onClick={() => setSubEvent(ev.id)}
                      className={`alpen-card ${subEvent === ev.id ? 'active' : ''}`}
                      style={{ padding: 12, textAlign: 'left', color: 'inherit', cursor: 'pointer' }}
                    >
                      <div style={{ fontWeight: 700, fontSize: '0.9rem', marginBottom: 4 }}>{ev.label}</div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>{ev.desc}</div>
                    </button>
                  ))}
                </div>

                {/* Leaderboard Preview */}
                <div className="alpen-card" style={{ padding: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, fontSize: '0.8rem', fontWeight: 700 }}>
                    <Users size={14} color="#f59e0b" />
                    <span>RANKING DA SESSÃO — {SUB_EVENTS.find((s) => s.id === subEvent)?.label.toUpperCase()}</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                    {eventLeaderboard.map((row, idx) => (
                      <div
                        key={row.id}
                        className="mono"
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: '0.76rem',
                          padding: '5px 8px',
                          borderRadius: 7,
                          background: row.isAI ? 'rgba(255,255,255,0.03)' : 'rgba(56,189,248,0.12)',
                        }}
                      >
                        <span>
                          #{idx + 1} {row.name} <span style={{ color: 'var(--text-muted)' }}>({row.equipmentName})</span>
                        </span>
                        <span style={{ color: '#7dd3fc' }}>
                          {subEvent === 'slalom-time' && row.timeSec ? `${row.timeSec.toFixed(2)}s` : `${row.score} pts`}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'free' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Free Mode — Montanha Procedural Infinita</h2>
                  <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                    Explore os 5 biomas contínuos (Resort, Floresta, Freestyle Park, Vala Enorme e Bear Ridge) com clima e iluminação livres.
                  </p>
                </div>

                <div>
                  <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginBottom: 8 }}>
                    HORÁRIO & ILUMINAÇÃO
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8 }}>
                    {TIME_OPTIONS.map((t) => (
                      <button
                        key={t.id}
                        onClick={() => onUpdateEnvPrefs(t.id, session.preferredWeather)}
                        className={`alpen-card ${session.preferredTime === t.id ? 'active' : ''}`}
                        style={{ padding: 11, textAlign: 'left', color: 'inherit', cursor: 'pointer' }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: '0.86rem' }}>
                          {t.icon}
                          <span>{t.label}</span>
                        </div>
                        <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', marginTop: 4 }}>{t.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginBottom: 8 }}>
                    CONDIÇÃO CLIMÁTICA & NEVE
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 8 }}>
                    {WEATHER_OPTIONS.map((w) => (
                      <button
                        key={w.id}
                        onClick={() => onUpdateEnvPrefs(session.preferredTime, w.id)}
                        className={`alpen-card ${session.preferredWeather === w.id ? 'active' : ''}`}
                        style={{ padding: 11, textAlign: 'left', color: 'inherit', cursor: 'pointer' }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: '0.86rem' }}>
                          <CloudSnow size={15} color="#38bdf8" />
                          <span>{w.label}</span>
                        </div>
                        <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', marginTop: 4 }}>{w.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Right Panel: Active Loadout & Drop-in CTA */}
          <aside className="alpen-panel" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                SETUP ATIVO
              </span>
              <button className="alpen-btn" style={{ padding: '5px 10px', fontSize: '0.74rem' }} onClick={onOpenArmory}>
                <Shield size={13} color="#38bdf8" /> Trocar
              </button>
            </div>

            <div className="alpen-card" style={{ padding: 12 }}>
              <div className="mono" style={{ fontSize: '0.68rem', color: eq.accentColor }}>{eq.tierLabel}</div>
              <div style={{ fontWeight: 700, fontSize: '1.02rem', margin: '3px 0' }}>{eq.name}</div>
              <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                VEL {eq.stats.topSpeed} km/h · R_sc {eq.stats.carveRadiusM}m · BORDA {Math.round(eq.stats.edgeGrip * 100)}%
              </div>
            </div>

            <div className="alpen-card" style={{ padding: 12 }}>
              <div className="mono" style={{ fontSize: '0.68rem', color: '#fde68a' }}>{ap.brand}</div>
              <div style={{ fontWeight: 700, fontSize: '0.96rem', margin: '2px 0' }}>{ap.name}</div>
              <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                PERK: {ap.perkLabel}
              </div>
            </div>

            {activeTab === 'academy' && (
              <div className="alpen-card" style={{ padding: 12, background: 'rgba(56,189,248,0.08)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', fontWeight: 700, color: '#7dd3fc' }}>
                  <Flag size={13} />
                  <span>DICA DO INSTRUTOR</span>
                </div>
                <p style={{ margin: '5px 0 0', fontSize: '0.78rem', color: '#e2e8f0', lineHeight: 1.4 }}>
                  {ACADEMY_MISSIONS.find((m) => m.id === selectedMission)?.drillTip}
                </p>
              </div>
            )}

            <button
              className="alpen-btn alpen-btn-primary"
              style={{ width: '100%', padding: '14px 16px', fontSize: '1rem', letterSpacing: '0.04em' }}
              onClick={launch}
            >
              <Play size={18} fill="currentColor" />
              <span>INICIAR DESCIDA</span>
            </button>
          </aside>
        </div>
      </div>
    </main>
  );
};
