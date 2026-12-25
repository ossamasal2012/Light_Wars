import * as THREE from 'three';
import type {
  BlasterLoadout,
  ComputedBlasterStats,
  DroneArchetype,
} from '../game/types';

function createBrushedMetalTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 2) {
      const shade = 110 + Math.floor(Math.random() * 36);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(0, y, 128, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

let sharedBumpMap: THREE.CanvasTexture | null = null;
function getSharedBumpMap() {
  if (!sharedBumpMap) sharedBumpMap = createBrushedMetalTexture();
  return sharedBumpMap;
}

/**
 * Composite 7-to-11 part 3D Modular Blaster built from the player's Gunsmith loadout.
 */
export function createModularBlasterGroup(
  loadout: BlasterLoadout,
  stats: ComputedBlasterStats,
): {group: THREE.Group; muzzleAnchor: THREE.Object3D} {
  const group = new THREE.Group();
  const bump = getSharedBumpMap();

  const primaryMat = new THREE.MeshStandardMaterial({
    color: stats.finish.primaryHex,
    metalness: stats.finish.metalness,
    roughness: stats.finish.roughness,
    bumpMap: bump,
    bumpScale: 0.004,
  });

  const secondaryMat = new THREE.MeshStandardMaterial({
    color: stats.finish.secondaryHex,
    metalness: Math.min(0.95, stats.finish.metalness + 0.12),
    roughness: Math.max(0.15, stats.finish.roughness - 0.1),
  });

  const gripMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    metalness: 0.1,
    roughness: 0.82,
  });

  const beamMat = new THREE.MeshStandardMaterial({
    color: stats.beamColorHex,
    emissive: stats.beamColorHex,
    emissiveIntensity: 1.8,
    roughness: 0.15,
    metalness: 0.1,
  });

  const lensMat = new THREE.MeshPhysicalMaterial({
    color: '#38bdf8',
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.55,
  });

  const isHeavy = loadout.chassisId === 'gepard';
  const isShotgun = loadout.chassisId === 'piranha';
  const isSmg = loadout.chassisId === 'onyx';
  const isRifle = loadout.chassisId === 'condor' || loadout.chassisId === 'mantis';

  const bodyLen = isHeavy ? 0.72 : isRifle ? 0.58 : isShotgun ? 0.54 : isSmg ? 0.42 : 0.34;
  const bodyHeight = isHeavy ? 0.14 : isShotgun ? 0.13 : 0.105;

  // 1. Primary Chassis Receiver (beveled extruded profile)
  const receiverGeo = new THREE.BoxGeometry(0.082, bodyHeight, bodyLen);
  const receiver = new THREE.Mesh(receiverGeo, primaryMat);
  receiver.position.set(0, 0, -bodyLen * 0.25);
  group.add(receiver);

  // 2. Top Shroud / Rail Plate
  const shroudGeo = new THREE.BoxGeometry(0.064, 0.032, bodyLen * 0.88);
  const shroud = new THREE.Mesh(shroudGeo, secondaryMat);
  shroud.position.set(0, bodyHeight * 0.5 + 0.015, -bodyLen * 0.26);
  group.add(shroud);

  // 3. Barrel & Modular Emitter
  const barrelLen = isHeavy ? 0.32 : isRifle ? 0.26 : 0.14;
  const barrelRadius = isHeavy ? 0.032 : isShotgun ? 0.028 : 0.019;
  const barrelGeo = new THREE.CylinderGeometry(barrelRadius, barrelRadius * 1.1, barrelLen, 12);
  barrelGeo.rotateX(Math.PI / 2);
  const barrel = new THREE.Mesh(barrelGeo, secondaryMat);
  barrel.position.set(0, 0.01, -bodyLen * 0.65 - barrelLen * 0.4);
  group.add(barrel);

  // Emitter muzzle ring
  const emitterRadius =
    loadout.emitterId === 'emitter_disruptor'
      ? barrelRadius * 1.55
      : loadout.emitterId === 'emitter_overclock'
        ? barrelRadius * 1.4
        : barrelRadius * 1.25;
  const muzzleRingGeo = new THREE.TorusGeometry(emitterRadius, 0.008, 8, 16);
  const muzzleRing = new THREE.Mesh(muzzleRingGeo, beamMat);
  muzzleRing.position.set(0, 0.01, -bodyLen * 0.65 - barrelLen * 0.88);
  group.add(muzzleRing);

  // Twin side fins for Piranha / Gepard
  if (isShotgun || isHeavy) {
    const finGeo = new THREE.BoxGeometry(0.11, 0.022, barrelLen * 0.7);
    const fins = new THREE.Mesh(finGeo, primaryMat);
    fins.position.set(0, 0.01, -bodyLen * 0.65 - barrelLen * 0.35);
    group.add(fins);
  }

  // 4. Modular Optic
  const opticGroup = new THREE.Group();
  opticGroup.position.set(0, bodyHeight * 0.5 + 0.048, -bodyLen * 0.18);
  const opticFrame = new THREE.Mesh(
    new THREE.BoxGeometry(
      loadout.opticId === 'optic_threat' ? 0.056 : 0.042,
      0.036,
      loadout.opticId === 'optic_threat' ? 0.12 : 0.065,
    ),
    secondaryMat,
  );
  opticGroup.add(opticFrame);
  const opticGlass = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.024, 0.006), lensMat);
  opticGlass.position.set(0, 0, -0.02);
  opticGroup.add(opticGlass);
  const reticleDot = new THREE.Mesh(new THREE.SphereGeometry(0.004, 8, 8), beamMat);
  opticGroup.add(reticleDot);
  group.add(opticGroup);

  // 5. Angled Ergonomic Grip
  const gripGeo = new THREE.BoxGeometry(0.048, 0.13, 0.062);
  const grip = new THREE.Mesh(gripGeo, gripMat);
  grip.position.set(0, -bodyHeight * 0.85, 0.03);
  grip.rotation.x = 0.24;
  group.add(grip);

  // 6. Glowing Power Cell (scales with cell_highcap / cell_plasma)
  const cellScale = loadout.cellId === 'cell_highcap' ? 1.45 : 1.0;
  const cellGeo = new THREE.CylinderGeometry(0.022 * cellScale, 0.022 * cellScale, 0.095, 12);
  const cell = new THREE.Mesh(cellGeo, beamMat);
  cell.position.set(0, -bodyHeight * 0.42, -bodyLen * 0.34);
  group.add(cell);

  // 7. Side Energy Rail Strips
  for (const side of [-1, 1]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.014, bodyLen * 0.68), beamMat);
    strip.position.set(side * 0.043, 0.012, -bodyLen * 0.28);
    group.add(strip);
  }

  // 8. Underbarrel Guide Laser
  if (loadout.laserId === 'laser_amp' || loadout.gripId === 'grip_stabilizer') {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.028, 0.11), secondaryMat);
    pod.position.set(0, -bodyHeight * 0.45, -bodyLen * 0.58);
    group.add(pod);
  }

  const muzzleAnchor = new THREE.Object3D();
  muzzleAnchor.position.set(0, 0.01, -bodyLen * 0.65 - barrelLen * 0.92);
  group.add(muzzleAnchor);

  return {group, muzzleAnchor};
}

