import React, { useState } from 'react';
import {
  Disc3,
  ExternalLink,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Play,
  X,
} from 'lucide-react';
import {
  getPlaylistsByStyle,
  parseSpotifyInput,
  SPOTIFY_STYLES,
  SpotifyPlaylistItem,
} from '../data/spotifyCatalog';
import { CustomSpotifyTarget, SpotifyPlayerState } from '../hooks/useSpotifyPlayer';
import { SpotifyStyleId } from '../types/game';

interface SpotifyDockProps {
  open: boolean;
  activeStyle: SpotifyStyleId;
  activePlaylist: SpotifyPlaylistItem;
  customTarget: CustomSpotifyTarget | null;
  muted: boolean;
  player: SpotifyPlayerState;
  onSelectStyle: (style: SpotifyStyleId) => void;
  onSelectPlaylist: (playlist: SpotifyPlaylistItem) => void;
  onLoadCustom: (target: CustomSpotifyTarget) => void;
  onClearCustom: () => void;
  onTogglePlay: () => void;
  onClose: () => void;
}

export const SpotifyDock: React.FC<SpotifyDockProps> = ({
  open,
  activeStyle,
  activePlaylist,
  customTarget,
  muted,
  player,
  onSelectStyle,
  onSelectPlaylist,
  onLoadCustom,
  onClearCustom,
  onTogglePlay,
  onClose,
}) => {
  const [minimized, setMinimized] = useState(false);
  const [customUrl, setCustomUrl] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);

  const stylePlaylists = getPlaylistsByStyle(activeStyle);
  const pkceConfigured = Boolean(import.meta.env.VITE_SPOTIFY_CLIENT_ID);

  const handleLoadCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseSpotifyInput(customUrl);
    if (!parsed) {
      setInputError('Cole um link open.spotify.com ou URI spotify: válido.');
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
    statusText = 'Tocando';
    statusTone = 'is-playing';
  } else if (player.status === 'blocked') {
    statusText = 'Toque p/ tocar';
    statusTone = 'is-blocked';
  } else if (player.status === 'paused') {
    statusText = 'Pausado';
    statusTone = 'is-paused';
  } else if (player.status === 'fallback') {
    statusText = 'Embed ativo';
    statusTone = 'is-blocked';
  }

  const activeTitle = customTarget ? customTarget.label : activePlaylist.title;
  const openSpotifyHref = customTarget ? customTarget.openUrl : activePlaylist.openUrl;
  const isBackgroundEmbed = !open || minimized;

  return (
    <aside
      className={`spotify-dock ${open ? 'is-open alpen-panel' : 'is-background'} ${minimized ? 'is-minimized' : ''}`}
      data-music-state={muted ? 'muted' : player.status}
      data-music-style={activeStyle}
      data-music-playlist={activePlaylist.id}
      aria-label="Spotify Sound Deck"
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
              Spotify Sound Deck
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
              aria-label={minimized ? 'Expandir Spotify' : 'Minimizar Spotify'}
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
              aria-label="Fechar janela Spotify"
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
            {activeTitle}
          </span>
          <span style={{ fontSize: '0.7rem', color: 'var(--ink-dim)', flexShrink: 0 }}>
            {activePlaylist.bpm}
          </span>
        </div>
      )}

      {open && !minimized && (
        <div className="spotify-dock__body custom-scroll">
          {/* Style Tabs */}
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

          {/* Playlists for active style */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            {stylePlaylists.map((pl) => {
              const isCurrent = !customTarget && activePlaylist.id === pl.id;
              return (
                <button
                  key={pl.id}
                  type="button"
                  className={`spotify-playlist-row ${isCurrent ? 'is-active' : ''}`}
                  onClick={() => onSelectPlaylist(pl)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    <Play
                      size={11}
                      fill={isCurrent ? 'currentColor' : 'none'}
                      style={{ flexShrink: 0, color: isCurrent ? 'var(--accent-ice)' : 'var(--ink-dim)' }}
                      aria-hidden="true"
                    />
                    <div style={{ minWidth: 0, textAlign: 'left' }}>
                      <div
                        style={{
                          fontSize: '0.79rem',
                          fontWeight: 600,
                          color: 'var(--ink)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {pl.title}
                      </div>
                      <div
                        style={{
                          fontSize: '0.7rem',
                          color: 'var(--ink-muted)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {pl.subtitle}
                      </div>
                    </div>
                  </div>
                  <span
                    className="tabular"
                    style={{ fontSize: '0.7rem', color: 'var(--ink-dim)', flexShrink: 0 }}
                  >
                    {pl.bpm}
                  </span>
                </button>
              );
            })}
          </div>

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

          {/* Custom link / URI loader */}
          <form onSubmit={handleLoadCustom} style={{ display: 'flex', gap: 6 }}>
            <input
              className="alpen-input alpen-input--compact"
              placeholder="Cole link ou URI Spotify..."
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
              aria-label="Carregar faixa ou playlist"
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

      {/* Permanent Embed Shell — NEVER unmounted so audio plays uninterrupted across close/minimize/run */}
      <div className={`spotify-embed-shell ${isBackgroundEmbed ? 'is-bg-audio' : ''}`}>
        {player.apiFallback ? (
          <iframe
            title="Spotify Sound Deck"
            src={player.fallbackEmbedUrl}
            width="100%"
            height="152"
            style={{ border: 0, display: 'block' }}
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          />
        ) : (
          <div ref={player.embedHostRef} className="spotify-embed-host" />
        )}
      </div>

      {open && !minimized && (
        <div
          style={{
            fontSize: '0.71rem',
            color: 'var(--ink-dim)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 6,
            paddingTop: 2,
          }}
        >
          <span>
            {pkceConfigured
              ? 'OAuth PKCE · áudio contínuo'
              : 'Som contínuo mesmo com deck fechado'}
          </span>
          <a
            href={openSpotifyHref}
            target="_blank"
            rel="noreferrer"
            style={{
              color: 'var(--accent-ice)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 3,
              textDecoration: 'none',
              flexShrink: 0,
            }}
          >
            <span>Abrir Spotify</span>
            <ExternalLink size={10} aria-hidden="true" />
          </a>
        </div>
      )}
    </aside>
  );
};
