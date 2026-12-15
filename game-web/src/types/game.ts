export type GameMode = 'academy' | 'competition' | 'free';

export type CompetitionSubEvent = 'slalom-time' | 'freestyle-jam' | 'endless-attack';

export type TimeOfDay = 'dia' | 'entardecer' | 'noite-iluminada' | 'noite-tenebrosa';

export type WeatherType = 'sol' | 'neve-firme' | 'nevasca';

export type MountainSectorId = 'resort' | 'zigzag' | 'park' | 'glacier' | 'ridge';

export type SpotifyStyleId = 'deep-house' | 'house' | 'funk' | 'hoodtrap';

export type GraphicsPreset = 'ultra4k' | 'ultra' | 'alto' | 'medio' | 'baixo' | 'potato';

export type EquipmentCategory =
  | 'ski'
  | 'snowboard'
  | 'splitboard'
  | 'hover'
  | 'jetboard'
  | 'skates'
  | 'snowskate'
  | 'monoski'
  | 'sawboard'
  | 'rollerjet';

export type GearAbilityId =
  | 'perfect-balance'
  | 'afterburner'
  | 'quick-zigzag'
  | 'plasma-cut'
  | 'aerial-flip'
  | 'snow-tank'
  | 'levitation'
  | 'wind-wings'
  | 'absolute-traction'
  | 'lateral-dash';

export interface GearRatings {
  speed: number; // 0-10
  handling: number; // 0-10
  stability: number; // 0-10
  jump: number; // 0-10
}

export interface GearAbility {
  id: GearAbilityId;
  name: string;
  text: string;
}

export type MissionId = 'M1' | 'M2' | 'M3' | 'M4' | 'M5' | 'M6';

export type CameraMode = 'pov' | 'chase';

export type GrabType = 'none' | 'indy' | 'mute' | 'method';

export interface EquipmentStats {
  topSpeed: number; // km/h nominal
  carveRadiusM: number; // R_sc sidecut radius in meters
  edgeGrip: number; // 0.7 - 1.35
  powderFloat: number; // 0.6 - 1.5
  ollieBoost: number; // 0.85 - 1.4
  airSpinRate: number; // 0.85 - 1.35
  aeroDragFactor: number; // lower = faster aero
}

export interface EquipmentItem {
  id: string;
  name: string;
  brand: string;
  category: EquipmentCategory;
  tierLabel: string;
  honorThreshold: number;
  modelFile: import('../engine/ModelLoader').KnownModelName; // .glb em public/models (ver assets-3d/)
  ratings?: GearRatings; // equipamentos Originals (1-10)
  ability?: GearAbility;
  visualFx?: 'jets' | 'steam' | 'hover-glow' | 'saw-edges' | 'boosters' | 'none';
  accentColor: string;
  description: string;
  stats: EquipmentStats;
}

export interface ApparelPerk {
  visibilityBoost?: number;
  carveGHonorBonus?: number;
  trickScoreBonus?: number;
  aeroBonus?: number;
  coldStability?: number;
}

export interface ApparelItem {
  id: string;
  name: string;
  brand: string;
  honorThreshold: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  perkLabel: string;
  perk: ApparelPerk;
  description: string;
}

export interface MissionDef {
  id: MissionId;
  code: string;
  title: string;
  subtitle: string;
  briefing: string;
  drillTip: string;
  honorReward: number;
  targetCount: number;
}

export interface GraphicsSettings {
  preset: GraphicsPreset;
  showFps: boolean;
  previewTouchUI: boolean;
  dynamicResolution: boolean;
}

export interface AudioSettings {
  master: number;
  music: number;
  sfx: number;
  ambience: number;
  muted: boolean;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  event: CompetitionSubEvent;
  score: number;
  timeSec: number | null;
  equipmentName: string;
  isAI: boolean;
  timestamp: number;
}

export interface SessionState {
  playerName: string;
  honorPoints: number; // Cumulative Win-Win Honor (never deducted)
  unlockedEquipmentIds: string[];
  unlockedApparelIds: string[];
  equippedEquipmentId: string;
  equippedApparelId: string;
  completedMissions: MissionId[];
  bestMissionTimes: Partial<Record<MissionId, number>>;
  leaderboard: LeaderboardEntry[];
  graphics: GraphicsSettings;
  audio: AudioSettings;
  tutorialSeen: boolean;
  preferredTime: TimeOfDay;
  preferredWeather: WeatherType;
  preferredSector: MountainSectorId;
  preferredMusicStyle: SpotifyStyleId;
  preferredPlaylistId: string;
}

export interface InputState {
  steer: number; // -1 (left) to +1 (right)
  push: boolean; // W / Up
  brake: boolean; // S / Down (hockey stop / wedge)
  tuck: boolean; // Shift
  jumpPressed: boolean; // Space edge trigger
  jumpHeld: boolean;
  spin: number; // -1 (E) to +1 (Q)
  flip: number; // -1 (Backflip) to +1 (Frontflip)
  drift: boolean; // Dedicated carve-skid drift assist
  ability?: boolean; // G: habilidade ativa do equipamento (Afterburner, Zigue-Zague)
  grab: GrabType; // 1/2/3
}

export interface RunConfig {
  mode: GameMode;
  missionId?: MissionId;
  subEvent?: CompetitionSubEvent;
  roomCode?: string;
  timeOfDay: TimeOfDay;
  weather: WeatherType;
  startSector?: MountainSectorId;
}

export interface RemoteRivalSnapshot {
  id: string;
  name: string;
  isAI: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  lean: number;
  speedKmh: number;
  score: number;
  color: string;
}

export interface TelemetrySnapshot {
  speedKmh: number;
  altitudeM: number;
  slopeDeg: number;
  leanDeg: number;
  gForce: number;
  distanceM: number;
  elapsedSec: number;
  airborne: boolean;
  airtimeSec: number;
  airSpinDeg: number;
  airFlipDeg: number;
  currentGrab: GrabType;
  grinding: boolean;
  grindLabel: string;
  lastTrickLabel: string;
  comboScore: number;
  comboMultiplier: number;
  comboPoints: number;
  comboTimerRatio: number;
  totalScore: number;
  honorEarnedRun: number;
  biomeName: string;
  surfaceName: string;
  courseAheadHint: string | null;
  gamepadConnected: boolean;
  cameraMode: CameraMode;
  fps: number;
  missionProgress: number;
  missionTarget: number;
  missionLabel: string;
  missionComplete: boolean;
  crevasseWarning: boolean;
  bearWarning: boolean;
  nightChaserDistanceM?: number | null;
  hazardBanner: string | null;
  crashed: boolean;
  crashReason: string | null;
  runFinished: boolean;
  finishSummary: string | null;
  liveRankings: Array<{ name: string; score: number; speedKmh: number; isSelf: boolean; isAI: boolean }>;
  peerCount: number;
  abilityName: string;
  abilityActive: boolean;
  abilityKind: 'heat' | 'energy' | 'glide' | 'passive' | 'none';
  abilityRatio: number; // 0..1 (calor, energia, planar restante ou pronto)
  abilityOverheated: boolean;
  abilityHasActiveTrigger: boolean;
}
