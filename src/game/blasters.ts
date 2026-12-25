import type {
  BeamColorOption,
  BlasterChassis,
  BlasterFinish,
  BlasterLoadout,
  BlasterPart,
  ComputedBlasterStats,
} from './types';

export const BLASTER_CHASSIS: BlasterChassis[] = [
  {
    id: 'viper',
    name: 'Viper MK-I',
    blasterClass: 'pistol',
    role: 'Balanced Sidearm · Quick Draw',
    baseDamage: 26,
    baseFireRateRpm: 280,
    baseMagSize: 14,
    baseReloadTimeSec: 1.15,
    baseRangeMeters: 28,
    baseSpreadDeg: 1.4,
    baseShieldBreakMult: 1.0,
    pelletsPerShot: 1,
    unlockTier: 1,
  },
  {
    id: 'onyx',
    name: 'Onyx Pulse',
    blasterClass: 'smg',
    role: 'High-RPM SMG · Close-Quarters Shredder',
    baseDamage: 16,
    baseFireRateRpm: 620,
    baseMagSize: 32,
    baseReloadTimeSec: 1.45,
    baseRangeMeters: 22,
    baseSpreadDeg: 3.1,
    baseShieldBreakMult: 1.15,
    pelletsPerShot: 1,
    unlockTier: 1,
  },
  {
    id: 'condor',
    name: 'Condor Carbine',
    blasterClass: 'rifle',
    role: 'Tactical Rifle · Mid-Range Precision',
    baseDamage: 28,
    baseFireRateRpm: 390,
    baseMagSize: 24,
    baseReloadTimeSec: 1.55,
    baseRangeMeters: 42,
    baseSpreadDeg: 1.2,
    baseShieldBreakMult: 1.05,
    pelletsPerShot: 1,
    unlockTier: 2,
  },
  {
    id: 'piranha',
    name: 'Piranha Scatter',
    blasterClass: 'shotgun',
    role: 'Arc Shotgun · 5-Beam Room Sweeper',
    baseDamage: 13,
    baseFireRateRpm: 115,
    baseMagSize: 8,
    baseReloadTimeSec: 1.75,
    baseRangeMeters: 16,
    baseSpreadDeg: 6.2,
    baseShieldBreakMult: 1.35,
    pelletsPerShot: 5,
    unlockTier: 4,
  },
  {
    id: 'mantis',
    name: 'Mantis Striker',
    blasterClass: 'rifle',
    role: 'Burst Marksman · Shield Piercer',
    baseDamage: 38,
    baseFireRateRpm: 230,
    baseMagSize: 18,
    baseReloadTimeSec: 1.5,
    baseRangeMeters: 52,
    baseSpreadDeg: 0.7,
    baseShieldBreakMult: 1.25,
    pelletsPerShot: 1,
    unlockTier: 6,
  },
  {
    id: 'gepard',
    name: 'Gepard Rail',
    blasterClass: 'heavy',
    role: 'Heavy Ion Cannon · High-Impact Core',
    baseDamage: 68,
    baseFireRateRpm: 95,
    baseMagSize: 6,
    baseReloadTimeSec: 2.0,
    baseRangeMeters: 64,
    baseSpreadDeg: 0.4,
    baseShieldBreakMult: 1.65,
    pelletsPerShot: 1,
    unlockTier: 9,
  },
];

