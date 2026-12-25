export type ScreenState =
  | 'title'
  | 'lobby'
  | 'armory'
  | 'pass'
  | 'playing'
  | 'paused'
  | 'gameover';

export type GameMode = 'solo_drones' | 'ffa' | 'teams';

export type TeamId = 'alpha' | 'bravo' | 'none';

export type BlasterClass = 'pistol' | 'smg' | 'rifle' | 'shotgun' | 'heavy';

export type BlasterPartSlot = 'optic' | 'emitter' | 'grip' | 'laser' | 'cell';

export interface BlasterPart {
  id: string;
  name: string;
  slot: BlasterPartSlot;
  description: string;
  damageMod: number; // multiplier e.g. 0.1 = +10%
  fireRateMod: number; // multiplier
  magBonus: number; // flat rounds
  reloadMod: number; // multiplier (negative = faster)
  rangeBonus: number; // meters
  spreadMod: number; // multiplier (negative = tighter)
  shieldBreakMod: number; // multiplier vs visor shield
  unlockTier: number;
}

export interface BlasterChassis {
  id: string;
  name: string;
  blasterClass: BlasterClass;
  role: string;
  baseDamage: number;
  baseFireRateRpm: number;
  baseMagSize: number;
  baseReloadTimeSec: number;
  baseRangeMeters: number;
  baseSpreadDeg: number;
  baseShieldBreakMult: number;
  pelletsPerShot: number;
  unlockTier: number;
}

export interface BlasterFinish {
  id: string;
  name: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  metalness: number;
  roughness: number;
  unlockTier: number;
}

export interface BeamColorOption {
  id: string;
  name: string;
  hex: string;
  unlockTier: number;
}

export interface BlasterLoadout {
  chassisId: string;
  opticId: string;
  emitterId: string;
  gripId: string;
  laserId: string;
  cellId: string;
  finishId: string;
  beamColorId: string;
}

export interface ComputedBlasterStats {
  chassisName: string;
  blasterClass: BlasterClass;
  damage: number;
  fireRateRpm: number;
  fireCooldownSec: number;
  magSize: number;
  reloadTimeSec: number;
  rangeMeters: number;
  spreadDeg: number;
  shieldBreakMult: number;
  pelletsPerShot: number;
  beamColorHex: string;
  finish: BlasterFinish;
}

export type DroneArchetype = 'scout' | 'striker' | 'shield_bearer' | 'boss';

export interface DroneSpawnPlan {
  archetype: DroneArchetype;
  hp: number;
  shield: number;
  speed: number;
  damage: number;
  scoreValue: number;
}

export interface WaveComposition {
  wave: number;
  isBossWave: boolean;
  speedMultiplier: number;
  drones: DroneSpawnPlan[];
}

export interface PlayerVitalState {
  health: number;
  maxHealth: number;
  shield: number;
  maxShield: number;
  shieldBroken: boolean;
  timeSinceLastHit: number;
  inCover: boolean;
}

export interface ShakaPassTier {
  tier: number;
  xpRequired: number;
  rewardName: string;
  rewardType: 'part' | 'chassis' | 'finish' | 'beam' | 'supply_drop';
  rewardId: string;
  isElite?: boolean;
}

export interface PlayerProfile {
  callsign: string;
  xp: number;
  level: number;
  supplyDrops: number;
  elitePassUnlocked: boolean;
  unlockedIds: string[];
  claimedTiers: number[];
  totalTags: number;
  totalMatches: number;
  bestSoloScore: number;
  bestSoloWave: number;
  loadout: BlasterLoadout;
}

export interface MultiplayerPlayer {
  id: string;
  callsign: string;
  team: TeamId;
  isHost: boolean;
  ready: boolean;
  health: number;
  maxHealth: number;
  shield: number;
  maxShield: number;
  kills: number;
  deaths: number;
  score: number;
  alive: boolean;
  inCover: boolean;
  headingDeg: number;
  pitchDeg: number;
  chassisId: string;
  beamColorHex: string;
}

export interface RoomState {
  code: string;
  mode: 'ffa' | 'teams';
  maxPlayers: number;
  status: 'waiting' | 'countdown' | 'active' | 'ended';
  countdownSec: number;
  timeRemainingSec: number;
  targetScore: number;
  alphaScore: number;
  bravoScore: number;
  winnerLabel: string | null;
  players: MultiplayerPlayer[];
}

export interface MatchResultSnapshot {
  mode: GameMode;
  victory: boolean;
  title: string;
  score: number;
  bestScore: number;
  tags: number;
  wavesCleared: number;
  accuracyPct: number;
  xpEarned: number;
  durationSec: number;
  teamSummary?: string;
}

export interface DetectedTargetBox {
  id: string;
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  w: number; // normalized 0..1
  h: number; // normalized 0..1
  centerX: number; // normalized 0..1
  centerY: number; // normalized 0..1
  confidence: number;
  label: string;
  source: 'camera_cv' | 'ar_drone' | 'mp_player';
}
