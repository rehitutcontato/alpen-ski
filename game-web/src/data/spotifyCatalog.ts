import { SpotifyStyleId } from '../types/game';

export interface SpotifyStyleMeta {
  id: SpotifyStyleId;
  label: string;
  shortLabel: string;
  bpmLabel: string;
  tagline: string;
  defaultPlaylistId: string;
}

export interface SpotifyPlaylistItem {
  id: string;
  style: SpotifyStyleId;
  title: string;
  subtitle: string;
  bpm: string;
  vibe: string;
  uri: string;
  openUrl: string;
  embedUrl: string;
}

export interface ParsedSpotifyTarget {
  uri: string;
  embedUrl: string;
  openUrl: string;
  label: string;
  isShortLink: boolean;
}

export const DEFAULT_SPOTIFY_STYLE: SpotifyStyleId = 'deep-house';
export const DEFAULT_SPOTIFY_PLAYLIST_ID = '37i9dQZF1E4nY78Cm6jkkf';

export const SPOTIFY_STYLES: SpotifyStyleMeta[] = [
  {
    id: 'deep-house',
    label: 'Deep House',
    shortLabel: 'Deep House',
    bpmLabel: '124 BPM',
    tagline: 'Grooves hipnóticos para carving fluido',
    defaultPlaylistId: '37i9dQZF1E4nY78Cm6jkkf',
  },
  {
    id: 'house',
    label: 'House',
    shortLabel: 'House',
    bpmLabel: '126–128 BPM',
    tagline: 'Melodic & Club House de alta velocidade',
    defaultPlaylistId: '28imzvy6NnvSXpQo3MLCo2',
  },
  {
    id: 'funk',
    label: 'Funk',
    shortLabel: 'Funk',
    bpmLabel: '130 BPM',
    tagline: 'Grave pesado e energia máxima na pista',
    defaultPlaylistId: '37i9dQZF1E8L11cxdoptDe',
  },
  {
    id: 'hoodtrap',
    label: 'Hoodtrap',
    shortLabel: 'Hoodtrap',
    bpmLabel: '116–142 BPM',
    tagline: '808 underground e slowed atmosférico',
    defaultPlaylistId: '5AXBZqcu0HJeWRi6lFNm8Y',
  },
];

export const SPOTIFY_PLAYLISTS: SpotifyPlaylistItem[] = [
  {
    id: '37i9dQZF1E4nY78Cm6jkkf',
    style: 'deep-house',
    title: 'Kerri Chandler Radio',
    subtitle: 'Spotify · Deep House Clássico',
    bpm: '124 BPM',
    vibe: '"You Are In My System" & clássicos de deep house para linhas limpas de carving.',
    uri: 'spotify:playlist:37i9dQZF1E4nY78Cm6jkkf',
    openUrl: 'https://open.spotify.com/playlist/37i9dQZF1E4nY78Cm6jkkf',
    embedUrl:
      'https://open.spotify.com/embed/playlist/37i9dQZF1E4nY78Cm6jkkf?utm_source=generator&theme=0',
  },
  {
    id: '28imzvy6NnvSXpQo3MLCo2',
    style: 'house',
    title: 'Startup Founder',
    subtitle: 'Felipe Xavier · Melodic & Electro',
    bpm: '126 BPM',
    vibe: 'Melodic house, eletrônica atmosférica e synth-drive contínuo.',
    uri: 'spotify:playlist:28imzvy6NnvSXpQo3MLCo2',
    openUrl: 'https://open.spotify.com/playlist/28imzvy6NnvSXpQo3MLCo2',
    embedUrl:
      'https://open.spotify.com/embed/playlist/28imzvy6NnvSXpQo3MLCo2?utm_source=generator&theme=0',
  },
  {
    id: '37i9dQZF1DXa8NOEUWPn9W',
    style: 'house',
    title: 'Housewerk',
    subtitle: 'Spotify · Club & Peak-Time House',
    bpm: '128 BPM',
    vibe: 'Club house direto de pista para park sessions e descidas rápidas.',
    uri: 'spotify:playlist:37i9dQZF1DXa8NOEUWPn9W',
    openUrl: 'https://open.spotify.com/playlist/37i9dQZF1DXa8NOEUWPn9W',
    embedUrl:
      'https://open.spotify.com/embed/playlist/37i9dQZF1DXa8NOEUWPn9W?utm_source=generator&theme=0',
  },
  {
    id: '37i9dQZF1E8L11cxdoptDe',
    style: 'funk',
    title: 'Party Funk Radio',
    subtitle: 'Spotify · Funk BR & Automotivo',
    bpm: '130 BPM',
    vibe: 'Funk pesado de pista para descer acelerado em alta velocidade.',
    uri: 'spotify:playlist:37i9dQZF1E8L11cxdoptDe',
    openUrl: 'https://open.spotify.com/playlist/37i9dQZF1E8L11cxdoptDe',
    embedUrl:
      'https://open.spotify.com/embed/playlist/37i9dQZF1E8L11cxdoptDe?utm_source=generator&theme=0',
  },
  {
    id: '5AXBZqcu0HJeWRi6lFNm8Y',
    style: 'hoodtrap',
    title: 'LARP MIX',
    subtitle: 'Jabussy · Hoodtrap & Bass',
    bpm: '142 BPM',
    vibe: 'Hoodtrap underground, 808 estourado e flow agressivo para freestyle.',
    uri: 'spotify:playlist:5AXBZqcu0HJeWRi6lFNm8Y',
    openUrl: 'https://open.spotify.com/playlist/5AXBZqcu0HJeWRi6lFNm8Y',
    embedUrl:
      'https://open.spotify.com/embed/playlist/5AXBZqcu0HJeWRi6lFNm8Y?utm_source=generator&theme=0',
  },
  {
    id: '37i9dQZF1E8N5QCQcI1HGW',
    style: 'hoodtrap',
    title: 'addiction - Slowed Radio',
    subtitle: 'Spotify · Slowed Dark Trap',
    bpm: '116 BPM',
    vibe: 'Slowed + reverb atmosférico para descidas noturnas e nevasca.',
    uri: 'spotify:playlist:37i9dQZF1E8N5QCQcI1HGW',
    openUrl: 'https://open.spotify.com/playlist/37i9dQZF1E8N5QCQcI1HGW',
    embedUrl:
      'https://open.spotify.com/embed/playlist/37i9dQZF1E8N5QCQcI1HGW?utm_source=generator&theme=0',
  },
];

