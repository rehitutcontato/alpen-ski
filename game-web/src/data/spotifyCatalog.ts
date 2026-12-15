import { SpotifyStyleId } from '../types/game';

export interface MusicTrackItem {
  videoId: string;
  title: string;
  artist: string;
  duration: string;
}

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
  tracks: MusicTrackItem[];
}

export interface ParsedYouTubeTarget {
  kind: 'video' | 'playlist';
  id: string;
  label: string;
  openUrl: string;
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
    subtitle: 'Spotify Mirror · Deep House Clássico',
    bpm: '124 BPM',
    vibe: '"You\'re In My System" & clássicos completos de deep house para carving contínuo.',
    uri: 'spotify:playlist:37i9dQZF1E4nY78Cm6jkkf',
    openUrl: 'https://open.spotify.com/playlist/37i9dQZF1E4nY78Cm6jkkf',
    embedUrl:
      'https://open.spotify.com/embed/playlist/37i9dQZF1E4nY78Cm6jkkf?utm_source=generator&theme=0',
    tracks: [
      { videoId: '_xVCm_b7Vcs', title: "You're In My System (Atmospheric Vocal)", artist: 'Kerri Chandler', duration: '6:37' },
      { videoId: 'fCocSIdXEZg', title: "You're In My System (Dennis Quin Vocal Mix)", artist: 'Kerri Chandler, Troy Denari', duration: '6:09' },
      { videoId: 'qj1glAAhZq0', title: 'Lovelee Dae (Radio Edit)', artist: 'Blaze', duration: '3:31' },
      { videoId: 'xsgH2jUTuyY', title: 'Breather', artist: 'Chris Stussy, S.A.M.', duration: '7:46' },
      { videoId: 'A6w2KdZgl4M', title: 'Drive', artist: 'Prunk, Dennis Quin', duration: '4:00' },
      { videoId: 'oCrARnRo71k', title: 'The Way It Goes (Chris Stussy Remix)', artist: 'Kerri Chandler, Troy Denari', duration: '8:09' },
      { videoId: '4jDIBSgq3KA', title: 'Loos', artist: 'Ari Bald', duration: '7:01' },
      { videoId: 'EbOdy1u1IiE', title: 'Tell Me', artist: 'CH@NC3', duration: '4:01' },
      { videoId: '4gIXzdd8bf0', title: 'Treat You Right', artist: 'Dennis Quin, Cheshy', duration: '5:57' },
      { videoId: 'Mbw7_-66OLI', title: 'Make You Whole (Freshly Squeezed Mix)', artist: 'Andronicus', duration: '7:56' },
      { videoId: 'qF2p0EuF-g4', title: 'On My Way', artist: 'Kerri Chandler', duration: '7:31' },
      { videoId: 'cYkb2nKnZWE', title: 'Only Love Can Break Your Heart (Masters at Work)', artist: 'Saint Etienne', duration: '7:26' },
      { videoId: '9DRGi62x91c', title: 'Wanna See U', artist: 'Lemtom', duration: '5:23' },
      { videoId: 'DlG-_upZ-2o', title: 'Free (Extended Mix)', artist: 'Don Carlos', duration: '6:26' },
      { videoId: 'cWMm28piiBg', title: 'Seeing & Believing (Kolter Remix)', artist: 'Chris Stussy, Kolter', duration: '6:03' },
    ],
  },
  {
    id: '28imzvy6NnvSXpQo3MLCo2',
    style: 'house',
    title: 'Startup Founder',
    subtitle: 'Felipe Xavier Mirror · Melodic & Electro',
    bpm: '126 BPM',
    vibe: 'Melodic house, eletrônica atmosférica e synth-drive completo sem corte.',
    uri: 'spotify:playlist:28imzvy6NnvSXpQo3MLCo2',
    openUrl: 'https://open.spotify.com/playlist/28imzvy6NnvSXpQo3MLCo2',
    embedUrl:
      'https://open.spotify.com/embed/playlist/28imzvy6NnvSXpQo3MLCo2?utm_source=generator&theme=0',
    tracks: [
      { videoId: 'amypd9BS7GM', title: 'Fly Away', artist: 'Antdot, BAKKA (BR)', duration: '3:22' },
      { videoId: 'q5rliCxX8xc', title: 'Glue', artist: 'BICEP', duration: '4:30' },
      { videoId: 'NYEDr34FyOk', title: 'Nightfall', artist: 'Timecop1983', duration: '4:41' },
      { videoId: 'UXEZY4bxE8Y', title: 'Memory Reboot', artist: 'VØJ, Narvent', duration: '3:30' },
      { videoId: 'gRS5PDyj_3A', title: 'Shootout (8D Version)', artist: 'Izzamuzzic, Julien Marchal', duration: '4:54' },
      { videoId: 'x5faT66jmG4', title: 'In Motion', artist: 'Trent Reznor & Atticus Ross', duration: '5:03' },
      { videoId: 'HWjCStB6k4o', title: 'Happy Nation (Radio Edit)', artist: 'Ace of Base', duration: '3:32' },
      { videoId: 'fJ7DuWHK0DM', title: 'Gata Only', artist: 'FloyyMenor, Cris MJ', duration: '3:42' },
      { videoId: 'qScL1jyOKhQ', title: 'In The Mix (Slowed)', artist: 'Mckyyy', duration: '4:52' },
      { videoId: 'Q-qgMT1QrwQ', title: 'Black Out Days (Future Islands Remix)', artist: 'Phantogram, Future Islands', duration: '4:09' },
      { videoId: '_p2NvO6KrBs', title: 'Solitude (Felsmann + Tiley)', artist: 'M83, Felsmann + Tiley', duration: '3:43' },
      { videoId: 'M7eAYtHA3wM', title: 'Detroit', artist: 'Disasterpeace', duration: '1:21' },
      { videoId: 'w4UqaqVqrmM', title: 'Alpha', artist: 'Tevvez', duration: '4:07' },
      { videoId: 'nIxxXkBu77Q', title: 'Wanna Fight', artist: 'Cliff Martinez', duration: '4:43' },
      { videoId: 'MoN9ql6Yymw', title: 'Daylight', artist: 'David Kushner', duration: '3:50' },
    ],
  },
  {
    id: '37i9dQZF1DXa8NOEUWPn9W',
    style: 'house',
    title: 'Housewerk',
    subtitle: 'Spotify Mirror · Club & Peak-Time House',
    bpm: '128 BPM',
    vibe: 'Club house direto de pista para park sessions e descidas rápidas.',
    uri: 'spotify:playlist:37i9dQZF1DXa8NOEUWPn9W',
    openUrl: 'https://open.spotify.com/playlist/37i9dQZF1DXa8NOEUWPn9W',
    embedUrl:
      'https://open.spotify.com/embed/playlist/37i9dQZF1DXa8NOEUWPn9W?utm_source=generator&theme=0',
    tracks: [
      { videoId: 'E5RQAgH_A6Y', title: 'fine lil shiii', artist: 'Jackie Hollander, coop', duration: '4:47' },
      { videoId: 'x9FaK3e-ZxI', title: 'Feel The Power', artist: 'IDEMI', duration: '5:44' },
      { videoId: 'jiPQ0MoTcE4', title: 'Addicted', artist: 'Larry Latenight', duration: '3:39' },
      { videoId: 'z3UBD0AbMLs', title: 'Peach', artist: 'Vintage Culture, Nariman, solin', duration: '3:28' },
      { videoId: '7jtv0WqG89I', title: 'Fancy Footwork', artist: 'Chris Lorenzo, Chromeo', duration: '3:13' },
      { videoId: 'Xparjr16uB8', title: 'BEAT THE STREET', artist: 'Riordan, Caleb Laurenson', duration: '2:55' },
      { videoId: '-pEFdY8-QrA', title: 'Shapeshifter', artist: 'Jamie Jones', duration: '6:20' },
      { videoId: '1DA5WpnqmE4', title: 'WORLDWIDE', artist: 'PAWSA', duration: '5:44' },
      { videoId: 'UPT5AHg8n9o', title: 'Move', artist: 'Emily Nash', duration: '5:12' },
      { videoId: 'fCocSIdXEZg', title: 'You Are In My System (Bask / Dennis Quin)', artist: 'Kerri Chandler, Troy Denari', duration: '6:09' },
    ],
  },
  {
    id: '37i9dQZF1E8L11cxdoptDe',
    style: 'funk',
    title: 'Party Funk Radio',
    subtitle: 'Spotify Mirror · Funk BR & Automotivo',
    bpm: '130 BPM',
    vibe: 'Funk pesado de pista completo para descer acelerado em alta velocidade.',
    uri: 'spotify:playlist:37i9dQZF1E8L11cxdoptDe',
    openUrl: 'https://open.spotify.com/playlist/37i9dQZF1E8L11cxdoptDe',
    embedUrl:
      'https://open.spotify.com/embed/playlist/37i9dQZF1E8L11cxdoptDe?utm_source=generator&theme=0',
    tracks: [
      { videoId: 'xBPV6OIYhP4', title: 'Party Funk', artist: 'Young Madz, MC Zudo Boladão', duration: '2:14' },
      { videoId: 'm_lX0NCr8K8', title: 'Super Funk', artist: 'Young Madz, CPski', duration: '2:13' },
      { videoId: 'ukoevBZOo2I', title: 'BULLET FUNK', artist: 'MC Zudo Boladão, MC Gimenes, DJ Fenix', duration: '2:25' },
      { videoId: 'okPMPhsz2HE', title: 'RITMAÇÃO DO TREPA TREPA', artist: 'MC ZKW, Mc Staff, Young Madz', duration: '2:14' },
      { videoId: 'LVR2V5XFHz8', title: 'NOITE DE BOTADA', artist: 'Jeyke, Mc Staff, Young Madz', duration: '2:38' },
      { videoId: 'GOKHqb7HJHw', title: 'Glock Funk', artist: '083chee, Young Madz, MC PR', duration: '2:28' },
      { videoId: 'uboxN3BuNHg', title: 'STRINGS FUNK', artist: 'Young Madz, MC Neneco, Mc Staff', duration: '5:21' },
      { videoId: 'FDZqQTQzKRk', title: 'WAVE FUNK', artist: 'DJ MIZA 011, MC Zudo Boladão', duration: '1:49' },
      { videoId: 'BrcqpIapz5A', title: 'Orquestra Funk', artist: 'DJ Pablo RB, MC Zudo Boladão', duration: '1:47' },
      { videoId: 'eoabrNCR-f8', title: 'TSELUY FUNK', artist: 'Yunmaho, MC MN, Mc Elodie', duration: '2:30' },
      { videoId: '9NeFp0x1vRU', title: 'EYE FUNK', artist: 'Mc Staff, FASHXZ, B3NZ', duration: '1:47' },
      { videoId: 'T7YpeHwkzjY', title: 'I LOVE YOU FUNK', artist: 'Young Madz', duration: '2:15' },
      { videoId: 'V_xHnECIZZA', title: 'Eu Adoro Sacanagem X Maldita de Ex', artist: 'DJ PATRICK ZS, Mc Larissa', duration: '2:33' },
      { videoId: '03NLM5PlAjA', title: 'RITMO DO AMOR', artist: 'DJ MAZZAY, Dj Silva 06, DJ AK7', duration: '1:54' },
      { videoId: 'yd3A1Pi6uYE', title: 'Royal Funk', artist: 'Artefxct', duration: '1:55' },
      { videoId: '1HPxu6lPQDU', title: 'Na Ponta do Pé', artist: 'Mc Prr Felipinho, DJ 7W', duration: '1:56' },
    ],
  },
  {
    id: '5AXBZqcu0HJeWRi6lFNm8Y',
    style: 'hoodtrap',
    title: 'LARP MIX',
    subtitle: 'Jabussy Mirror · Hoodtrap & Bass',
    bpm: '142 BPM',
    vibe: 'Hoodtrap underground, 808 estourado e flow completo para freestyle.',
    uri: 'spotify:playlist:5AXBZqcu0HJeWRi6lFNm8Y',
    openUrl: 'https://open.spotify.com/playlist/5AXBZqcu0HJeWRi6lFNm8Y',
    embedUrl:
      'https://open.spotify.com/embed/playlist/5AXBZqcu0HJeWRi6lFNm8Y?utm_source=generator&theme=0',
    tracks: [
      { videoId: 'fziCaGfRnZ4', title: 'Queen St', artist: 'twentythree', duration: '2:09' },
      { videoId: 'ut4AxIUY5TU', title: 'Blue Bands', artist: 'Weiland', duration: '2:18' },
      { videoId: 'h-xmkEdIQPE', title: 'VYZEE - Slowed', artist: 'sweetiele', duration: '4:29' },
      { videoId: 'QUoGgHp96ZA', title: 'Type A N***a', artist: 'Nino Breeze, Rick Ross, Moneybagg Yo', duration: '4:07' },
      { videoId: 'qi3qQ5dI6fc', title: 'Billy bounce (super slowed + bass)', artist: '9ems', duration: '1:45' },
      { videoId: 'VlZM5kQokiY', title: 'Movie', artist: 'twentythree', duration: '1:57' },
      { videoId: 'JWT_wzIG4gY', title: 'Stay Schemin', artist: 'Rick Ross, French Montana, Drake', duration: '4:54' },
      { videoId: 'SUyBT7gQg0E', title: 'фруктовый 2.0 - hardtekk', artist: 'Nacialnik Karaula', duration: '2:38' },
      { videoId: '-fG7F9hIKHM', title: 'Gun Lean - BassBoosted', artist: 'Hrblyn', duration: '4:14' },
      { videoId: 'NFQuN-LTaO0', title: 'addiction', artist: 'LONOWN, Asenssia', duration: '3:50' },
      { videoId: 'NOp3vuNDn0w', title: 'tesla - slowed electro mix', artist: 'Fixupboy', duration: '2:48' },
      { videoId: 'ZrxJogQ6D-Q', title: 'HRT', artist: 'Girls Rituals', duration: '1:50' },
      { videoId: 'qS3eyHCOv1Q', title: 'SUA CAVALONA (Hardstyle Slowed)', artist: 'N9PXLUS, SUCCESSXR', duration: '2:01' },
      { videoId: 'xo516UWGGqE', title: 'starly - Slowed', artist: 'LONOWN, riserayss', duration: '3:13' },
      { videoId: 'gXM5uyWTQxA', title: 'worry - Slowed', artist: 'LONOWN, riserayss', duration: '4:53' },
    ],
  },
  {
    id: '37i9dQZF1E8N5QCQcI1HGW',
    style: 'hoodtrap',
    title: 'addiction - Slowed Radio',
    subtitle: 'Spotify Mirror · Slowed Dark Trap',
    bpm: '116 BPM',
    vibe: 'Slowed + reverb atmosférico completo para descidas noturnas e nevasca.',
    uri: 'spotify:playlist:37i9dQZF1E8N5QCQcI1HGW',
    openUrl: 'https://open.spotify.com/playlist/37i9dQZF1E8N5QCQcI1HGW',
    embedUrl:
      'https://open.spotify.com/embed/playlist/37i9dQZF1E8N5QCQcI1HGW?utm_source=generator&theme=0',
    tracks: [
      { videoId: 'FmtRm0z32ZA', title: 'addiction - Slowed', artist: 'LONOWN, Asenssia', duration: '4:17' },
      { videoId: 'eC_YepQ-Iqc', title: 'pussypodium - Slowed', artist: 'akiaura, LONOWN', duration: '3:51' },
      { videoId: 'Vwdpifdr7wU', title: 'jessie - Slowed', artist: 'riserayss, LONOWN', duration: '3:51' },
      { videoId: 'NOp3vuNDn0w', title: 'tesla - slowed electro mix', artist: 'Fixupboy', duration: '2:48' },
      { videoId: '6vbSrEDVJ6g', title: 'vanguard', artist: 'rivoices', duration: '3:13' },
      { videoId: 'P1ghXAYM400', title: 'worry - Slowed', artist: 'LONOWN, riserayss', duration: '3:22' },
      { videoId: 'a3Sn8n0DOs4', title: 'All I Need', artist: 'Clams Casino', duration: '3:45' },
      { videoId: 'NO6MOoSItuc', title: 'archangel - Slowed', artist: 'DJ Anemia, crier, sixnite', duration: '3:07' },
      { videoId: 'IUq7xu6HtrI', title: 'AKAI - Slowed', artist: 'UdieNnx, HXVSAGE, Mc Luizinho', duration: '5:22' },
      { videoId: 'lRx9WNTOi44', title: 'i love u. - slowed + reverb', artist: 'wiv', duration: '2:13' },
      { videoId: 'xo516UWGGqE', title: 'starly - Slowed', artist: 'LONOWN, riserayss', duration: '3:13' },
      { videoId: '0Wv9yRUor3g', title: 'still love you - Slowed', artist: 'GLM-RST', duration: '3:04' },
      { videoId: 'zV_zYlwn7bQ', title: 'Stay Strange - Slowed', artist: 'akiaura, LONOWN, Olya Holiday', duration: '3:28' },
      { videoId: '1FeNDCvjgrU', title: 'get away (Slowed)', artist: 'dxxm, Raingen', duration: '3:39' },
      { videoId: 'GWvO3oSeUBM', title: 'GLOW - Slowed', artist: 'MXZI', duration: '3:01' },
    ],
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

export function getYouTubePlaylistUrl(playlist: SpotifyPlaylistItem): string {
  const ids = playlist.tracks.map((t) => t.videoId).join(',');
  return `https://www.youtube.com/watch_videos?video_ids=${ids}`;
}

export function parseYouTubeInput(raw: string): ParsedYouTubeTarget | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const listMatch = trimmed.match(
    /(?:https?:\/\/)?(?:www\.|m\.|music\.)?(?:youtube\.com|youtu\.be)\/.*[?&]list=([a-zA-Z0-9_-]+)/i
  );
  const pathPlaylistMatch = trimmed.match(
    /(?:https?:\/\/)?(?:www\.|m\.|music\.)?youtube\.com\/playlist\?list=([a-zA-Z0-9_-]+)/i
  );
  if (pathPlaylistMatch) {
    const listId = pathPlaylistMatch[1];
    return {
      kind: 'playlist',
      id: listId,
      label: 'Playlist YouTube',
      openUrl: `https://www.youtube.com/playlist?list=${listId}`,
    };
  }

  const videoMatch = trimmed.match(
    /(?:https?:\/\/)?(?:(?:www\.|m\.|music\.)?youtube\.com\/(?:watch\?.*?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i
  );
  if (videoMatch) {
    const videoId = videoMatch[1];
    return {
      kind: 'video',
      id: videoId,
      label: `YouTube · ${videoId}`,
      openUrl: `https://www.youtube.com/watch?v=${videoId}`,
    };
  }

  if (listMatch) {
    const listId = listMatch[1];
    return {
      kind: 'playlist',
      id: listId,
      label: 'Playlist YouTube',
      openUrl: `https://www.youtube.com/playlist?list=${listId}`,
    };
  }

  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return {
      kind: 'video',
      id: trimmed,
      label: `YouTube · ${trimmed}`,
      openUrl: `https://www.youtube.com/watch?v=${trimmed}`,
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
