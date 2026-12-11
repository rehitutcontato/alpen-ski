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
    embedUrl: 'https://open.spotify.com/embed/playlist/37i9dQZF1DXa8NOEUWPn9W?utm_source=generator&theme=0',
  },
  {
    label: 'Deep Glacier Electronic',
    uri: 'spotify:playlist:37i9dQZF1DX6J5NfMJS675',
    embedUrl: 'https://open.spotify.com/embed/playlist/37i9dQZF1DX6J5NfMJS675?utm_source=generator&theme=0',
  },
  {
    label: 'Night Carving Melodic Techno',
    uri: 'spotify:playlist:37i9dQZF1DXdLEN7aqioXM',
    embedUrl: 'https://open.spotify.com/embed/playlist/37i9dQZF1DXdLEN7aqioXM?utm_source=generator&theme=0',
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

    // Load Spotify Embed iFrame API script gracefully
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
      // Fallback iframe below handles rendering cleanly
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
        width: minimized ? 260 : 'min(365px, calc(100vw - 28px))',
        zIndex: 55,
        padding: 12,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Disc3 size={16} color="#10b981" />
          <span style={{ fontWeight: 700, fontSize: '0.84rem', letterSpacing: '0.04em' }}>
            SPOTIFY HOUSE DECK
          </span>
        </div>
        <div style={{ display: 'flex', gap: 4 }}>
          <button
            className="alpen-btn"
            style={{ padding: '4px 7px' }}
            onClick={() => setMinimized((m) => !m)}
            title={minimized ? 'Expandir' : 'Minimizar'}
          >
            <Minimize2 size={13} />
          </button>
          <button className="alpen-btn" style={{ padding: '4px 7px' }} onClick={onClose} title="Fechar">
            <X size={13} />
          </button>
        </div>
      </div>

      {!minimized && (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            {HOUSE_PLAYLISTS.map((pl, idx) => (
              <button
                key={pl.uri}
                className={`alpen-btn ${selectedIdx === idx ? 'alpen-btn-primary' : ''}`}
                style={{ justifyContent: 'flex-start', padding: '6px 10px', fontSize: '0.74rem' }}
                onClick={() => selectPlaylist(idx)}
              >
                <Play size={11} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {pl.label}
                </span>
              </button>
            ))}
          </div>

          <form onSubmit={handleLoadCustom} style={{ display: 'flex', gap: 6 }}>
            <input
              className="alpen-input"
              style={{ fontSize: '0.74rem', padding: '6px 9px' }}
              placeholder="Cole link/URI Spotify (playlist ou faixa)..."
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
            />
            <button type="submit" className="alpen-btn" style={{ padding: '6px 10px', fontSize: '0.74rem' }}>
              <Music size={13} />
            </button>
          </form>

          <div
            style={{
              borderRadius: 10,
              overflow: 'hidden',
              background: '#05070b',
              border: '1px solid var(--border-hairline)',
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

          <div className="mono" style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
            <span>
              {pkceConfigured
                ? 'OAuth PKCE habilitado'
                : 'Embed IFrame ativo (PKCE opcional via VITE_SPOTIFY_CLIENT_ID)'}
            </span>
            <a
              href="https://open.spotify.com"
              target="_blank"
              rel="noreferrer"
              style={{ color: '#38bdf8', display: 'inline-flex', alignItems: 'center', gap: 3, textDecoration: 'none' }}
            >
              <span>App</span>
              <ExternalLink size={10} />
            </a>
          </div>
        </>
      )}
    </aside>
  );
};