export const BLASTER_PARTS: BlasterPart[] = [
  // Optics
  {
    id: 'optic_iron',
    name: 'Tactical Holo Ring',
    slot: 'optic',
    description: 'Clean AR open-frame sight',
    damageMod: 0,
    fireRateMod: 0,
    magBonus: 0,
    reloadMod: 0,
    rangeBonus: 0,
    spreadMod: 0,
    shieldBreakMod: 0,
    unlockTier: 1,
  },
  {
    id: 'optic_reflex',
    name: 'Prism Reflex V2',
    slot: 'optic',
    description: '-20% spread, +6m target lock',
    damageMod: 0.04,
    fireRateMod: 0,
    magBonus: 0,
    reloadMod: 0,
    rangeBonus: 6,
    spreadMod: -0.2,
    shieldBreakMod: 0,
    unlockTier: 2,
  },
  {
    id: 'optic_threat',
    name: 'Thermal Threat Optic',
    slot: 'optic',
    description: '+10% precision & +12m range',
    damageMod: 0.1,
    fireRateMod: 0,
    magBonus: 0,
    reloadMod: 0,
    rangeBonus: 12,
    spreadMod: -0.3,
    shieldBreakMod: 0.05,
    unlockTier: 7,
  },

  // Emitters
  {
    id: 'emitter_std',
    name: 'Standard Ion Nozzle',
    slot: 'emitter',
    description: 'Balanced beam focus',
    damageMod: 0,
    fireRateMod: 0,
    magBonus: 0,
    reloadMod: 0,
    rangeBonus: 0,
    spreadMod: 0,
    shieldBreakMod: 0,
    unlockTier: 1,
  },
  {
    id: 'emitter_overclock',
    name: 'Overclock Splitter',
    slot: 'emitter',
    description: '+18% RPM, wider dispersion',
    damageMod: -0.04,
    fireRateMod: 0.18,
    magBonus: 2,
    reloadMod: 0,
    rangeBonus: -2,
    spreadMod: 0.15,
    shieldBreakMod: 0.1,
    unlockTier: 3,
  },
  {
    id: 'emitter_disruptor',
    name: 'Arc Disruptor Muzzle',
    slot: 'emitter',
    description: '+35% Visor Shield break',
    damageMod: 0.12,
    fireRateMod: -0.05,
    magBonus: 0,
    reloadMod: 0,
    rangeBonus: 5,
    spreadMod: -0.1,
    shieldBreakMod: 0.35,
    unlockTier: 8,
  },

  // Grips
  {
    id: 'grip_polymer',
    name: 'Polymer Field Grip',
    slot: 'grip',
    description: 'Standard ergonomic frame',
    damageMod: 0,
    fireRateMod: 0,
    magBonus: 0,
    reloadMod: 0,
    rangeBonus: 0,
    spreadMod: 0,
    shieldBreakMod: 0,
    unlockTier: 1,
  },
  {
    id: 'grip_quickdraw',
    name: 'Quick-Swap Mag Grip',
    slot: 'grip',
    description: '20% faster reload speed',
    damageMod: 0,
    fireRateMod: 0.05,
    magBonus: 0,
    reloadMod: -0.2,
    rangeBonus: 0,
    spreadMod: -0.08,
    shieldBreakMod: 0,
    unlockTier: 3,
  },
  {
    id: 'grip_stabilizer',
    name: 'Gyro Stabilizer Grip',
    slot: 'grip',
    description: '-28% bloom under rapid fire',
    damageMod: 0.05,
    fireRateMod: 0.08,
    magBonus: 0,
    reloadMod: -0.1,
    rangeBonus: 4,
    spreadMod: -0.28,
    shieldBreakMod: 0,
    unlockTier: 6,
  },

  // Lasers
  {
    id: 'laser_guide',
    name: 'Pulse Guide Diode',
    slot: 'laser',
    description: 'Standard visible beam core',
    damageMod: 0,
    fireRateMod: 0,
    magBonus: 0,
    reloadMod: 0,
    rangeBonus: 0,
    spreadMod: 0,
    shieldBreakMod: 0,
    unlockTier: 1,
  },
  {
    id: 'laser_amp',
    name: 'Focused Coherent Beam',
    slot: 'laser',
    description: '+14% beam damage & +8m reach',
    damageMod: 0.14,
    fireRateMod: 0,
    magBonus: 0,
    reloadMod: 0,
    rangeBonus: 8,
    spreadMod: -0.15,
    shieldBreakMod: 0.08,
    unlockTier: 5,
  },

  // Power Cells
  {
    id: 'cell_std',
    name: 'MK-1 Fusion Cell',
    slot: 'cell',
    description: 'Reliable base battery pack',
    damageMod: 0,
    fireRateMod: 0,
    magBonus: 0,
    reloadMod: 0,
    rangeBonus: 0,
    spreadMod: 0,
    shieldBreakMod: 0,
    unlockTier: 1,
  },
  {
    id: 'cell_highcap',
    name: 'Extended Drum Cell',
    slot: 'cell',
    description: '+6 capacity, +0.1s reload',
    damageMod: 0,
    fireRateMod: 0.04,
    magBonus: 6,
    reloadMod: 0.08,
    rangeBonus: 0,
    spreadMod: 0,
    shieldBreakMod: 0,
    unlockTier: 4,
  },
  {
    id: 'cell_plasma',
    name: 'Hyper-Ion Core',
    slot: 'cell',
    description: '+12% damage & +4 capacity',
    damageMod: 0.12,
    fireRateMod: 0.1,
    magBonus: 4,
    reloadMod: -0.1,
    rangeBonus: 4,
    spreadMod: 0,
    shieldBreakMod: 0.15,
    unlockTier: 10,
  },
];