/**
 * Composite 3D Drone Meshes for Solo AR Mode (4 distinct silhouettes & behaviors).
 */
export function createDroneMesh(archetype: DroneArchetype): {
  group: THREE.Group;
  coreMaterial: THREE.MeshStandardMaterial;
  shieldMesh: THREE.Mesh | null;
} {
  const group = new THREE.Group();

  const hullColor =
    archetype === 'boss'
      ? '#1e1b2e'
      : archetype === 'shield_bearer'
        ? '#1e293b'
        : archetype === 'striker'
          ? '#271724'
          : '#111c2d';

  const glowColor =
    archetype === 'boss'
      ? '#f59e0b'
      : archetype === 'shield_bearer'
        ? '#38bdf8'
        : archetype === 'striker'
          ? '#f43f5e'
          : '#22d3ee';

  const hullMat = new THREE.MeshStandardMaterial({
    color: hullColor,
    metalness: 0.68,
    roughness: 0.32,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: '#64748b',
    metalness: 0.85,
    roughness: 0.22,
  });

  const coreMaterial = new THREE.MeshStandardMaterial({
    color: glowColor,
    emissive: glowColor,
    emissiveIntensity: 1.6,
    roughness: 0.15,
    metalness: 0.1,
  });

  let shieldMesh: THREE.Mesh | null = null;

  if (archetype === 'boss') {
    // Overlord Boss: Gyroscopic core + 3 armored wings + 2 side turrets
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 1), coreMaterial);
    group.add(core);

    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.08, 10, 28), hullMat);
    group.add(ring1);

    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.06, 10, 28), trimMat);
    ring2.rotation.x = Math.PI / 3;
    group.add(ring2);

    for (let i = 0; i < 3; i++) {
      const angle = (i * Math.PI * 2) / 3;
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.85, 0.22), hullMat);
      wing.position.set(Math.cos(angle) * 1.1, Math.sin(angle) * 0.6, 0);
      wing.rotation.z = angle;
      group.add(wing);

      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.42, 10), trimMat);
      pod.rotation.x = Math.PI / 2;
      pod.position.set(Math.cos(angle) * 1.15, Math.sin(angle) * 0.65, 0.18);
      group.add(pod);
    }

    const shieldGeo = new THREE.SphereGeometry(1.42, 18, 14);
    const shieldMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0284c7',
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.22,
      wireframe: true,
    });
    shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
    group.add(shieldMesh);
  } else if (archetype === 'shield_bearer') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.56, 0.48), hullMat);
    group.add(body);
    const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.52, 12), coreMaterial);
    eye.rotation.x = Math.PI / 2;
    group.add(eye);

    for (const sx of [-0.46, 0.46]) {
      const thruster = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.34, 10), trimMat);
      thruster.position.set(sx, 0.18, 0);
      group.add(thruster);
    }

    // Front energy riot barrier
    const shieldGeo = new THREE.CylinderGeometry(0.76, 0.76, 0.92, 16, 1, true, -Math.PI * 0.42, Math.PI * 0.84);
    const shieldMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0ea5e9',
      emissiveIntensity: 0.85,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
    });
    shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
    shieldMesh.position.z = 0.28;
    group.add(shieldMesh);
  } else if (archetype === 'striker') {
    const pod = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.88, 6), hullMat);
    pod.rotation.x = Math.PI / 2;
    group.add(pod);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 12), coreMaterial);
    lens.position.z = 0.34;
    group.add(lens);
    for (const angle of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 0.25), trimMat);
      fin.position.set(Math.cos(angle) * 0.42, Math.sin(angle) * 0.42, -0.05);
      fin.rotation.z = angle;
      group.add(fin);
    }
  } else {
    // Scout Interceptor
    const fuselage = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.24, 0.56), hullMat);
    group.add(fuselage);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.11, 0.12), coreMaterial);
    visor.position.set(0, 0.02, 0.28);
    group.add(visor);
    for (const sx of [-0.4, 0.4]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.26), trimMat);
      wing.position.set(sx, 0.08, 0);
      wing.rotation.z = sx > 0 ? -0.22 : 0.22;
      group.add(wing);

      const rotor = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 6, 14), coreMaterial);
      rotor.rotation.x = Math.PI / 2;
      rotor.position.set(sx * 1.15, 0.14, 0);
      group.add(rotor);
    }
  }

  return {group, coreMaterial, shieldMesh};
}

