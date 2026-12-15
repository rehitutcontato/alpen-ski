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
import {
  readProfileFromDb,
  recordRunInDb,
  resetPlayerDb,
  writeProfileToDb,
} from './playerDb';

export { recordRunInDb };

const LOCAL_MIRROR_KEY = 'alpen_player_v1';
const LEGACY_SESSION_KEY = 'alpen_session_v1';

interface LocalStorageEnvelope {
  updatedAt: number;
  data: SessionState;
}

const VALID_SECTORS = new Set(['resort', 'zigzag', 'park', 'glacier', 'ridge']);
const VALID_PLAYLIST_IDS = new Set(SPOTIFY_PLAYLISTS.map((p) => p.id));
const VALID_EQUIPMENT_IDS = new Set(EQUIPMENT_CATALOG.map((e) => e.id));
const VALID_APPAREL_IDS = new Set(APPAREL_CATALOG.map((a) => a.id));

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

function normalizeSession(parsed: Partial<SessionState>): SessionState {
  const base = createInitialSession();
  const urlMusic = resolveInitialSpotifyFromUrl();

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

  const honorPoints =
    typeof parsed.honorPoints === 'number' && Number.isFinite(parsed.honorPoints)
      ? Math.max(0, Math.round(parsed.honorPoints))
      : base.honorPoints;

  const unlockedEqSet = new Set<string>(
    Array.isArray(parsed.unlockedEquipmentIds)
      ? parsed.unlockedEquipmentIds.filter((id) => VALID_EQUIPMENT_IDS.has(id))
      : []
  );
  unlockedEqSet.add(EQUIPMENT_CATALOG[0].id);
  for (const item of EQUIPMENT_CATALOG) {
    if (honorPoints >= item.honorThreshold) {
      unlockedEqSet.add(item.id);
    }
  }

  const unlockedApSet = new Set<string>(
    Array.isArray(parsed.unlockedApparelIds)
      ? parsed.unlockedApparelIds.filter((id) => VALID_APPAREL_IDS.has(id))
      : []
  );
  unlockedApSet.add(APPAREL_CATALOG[0].id);
  for (const suit of APPAREL_CATALOG) {
    if (honorPoints >= suit.honorThreshold) {
      unlockedApSet.add(suit.id);
    }
  }

  const equippedEquipmentId =
    parsed.equippedEquipmentId && VALID_EQUIPMENT_IDS.has(parsed.equippedEquipmentId)
      ? parsed.equippedEquipmentId
      : base.equippedEquipmentId;
  const equippedApparelId =
    parsed.equippedApparelId && VALID_APPAREL_IDS.has(parsed.equippedApparelId)
      ? parsed.equippedApparelId
      : base.equippedApparelId;

  return {
    ...base,
    ...parsed,
    honorPoints,
    equippedEquipmentId,
    equippedApparelId,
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
    unlockedEquipmentIds: Array.from(unlockedEqSet),
    unlockedApparelIds: Array.from(unlockedApSet),
    completedMissions: Array.isArray(parsed.completedMissions)
      ? parsed.completedMissions
      : base.completedMissions,
    bestMissionTimes:
      parsed.bestMissionTimes && typeof parsed.bestMissionTimes === 'object'
        ? parsed.bestMissionTimes
        : base.bestMissionTimes,
    leaderboard:
      Array.isArray(parsed.leaderboard) && parsed.leaderboard.length > 0
        ? parsed.leaderboard
        : base.leaderboard,
  };
}

function parseEnvelopeOrSession(raw: string): { updatedAt: number; data: SessionState } | null {
  try {
    const parsed = JSON.parse(raw) as Partial<LocalStorageEnvelope> & Partial<SessionState>;
    if (parsed && typeof parsed === 'object' && parsed.data && typeof parsed.data === 'object') {
      const updatedAt =
        typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt)
          ? parsed.updatedAt
          : 0;
      return { updatedAt, data: normalizeSession(parsed.data) };
    }
    if (parsed && typeof parsed === 'object') {
      return { updatedAt: 0, data: normalizeSession(parsed) };
    }
    return null;
  } catch {
    return null;
  }
}

function readLocalEnvelope(): { updatedAt: number; data: SessionState } | null {
  try {
    const raw = window.localStorage.getItem(LOCAL_MIRROR_KEY);
    if (!raw) return null;
    return parseEnvelopeOrSession(raw);
  } catch {
    return null;
  }
}

function writeLocalEnvelope(data: SessionState, updatedAt: number): void {
  try {
    const envelope: LocalStorageEnvelope = { updatedAt, data };
    window.localStorage.setItem(LOCAL_MIRROR_KEY, JSON.stringify(envelope));
  } catch {
    // Ignore storage quota / privacy errors cleanly
  }
}

export function loadSession(): SessionState {
  const localEnv = readLocalEnvelope();
  if (localEnv) {
    return localEnv.data;
  }

  // Migração automática única de sessões legadas em sessionStorage
  try {
    const legacyRaw = window.sessionStorage.getItem(LEGACY_SESSION_KEY);
    if (legacyRaw) {
      const parsedLegacy = parseEnvelopeOrSession(legacyRaw);
      if (parsedLegacy) {
        const now = Date.now();
        writeLocalEnvelope(parsedLegacy.data, now);
        void writeProfileToDb(parsedLegacy.data, now);
        window.sessionStorage.removeItem(LEGACY_SESSION_KEY);
        return parsedLegacy.data;
      }
    }
  } catch {
    // Ignore sessionStorage restriction
  }

  return createInitialSession();
}

export function saveSession(state: SessionState): void {
  const updatedAt = Date.now();
  writeLocalEnvelope(state, updatedAt);
  void writeProfileToDb(state, updatedAt);
}

export async function hydrateSessionFromDb(): Promise<SessionState | null> {
  const dbRecord = await readProfileFromDb();
  const localEnv = readLocalEnvelope();

  if (dbRecord?.data) {
    const normalizedDb = normalizeSession(dbRecord.data);
    if (
      !localEnv ||
      dbRecord.updatedAt > localEnv.updatedAt ||
      normalizedDb.honorPoints > localEnv.data.honorPoints
    ) {
      writeLocalEnvelope(normalizedDb, dbRecord.updatedAt);
      return normalizedDb;
    }
    if (localEnv.updatedAt > dbRecord.updatedAt) {
      void writeProfileToDb(localEnv.data, localEnv.updatedAt);
    }
    return null;
  }

  if (localEnv) {
    const stamp = localEnv.updatedAt > 0 ? localEnv.updatedAt : Date.now();
    void writeProfileToDb(localEnv.data, stamp);
  }
  return null;
}

export function clearSession(): SessionState {
  try {
    window.localStorage.removeItem(LOCAL_MIRROR_KEY);
  } catch {
    // Ignore
  }
  try {
    window.sessionStorage.removeItem(LEGACY_SESSION_KEY);
  } catch {
    // Ignore
  }
  const fresh = createInitialSession();
  const now = Date.now();
  writeLocalEnvelope(fresh, now);
  void resetPlayerDb(fresh, now);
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