export const BLASTER_FINISHES: BlasterFinish[] = [
  {
    id: 'finish_obsidian',
    name: 'Obsidian Tactical',
    primaryHex: '#182234',
    secondaryHex: '#334155',
    accentHex: '#06B6D4',
    metalness: 0.65,
    roughness: 0.35,
    unlockTier: 1,
  },
  {
    id: 'finish_arctic',
    name: 'Arctic Vanguard',
    primaryHex: '#E2E8F0',
    secondaryHex: '#475569',
    accentHex: '#0EA5E9',
    metalness: 0.35,
    roughness: 0.25,
    unlockTier: 2,
  },
  {
    id: 'finish_hazard',
    name: 'Hazard Amber',
    primaryHex: '#1E293B',
    secondaryHex: '#D97706',
    accentHex: '#FBBF24',
    metalness: 0.55,
    roughness: 0.3,
    unlockTier: 5,
  },
  {
    id: 'finish_crimson',
    name: 'Apex Crimson',
    primaryHex: '#1F1218',
    secondaryHex: '#991B1B',
    accentHex: '#F43F5E',
    metalness: 0.72,
    roughness: 0.24,
    unlockTier: 8,
  },
  {
    id: 'finish_gold',
    name: 'Shaka Gold',
    primaryHex: '#1C1917',
    secondaryHex: '#CA8A04',
    accentHex: '#FDE047',
    metalness: 0.88,
    roughness: 0.18,
    unlockTier: 11,
  },
];

export const BEAM_COLORS: BeamColorOption[] = [
  {id: 'beam_cyan', name: 'Arc Cyan', hex: '#22D3EE', unlockTier: 1},
  {id: 'beam_emerald', name: 'Bio Emerald', hex: '#34D399', unlockTier: 1},
  {id: 'beam_amber', name: 'Solar Amber', hex: '#FBBF24', unlockTier: 3},
  {id: 'beam_crimson', name: 'Plasma Red', hex: '#F43F5E', unlockTier: 5},
  {id: 'beam_violet', name: 'Hyper Violet', hex: '#A78BFA', unlockTier: 9},
];

export const DEFAULT_LOADOUT: BlasterLoadout = {
  chassisId: 'viper',
  opticId: 'optic_iron',
  emitterId: 'emitter_std',
  gripId: 'grip_polymer',
  laserId: 'laser_guide',
  cellId: 'cell_std',
  finishId: 'finish_obsidian',
  beamColorId: 'beam_cyan',
};

export function computeBlasterStats(loadout: BlasterLoadout): ComputedBlasterStats {
  const chassis =
    BLASTER_CHASSIS.find((c) => c.id === loadout.chassisId) ?? BLASTER_CHASSIS[0];
  const parts = [
    BLASTER_PARTS.find((p) => p.id === loadout.opticId),
    BLASTER_PARTS.find((p) => p.id === loadout.emitterId),
    BLASTER_PARTS.find((p) => p.id === loadout.gripId),
    BLASTER_PARTS.find((p) => p.id === loadout.laserId),
    BLASTER_PARTS.find((p) => p.id === loadout.cellId),
  ].filter((p): p is BlasterPart => Boolean(p));

  const finish =
    BLASTER_FINISHES.find((f) => f.id === loadout.finishId) ?? BLASTER_FINISHES[0];
  const beam =
    BEAM_COLORS.find((b) => b.id === loadout.beamColorId) ?? BEAM_COLORS[0];

  let damageMult = 1;
  let fireRateMult = 1;
  let magBonus = 0;
  let reloadMult = 1;
  let rangeBonus = 0;
  let spreadMult = 1;
  let shieldBreakBonus = 0;

  for (const part of parts) {
    damageMult += part.damageMod;
    fireRateMult += part.fireRateMod;
    magBonus += part.magBonus;
    reloadMult += part.reloadMod;
    rangeBonus += part.rangeBonus;
    spreadMult += part.spreadMod;
    shieldBreakBonus += part.shieldBreakMod;
  }

  const damage = Math.max(4, Math.round(chassis.baseDamage * Math.max(0.5, damageMult)));
  const fireRateRpm = Math.max(
    45,
    Math.round(chassis.baseFireRateRpm * Math.max(0.5, fireRateMult)),
  );
  const magSize = Math.max(2, chassis.baseMagSize + magBonus);
  const reloadTimeSec = Number(
    Math.max(0.55, chassis.baseReloadTimeSec * Math.max(0.45, reloadMult)).toFixed(2),
  );
  const rangeMeters = Math.max(8, chassis.baseRangeMeters + rangeBonus);
  const spreadDeg = Number(
    Math.max(0.2, chassis.baseSpreadDeg * Math.max(0.35, spreadMult)).toFixed(2),
  );
  const shieldBreakMult = Number(
    Math.max(0.8, chassis.baseShieldBreakMult + shieldBreakBonus).toFixed(2),
  );

  return {
    chassisName: chassis.name,
    blasterClass: chassis.blasterClass,
    damage,
    fireRateRpm,
    fireCooldownSec: 60 / fireRateRpm,
    magSize,
    reloadTimeSec,
    rangeMeters,
    spreadDeg,
    shieldBreakMult,
    pelletsPerShot: chassis.pelletsPerShot,
    beamColorHex: beam.hex,
    finish,
  };
}
