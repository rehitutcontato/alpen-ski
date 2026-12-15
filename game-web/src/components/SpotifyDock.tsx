import React, { useState } from 'react';
import {
  Disc3,
  ExternalLink,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Play,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  X,
} from 'lucide-react';
import {
  getPlaylistsByStyle,
  getYouTubePlaylistUrl,
  ParsedYouTubeTarget,
  parseYouTubeInput,
  SPOTIFY_STYLES,
  SpotifyPlaylistItem,
} from '../data/spotifyCatalog';
import { YouTubePlayerState } from '../hooks/useYouTubePlayer';
import { SpotifyStyleId } from '../types/game';

interface SpotifyDockProps {
  open: boolean;
  activeStyle: SpotifyStyleId;
  activePlaylist: SpotifyPlaylistItem;
  customTarget: ParsedYouTubeTarget | null;
  musicVolume: number; // 0..1 audio.music slider value
  muted: boolean;
  player: YouTubePlayerState;
  onSelectStyle: (style: SpotifyStyleId) => void;
  onSelectPlaylist: (playlist: SpotifyPlaylistItem) => void;
  onLoadCustom: (target: ParsedYouTubeTarget) => void;
  onClearCustom: () => void;
  onChangeMusicVolume: (val: number) => void;
  onTogglePlay: () => void;
  onClose: () => void;
}

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export const SpotifyDock: React.FC<SpotifyDockProps> = ({
  open,
  activeStyle,
  activePlaylist,
  customTarget,
  musicVolume,
  muted,
  player,
  onSelectStyle,
  onSelectPlaylist,
  onLoadCustom,
  onClearCustom,
  onChangeMusicVolume,
  onTogglePlay,
  onClose,
}) => {
  const [minimized, setMinimized] = useState(false);
  const [customUrl, setCustomUrl] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);

  const stylePlaylists = getPlaylistsByStyle(activeStyle);

  const handleLoadCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseYouTubeInput(customUrl);
    if (!parsed) {
      setInputError('Cole um link válido do YouTube ou YouTube Music (vídeo ou playlist).');
      return;
    }
    setInputError(null);
    onLoadCustom(parsed);
  };

  let statusText = 'Carregando...';
  let statusTone = 'is-idle';
  if (muted) {
    statusText = 'Mutado';
    statusTone = 'is-paused';
  } else if (player.isPlaying) {
    statusText = 'Completo';
    statusTone = 'is-playing';
  } else if (player.status === 'blocked') {
    statusText = 'Toque p/ tocar';
    statusTone = 'is-blocked';
  } else if (player.status === 'error') {
    statusText = 'Indisponível';
    statusTone = 'is-paused';
  } else if (player.status === 'paused') {
    statusText = 'Pausado';
    statusTone = 'is-paused';
  }

  const nowTitle = customTarget
    ? customTarget.label
    : (player.currentTrack?.title ?? activePlaylist.title);
  const nowArtist = customTarget
    ? 'YouTube Custom'
    : (player.currentTrack?.artist ?? activePlaylist.subtitle);

  const youtubePlaylistUrl = customTarget
    ? customTarget.openUrl
    : getYouTubePlaylistUrl(activePlaylist);

  const progressPct =
    player.durationSec > 0
      ? Math.min(100, Math.max(0, (player.currentTimeSec / player.durationSec) * 100))
      : 0;

  const isBackgroundEmbed = !open || minimized;

  return (
    <aside
      className={`spotify-dock ${open ? 'is-open alpen-panel' : 'is-background'} ${minimized ? 'is-minimized' : ''}`}
      data-music-engine="youtube"
      data-music-state={muted ? 'muted' : player.status}
      data-music-style={activeStyle}
      data-music-playlist={activePlaylist.id}
      data-music-track-id={customTarget ? customTarget.id : (player.currentTrack?.videoId ?? '')}
      aria-label="ALPEN Sound Deck"
      aria-hidden={!open}
    >
      {open && (
        <div className="spotify-dock__header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <Disc3
              size={16}
              color="var(--accent-ice)"
              className={player.isPlaying && !muted ? 'spotify-disc-spin' : ''}
              aria-hidden="true"
            />
            <span style={{ fontWeight: 600, fontSize: '0.84rem', whiteSpace: 'nowrap' }}>
              ALPEN Sound Deck
            </span>
            <span className={`spotify-status-pill ${statusTone}`}>{statusText}</span>
          </div>

          <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
            <button
              type="button"
              className="alpen-btn alpen-btn-icon"
              style={{ minWidth: 32, minHeight: 32, padding: 0 }}
              data-music-ignore-unlock="true"
              onClick={onTogglePlay}
              title={player.isPlaying && !muted ? 'Pausar música' : 'Tocar música'}
              aria-label={player.isPlaying && !muted ? 'Pausar música' : 'Tocar música'}
            >
              {player.isPlaying && !muted ? (
                <Pause size={13} aria-hidden="true" />
              ) : (
                <Play size={13} aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              className="alpen-btn alpen-btn-icon"
              style={{ minWidth: 32, minHeight: 32, padding: 0 }}
              onClick={() => setMinimized((m) => !m)}
              title={minimized ? 'Expandir' : 'Minimizar'}
              aria-label={minimized ? 'Expandir player' : 'Minimizar player'}
            >
              {minimized ? (
                <Maximize2 size={13} aria-hidden="true" />
              ) : (
                <Minimize2 size={13} aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              className="alpen-btn alpen-btn-icon"
              style={{ minWidth: 32, minHeight: 32, padding: 0 }}
              onClick={onClose}
              title="Minimizar para segundo plano (música continua)"
              aria-label="Fechar janela de música"
            >
              <X size={13} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {open && minimized && (
        <div className="spotify-dock__mini-meta">
          <span
            style={{
              fontSize: '0.78rem',
              fontWeight: 600,
              color: 'var(--ink)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {nowTitle}
          </span>
          <span className="tabular" style={{ fontSize: '0.7rem', color: 'var(--ink-dim)', flexShrink: 0 }}>
            {activePlaylist.bpm}
          </span>
        </div>
      )}

      {open && !minimized && (
        <div className="spotify-dock__body custom-scroll">
          {/* Now Playing & Queue Transport */}
          <div className="soundtrack-now-playing">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    fontSize: '0.83rem',
                    fontWeight: 600,
                    color: 'var(--ink)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {nowTitle}
                </div>
                <div
                  style={{
                    fontSize: '0.71rem',
                    color: 'var(--ink-muted)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {nowArtist}
                </div>
              </div>
              <span className="tabular" style={{ fontSize: '0.7rem', color: 'var(--ink-dim)', flexShrink: 0 }}>
                {formatClock(player.currentTimeSec)} /{' '}
                {player.durationSec > 0
                  ? formatClock(player.durationSec)
                  : (player.currentTrack?.duration ?? '--:--')}
              </span>
            </div>

            <div className="soundtrack-progress-track">
              <div className="soundtrack-progress-fill" style={{ width: `${progressPct}%` }} />
            </div>

            <div className="soundtrack-transport">
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <button
                  type="button"
                  className="alpen-btn alpen-btn-icon"
                  style={{ minWidth: 30, minHeight: 30, padding: 0 }}
                  onClick={player.prevTrack}
                  title="Faixa anterior"
                  aria-label="Faixa anterior"
                >
                  <SkipBack size={13} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="alpen-btn alpen-btn-primary alpen-btn-icon"
                  style={{ minWidth: 32, minHeight: 30, padding: 0 }}
                  data-music-ignore-unlock="true"
                  onClick={onTogglePlay}
                  title={player.isPlaying && !muted ? 'Pausar' : 'Tocar'}
                  aria-label={player.isPlaying && !muted ? 'Pausar faixa' : 'Tocar faixa'}
                >
                  {player.isPlaying && !muted ? (
                    <Pause size={13} aria-hidden="true" />
                  ) : (
                    <Play size={13} aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  className="alpen-btn alpen-btn-icon"
                  style={{ minWidth: 30, minHeight: 30, padding: 0 }}
                  onClick={player.nextTrack}
                  title="Próxima faixa"
                  aria-label="Próxima faixa"
                >
                  <SkipForward size={13} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={`alpen-btn alpen-btn-icon ${player.shuffle ? 'alpen-btn-primary' : ''}`}
                  style={{ minWidth: 30, minHeight: 30, padding: 0 }}
                  onClick={player.toggleShuffle}
                  title="Ordem aleatória"
                  aria-label="Alternar ordem aleatória"
                  aria-pressed={player.shuffle}
                >
                  <Shuffle size={12} aria-hidden="true" />
                </button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 96, flex: '0 1 124px' }}>
                <Volume2 size={13} color="var(--ink-muted)" aria-hidden="true" />
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={musicVolume}
                  onChange={(e) => onChangeMusicVolume(Number(e.target.value))}
                  className="alpen-range"
                  aria-label="Volume da música"
                />
              </div>
            </div>
          </div>

          {/* 4 Musical Styles */}
          <div className="soundtrack-style-grid" role="tablist" aria-label="Estilos musicais">
            {SPOTIFY_STYLES.map((st) => {
              const selected = !customTarget && activeStyle === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  className={`soundtrack-style-chip ${selected ? 'is-active' : ''}`}
                  onClick={() => onSelectStyle(st.id)}
                >
                  {st.label}
                </button>
              );
            })}
          </div>

          {/* Playlists in active style */}
          {stylePlaylists.length > 1 && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 }}>
              {stylePlaylists.map((pl) => {
                const isCurrent = !customTarget && activePlaylist.id === pl.id;
                return (
                  <button
                    key={pl.id}
                    type="button"
                    className={`spotify-playlist-row ${isCurrent ? 'is-active' : ''}`}
                    style={{ padding: '6px 8px', minHeight: 36 }}
                    onClick={() => onSelectPlaylist(pl)}
                  >
                    <span
                      style={{
                        fontSize: '0.76rem',
                        fontWeight: 600,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {pl.title}
                    </span>
                    <span className="tabular" style={{ fontSize: '0.66rem', color: 'var(--ink-dim)' }}>
                      {pl.tracks.length}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Clickable Full-Track Queue */}
          {!customTarget && (
            <div className="soundtrack-tracklist custom-scroll" role="list" aria-label="Faixas da playlist">
              {activePlaylist.tracks.map((tr, idx) => {
                const current = idx === player.trackIndex;
                return (
                  <button
                    key={`${tr.videoId}-${idx}`}
                    type="button"
                    role="listitem"
                    className={`soundtrack-track-row ${current ? 'is-active' : ''}`}
                    onClick={() => player.selectTrack(idx)}
                  >
                    <span className="tabular" style={{ width: 16, fontSize: '0.68rem', color: 'var(--ink-dim)', flexShrink: 0 }}>
                      {idx + 1}
                    </span>
                    <div style={{ minWidth: 0, flex: 1, textAlign: 'left' }}>
                      <div
                        style={{
                          fontSize: '0.76rem',
                          fontWeight: current ? 600 : 500,
                          color: current ? 'var(--accent-ice)' : 'var(--ink)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {tr.title}
                      </div>
                      <div
                        style={{
                          fontSize: '0.68rem',
                          color: 'var(--ink-muted)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {tr.artist}
                      </div>
                    </div>
                    <span className="tabular" style={{ fontSize: '0.68rem', color: 'var(--ink-dim)', flexShrink: 0 }}>
                      {tr.duration}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {customTarget && (
            <div
              className="alpen-surface"
              style={{
                padding: '7px 10px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                fontSize: '0.75rem',
                borderColor: 'var(--accent-ice-border)',
              }}
            >
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                Custom: <strong style={{ color: 'var(--accent-ice)' }}>{customTarget.label}</strong>
              </span>
              <button
                type="button"
                className="alpen-btn"
                style={{ minHeight: 26, padding: '2px 8px', fontSize: '0.7rem' }}
                onClick={onClearCustom}
              >
                Voltar p/ lista
              </button>
            </div>
          )}

          {/* Custom YouTube URL input */}
          <form onSubmit={handleLoadCustom} style={{ display: 'flex', gap: 6 }}>
            <input
              className="alpen-input alpen-input--compact"
              placeholder="Cole link de vídeo ou playlist YouTube..."
              value={customUrl}
              onChange={(e) => {
                setCustomUrl(e.target.value);
                if (inputError) setInputError(null);
              }}
            />
            <button
              type="submit"
              className="alpen-btn alpen-btn-icon"
              style={{ minHeight: 34, minWidth: 36 }}
              aria-label="Carregar vídeo ou playlist YouTube"
            >
              <Music size={13} aria-hidden="true" />
            </button>
          </form>

          {(inputError || player.errorMessage) && (
            <div style={{ fontSize: '0.72rem', color: 'var(--status-amber)' }}>
              {inputError || player.errorMessage}
            </div>
          )}
        </div>
      )}

      {/* Permanent YouTube Embed Host — NEVER unmounted so full tracks play seamlessly */}
      <div className={`spotify-embed-shell ${isBackgroundEmbed ? 'is-bg-audio' : ''}`}>
        <div ref={player.embedHostRef} className="spotify-embed-host" />
      </div>

      {open && !minimized && (
        <div
          style={{
            fontSize: '0.71rem',
            color: 'var(--ink-dim)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            paddingTop: 2,
            flexWrap: 'wrap',
          }}
        >
          <a
            href={youtubePlaylistUrl}
            target="_blank"
            rel="noreferrer"
            style={{
              color: 'var(--accent-ice)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 3,
              textDecoration: 'none',
            }}
          >
            <span>Abrir playlist no YouTube</span>
            <ExternalLink size={10} aria-hidden="true" />
          </a>
          <a
            href={activePlaylist.openUrl}
            target="_blank"
            rel="noreferrer"
            style={{
              color: 'var(--ink-muted)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 3,
              textDecoration: 'none',
            }}
          >
            <span>Abrir no Spotify</span>
            <ExternalLink size={10} aria-hidden="true" />
          </a>
        </div>
      )}
    </aside>
  );
};
