import {DEFAULT_LOADOUT} from './blasters';
import type {
  DroneSpawnPlan,
  PlayerProfile,
  PlayerVitalState,
  ShakaPassTier,
  WaveComposition,
} from './types';

export const SHAKA_PASS_TIERS: ShakaPassTier[] = [
  {tier: 1, xpRequired: 0, rewardName: 'Viper & Onyx Starter Kit', rewardType: 'chassis', rewardId: 'viper'},
  {tier: 2, xpRequired: 150, rewardName: 'Condor Carbine + Arctic Finish', rewardType: 'chassis', rewardId: 'condor'},
  {tier: 3, xpRequired: 350, rewardName: 'Overclock Splitter + Solar Beam', rewardType: 'beam', rewardId: 'beam_amber'},
  {tier: 4, xpRequired: 600, rewardName: 'Piranha Scatter Shotgun', rewardType: 'chassis', rewardId: 'piranha'},
  {tier: 5, xpRequired: 900, rewardName: 'Hazard Amber Finish + Plasma Beam', rewardType: 'finish', rewardId: 'finish_hazard'},
  {tier: 6, xpRequired: 1250, rewardName: 'Mantis Striker + Gyro Grip', rewardType: 'chassis', rewardId: 'mantis'},
  {tier: 7, xpRequired: 1650, rewardName: 'Thermal Threat Optic', rewardType: 'part', rewardId: 'optic_threat'},
  {tier: 8, xpRequired: 2100, rewardName: 'Apex Crimson Finish + Disruptor', rewardType: 'finish', rewardId: 'finish_crimson'},
  {tier: 9, xpRequired: 2600, rewardName: 'Gepard Heavy Railgun', rewardType: 'chassis', rewardId: 'gepard'},
  {tier: 10, xpRequired: 3200, rewardName: 'Hyper-Ion Power Cell', rewardType: 'part', rewardId: 'cell_plasma'},
  {tier: 11, xpRequired: 3850, rewardName: 'Shaka Gold Finish', rewardType: 'finish', rewardId: 'finish_gold'},
  {tier: 12, xpRequired: 4600, rewardName: 'Elite Champion Supply Cache', rewardType: 'supply_drop', rewardId: 'drop_elite'},
];

export function createInitialProfile(callsign = 'Striker-01'): PlayerProfile {
  return {
    callsign,
    xp: 180, // starts at Tier 2 unlocked so players can test Condor/Reflex right away!
    level: 2,
    supplyDrops: 2,
    elitePassUnlocked: true,
    unlockedIds: [
      'viper',
      'onyx',
      'condor',
      'optic_iron',
      'optic_reflex',
      'emitter_std',
      'grip_polymer',
      'laser_guide',
      'cell_std',
      'finish_obsidian',
      'finish_arctic',
      'beam_cyan',
      'beam_emerald',
    ],
    claimedTiers: [1],
    totalTags: 0,
    totalMatches: 0,
    bestSoloScore: 0,
    bestSoloWave: 0,
    loadout: {...DEFAULT_LOADOUT},
  };
}

export function applyShieldAndHealthDamage(
  vital: Pick<PlayerVitalState, 'health' | 'shield' | 'maxHealth' | 'maxShield'>,
  incomingDamage: number,
  shieldBreakMult = 1.0,
): {
  health: number;
  shield: number;
  shieldBrokenNow: boolean;
  eliminated: boolean;
} {
  const safeDamage = Math.max(0, incomingDamage);
  let remaining = safeDamage;
  let nextShield = vital.shield;
  let shieldBrokenNow = false;

  if (nextShield > 0) {
    const shieldDamage = remaining * shieldBreakMult;
    if (shieldDamage >= nextShield) {
      const absorbedFraction = nextShield / Math.max(0.01, shieldBreakMult);
      remaining = Math.max(0, remaining - absorbedFraction);
      nextShield = 0;
      shieldBrokenNow = true;
    } else {
      nextShield = Math.round(nextShield - shieldDamage);
      remaining = 0;
    }
  }

  const nextHealth = Math.max(0, Math.round(vital.health - remaining));
  return {
    health: nextHealth,
    shield: nextShield,
    shieldBrokenNow,
    eliminated: nextHealth <= 0,
  };
}

export function updateVisorShieldRegen(
  vital: PlayerVitalState,
  dt: number,
): PlayerVitalState {
  const nextTimeSinceHit = vital.timeSinceLastHit + dt;
  // Authentic Light Wars AR cover-regen: Visor shield recharges rapidly when in cover or after 3.2s out of fire
  const regenDelay = vital.inCover ? 0.9 : 3.2;
  const regenRatePerSec = vital.inCover ? 28 : 12;

  let nextShield = vital.shield;
  let nextHealth = vital.health;
  let shieldBroken = vital.shieldBroken;

  if (nextTimeSinceHit >= regenDelay && vital.health > 0) {
    nextShield = Math.min(vital.maxShield, vital.shield + regenRatePerSec * dt);
    if (nextShield >= vital.maxShield * 0.35) {
      shieldBroken = false;
    }
    if (vital.inCover && nextTimeSinceHit >= 2.2) {
      nextHealth = Math.min(vital.maxHealth, vital.health + 5 * dt);
    }
  }

  return {
    ...vital,
    shield: nextShield,
    health: nextHealth,
    shieldBroken,
    timeSinceLastHit: nextTimeSinceHit,
  };
}