const STYLE_IDS = new Set<string>(SPOTIFY_STYLES.map((s) => s.id));

export function isValidSpotifyStyle(val?: string | null): val is SpotifyStyleId {
  return Boolean(val && STYLE_IDS.has(val));
}

export function getSpotifyStyleMeta(style?: string): SpotifyStyleMeta {
  return SPOTIFY_STYLES.find((s) => s.id === style) ?? SPOTIFY_STYLES[0];
}

export function getSpotifyPlaylistById(id?: string): SpotifyPlaylistItem {
  return SPOTIFY_PLAYLISTS.find((p) => p.id === id) ?? SPOTIFY_PLAYLISTS[0];
}

export function getPlaylistsByStyle(style: SpotifyStyleId): SpotifyPlaylistItem[] {
  return SPOTIFY_PLAYLISTS.filter((p) => p.style === style);
}

const ENTITY_TYPE_LABELS: Record<string, string> = {
  playlist: 'Playlist Spotify',
  track: 'Faixa Spotify',
  album: 'Álbum Spotify',
  artist: 'Artista Spotify',
  episode: 'Episódio Spotify',
  show: 'Podcast Spotify',
};

export function parseSpotifyInput(raw: string): ParsedSpotifyTarget | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('spotify:')) {
    const parts = trimmed.split(':').filter(Boolean);
    if (parts.length >= 3) {
      const entityType = parts[1].toLowerCase();
      const entityId = parts[2];
      if (
        ['track', 'album', 'playlist', 'episode', 'artist', 'show'].includes(entityType) &&
        /^[a-zA-Z0-9]+$/.test(entityId)
      ) {
        const uri = `spotify:${entityType}:${entityId}`;
        return {
          uri,
          embedUrl: `https://open.spotify.com/embed/${entityType}/${entityId}?utm_source=generator&theme=0`,
          openUrl: `https://open.spotify.com/${entityType}/${entityId}`,
          label: ENTITY_TYPE_LABELS[entityType] ?? 'Link Spotify',
          isShortLink: false,
        };
      }
    }
    return null;
  }

  const urlMatch = trimmed.match(
    /(?:https?:\/\/)?open\.spotify\.com\/(?:intl-[a-z0-9-]+\/)?(?:embed\/)?(track|album|playlist|episode|artist|show)\/([a-zA-Z0-9]+)/i
  );
  if (urlMatch) {
    const entityType = urlMatch[1].toLowerCase();
    const entityId = urlMatch[2];
    const matchedCatalog = SPOTIFY_PLAYLISTS.find(
      (p) => entityType === 'playlist' && p.id === entityId
    );
    return {
      uri: `spotify:${entityType}:${entityId}`,
      embedUrl: `https://open.spotify.com/embed/${entityType}/${entityId}?utm_source=generator&theme=0`,
      openUrl: `https://open.spotify.com/${entityType}/${entityId}`,
      label: matchedCatalog?.title ?? ENTITY_TYPE_LABELS[entityType] ?? 'Link Spotify',
      isShortLink: false,
    };
  }

  const shortMatch = trimmed.match(
    /^https?:\/\/(?:spotify\.link|spotify\.app\.link)\/[a-zA-Z0-9_-]+(?:\?.*)?$/i
  );
  if (shortMatch) {
    return {
      uri: trimmed,
      embedUrl: SPOTIFY_PLAYLISTS[0].embedUrl,
      openUrl: trimmed,
      label: 'Link curto Spotify',
      isShortLink: true,
    };
  }

  return null;
}

export function resolveInitialSpotifyFromUrl(): {
  style: SpotifyStyleId;
  playlistId: string;
} | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const rawPlaylist = params.get('playlist');
    if (rawPlaylist) {
      const found = SPOTIFY_PLAYLISTS.find((p) => p.id === rawPlaylist);
      if (found) {
        return { style: found.style, playlistId: found.id };
      }
    }
    const rawStyle = params.get('style');
    if (isValidSpotifyStyle(rawStyle)) {
      const meta = getSpotifyStyleMeta(rawStyle);
      return { style: meta.id, playlistId: meta.defaultPlaylistId };
    }
  } catch {
    // Ignore malformed query string
  }
  return null;
}
