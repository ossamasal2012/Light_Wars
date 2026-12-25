import assert from 'node:assert/strict';
import test from 'node:test';
import {computeBlasterStats, DEFAULT_LOADOUT} from './blasters';
import {
  applyShieldAndHealthDamage,
  calculateScoreForHit,
  computePassLevel,
  computeWaveComposition,
  createInitialProfile,
  grantXpToProfile,
  updateVisorShieldRegen,
} from './rules';

test('computeBlasterStats applies modular gunsmith bonuses accurately', () => {
  const baseStats = computeBlasterStats(DEFAULT_LOADOUT);
  assert.equal(baseStats.chassisName, 'Viper MK-I');
  assert.equal(baseStats.magSize, 14);

  const modded = computeBlasterStats({
    ...DEFAULT_LOADOUT,
    chassisId: 'condor',
    emitterId: 'emitter_disruptor',
    cellId: 'cell_highcap',
    opticId: 'optic_threat',
  });
  assert.equal(modded.chassisName, 'Condor Carbine');
  assert.equal(modded.magSize, 30); // 24 + 6
  assert.ok(modded.damage > 28);
  assert.ok(modded.shieldBreakMult > 1.3);
  assert.equal(modded.rangeMeters, 59); // 42 + 12 + 5
});

test('applyShieldAndHealthDamage depletes Visor Shield before Health and triggers shatter', () => {
  const hit1 = applyShieldAndHealthDamage(
    {health: 100, shield: 50, maxHealth: 100, maxShield: 50},
    30,
    1.0,
  );
  assert.equal(hit1.shield, 20);
  assert.equal(hit1.health, 100);
  assert.equal(hit1.shieldBrokenNow, false);

  const hit2 = applyShieldAndHealthDamage(
    {health: 100, shield: 20, maxHealth: 100, maxShield: 50},
    45,
    1.0,
  );
  assert.equal(hit2.shield, 0);
  assert.equal(hit2.health, 75);
  assert.equal(hit2.shieldBrokenNow, true);
  assert.equal(hit2.eliminated, false);

  const lethal = applyShieldAndHealthDamage(
    {health: 20, shield: 0, maxHealth: 100, maxShield: 50},
    40,
    1.0,
  );
  assert.equal(lethal.health, 0);
  assert.equal(lethal.eliminated, true);
});

test('updateVisorShieldRegen recharges faster when player takes cover', () => {
  const exposed = updateVisorShieldRegen(
    {
      health: 80,
      maxHealth: 100,
      shield: 10,
      maxShield: 50,
      shieldBroken: true,
      timeSinceLastHit: 1.5,
      inCover: false,
    },
    1.0,
  );
  assert.equal(exposed.shield, 10); // 1.5+1.0 = 2.5 < 3.2s delay

  const covered = updateVisorShieldRegen(
    {
      health: 80,
      maxHealth: 100,
      shield: 10,
      maxShield: 50,
      shieldBroken: true,
      timeSinceLastHit: 1.0,
      inCover: true,
    },
    1.0,
  );
  assert.ok(covered.shield > 30);
  assert.equal(covered.shieldBroken, false);
});

test('computeWaveComposition scales difficulty and spawns boss every 3rd wave', () => {
  const wave1 = computeWaveComposition(1);
  assert.equal(wave1.isBossWave, false);
  assert.equal(wave1.drones.length, 5);

  const wave3 = computeWaveComposition(3);
  assert.equal(wave3.isBossWave, true);
  assert.equal(wave3.drones[0].archetype, 'boss');
  assert.ok(wave3.speedMultiplier > wave1.speedMultiplier);
});

test('calculateScoreForHit and Shaka Pass progression award tiers and supply drops', () => {
  const pts = calculateScoreForHit(true, true, 3, 2);
  assert.ok(pts > 150);

  const profile = createInitialProfile('Tester');
  assert.equal(computePassLevel(0), 1);
  assert.equal(computePassLevel(650), 4);

  const updated = grantXpToProfile(profile, 450, 8); // 180 + 450 = 630 -> Tier 4
  assert.equal(updated.level, 4);
  assert.equal(updated.supplyDrops, profile.supplyDrops + 2);
  assert.equal(updated.totalTags, 8);
});