export function calculateScoreForHit(
  isKill: boolean,
  isCrit: boolean,
  combo: number,
  wave: number,
): number {
  const base = isKill ? 120 : 20;
  const critMult = isCrit ? 1.5 : 1.0;
  const comboMult = 1 + Math.min(2.0, Math.max(0, combo - 1) * 0.15);
  const waveMult = 1 + Math.max(0, wave - 1) * 0.1;
  return Math.round(base * critMult * comboMult * waveMult);
}

export function computeWaveComposition(wave: number): WaveComposition {
  const safeWave = Math.max(1, Math.floor(wave));
  const isBossWave = safeWave % 3 === 0;
  const speedMultiplier = Number((1 + Math.min(0.8, (safeWave - 1) * 0.08)).toFixed(2));
  const budget = 3 + safeWave * 2;
  const drones: DroneSpawnPlan[] = [];

  if (isBossWave) {
    drones.push({
      archetype: 'boss',
      hp: 260 + safeWave * 75,
      shield: 120 + safeWave * 30,
      speed: 1.5 * speedMultiplier,
      damage: 22,
      scoreValue: 650,
    });
  }

  const escortCount = isBossWave ? Math.max(2, Math.floor(budget / 2)) : budget;
  for (let i = 0; i < escortCount; i++) {
    let archetype: DroneSpawnPlan['archetype'] = 'scout';
    if (safeWave >= 2 && i % 3 === 1) {
      archetype = 'striker';
    } else if (safeWave >= 2 && i % 4 === 2) {
      archetype = 'shield_bearer';
    }

    if (archetype === 'scout') {
      drones.push({
        archetype: 'scout',
        hp: 46 + safeWave * 8,
        shield: 0,
        speed: 3.1 * speedMultiplier,
        damage: 9,
        scoreValue: 110,
      });
    } else if (archetype === 'striker') {
      drones.push({
        archetype: 'striker',
        hp: 68 + safeWave * 10,
        shield: 25 + safeWave * 5,
        speed: 2.0 * speedMultiplier,
        damage: 18,
        scoreValue: 165,
      });
    } else {
      drones.push({
        archetype: 'shield_bearer',
        hp: 95 + safeWave * 14,
        shield: 75 + safeWave * 12,
        speed: 1.65 * speedMultiplier,
        damage: 14,
        scoreValue: 210,
      });
    }
  }

  return {
    wave: safeWave,
    isBossWave,
    speedMultiplier,
    drones,
  };
}

export function computePassLevel(xp: number): number {
  let reached = 1;
  for (const tier of SHAKA_PASS_TIERS) {
    if (xp >= tier.xpRequired) {
      reached = tier.tier;
    }
  }
  return reached;
}

export function grantXpToProfile(
  profile: PlayerProfile,
  xpEarned: number,
  tagsEarned = 0,
): PlayerProfile {
  const nextXp = Math.max(0, profile.xp + Math.max(0, Math.round(xpEarned)));
  const prevLevel = profile.level;
  const nextLevel = computePassLevel(nextXp);
  const newDrops = Math.max(0, nextLevel - prevLevel);

  return {
    ...profile,
    xp: nextXp,
    level: nextLevel,
    supplyDrops: profile.supplyDrops + newDrops,
    totalTags: profile.totalTags + Math.max(0, tagsEarned),
    totalMatches: profile.totalMatches + 1,
  };
}

export function getUnlockedRewardIdsForTier(tier: number): string[] {
  const mapping: Record<number, string[]> = {
    1: ['viper', 'onyx', 'optic_iron', 'emitter_std', 'grip_polymer', 'laser_guide', 'cell_std', 'finish_obsidian', 'beam_cyan', 'beam_emerald'],
    2: ['condor', 'optic_reflex', 'finish_arctic'],
    3: ['emitter_overclock', 'grip_quickdraw', 'beam_amber'],
    4: ['piranha', 'cell_highcap'],
    5: ['finish_hazard', 'beam_crimson', 'laser_amp'],
    6: ['mantis', 'grip_stabilizer'],
    7: ['optic_threat'],
    8: ['finish_crimson', 'emitter_disruptor'],
    9: ['gepard', 'beam_violet'],
    10: ['cell_plasma'],
    11: ['finish_gold'],
    12: ['drop_elite'],
  };
  return mapping[tier] ?? [];
}
