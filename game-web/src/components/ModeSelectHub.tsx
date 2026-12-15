import React, { useState } from 'react';
import {
  CheckCircle2,
  Disc3,
  Maximize2,
  Music,
  Pause,
  Play,
  Radio,
  Shield,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import {
  ACADEMY_MISSIONS,
  ATMOSPHERE_CARDS,
  getApparelById,
  getEquipmentById,
  MOUNTAIN_SECTORS,
} from '../data/catalog';
import {
  getPlaylistsByStyle,
  getSpotifyPlaylistById,
  MusicTrackItem,
  SPOTIFY_STYLES,
  SpotifyPlaylistItem,
} from '../data/spotifyCatalog';
import { MusicPlaybackStatus } from '../hooks/useYouTubePlayer';
import {
  CompetitionSubEvent,
  GameMode,
  MissionId,
  MountainSectorId,
  RunConfig,
  SessionState,
  SpotifyStyleId,
  TimeOfDay,
  WeatherType,
} from '../types/game';
import { BrowserKind } from '../utils/iosPlatform';

interface ModeSelectHubProps {
  session: SessionState;
  iosInstallBanner?: {
    kind: BrowserKind;
    onOpenGuide: () => void;
    onDismiss: () => void;
  } | null;
  musicPlaying: boolean;
  musicStatus: MusicPlaybackStatus;
  currentTrack: MusicTrackItem | null;
  customMusicLabel: string | null;
  onUpdatePlayerName: (name: string) => void;
  onUpdateEnvPrefs: (time: TimeOfDay, weather: WeatherType) => void;
  onUpdateSector: (sector: MountainSectorId) => void;
  onSelectMusicStyle: (style: SpotifyStyleId) => void;
  onSelectPlaylist: (playlist: SpotifyPlaylistItem) => void;
  onToggleMusicPlay: () => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onOpenSpotifyDeck: () => void;
  onStartRun: (config: RunConfig) => void;
  onOpenArmory: () => void;
}

const WEATHER_OPTIONS: Array<{ id: WeatherType; label: string; desc: string }> = [
  { id: 'sol', label: 'Céu Limpo', desc: 'Visibilidade máxima na encosta e neve compactada.' },
  { id: 'neve-firme', label: 'Neve Firme', desc: 'Placas de gelo vivo com maior resposta de lâmina e +8% velocidade.' },
  { id: 'nevasca', label: 'Nevasca', desc: 'Neblina densa, vento lateral e neve fofa profunda.' },
];

const SUB_EVENTS: Array<{
  id: CompetitionSubEvent;
  label: string;
  desc: string;
  meta: string;
  preview: string;
}> = [
  {
    id: 'slalom-time',
    label: 'Slalom Cronometrado',
    desc: '18 portões alternados contra o relógio e fantasmas de IA.',
    meta: '18 portões',
    preview: './images/previews/mode-competition.jpg',
  },
  {
    id: 'freestyle-jam',
    label: 'Freestyle Trick Jam',
    desc: '90 segundos de saltos, flips, grinds e combos até 8x.',
    meta: '90s Big Air',
    preview: './images/previews/map-park.jpg',
  },
  {
    id: 'endless-attack',
    label: 'Endless Score Attack',
    desc: 'Descida contínua de sobrevivência com ranking ao vivo.',
    meta: 'Infinito',
    preview: './images/previews/map-glacier.jpg',
  },
];

function getBannerText(kind: BrowserKind): { title: string; body: string } {
  if (kind === 'google-app') {
    return {
      title: 'App Google detectado no iOS',
      body: 'O app do Google trava a barra superior no iPhone. Abra no Safari e adicione à Tela de Início para 100% tela cheia.',
    };
  }
  if (kind === 'in-app') {
    return {
      title: 'Navegador interno no iOS',
      body: 'Este navegador impede tela cheia no iPhone. Abra no Safari ou Chrome para jogar sem barras.',
    };
  }
  if (kind === 'chrome-ios') {
    return {
      title: 'Tela cheia no Chrome iOS',
      body: 'Toque em Compartilhar (↑) → Adicionar à Tela de Início para abrir o ALPEN sem barra de endereço.',
    };
  }
  return {
    title: 'Tela cheia real no Safari iOS',
    body: 'Toque em Compartilhar → Adicionar à Tela de Início para rodar sem barras e com área segura completa.',
  };
}

export const ModeSelectHub: React.FC<ModeSelectHubProps> = ({
  session,
  iosInstallBanner = null,
  musicPlaying,
  musicStatus,
  currentTrack,
  customMusicLabel,
  onUpdatePlayerName,
  onUpdateEnvPrefs,
  onUpdateSector,
  onSelectMusicStyle,
  onSelectPlaylist,
  onToggleMusicPlay,
  onPrevTrack,
  onNextTrack,
  onOpenSpotifyDeck,
  onStartRun,
  onOpenArmory,
}) => {
  const [activeTab, setActiveTab] = useState<GameMode>('free');
  const [selectedMission, setSelectedMission] = useState<MissionId>('M1');
  const [subEvent, setSubEvent] = useState<CompetitionSubEvent>('slalom-time');
  const [roomCode, setRoomCode] = useState('ALPEN-01');
  const [dockFocus, setDockFocus] = useState<'sector' | 'atmo'>('sector');

  const eq = getEquipmentById(session.equippedEquipmentId);
  const ap = getApparelById(session.equippedApparelId);
  const activePlaylist = getSpotifyPlaylistById(session.preferredPlaylistId);
  const stylePlaylists = getPlaylistsByStyle(session.preferredMusicStyle);

  const activeSector =
    MOUNTAIN_SECTORS.find((s) => s.id === session.preferredSector) ?? MOUNTAIN_SECTORS[0];
  const activeAtmo =
    ATMOSPHERE_CARDS.find((a) => a.id === session.preferredTime) ?? ATMOSPHERE_CARDS[0];
  const activeWeather =
    WEATHER_OPTIONS.find((w) => w.id === session.preferredWeather) ?? WEATHER_OPTIONS[0];
  const activeMission =
    ACADEMY_MISSIONS.find((m) => m.id === selectedMission) ?? ACADEMY_MISSIONS[0];
  const activeSubEvent =
    SUB_EVENTS.find((s) => s.id === subEvent) ?? SUB_EVENTS[0];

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
      startSector: activeTab === 'free' ? session.preferredSector : undefined,
    });
  };

  let dockPreview = {
    image: activeSector.preview,
    title: activeSector.title,
    subtitle: `${activeAtmo.label} · ${activeWeather.label} · ${activeSector.altitudeLabel}`,
    summary: activeSector.summary,
  };

  if (activeTab === 'free' && dockFocus === 'atmo') {
    dockPreview = {
      image: activeAtmo.preview,
      title: `${activeSector.title} · ${activeAtmo.label}`,
      subtitle: `${activeAtmo.timeLabel} CET · ${activeWeather.label}`,
      summary: `${activeAtmo.desc}. Largada direta em ${activeSector.title} (${activeSector.altitudeLabel}).`,
    };
  } else if (activeTab === 'academy') {
    dockPreview = {
      image:
        activeMission.id === 'M6'
          ? './images/previews/map-park.jpg'
          : './images/previews/mode-academy.jpg',
      title: `${activeMission.code}: ${activeMission.title}`,
      subtitle: `${activeMission.subtitle} · +${activeMission.honorReward} honra`,
      summary: activeMission.drillTip,
    };
  } else if (activeTab === 'competition') {
    dockPreview = {
      image: activeSubEvent.preview,
      title: activeSubEvent.label,
      subtitle: `Sala ${roomCode || 'ALPEN-01'} · ${activeSubEvent.meta}`,
      summary: activeSubEvent.desc,
    };
  }

  const bannerCopy = iosInstallBanner ? getBannerText(iosInstallBanner.kind) : null;

  return (
    <main className="hub-scroll">
      <div className="hub-container">
        {iosInstallBanner && bannerCopy && (
          <div className="ios-banner" role="region" aria-label="Tela cheia no iOS">
            <div className="ios-banner__content">
              <Maximize2 size={16} color="var(--accent-ice)" style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
              <div>
                <div className="ios-banner__title">{bannerCopy.title}</div>
                <div className="ios-banner__body">{bannerCopy.body}</div>
              </div>
            </div>
            <div className="ios-banner__actions">
              <button
                type="button"
                className="alpen-btn alpen-btn-primary"
                style={{ minHeight: 34, padding: '6px 12px', fontSize: '0.78rem' }}
                onClick={iosInstallBanner.onOpenGuide}
              >
                Como ativar
              </button>
              <button
                type="button"
                className="alpen-btn alpen-btn-icon"
                style={{ minWidth: 34, minHeight: 34 }}
                onClick={iosInstallBanner.onDismiss}
                aria-label="Dispensar aviso de tela cheia"
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        <div className="arch-frame">
          {/* Top Mode Tabs */}
          <div className="chapter-tabs-bar" role="tablist" aria-label="Modos de descida">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'free'}
              className={`chapter-tab ${activeTab === 'free' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('free')}
            >
              <span className="chapter-tab__title">Free Mode</span>
              <span className="chapter-tab__sub">5 mapas · Clima e luz</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'academy'}
              className={`chapter-tab ${activeTab === 'academy' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('academy')}
            >
              <span className="chapter-tab__title">Ski Academy</span>
              <span className="chapter-tab__sub tabular">
                {session.completedMissions.length}/6 missões
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'competition'}
              className={`chapter-tab ${activeTab === 'competition' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('competition')}
            >
              <span className="chapter-tab__title">Competição</span>
              <span className="chapter-tab__sub">Rivais IA e P2P</span>
            </button>
          </div>

          {/* Main Workspace + Right Launch Dock */}
          <div className="hub-workspace">
            <section className="hub-main-pane">
              {activeTab === 'free' && (
                <>
                  {/* Map / Sector Visual Selection */}
                  <div>
                    <div className="hub-section-label">
                      <span>Mapa de largada</span>
                      <span className="hub-section-sub">Montanha contínua · 5 setores</span>
                    </div>

                    <div className="map-grid" role="radiogroup" aria-label="Seleção de mapa">
                      {MOUNTAIN_SECTORS.map((sector) => {
                        const selected = session.preferredSector === sector.id;
                        return (
                          <button
                            key={sector.id}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            className={`map-card ${selected ? 'is-active' : ''}`}
                            onClick={() => {
                              onUpdateSector(sector.id);
                              setDockFocus('sector');
                            }}
                          >
                            <div className="map-card__media">
                              <img src={sector.preview} alt={`Prévia real de ${sector.title} no jogo`} />
                              <div className="map-card__scrim" aria-hidden="true" />
                              <span className="map-card__alt">{sector.altitudeLabel}</span>
                            </div>
                            <div className="map-card__body">
                              <div className="map-card__title">{sector.title}</div>
                              <div className="map-card__meta">{sector.hazard}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Atmosphere & Lighting Real Thumbnails */}
                  <div>
                    <div className="hub-section-label">
                      <span>Atmosfera e iluminação</span>
                      <span className="hub-section-sub">{activeAtmo.timeLabel} CET</span>
                    </div>

                    <div className="atmo-grid" role="radiogroup" aria-label="Seleção de atmosfera">
                      {ATMOSPHERE_CARDS.map((atmo) => {
                        const selected = session.preferredTime === atmo.id;
                        return (
                          <button
                            key={atmo.id}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            className={`atmo-card ${selected ? 'is-active' : ''}`}
                            onClick={() => {
                              onUpdateEnvPrefs(atmo.id, session.preferredWeather);
                              setDockFocus('atmo');
                            }}
                          >
                            <img
                              src={atmo.preview}
                              alt={`Iluminação ${atmo.label} dentro do simulador`}
                              className="atmo-card__img"
                            />
                            <div className="atmo-card__body">
                              <div className="atmo-card__title">
                                <span>{atmo.label}</span>
                                <span className="tabular" style={{ fontSize: '0.72rem', color: 'var(--ink-dim)' }}>
                                  {atmo.timeLabel}
                                </span>
                              </div>
                              <div className="atmo-card__desc">{atmo.desc}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Weather Segmented Control */}
                  <div>
                    <div className="hub-section-label">
                      <span>Condição climática e neve</span>
                    </div>
                    <div className="segmented-group" role="group" aria-label="Condição climática">
                      {WEATHER_OPTIONS.map((w) => {
                        const selected = session.preferredWeather === w.id;
                        return (
                          <button
                            key={w.id}
                            type="button"
                            aria-pressed={selected}
                            className={`segmented-btn ${selected ? 'is-active' : ''}`}
                            onClick={() => onUpdateEnvPrefs(session.preferredTime, w.id)}
                          >
                            {w.label}
                          </button>
                        );
                      })}
                    </div>
                    <p style={{ margin: '8px 0 0', fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                      {activeWeather.desc}
                    </p>
                  </div>
                </>
              )}

              {activeTab === 'academy' && (
                <>
                  <div>
                    <div className="hub-section-label">
                      <span>Ski Academy — Progressão técnica</span>
                      <span className="hub-section-sub tabular">
                        {session.completedMissions.length} de 6 concluídas
                      </span>
                    </div>
                    <p style={{ margin: '0 0 14px', fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
                      Domine técnica real da cunha às manobras de park e acumule Honra para liberar o arsenal.
                    </p>

                    <div className="mission-grid" role="radiogroup" aria-label="Missões da Ski Academy">
                      {ACADEMY_MISSIONS.map((m) => {
                        const done = session.completedMissions.includes(m.id);
                        const selected = selectedMission === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            className={`mission-row ${selected ? 'is-active' : ''}`}
                            onClick={() => setSelectedMission(m.id)}
                          >
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                fontSize: '0.76rem',
                              }}
                            >
                              <span style={{ fontWeight: 600, color: 'var(--ink-muted)' }}>{m.code}</span>
                              <span
                                className="tabular"
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                  color: done ? 'var(--status-ok)' : 'var(--accent-ice)',
                                  fontWeight: 500,
                                }}
                              >
                                {done && <CheckCircle2 size={13} aria-hidden="true" />}
                                +{m.honorReward} HP
                              </span>
                            </div>
                            <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>{m.title}</div>
                            <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', lineHeight: 1.4 }}>
                              {m.briefing}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'competition' && (
                <>
                  <div>
                    <div className="hub-section-label">
                      <span>Competição e sala P2P</span>
                      <span
                        className="tabular"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          fontSize: '0.76rem',
                          color: 'var(--status-ok)',
                        }}
                      >
                        <Radio size={13} aria-hidden="true" />
                        WebRTC + Multi-aba pronto
                      </span>
                    </div>

                    <div className="map-grid" role="radiogroup" aria-label="Modalidades competitivas">
                      {SUB_EVENTS.map((ev) => {
                        const selected = subEvent === ev.id;
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            className={`map-card ${selected ? 'is-active' : ''}`}
                            onClick={() => setSubEvent(ev.id)}
                          >
                            <div className="map-card__media">
                              <img src={ev.preview} alt={`Prévia de ${ev.label} no jogo`} />
                              <div className="map-card__scrim" aria-hidden="true" />
                              <span className="map-card__alt">{ev.meta}</span>
                            </div>
                            <div className="map-card__body">
                              <div className="map-card__title">{ev.label}</div>
                              <div className="map-card__meta">{ev.desc}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                      gap: 12,
                    }}
                  >
                    <div>
                      <label
                        htmlFor="pilot-name-input"
                        style={{ display: 'block', fontSize: '0.78rem', color: 'var(--ink-muted)', marginBottom: 6 }}
                      >
                        Nome de piloto (sem cadastro)
                      </label>
                      <input
                        id="pilot-name-input"
                        className="alpen-input"
                        value={session.playerName}
                        maxLength={20}
                        onChange={(e) => onUpdatePlayerName(e.target.value)}
                        placeholder="Piloto Alpino"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="room-code-input"
                        style={{ display: 'block', fontSize: '0.78rem', color: 'var(--ink-muted)', marginBottom: 6 }}
                      >
                        Código da sala P2P
                      </label>
                      <input
                        id="room-code-input"
                        className="alpen-input tabular"
                        value={roomCode}
                        maxLength={14}
                        onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                        placeholder="ALPEN-01"
                      />
                    </div>
                  </div>

                  <div className="alpen-surface" style={{ padding: 12 }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        marginBottom: 8,
                        color: 'var(--ink)',
                      }}
                    >
                      <span>Ranking da sessão — {activeSubEvent.label}</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      {eventLeaderboard.map((row, idx) => (
                        <div
                          key={row.id}
                          className="tabular"
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            gap: 8,
                            fontSize: '0.8rem',
                            padding: '6px 8px',
                            borderRadius: 3,
                            backgroundColor: row.isAI ? 'transparent' : 'var(--accent-ice-soft)',
                            color: row.isAI ? 'var(--ink-muted)' : 'var(--ink)',
                          }}
                        >
                          <span>
                            #{idx + 1} {row.name}{' '}
                            <span style={{ color: 'var(--ink-dim)' }}>({row.equipmentName})</span>
                          </span>
                          <span style={{ color: 'var(--accent-ice)', fontWeight: 500 }}>
                            {subEvent === 'slalom-time' && row.timeSec
                              ? `${row.timeSec.toFixed(2)}s`
                              : `${row.score.toLocaleString('pt-BR')} pts`}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </section>

            {/* Right Launch Dock */}
            <aside className="hub-dock-pane">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="dock-preview">
                  <div className="dock-preview__media">
                    <img src={dockPreview.image} alt={`Prévia da pista ${dockPreview.title}`} />
                    <div className="dock-preview__scrim" aria-hidden="true" />
                    <div className="dock-preview__caption">
                      <div style={{ fontSize: '0.76rem', color: 'var(--accent-ice)' }} className="tabular">
                        {dockPreview.subtitle}
                      </div>
                      <h2 className="display-title" style={{ fontSize: '1.25rem', marginTop: 2 }}>
                        {dockPreview.title}
                      </h2>
                    </div>
                  </div>
                  <div className="dock-preview__summary">{dockPreview.summary}</div>
                </div>

                <div>
                  <div className="hub-section-label">
                    <span>Setup equipado</span>
                    <button
                      type="button"
                      className="alpen-btn"
                      style={{ minHeight: 30, padding: '4px 10px', fontSize: '0.76rem' }}
                      onClick={onOpenArmory}
                    >
                      <Shield size={13} color="var(--accent-ice)" aria-hidden="true" />
                      <span>Trocar</span>
                    </button>
                  </div>

                  <div className="loadout-summary">
                    <div className="loadout-summary__row">
                      <div>
                        <div style={{ fontSize: '0.88rem', fontWeight: 600 }}>{eq.name}</div>
                        <div className="tabular" style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                          {eq.stats.topSpeed} km/h · raio {eq.stats.carveRadiusM}m
                        </div>
                      </div>
                      <span style={{ fontSize: '0.74rem', color: 'var(--ink-dim)' }}>{eq.brand}</span>
                    </div>

                    <div className="loadout-summary__row">
                      <div>
                        <div style={{ fontSize: '0.86rem', fontWeight: 600 }}>{ap.name}</div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--accent-ice)' }}>{ap.perkLabel}</div>
                      </div>
                      <span style={{ fontSize: '0.74rem', color: 'var(--ink-dim)' }}>{ap.brand}</span>
                    </div>
                  </div>
                </div>

                {/* Soundtrack Style Selector (Full-Track YouTube Mirror) */}
                <div className="hub-soundtrack-card">
                  <div className="hub-section-label" style={{ marginBottom: 8 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <Disc3
                        size={14}
                        color="var(--accent-ice)"
                        className={musicPlaying && !session.audio.muted ? 'spotify-disc-spin' : ''}
                        aria-hidden="true"
                      />
                      <span>Trilha · Completa</span>
                    </span>

                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <span
                        className={`spotify-status-pill ${
                          session.audio.muted
                            ? 'is-paused'
                            : musicPlaying
                              ? 'is-playing'
                              : musicStatus === 'blocked'
                                ? 'is-blocked'
                                : 'is-paused'
                        }`}
                      >
                        {session.audio.muted
                          ? 'Mutado'
                          : musicPlaying
                            ? 'Tocando'
                            : musicStatus === 'blocked'
                              ? 'Toque p/ tocar'
                              : musicStatus === 'error'
                                ? 'Offline'
                                : musicStatus === 'paused'
                                  ? 'Pausado'
                                  : 'Pronto'}
                      </span>
                      <button
                        type="button"
                        className="alpen-btn alpen-btn-icon"
                        style={{ minWidth: 26, minHeight: 28, padding: 0 }}
                        onClick={onPrevTrack}
                        title="Faixa anterior"
                        aria-label="Faixa anterior"
                      >
                        <SkipBack size={11} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="alpen-btn alpen-btn-icon"
                        style={{ minWidth: 28, minHeight: 28, padding: 0 }}
                        data-music-ignore-unlock="true"
                        onClick={onToggleMusicPlay}
                        title={musicPlaying && !session.audio.muted ? 'Pausar música' : 'Tocar música'}
                        aria-label={musicPlaying && !session.audio.muted ? 'Pausar música' : 'Tocar música'}
                      >
                        {musicPlaying && !session.audio.muted ? (
                          <Pause size={12} aria-hidden="true" />
                        ) : (
                          <Play size={12} aria-hidden="true" />
                        )}
                      </button>
                      <button
                        type="button"
                        className="alpen-btn alpen-btn-icon"
                        style={{ minWidth: 26, minHeight: 28, padding: 0 }}
                        onClick={onNextTrack}
                        title="Próxima faixa"
                        aria-label="Próxima faixa"
                      >
                        <SkipForward size={11} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="alpen-btn"
                        style={{ minHeight: 28, padding: '3px 8px', fontSize: '0.72rem' }}
                        onClick={onOpenSpotifyDeck}
                      >
                        <Music size={11} aria-hidden="true" />
                        <span>Deck</span>
                      </button>
                    </div>
                  </div>

                  <div className="soundtrack-style-grid" role="tablist" aria-label="Estilo musical da descida">
                    {SPOTIFY_STYLES.map((st) => {
                      const selected = !customMusicLabel && session.preferredMusicStyle === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          role="tab"
                          aria-selected={selected}
                          className={`soundtrack-style-chip ${selected ? 'is-active' : ''}`}
                          onClick={() => onSelectMusicStyle(st.id)}
                        >
                          {st.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="soundtrack-active-row">
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: '0.82rem',
                          fontWeight: 600,
                          color: 'var(--ink)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {customMusicLabel ?? (currentTrack ? currentTrack.title : activePlaylist.title)}
                      </div>
                      <div
                        style={{
                          fontSize: '0.72rem',
                          color: 'var(--ink-muted)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {customMusicLabel
                          ? 'Link YouTube customizado'
                          : `${currentTrack ? currentTrack.artist : activePlaylist.title} · ${activePlaylist.title}`}
                      </div>
                    </div>

                    {!customMusicLabel && stylePlaylists.length > 1 && (
                      <div className="soundtrack-submix-list" role="group" aria-label="Playlists do estilo">
                        {stylePlaylists.map((pl) => {
                          const current = pl.id === activePlaylist.id;
                          const shortTag =
                            pl.id === '37i9dQZF1E8N5QCQcI1HGW'
                              ? 'Slowed'
                              : pl.title.split(' ')[0];
                          return (
                            <button
                              key={pl.id}
                              type="button"
                              className={`soundtrack-submix-btn ${current ? 'is-active' : ''}`}
                              onClick={() => onSelectPlaylist(pl)}
                              title={`${pl.title} (${pl.bpm})`}
                            >
                              {shortTag}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                className="alpen-btn alpen-btn-primary hub-launch-btn"
                onClick={launch}
              >
                <Play size={17} fill="currentColor" aria-hidden="true" />
                <span>Iniciar descida</span>
              </button>
            </aside>
          </div>
        </div>
      </div>
    </main>
  );
};
