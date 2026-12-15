import {
  AI_RIVALS_SEED,
  APPAREL_CATALOG,
  EQUIPMENT_CATALOG,
  GRAPHICS_PRESETS,
} from '../data/catalog';
import {
  DEFAULT_SPOTIFY_PLAYLIST_ID,
  DEFAULT_SPOTIFY_STYLE,
  getSpotifyPlaylistById,
  isValidSpotifyStyle,
  resolveInitialSpotifyFromUrl,
  SPOTIFY_PLAYLISTS,
} from '../data/spotifyCatalog';
import { detectHardwareProfile } from '../engine/HardwareProfile';
import { GraphicsPreset, LeaderboardEntry, MissionId, SessionState } from '../types/game';

const SESSION_KEY = 'alpen_session_v1';

export function createInitialSession(): SessionState {
  const hw = detectHardwareProfile();
  const urlMusic = resolveInitialSpotifyFromUrl();
  return {
    playerName: 'Piloto Alpino',
    honorPoints: 0,
    unlockedEquipmentIds: [EQUIPMENT_CATALOG[0].id],
    unlockedApparelIds: [APPAREL_CATALOG[0].id],
    equippedEquipmentId: EQUIPMENT_CATALOG[0].id,
    equippedApparelId: APPAREL_CATALOG[0].id,
    completedMissions: [],
    bestMissionTimes: {},
    leaderboard: [...AI_RIVALS_SEED],
    graphics: {
      preset: hw.recommendedPreset,
      showFps: true,
      previewTouchUI: false,
      dynamicResolution: true,
    },
    audio: {
      master: 0.85,
      music: 0.7,
      sfx: 0.9,
      ambience: 0.65,
      muted: false,
    },
    tutorialSeen: false,
    preferredTime: 'dia',
    preferredWeather: 'sol',
    preferredSector: 'resort',
    preferredMusicStyle: urlMusic?.style ?? DEFAULT_SPOTIFY_STYLE,
    preferredPlaylistId: urlMusic?.playlistId ?? DEFAULT_SPOTIFY_PLAYLIST_ID,
  };
}

const VALID_SECTORS = new Set(['resort', 'zigzag', 'park', 'glacier', 'ridge']);
const VALID_PLAYLIST_IDS = new Set(SPOTIFY_PLAYLISTS.map((p) => p.id));

export function loadSession(): SessionState {
  try {
    const base = createInitialSession();
    const urlMusic = resolveInitialSpotifyFromUrl();
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<SessionState>;
    const rawPreset = parsed.graphics?.preset;
    const validPreset: GraphicsPreset =
      rawPreset && rawPreset in GRAPHICS_PRESETS ? rawPreset : base.graphics.preset;
    const validSector =
      parsed.preferredSector && VALID_SECTORS.has(parsed.preferredSector)
        ? parsed.preferredSector
        : base.preferredSector;

    const validPlaylistId = urlMusic
      ? urlMusic.playlistId
      : parsed.preferredPlaylistId && VALID_PLAYLIST_IDS.has(parsed.preferredPlaylistId)
        ? parsed.preferredPlaylistId
        : base.preferredPlaylistId;

    const validMusicStyle = urlMusic
      ? urlMusic.style
      : isValidSpotifyStyle(parsed.preferredMusicStyle)
        ? parsed.preferredMusicStyle
        : getSpotifyPlaylistById(validPlaylistId).style;

    return {
      ...base,
      ...parsed,
      preferredSector: validSector,
      preferredMusicStyle: validMusicStyle,
      preferredPlaylistId: validPlaylistId,
      graphics: {
        ...base.graphics,
        ...(parsed.graphics ?? {}),
        preset: validPreset,
        dynamicResolution: parsed.graphics?.dynamicResolution ?? true,
      },
      audio: {
        ...base.audio,
        ...(parsed.audio ?? {}),
        music:
          typeof parsed.audio?.music === 'number'
            ? parsed.audio.music
            : base.audio.music,
      },
      unlockedEquipmentIds:
        Array.isArray(parsed.unlockedEquipmentIds) && parsed.unlockedEquipmentIds.length > 0
          ? parsed.unlockedEquipmentIds
          : base.unlockedEquipmentIds,
      unlockedApparelIds:
        Array.isArray(parsed.unlockedApparelIds) && parsed.unlockedApparelIds.length > 0
          ? parsed.unlockedApparelIds
          : base.unlockedApparelIds,
      completedMissions: Array.isArray(parsed.completedMissions)
        ? parsed.completedMissions
        : base.completedMissions,
      leaderboard:
        Array.isArray(parsed.leaderboard) && parsed.leaderboard.length > 0
          ? parsed.leaderboard
          : base.leaderboard,
    };
  } catch {
    return createInitialSession();
  }
}

export function saveSession(state: SessionState): void {
  try {
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function clearSession(): SessionState {
  try {
    window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore
  }
  const fresh = createInitialSession();
  saveSession(fresh);
  return fresh;
}

/**
 * Win-Win Honor Rule:
 * Honor points NEVER get deducted when unlocking equipment or apparel.
 * Returning updated state with newly unlocked items synced.
 */
export function applyHonorAward(
  state: SessionState,
  deltaHonor: number,
  completedMission?: { id: MissionId; timeSec?: number },
  newLeaderboardEntry?: LeaderboardEntry
): { next: SessionState; newlyUnlocked: string[] } {
  const nextHonor = Math.max(0, Math.round(state.honorPoints + Math.max(0, deltaHonor)));
  const newlyUnlocked: string[] = [];

  const unlockedEq = new Set(state.unlockedEquipmentIds);
  for (const item of EQUIPMENT_CATALOG) {
    if (nextHonor >= item.honorThreshold && !unlockedEq.has(item.id)) {
      unlockedEq.add(item.id);
      newlyUnlocked.push(item.name);
    }
  }

  const unlockedAp = new Set(state.unlockedApparelIds);
  for (const suit of APPAREL_CATALOG) {
    if (nextHonor >= suit.honorThreshold && !unlockedAp.has(suit.id)) {
      unlockedAp.add(suit.id);
      newlyUnlocked.push(suit.name);
    }
  }

  const completedMissions = [...state.completedMissions];
  const bestMissionTimes = { ...state.bestMissionTimes };
  if (completedMission) {
    if (!completedMissions.includes(completedMission.id)) {
      completedMissions.push(completedMission.id);
    }
    if (typeof completedMission.timeSec === 'number') {
      const prev = bestMissionTimes[completedMission.id];
      if (prev === undefined || completedMission.timeSec < prev) {
        bestMissionTimes[completedMission.id] = Number(completedMission.timeSec.toFixed(2));
      }
    }
  }

  let leaderboard = state.leaderboard;
  if (newLeaderboardEntry) {
    leaderboard = [...state.leaderboard, newLeaderboardEntry]
      .sort((a, b) => {
        if (a.event === 'slalom-time' && b.event === 'slalom-time') {
          return (a.timeSec ?? 999) - (b.timeSec ?? 999);
        }
        return b.score - a.score;
      })
      .slice(0, 25);
  }

  const next: SessionState = {
    ...state,
    honorPoints: nextHonor,
    unlockedEquipmentIds: Array.from(unlockedEq),
    unlockedApparelIds: Array.from(unlockedAp),
    completedMissions,
    bestMissionTimes,
    leaderboard,
  };
  saveSession(next);
  return { next, newlyUnlocked };
}
