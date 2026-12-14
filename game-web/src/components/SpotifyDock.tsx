import React, { useEffect, useRef, useState } from 'react';
import { Disc3, ExternalLink, Minimize2, Music, Play, X } from 'lucide-react';

interface SpotifyDockProps {
  open: boolean;
  onClose: () => void;
}

const HOUSE_PLAYLISTS = [
  {
    label: "Alpine House · 'You're In My System' Vibe",
    uri: 'spotify:playlist:37i9dQZF1DXa8NOEUWPn9W',
    embedUrl:
      'https://open.spotify.com/embed/playlist/37i9dQZF1DXa8NOEUWPn9W?utm_source=generator&theme=0',
  },
  {
    label: 'Deep Glacier Electronic',
    uri: 'spotify:playlist:37i9dQZF1DX6J5NfMJS675',
    embedUrl:
      'https://open.spotify.com/embed/playlist/37i9dQZF1DX6J5NfMJS675?utm_source=generator&theme=0',
  },
  {
    label: 'Night Carving Melodic Techno',
    uri: 'spotify:playlist:37i9dQZF1DXdLEN7aqioXM',
    embedUrl:
      'https://open.spotify.com/embed/playlist/37i9dQZF1DXdLEN7aqioXM?utm_source=generator&theme=0',
  },
];

function parseSpotifyToEmbedUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('spotify:')) {
    const parts = trimmed.split(':');
    if (parts.length >= 3) {
      return `https://open.spotify.com/embed/${parts[1]}/${parts[2]}?utm_source=generator&theme=0`;
    }
  }
  const match = trimmed.match(/open\.spotify\.com\/(track|album|playlist|episode)\/([a-zA-Z0-9]+)/);
  if (match) {
    return `https://open.spotify.com/embed/${match[1]}/${match[2]}?utm_source=generator&theme=0`;
  }
  return null;
}

declare global {
  interface Window {
    onSpotifyIframeApiReady?: (IFrameAPI: {
      createController: (
        el: HTMLElement,
        opts: { uri: string; width: string; height: string },
        cb: (controller: { loadUri: (uri: string) => void; destroy?: () => void }) => void
      ) => void;
    }) => void;
    __alpenSpotifyAPI?: {
      createController: (
        el: HTMLElement,
        opts: { uri: string; width: string; height: string },
        cb: (controller: { loadUri: (uri: string) => void; destroy?: () => void }) => void
      ) => void;
    };
  }
}