/**
 * Holo Arena backdrop for Training / No-Camera fallback (clean spatial orientation).
 */
export function createHoloArenaBackdrop(): THREE.Group {
  const arena = new THREE.Group();

  const floorGrid = new THREE.GridHelper(48, 32, 0x06b6d4, 0x0f253a);
  floorGrid.position.y = -1.65;
  arena.add(floorGrid);

  const ceilingGrid = new THREE.GridHelper(48, 24, 0x0891b2, 0x0a1929);
  ceilingGrid.position.y = 7.5;
  arena.add(ceilingGrid);

  const pillarMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    metalness: 0.45,
    roughness: 0.6,
  });
  const stripMat = new THREE.MeshStandardMaterial({
    color: '#06b6d4',
    emissive: '#06b6d4',
    emissiveIntensity: 0.9,
  });

  // Tactical cover pillars spaced around the 360 room
  const pillarCount = 8;
  for (let i = 0; i < pillarCount; i++) {
    const angle = (i / pillarCount) * Math.PI * 2;
    const radius = 14;
    const px = Math.cos(angle) * radius;
    const pz = Math.sin(angle) * radius;
    const pillar = new THREE.Group();
    pillar.position.set(px, -1.65, pz);
    pillar.lookAt(0, -1.65, 0);

    const col = new THREE.Mesh(new THREE.BoxGeometry(1.1, 4.6, 0.6), pillarMat);
    col.position.y = 2.3;
    pillar.add(col);

    const lightBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.8, 0.64), stripMat);
    lightBar.position.y = 2.3;
    pillar.add(lightBar);

    arena.add(pillar);
  }

  return arena;
}