export const SpotifyDock: React.FC<SpotifyDockProps> = ({ open, onClose }) => {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [customUrl, setCustomUrl] = useState('');
  const [embedFallbackUrl, setEmbedFallbackUrl] = useState(HOUSE_PLAYLISTS[0].embedUrl);
  const [minimized, setMinimized] = useState(false);
  const [apiReady, setApiReady] = useState(false);

  const hostRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<{ loadUri: (uri: string) => void } | null>(null);

  useEffect(() => {
    if (!open) return;

    if (!document.getElementById('spotify-iframe-api-script')) {
      const script = document.createElement('script');
      script.id = 'spotify-iframe-api-script';
      script.src = 'https://open.spotify.com/embed/iframe-api/v1';
      script.async = true;
      document.body.appendChild(script);
    }

    const prevReady = window.onSpotifyIframeApiReady;
    window.onSpotifyIframeApiReady = (IFrameAPI) => {
      window.__alpenSpotifyAPI = IFrameAPI;
      setApiReady(true);
      prevReady?.(IFrameAPI);
    };

    if (window.__alpenSpotifyAPI) {
      setApiReady(true);
    }
  }, [open]);

  useEffect(() => {
    if (!open || !apiReady || !hostRef.current || !window.__alpenSpotifyAPI) return;
    if (controllerRef.current) return;

    try {
      window.__alpenSpotifyAPI.createController(
        hostRef.current,
        {
          uri: HOUSE_PLAYLISTS[selectedIdx].uri,
          width: '100%',
          height: '152',
        },
        (ctrl) => {
          controllerRef.current = ctrl;
        }
      );
    } catch {
      // Fallback iframe handles rendering
    }
  }, [open, apiReady, selectedIdx]);

  if (!open) return null;

  const selectPlaylist = (idx: number) => {
    setSelectedIdx(idx);
    const p = HOUSE_PLAYLISTS[idx];
    setEmbedFallbackUrl(p.embedUrl);
    controllerRef.current?.loadUri(p.uri);
  };

  const handleLoadCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const url = parseSpotifyToEmbedUrl(customUrl);
    if (url) {
      setEmbedFallbackUrl(url);
      if (customUrl.startsWith('spotify:')) {
        controllerRef.current?.loadUri(customUrl.trim());
      } else {
        const m = customUrl.match(/open\.spotify\.com\/(track|album|playlist)\/([a-zA-Z0-9]+)/);
        if (m) controllerRef.current?.loadUri(`spotify:${m[1]}:${m[2]}`);
      }
    }
  };

  const pkceConfigured = Boolean(import.meta.env.VITE_SPOTIFY_CLIENT_ID);

  return (
    <aside
      className="alpen-panel"
      style={{
        position: 'fixed',
        right: 'max(14px, env(safe-area-inset-right))',
        bottom: 'max(14px, env(safe-area-inset-bottom))',
        width: minimized ? 250 : 'min(350px, calc(100vw - 28px))',
        zIndex: 55,
        padding: 12,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        borderColor: 'var(--border-strong)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Disc3 size={15} color="var(--accent-ice)" aria-hidden="true" />
          <span style={{ fontWeight: 600, fontSize: '0.84rem' }}>Spotify House Deck</span>
        </div>
        <div style={{ display: 'flex', gap: 4 }}>
          <button
            type="button"
            className="alpen-btn alpen-btn-icon"
            style={{ minWidth: 30, minHeight: 30, padding: 0 }}
            onClick={() => setMinimized((m) => !m)}
            title={minimized ? 'Expandir' : 'Minimizar'}
            aria-label={minimized ? 'Expandir Spotify' : 'Minimizar Spotify'}
          >
            <Minimize2 size={13} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="alpen-btn alpen-btn-icon"
            style={{ minWidth: 30, minHeight: 30, padding: 0 }}
            onClick={onClose}
            title="Fechar"
            aria-label="Fechar Spotify"
          >
            <X size={13} aria-hidden="true" />
          </button>
        </div>
      </div>

      {!minimized && (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            {HOUSE_PLAYLISTS.map((pl, idx) => (
              <button
                key={pl.uri}
                type="button"
                className={`alpen-btn ${selectedIdx === idx ? 'alpen-btn-primary' : ''}`}
                style={{ justifyContent: 'flex-start', minHeight: 34, padding: '6px 10px', fontSize: '0.78rem' }}
                onClick={() => selectPlaylist(idx)}
              >
                <Play size={11} aria-hidden="true" />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {pl.label}
                </span>
              </button>
            ))}
          </div>

          <form onSubmit={handleLoadCustom} style={{ display: 'flex', gap: 6 }}>
            <input
              className="alpen-input"
              style={{ minHeight: 34, fontSize: '0.78rem', padding: '5px 9px' }}
              placeholder="Cole link ou URI Spotify..."
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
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

          <div
            style={{
              borderRadius: 3,
              overflow: 'hidden',
              background: '#0a0a0a',
              border: '1px solid var(--border)',
              minHeight: 152,
            }}
          >
            {apiReady ? (
              <div ref={hostRef} />
            ) : (
              <iframe
                title="Spotify Alpine Deck"
                src={embedFallbackUrl}
                width="100%"
                height="152"
                style={{ border: 0, display: 'block' }}
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                loading="lazy"
              />
            )}
          </div>

          <div
            style={{
              fontSize: '0.72rem',
              color: 'var(--ink-dim)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 6,
            }}
          >
            <span>{pkceConfigured ? 'OAuth PKCE habilitado' : 'Embed IFrame ativo'}</span>
            <a
              href="https://open.spotify.com"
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
              <span>Abrir app</span>
              <ExternalLink size={10} aria-hidden="true" />
            </a>
          </div>
        </>
      )}
    </aside>
  );
};
