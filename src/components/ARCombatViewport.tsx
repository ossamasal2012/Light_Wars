import React, {useEffect, useRef} from 'react';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {CameraPersonDetector} from '../ar/personDetector';
import {
  createDroneMesh,
  createHoloArenaBackdrop,
  createModularBlasterGroup,
} from '../ar/threeModels';
import {soundEngine} from '../audio/soundEngine';
import {computeBlasterStats} from '../game/blasters';
import {
  applyShieldAndHealthDamage,
  calculateScoreForHit,
  computeWaveComposition,
  updateVisorShieldRegen,
} from '../game/rules';
import type {
  BlasterLoadout,
  DetectedTargetBox,
  DroneArchetype,
  GameMode,
  MatchResultSnapshot,
  MultiplayerPlayer,
  PlayerVitalState,
  RoomState,
} from '../game/types';
import {multiplayerClient, type ServerEvent} from '../services/multiplayerClient';

export interface CombatHudSnapshot {
  health: number;
  maxHealth: number;
  shield: number;
  maxShield: number;
  shieldBroken: boolean;
  inCover: boolean;
  ammo: number;
  magSize: number;
  reloading: boolean;
  reloadProgress: number;
  score: number;
  wave: number;
  dronesRemaining: number;
  isBossWave: boolean;
  bossHpPct: number | null;
  tags: number;
  combo: number;
  shotsFired: number;
  shotsHit: number;
  cameraActive: boolean;
  gyroActive: boolean;
  hitMarker: 'none' | 'hit' | 'crit' | 'kill';
  damageFlashNonce: number;
  radarBlips: Array<{x: number; z: number; type: 'drone' | 'boss' | 'enemy' | 'ally'}>;
  detectedTargets: DetectedTargetBox[];
  killFeed: string[];
  respawnSec: number;
}

export interface CombatControlsHandle {
  fireStart: () => void;
  fireEnd: () => void;
  reload: () => void;
  setCover: (inCover: boolean) => void;
  toggleCamera: () => Promise<void>;
  toggleGyro: () => Promise<void>;
}

interface ARCombatViewportProps {
  active: boolean;
  paused: boolean;
  mode: GameMode;
  loadout: BlasterLoadout;
  bestScore: number;
  roomState: RoomState | null;
  localPlayerId: string | null;
  controlsRef: React.MutableRefObject<CombatControlsHandle | null>;
  onHudUpdate: (hud: CombatHudSnapshot) => void;
  onMatchEnd: (result: MatchResultSnapshot) => void;
  onPauseRequest: () => void;
  onToggleMuteRequest: () => void;
}

interface ActiveDrone {
  id: string;
  archetype: DroneArchetype;
  mesh: THREE.Group;
  coreMat: THREE.MeshStandardMaterial;
  shieldMesh: THREE.Mesh | null;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  speed: number;
  damage: number;
  scoreValue: number;
  orbitAngle: number;
  orbitRadius: number;
  heightOffset: number;
  attackCooldown: number;
  telegraphTimer: number;
  hitFlashTimer: number;
  dyingTimer: number;
}

interface ActiveBeam {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

interface EnemyBolt {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  damage: number;
  active: boolean;
}

interface ParticleSlot {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  active: boolean;
}

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _dummyMat = new THREE.Object3D();
const _ndcCenter = new THREE.Vector2(0, 0);
const _raycaster = new THREE.Raycaster();

export const ARCombatViewport: React.FC<ARCombatViewportProps> = ({
  active,
  paused,
  mode,
  loadout,
  bestScore,
  roomState,
  localPlayerId,
  controlsRef,
  onHudUpdate,
  onMatchEnd,
  onPauseRequest,
  onToggleMuteRequest,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const activeRef = useRef(active);
  const pausedRef = useRef(paused);
  const modeRef = useRef(mode);
  const loadoutRef = useRef(loadout);
  const bestScoreRef = useRef(bestScore);
  const roomStateRef = useRef(roomState);
  const localPlayerIdRef = useRef(localPlayerId);
  const onHudUpdateRef = useRef(onHudUpdate);
  const onMatchEndRef = useRef(onMatchEnd);
  const onPauseRef = useRef(onPauseRequest);
  const onMuteRef = useRef(onToggleMuteRequest);

  activeRef.current = active;
  pausedRef.current = paused;
  modeRef.current = mode;
  loadoutRef.current = loadout;
  bestScoreRef.current = bestScore;
  roomStateRef.current = roomState;
  localPlayerIdRef.current = localPlayerId;
  onHudUpdateRef.current = onHudUpdate;
  onMatchEndRef.current = onMatchEnd;
  onPauseRef.current = onPauseRequest;
  onMuteRef.current = onToggleMuteRequest;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = Math.max(320, container.clientWidth || window.innerWidth);
    const height = Math.max(240, container.clientHeight || window.innerHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(64, width / height, 0.05, 120);
    camera.rotation.order = 'YXZ';
    camera.position.set(0, 1.55, 0);
    scene.add(camera);

    const keyLight = new THREE.DirectionalLight('#fff4e0', 1.85);
    keyLight.position.set(5, 10, 6);
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight('#38bdf8', '#090d16', 0.9);
    scene.add(hemiLight);

    const holoArena = createHoloArenaBackdrop();
    scene.add(holoArena);

    // 1st-person Blaster rig attached to Camera
    const blasterRig = new THREE.Group();
    camera.add(blasterRig);
    let blasterStats = computeBlasterStats(loadoutRef.current);
    let blasterObj = createModularBlasterGroup(loadoutRef.current, blasterStats);
    blasterRig.add(blasterObj.group);
    blasterRig.position.set(0.24, -0.22, -0.34);

    // Pooled Beams
    const beamPool: ActiveBeam[] = [];
    const beamGeo = new THREE.CylinderGeometry(0.016, 0.016, 1, 8);
    beamGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < 18; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#22d3ee',
        transparent: true,
        opacity: 0,
      });
      const mesh = new THREE.Mesh(beamGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      beamPool.push({mesh, mat, life: 0, maxLife: 0.14});
    }

    // Pooled Enemy Plasma Bolts
    const enemyBolts: EnemyBolt[] = [];
    const boltGeo = new THREE.SphereGeometry(0.14, 10, 10);
    const boltMat = new THREE.MeshBasicMaterial({color: '#fb7185'});
    for (let i = 0; i < 12; i++) {
      const mesh = new THREE.Mesh(boltGeo, boltMat);
      mesh.visible = false;
      scene.add(mesh);
      enemyBolts.push({
        mesh,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        damage: 12,
        active: false,
      });
    }

    // Zero-GC Pooled Particle Ring Buffer (InstancedMesh)
    const MAX_PARTICLES = 96;
    const particleGeo = new THREE.OctahedronGeometry(0.06, 0);
    const particleMat = new THREE.MeshBasicMaterial({color: '#38bdf8'});
    const particleInstanced = new THREE.InstancedMesh(particleGeo, particleMat, MAX_PARTICLES);
    particleInstanced.frustumCulled = false;
    scene.add(particleInstanced);
    const particles: ParticleSlot[] = Array.from({length: MAX_PARTICLES}, () => ({
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      life: 0,
      maxLife: 0.4,
      active: false,
    }));
    let particleCursor = 0;

    function spawnBurst(origin: THREE.Vector3, count: number, colorHex: string) {
      particleMat.color.set(colorHex);
      for (let i = 0; i < count; i++) {
        const slot = particles[particleCursor];
        particleCursor = (particleCursor + 1) % MAX_PARTICLES;
        slot.pos.copy(origin);
        slot.vel.set(
          (Math.random() - 0.5) * 6,
          (Math.random() - 0.2) * 5,
          (Math.random() - 0.5) * 6,
        );
        slot.maxLife = 0.28 + Math.random() * 0.24;
        slot.life = slot.maxLife;
        slot.active = true;
      }
    }

    // Simulation state
    let vital: PlayerVitalState = {
      health: 100,
      maxHealth: 100,
      shield: 50,
      maxShield: 50,
      shieldBroken: false,
      timeSinceLastHit: 10,
      inCover: false,
    };
    let ammo = blasterStats.magSize;
    let reloading = false;
    let reloadElapsed = 0;
    let fireCooldown = 0;
    let recoilOffset = 0;
    let trauma = 0;
    let hitstopTimer = 0;
    let score = 0;
    let wave = 1;
    let tags = 0;
    let combo = 0;
    let comboTimer = 0;
    let shotsFired = 0;
    let shotsHit = 0;
    let matchElapsed = 0;
    let matchEnded = false;
    let waveClearPause = 0;
    let hitMarker: CombatHudSnapshot['hitMarker'] = 'none';
    let hitMarkerTimer = 0;
    let damageFlashNonce = 0;
    const killFeed: string[] = [];

    let yaw = 0;
    let pitch = 0;
    let gyroEnabled = false;
    let gyroBaseAlpha: number | null = null;
    let cameraActive = false;
    let mediaStream: MediaStream | null = null;

    const personDetector = new CameraPersonDetector();
    let detectedTargets: DetectedTargetBox[] = [];
    let cvPending = false;
    let cvAccum = 0;

    let activeDrones: ActiveDrone[] = [];
    const remoteAvatars = new Map<string, THREE.Group>();

    function clearDrones() {
      for (const d of activeDrones) {
        scene.remove(d.mesh);
      }
      activeDrones = [];
    }

    function spawnWave(waveNum: number) {
      clearDrones();
      const plan = computeWaveComposition(waveNum);
      plan.drones.forEach((spec, idx) => {
        const built = createDroneMesh(spec.archetype);
        const angle = (idx / Math.max(1, plan.drones.length)) * Math.PI * 1.4 - Math.PI * 0.7;
        const radius = spec.archetype === 'boss' ? 11 : 7 + (idx % 3) * 2.2;
        const heightOffset = spec.archetype === 'boss' ? 2.4 : 1.5 + (idx % 3) * 0.55;
        built.group.position.set(
          Math.sin(angle) * radius,
          heightOffset,
          -Math.cos(angle) * radius,
        );
        built.group.lookAt(0, 1.55, 0);
        scene.add(built.group);

        activeDrones.push({
          id: `drone_${waveNum}_${idx}`,
          archetype: spec.archetype,
          mesh: built.group,
          coreMat: built.coreMaterial,
          shieldMesh: built.shieldMesh,
          hp: spec.hp,
          maxHp: spec.hp,
          shield: spec.shield,
          maxShield: spec.shield,
          speed: spec.speed,
          damage: spec.damage,
          scoreValue: spec.scoreValue,
          orbitAngle: angle,
          orbitRadius: radius,
          heightOffset,
          attackCooldown: 1.6 + idx * 0.65,
          telegraphTimer: 0,
          hitFlashTimer: 0,
          dyingTimer: 0,
        });
      });
    }

    function syncBlasterModel() {
      blasterStats = computeBlasterStats(loadoutRef.current);
      blasterRig.remove(blasterObj.group);
      blasterObj = createModularBlasterGroup(loadoutRef.current, blasterStats);
      blasterRig.add(blasterObj.group);
      ammo = blasterStats.magSize;
    }

    function resetRunState() {
      syncBlasterModel();
      vital = {
        health: 100,
        maxHealth: 100,
        shield: 50,
        maxShield: 50,
        shieldBroken: false,
        timeSinceLastHit: 10,
        inCover: false,
      };
      reloading = false;
      reloadElapsed = 0;
      fireCooldown = 0;
      score = 0;
      wave = 1;
      tags = 0;
      combo = 0;
      comboTimer = 0;
      shotsFired = 0;
      shotsHit = 0;
      matchElapsed = 0;
      matchEnded = false;
      waveClearPause = 0;
      hitMarker = 'none';
      yaw = 0;
      pitch = 0;
      killFeed.length = 0;

      for (const b of enemyBolts) {
        b.active = false;
        b.mesh.visible = false;
      }

      if (modeRef.current === 'solo_drones') {
        spawnWave(1);
      } else {
        clearDrones();
      }
      hudEmitAccum = 0.1;
    }

    // Start camera stream helper (safe fallback to Holo Arena if unavailable)
    async function enableCamera(): Promise<void> {
      if (cameraActive) {
        if (mediaStream) {
          mediaStream.getTracks().forEach((t) => t.stop());
          mediaStream = null;
        }
        if (videoRef.current) videoRef.current.srcObject = null;
        cameraActive = false;
        holoArena.visible = true;
        return;
      }
      try {
        if (!navigator.mediaDevices?.getUserMedia) return;
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {facingMode: {ideal: 'environment'}, width: {ideal: 1280}, height: {ideal: 720}},
          audio: false,
        });
        mediaStream = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        cameraActive = true;
        holoArena.visible = false;
      } catch {
        cameraActive = false;
        holoArena.visible = true;
      }
    }

    async function toggleGyro(): Promise<void> {
      if (gyroEnabled) {
        gyroEnabled = false;
        gyroBaseAlpha = null;
        return;
      }
      const DevOrient = window.DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (DevOrient?.requestPermission) {
        try {
          const perm = await DevOrient.requestPermission();
          if (perm !== 'granted') return;
        } catch {
          return;
        }
      }
      gyroBaseAlpha = null;
      gyroEnabled = true;
    }

    const onDeviceOrientation = (ev: DeviceOrientationEvent) => {
      if (!gyroEnabled || !activeRef.current || pausedRef.current) return;
      if (ev.alpha === null || ev.beta === null) return;
      if (gyroBaseAlpha === null) gyroBaseAlpha = ev.alpha;
      const deltaAlpha = ev.alpha - gyroBaseAlpha;
      yaw = THREE.MathUtils.degToRad(deltaAlpha);
      const tilt = THREE.MathUtils.clamp(ev.beta - 75, -45, 45);
      pitch = THREE.MathUtils.degToRad(tilt * 0.7);
    };
    window.addEventListener('deviceorientation', onDeviceOrientation);

    // Input tracking
    const keysPressed = new Set<string>();
    let fireHeld = false;
    let fireJustPressed = false;
    let pointerDragging = false;
    let lastPointerX = 0;
    let lastPointerY = 0;

    function triggerReload() {
      if (reloading || ammo >= blasterStats.magSize || matchEnded) return;
      reloading = true;
      reloadElapsed = 0;
      soundEngine.playReload();
    }

    function spawnVisualBeam(endPoint: THREE.Vector3, colorHex: string) {
      const slot = beamPool.find((b) => b.life <= 0) ?? beamPool[0];
      blasterObj.muzzleAnchor.getWorldPosition(_vec3A);
      const dist = _vec3A.distanceTo(endPoint);
      slot.mesh.position.copy(_vec3A).lerp(endPoint, 0.5);
      slot.mesh.lookAt(endPoint);
      slot.mesh.scale.set(1, 1, Math.max(0.5, dist));
      slot.mat.color.set(colorHex);
      slot.mat.opacity = 0.95;
      slot.mesh.visible = true;
      slot.life = slot.maxLife;
    }

    function fireWeapon() {
      if (!activeRef.current || pausedRef.current || matchEnded || reloading) return;
      if (modeRef.current !== 'solo_drones') {
        const me = roomStateRef.current?.players.find((p) => p.id === localPlayerIdRef.current);
        if (me && !me.alive) return;
      }
      if (fireCooldown > 0) return;
      if (ammo <= 0) {
        triggerReload();
        return;
      }

      ammo -= 1;
      fireCooldown = blasterStats.fireCooldownSec;
      recoilOffset = 0.085;
      trauma = Math.min(0.45, trauma + 0.14);
      shotsFired += 1;
      soundEngine.playLaserShot(blasterStats.blasterClass);

      if (ammo === 0) {
        triggerReload();
      }

      // 1. Check Multiplayer Combat (Camera CV Silhouette OR Remote Holo Avatar)
      if (modeRef.current !== 'solo_drones') {
        let hitPlayerId: string | null = null;
        let isHeadshot = false;

        // Check CV silhouette box aligned with crosshair (0.5, 0.5)
        const cvMatch = detectedTargets.find(
          (t) =>
            Math.abs(t.centerX - 0.5) <= t.w * 0.55 + 0.04 &&
            Math.abs(t.centerY - 0.5) <= t.h * 0.55 + 0.05,
        );

        const opponents =
          roomStateRef.current?.players.filter(
            (p) =>
              p.id !== localPlayerIdRef.current &&
              p.alive &&
              (roomStateRef.current?.mode !== 'teams' ||
                p.team !==
                  roomStateRef.current?.players.find((me) => me.id === localPlayerIdRef.current)
                    ?.team),
          ) ?? [];

        // Raycast against 3D holographic opponent avatars
        _raycaster.setFromCamera(_ndcCenter, camera);
        const avatarMeshes = Array.from(remoteAvatars.values());
        const hits = _raycaster.intersectObjects(avatarMeshes, true);
        if (hits.length > 0) {
          let node: THREE.Object3D | null = hits[0].object;
          while (node && !node.userData.playerId) node = node.parent;
          if (node?.userData.playerId) {
            hitPlayerId = String(node.userData.playerId);
            isHeadshot = hits[0].point.y > 1.58;
          }
        } else if (cvMatch && opponents.length > 0) {
          // Real-world AR Camera Person Silhouette lock! Target nearest/aligned opponent
          hitPlayerId = opponents[0].id;
          isHeadshot = Math.abs(0.5 - (cvMatch.y + cvMatch.h * 0.18)) < 0.08;
        }

        _vec3B.set(0, 0, -28).applyQuaternion(camera.quaternion).add(camera.position);
        if (hits.length > 0) _vec3B.copy(hits[0].point);
        spawnVisualBeam(_vec3B, blasterStats.beamColorHex);

        if (hitPlayerId) {
          shotsHit += 1;
          hitMarker = isHeadshot ? 'crit' : 'hit';
          hitMarkerTimer = 0.22;
          soundEngine.playHitMarker(isHeadshot, false);
          spawnBurst(_vec3B, 14, blasterStats.beamColorHex);
        }

        multiplayerClient.send({
          type: 'combat:shoot',
          targetPlayerId: hitPlayerId,
          damage: blasterStats.damage * blasterStats.pelletsPerShot,
          shieldBreakMult: blasterStats.shieldBreakMult,
          isHeadshot,
        });
        return;
      }

      // 2. Solo Drones Mode Raycasting (supports multi-pellet shotgun spread)
      let anyHit = false;
      let anyCrit = false;
      let anyKill = false;
      const aliveDrones = activeDrones.filter((d) => d.dyingTimer === 0);
      const droneMeshes = aliveDrones.map((d) => d.mesh);

      for (let p = 0; p < blasterStats.pelletsPerShot; p++) {
        const spreadRad = THREE.MathUtils.degToRad(blasterStats.spreadDeg);
        const ndcX = (Math.random() - 0.5) * spreadRad * 1.4;
        const ndcY = (Math.random() - 0.5) * spreadRad * 1.4;
        _raycaster.setFromCamera(_vec3A.set(ndcX, ndcY, 0) as unknown as THREE.Vector2, camera);
        _raycaster.far = blasterStats.rangeMeters;

        const intersects = _raycaster.intersectObjects(droneMeshes, true);
        if (intersects.length > 0) {
          const hit = intersects[0];
          spawnVisualBeam(hit.point, blasterStats.beamColorHex);
          spawnBurst(hit.point, 10, blasterStats.beamColorHex);

          let root: THREE.Object3D | null = hit.object;
          while (root && !root.userData.droneId) root = root.parent;
          const target = aliveDrones.find((d) => d.id === root?.userData.droneId);
          if (target) {
            anyHit = true;
            const isCrit = hit.point.distanceTo(target.mesh.position) < 0.42;
            if (isCrit) anyCrit = true;

            const effectiveDmg = isCrit
              ? Math.round(blasterStats.damage * 1.45)
              : blasterStats.damage;
            const dmgResult = applyShieldAndHealthDamage(
              {
                health: target.hp,
                shield: target.shield,
                maxHealth: target.maxHp,
                maxShield: target.maxShield,
              },
              effectiveDmg,
              blasterStats.shieldBreakMult,
            );

            target.hp = dmgResult.health;
            target.shield = dmgResult.shield;
            target.hitFlashTimer = 0.06;
            if (target.shieldMesh && target.shield <= 0) {
              target.shieldMesh.visible = false;
            }

            if (dmgResult.eliminated && target.dyingTimer === 0) {
              target.dyingTimer = 0.36;
              anyKill = true;
              tags += 1;
              combo += 1;
              comboTimer = 4.5;
              hitstopTimer = 0.045;
              score += calculateScoreForHit(true, isCrit, combo, wave);
              spawnBurst(target.mesh.position, 22, '#f59e0b');
            } else {
              score += calculateScoreForHit(false, isCrit, combo, wave);
            }
          }
        } else {
          _vec3B
            .set(ndcX * 14, ndcY * 14, -26)
            .applyQuaternion(camera.quaternion)
            .add(camera.position);
          spawnVisualBeam(_vec3B, blasterStats.beamColorHex);
        }
      }

      if (anyHit) {
        shotsHit += 1;
        hitMarker = anyKill ? 'kill' : anyCrit ? 'crit' : 'hit';
        hitMarkerTimer = 0.24;
        soundEngine.playHitMarker(anyCrit, anyKill);
      }
    }

    controlsRef.current = {
      fireStart: () => {
        fireHeld = true;
        fireJustPressed = true;
      },
      fireEnd: () => {
        fireHeld = false;
      },
      reload: () => triggerReload(),
      setCover: (inCover: boolean) => {
        vital.inCover = inCover;
      },
      toggleCamera: enableCamera,
      toggleGyro: toggleGyro,
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (!activeRef.current) return;
      if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        onPauseRef.current();
        return;
      }
      if (e.code === 'KeyM') {
        onMuteRef.current();
        return;
      }
      if (e.code === 'KeyR') {
        triggerReload();
        return;
      }
      if (e.code === 'KeyC') {
        vital.inCover = true;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        if (!fireHeld) fireJustPressed = true;
        fireHeld = true;
      }
      keysPressed.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysPressed.delete(e.code);
      if (e.code === 'Space') fireHeld = false;
      if (e.code === 'KeyC') vital.inCover = false;
    };

    const onWindowBlur = () => {
      keysPressed.clear();
      fireHeld = false;
      pointerDragging = false;
      vital.inCover = false;
    };

    const domEl = renderer.domElement;
    const onPointerDown = (e: PointerEvent) => {
      if (!activeRef.current || pausedRef.current) return;
      pointerDragging = true;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      fireHeld = true;
      fireJustPressed = true;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!pointerDragging || !activeRef.current || pausedRef.current) return;
      const dx = e.clientX - lastPointerX;
      const dy = e.clientY - lastPointerY;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      yaw -= dx * 0.0042;
      pitch = THREE.MathUtils.clamp(pitch - dy * 0.0035, -0.75, 0.75);
    };
    const onPointerUp = () => {
      pointerDragging = false;
      fireHeld = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    domEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    // Multiplayer server events subscription
    const unsubEvents = multiplayerClient.onEvent((ev: ServerEvent) => {
      if (!activeRef.current) return;
      if (ev.type === 'combat:hit' && ev.victimId === localPlayerIdRef.current) {
        vital.health = ev.victimHealth;
        vital.shield = ev.victimShield;
        vital.shieldBroken = ev.shieldBrokenNow;
        vital.timeSinceLastHit = 0;
        damageFlashNonce += 1;
        trauma = Math.min(0.85, trauma + 0.4);
        soundEngine.playPlayerDamage(ev.shieldBrokenNow);
      } else if (ev.type === 'combat:elim') {
        const line = `${ev.killerName} ${ev.isHeadshot ? 'CRIT' : 'TAGGED'} ${ev.victimName}`;
        killFeed.unshift(line);
        if (killFeed.length > 4) killFeed.pop();
        if (ev.victimId === localPlayerIdRef.current) {
          soundEngine.playPlayerDamage(true);
          damageFlashNonce += 1;
        }
      } else if (ev.type === 'match:ended') {
        const me = ev.room.players.find((p) => p.id === localPlayerIdRef.current);
        const victory =
          ev.room.mode === 'teams'
            ? (me?.team === 'alpha' && ev.room.alphaScore >= ev.room.bravoScore) ||
              (me?.team === 'bravo' && ev.room.bravoScore >= ev.room.alphaScore)
            : ev.room.winnerLabel?.startsWith(me?.callsign || '___') ?? false;
        matchEnded = true;
        onMatchEndRef.current({
          mode: ev.room.mode,
          victory,
          title: ev.room.winnerLabel || 'MATCH COMPLETE',
          score: me?.score ?? score,
          bestScore: Math.max(bestScoreRef.current, me?.score ?? score),
          tags: me?.kills ?? tags,
          wavesCleared: 0,
          accuracyPct: shotsFired > 0 ? Math.round((shotsHit / shotsFired) * 100) : 0,
          xpEarned: (me?.kills ?? 0) * 35 + (victory ? 120 : 60),
          durationSec: Math.round(matchElapsed),
          teamSummary:
            ev.room.mode === 'teams'
              ? `Alpha ${ev.room.alphaScore} — ${ev.room.bravoScore} Bravo`
              : undefined,
        });
      }
    });

    // Reset state whenever match becomes active
    let wasActive = false;
    let lastTime = performance.now();
    let hudEmitAccum = 0;
    let telemetryAccum = 0;
    let frameId = 0;
    let disposed = false;

    function syncMultiplayerAvatars(players: MultiplayerPlayer[]) {
      const seen = new Set<string>();
      players.forEach((p, idx) => {
        if (p.id === localPlayerIdRef.current) return;
        seen.add(p.id);
        let avatar = remoteAvatars.get(p.id);
        if (!avatar) {
          avatar = new THREE.Group();
          avatar.userData.playerId = p.id;
          const teamColor =
            p.team === 'alpha' ? '#22d3ee' : p.team === 'bravo' ? '#f43f5e' : '#f59e0b';
          const bodyMat = new THREE.MeshStandardMaterial({
            color: '#1e293b',
            metalness: 0.45,
            roughness: 0.55,
          });
          const visorMat = new THREE.MeshStandardMaterial({
            color: teamColor,
            emissive: teamColor,
            emissiveIntensity: 1.4,
          });
          const torso = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.72, 0.28), bodyMat);
          torso.position.y = 1.25;
          torso.userData.playerId = p.id;
          avatar.add(torso);
          const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.28), bodyMat);
          head.position.y = 1.78;
          head.userData.playerId = p.id;
          avatar.add(head);
          const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.06), visorMat);
          visor.position.set(0, 1.8, 0.14);
          avatar.add(visor);

          const angle = ((idx + 1) * Math.PI * 2) / Math.max(2, players.length);
          avatar.position.set(Math.sin(angle) * 8.5, 0, -Math.cos(angle) * 8.5);
          avatar.lookAt(0, 1.2, 0);
          scene.add(avatar);
          remoteAvatars.set(p.id, avatar);
        }
        avatar.visible = p.alive && !cameraActive;
      });
      for (const [id, group] of remoteAvatars.entries()) {
        if (!seen.has(id)) {
          scene.remove(group);
          remoteAvatars.delete(id);
        }
      }
    }

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const rawDt = Math.max(0.001, (now - lastTime) / 1000);
      lastTime = now;
      const dt = Math.min(rawDt, 0.05);

      if (activeRef.current && !wasActive) {
        wasActive = true;
        resetRunState();
      } else if (!activeRef.current && wasActive) {
        wasActive = false;
        clearDrones();
      }

      if (activeRef.current && !pausedRef.current && !matchEnded) {
        matchElapsed += dt;

        // Keyboard aiming (WASD / Arrow keys)
        const turnSpeed = 1.9;
        if (keysPressed.has('ArrowLeft') || keysPressed.has('KeyA')) yaw += turnSpeed * dt;
        if (keysPressed.has('ArrowRight') || keysPressed.has('KeyD')) yaw -= turnSpeed * dt;
        if (keysPressed.has('ArrowUp') || keysPressed.has('KeyW')) {
          pitch = Math.min(0.75, pitch + turnSpeed * 0.7 * dt);
        }
        if (keysPressed.has('ArrowDown') || keysPressed.has('KeyS')) {
          pitch = Math.max(-0.75, pitch - turnSpeed * 0.7 * dt);
        }

        // Camera position + Trauma shake + Cover crouch
        const coverDip = vital.inCover ? -0.45 : 0;
        const shakeAmt = trauma * trauma * 0.045;
        trauma = Math.max(0, trauma - dt * 1.9);
        camera.position.y = THREE.MathUtils.lerp(camera.position.y, 1.55 + coverDip, 1 - Math.exp(-12 * dt));
        camera.rotation.y = yaw + (Math.random() - 0.5) * shakeAmt;
        camera.rotation.x = pitch + (Math.random() - 0.5) * shakeAmt;

        // Blaster recoil & reload tilt (adapt X offset on portrait phones)
        recoilOffset = THREE.MathUtils.lerp(recoilOffset, 0, 1 - Math.exp(-18 * dt));
        const reloadDip = reloading ? Math.sin((reloadElapsed / blasterStats.reloadTimeSec) * Math.PI) * 0.14 : 0;
        const blasterX = camera.aspect < 0.85 ? 0.13 : 0.24;
        blasterRig.position.set(blasterX, -0.22 - reloadDip, -0.34 + recoilOffset);
        blasterRig.rotation.x = recoilOffset * 1.6 - reloadDip * 2.2;

        // Reload & fire cooldowns
        fireCooldown = Math.max(0, fireCooldown - dt);
        if (reloading) {
          reloadElapsed += dt;
          if (reloadElapsed >= blasterStats.reloadTimeSec) {
            reloading = false;
            ammo = blasterStats.magSize;
          }
        }

        const isAuto =
          blasterStats.blasterClass === 'smg' || blasterStats.blasterClass === 'rifle';
        if (fireJustPressed || (isAuto && fireHeld)) {
          fireWeapon();
        }
        fireJustPressed = false;

        if (comboTimer > 0) {
          comboTimer -= dt;
          if (comboTimer <= 0) combo = 0;
        }
        if (hitMarkerTimer > 0) {
          hitMarkerTimer -= dt;
          if (hitMarkerTimer <= 0) hitMarker = 'none';
        }

        // Hitstop pauses gameplay simulation briefly on heavy kills
        if (hitstopTimer > 0) {
          hitstopTimer -= dt;
        } else if (modeRef.current === 'solo_drones') {
          vital = updateVisorShieldRegen(vital, dt);

          // Update active Drones (4 distinct archetypes + telegraph + attack token pool)
          let activeAttackers = 0;
          for (const d of activeDrones) {
            if (d.telegraphTimer > 0) activeAttackers++;
          }

          for (let i = activeDrones.length - 1; i >= 0; i--) {
            const d = activeDrones[i];
            d.mesh.userData.droneId = d.id;

            if (d.dyingTimer > 0) {
              d.dyingTimer -= dt;
              const s = Math.max(0.01, d.dyingTimer / 0.36);
              d.mesh.scale.setScalar(s);
              d.mesh.rotation.y += dt * 14;
              if (d.dyingTimer <= 0) {
                scene.remove(d.mesh);
                activeDrones.splice(i, 1);
              }
              continue;
            }

            if (d.hitFlashTimer > 0) {
              d.hitFlashTimer -= dt;
              d.coreMat.emissive.set('#ffffff');
            } else if (d.telegraphTimer > 0) {
              d.coreMat.emissive.set('#ff1e42');
            } else {
              d.coreMat.emissive.set(
                d.archetype === 'boss'
                  ? '#f59e0b'
                  : d.archetype === 'shield_bearer'
                    ? '#38bdf8'
                    : d.archetype === 'striker'
                      ? '#f43f5e'
                      : '#22d3ee',
              );
            }

            // Distinct movement policies
            if (d.archetype === 'scout') {
              // Fast orbiter/flanker
              d.orbitAngle += d.speed * 0.28 * dt;
              d.mesh.position.set(
                Math.sin(d.orbitAngle) * d.orbitRadius,
                d.heightOffset + Math.sin(matchElapsed * 3 + i) * 0.35,
                -Math.cos(d.orbitAngle) * d.orbitRadius,
              );
            } else if (d.archetype === 'striker') {
              // High-elevation kiter that strafes slowly
              d.orbitAngle += Math.sin(matchElapsed * 0.7 + i) * d.speed * 0.14 * dt;
              d.mesh.position.set(
                Math.sin(d.orbitAngle) * (d.orbitRadius + 2.2),
                d.heightOffset + 0.7,
                -Math.cos(d.orbitAngle) * (d.orbitRadius + 2.2),
              );
            } else if (d.archetype === 'shield_bearer') {
              // Steady front-armored advance
              d.orbitAngle += d.speed * 0.08 * dt;
              d.orbitRadius = Math.max(4.4, d.orbitRadius - dt * 0.28);
              d.mesh.position.set(
                Math.sin(d.orbitAngle) * d.orbitRadius,
                1.35,
                -Math.cos(d.orbitAngle) * d.orbitRadius,
              );
            } else {
              // Overlord Boss: sweeps wide arc and rotates rings
              d.orbitAngle += d.speed * 0.16 * dt;
              d.mesh.position.set(
                Math.sin(d.orbitAngle) * 10.5,
                2.45 + Math.sin(matchElapsed * 1.4) * 0.4,
                -Math.cos(d.orbitAngle) * 10.5,
              );
            }
            d.mesh.lookAt(0, 1.5, 0);

            // Attack telegraph & firing (token pool max 3 simultaneous)
            if (d.telegraphTimer > 0) {
              d.telegraphTimer -= dt;
              if (d.telegraphTimer <= 0) {
                const bolt = enemyBolts.find((b) => !b.active);
                if (bolt) {
                  bolt.pos.copy(d.mesh.position);
                  _vec3A.set(0, 1.5, 0).sub(d.mesh.position).normalize();
                  bolt.vel.copy(_vec3A).multiplyScalar(d.archetype === 'striker' ? 12.5 : 9.5);
                  bolt.damage = d.damage;
                  bolt.active = true;
                  bolt.mesh.position.copy(bolt.pos);
                  bolt.mesh.visible = true;
                }
                d.attackCooldown = d.archetype === 'boss' ? 2.1 : 3.2;
              }
            } else {
              d.attackCooldown -= dt;
              if (d.attackCooldown <= 0 && activeAttackers < 3) {
                d.telegraphTimer = 0.65;
                activeAttackers++;
                soundEngine.playTelegraphCharge();
              }
            }
          }

          // Update enemy plasma bolts
          for (const b of enemyBolts) {
            if (!b.active) continue;
            b.pos.addScaledVector(b.vel, dt);
            b.mesh.position.copy(b.pos);
            if (b.pos.distanceTo(_vec3A.set(0, 1.5, 0)) < 0.85) {
              b.active = false;
              b.mesh.visible = false;
              if (!vital.inCover) {
                const res = applyShieldAndHealthDamage(vital, b.damage, 1.0);
                vital.health = res.health;
                vital.shield = res.shield;
                vital.shieldBroken = vital.shieldBroken || res.shieldBrokenNow;
                vital.timeSinceLastHit = 0;
                damageFlashNonce += 1;
                trauma = Math.min(0.85, trauma + 0.35);
                soundEngine.playPlayerDamage(res.shieldBrokenNow);

                if (res.eliminated && !matchEnded) {
                  matchEnded = true;
                  onMatchEndRef.current({
                    mode: 'solo_drones',
                    victory: false,
                    title: 'VISOR SYSTEM OFFLINE',
                    score,
                    bestScore: Math.max(bestScoreRef.current, score),
                    tags,
                    wavesCleared: Math.max(0, wave - 1),
                    accuracyPct: shotsFired > 0 ? Math.round((shotsHit / shotsFired) * 100) : 0,
                    xpEarned: Math.round(score * 0.25) + tags * 12,
                    durationSec: Math.round(matchElapsed),
                  });
                }
              }
            } else if (b.pos.length() > 35) {
              b.active = false;
              b.mesh.visible = false;
            }
          }

          // Next wave transition
          if (activeDrones.length === 0 && !matchEnded) {
            if (waveClearPause <= 0) {
              waveClearPause = 1.4;
              soundEngine.playUnlockFanfare();
            } else {
              waveClearPause -= dt;
              if (waveClearPause <= 0) {
                wave += 1;
                spawnWave(wave);
              }
            }
          }
        } else if (roomStateRef.current) {
          // Multiplayer HUD sync + remote hologram avatars
          const me = roomStateRef.current.players.find((p) => p.id === localPlayerIdRef.current);
          if (me) {
            vital.health = me.health;
            vital.shield = me.shield;
            score = me.score;
            tags = me.kills;
          }
          syncMultiplayerAvatars(roomStateRef.current.players);

          telemetryAccum += dt;
          if (telemetryAccum >= 0.14) {
            telemetryAccum = 0;
            multiplayerClient.send({
              type: 'player:telemetry',
              headingDeg: Math.round(THREE.MathUtils.radToDeg(yaw)),
              pitchDeg: Math.round(THREE.MathUtils.radToDeg(pitch)),
              inCover: vital.inCover,
              chassisId: loadoutRef.current.chassisId,
              beamColorHex: blasterStats.beamColorHex,
            });
          }
        }

        // Camera Computer Vision Person Detection (throttled ~10Hz)
        if (cameraActive && videoRef.current && !cvPending) {
          cvAccum += dt;
          if (cvAccum >= 0.1) {
            cvAccum = 0;
            cvPending = true;
            personDetector
              .detect(videoRef.current)
              .then((res) => {
                detectedTargets = res;
              })
              .finally(() => {
                cvPending = false;
              });
          }
        } else if (!cameraActive) {
          detectedTargets = [];
        }
      }

      // Update pooled laser beams
      for (const b of beamPool) {
        if (b.life > 0) {
          b.life -= dt;
          b.mat.opacity = Math.max(0, b.life / b.maxLife);
          if (b.life <= 0) b.mesh.visible = false;
        }
      }

      // Update pooled spark particles
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const slot = particles[i];
        if (slot.active) {
          slot.life -= dt;
          slot.pos.addScaledVector(slot.vel, dt);
          slot.vel.y -= 9.5 * dt;
          const sc = Math.max(0.001, slot.life / slot.maxLife);
          _dummyMat.position.copy(slot.pos);
          _dummyMat.scale.setScalar(sc);
          _dummyMat.updateMatrix();
          particleInstanced.setMatrixAt(i, _dummyMat.matrix);
          if (slot.life <= 0) slot.active = false;
        } else {
          _dummyMat.position.set(0, -100, 0);
          _dummyMat.scale.setScalar(0.0001);
          _dummyMat.updateMatrix();
          particleInstanced.setMatrixAt(i, _dummyMat.matrix);
        }
      }
      particleInstanced.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);

      // Throttled HUD snapshot <= 10Hz
      hudEmitAccum += dt;
      if (activeRef.current && hudEmitAccum >= 0.1) {
        hudEmitAccum = 0;
        const boss = activeDrones.find((d) => d.archetype === 'boss');
        const radarBlips: CombatHudSnapshot['radarBlips'] = [];
        const cosY = Math.cos(-yaw);
        const sinY = Math.sin(-yaw);

        if (modeRef.current === 'solo_drones') {
          for (const d of activeDrones) {
            const rx = d.mesh.position.x * cosY - d.mesh.position.z * sinY;
            const rz = d.mesh.position.x * sinY + d.mesh.position.z * cosY;
            radarBlips.push({
              x: THREE.MathUtils.clamp(rx / 16, -1, 1),
              z: THREE.MathUtils.clamp(rz / 16, -1, 1),
              type: d.archetype === 'boss' ? 'boss' : 'drone',
            });
          }
        } else if (roomStateRef.current) {
          const me = roomStateRef.current.players.find((p) => p.id === localPlayerIdRef.current);
          for (const [id, group] of remoteAvatars.entries()) {
            const p = roomStateRef.current.players.find((pl) => pl.id === id);
            if (!p || !p.alive) continue;
            const rx = group.position.x * cosY - group.position.z * sinY;
            const rz = group.position.x * sinY + group.position.z * cosY;
            const isAlly = roomStateRef.current.mode === 'teams' && p.team === me?.team;
            radarBlips.push({
              x: THREE.MathUtils.clamp(rx / 16, -1, 1),
              z: THREE.MathUtils.clamp(rz / 16, -1, 1),
              type: isAlly ? 'ally' : 'enemy',
            });
          }
        }

        const me = roomStateRef.current?.players.find((p) => p.id === localPlayerIdRef.current);
        onHudUpdateRef.current({
          health: Math.round(vital.health),
          maxHealth: vital.maxHealth,
          shield: Math.round(vital.shield),
          maxShield: vital.maxShield,
          shieldBroken: vital.shieldBroken,
          inCover: vital.inCover,
          ammo,
          magSize: blasterStats.magSize,
          reloading,
          reloadProgress: reloading ? Math.min(1, reloadElapsed / blasterStats.reloadTimeSec) : 0,
          score,
          wave,
          dronesRemaining: activeDrones.length,
          isBossWave: Boolean(boss),
          bossHpPct: boss ? Math.round(((boss.hp + boss.shield) / (boss.maxHp + boss.maxShield)) * 100) : null,
          tags,
          combo,
          shotsFired,
          shotsHit,
          cameraActive,
          gyroActive: gyroEnabled,
          hitMarker,
          damageFlashNonce,
          radarBlips,
          detectedTargets,
          killFeed: [...killFeed],
          respawnSec: me && !me.alive ? 3 : 0,
        });
      }

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(320, Math.floor(entry.contentRect.width));
        const h = Math.max(240, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      unsubEvents();
      resizeObserver.disconnect();
      window.removeEventListener('deviceorientation', onDeviceOrientation);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      domEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      if (mediaStream) {
        mediaStream.getTracks().forEach((t) => t.stop());
      }
      renderer.dispose();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-0 bg-[#070B12] overflow-hidden">
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        className="absolute inset-0 w-full h-full object-cover"
      />
      <div
        ref={mountRef}
        data-testid="ar-combat-canvas"
        className="absolute inset-0 w-full h-full"
      />
    </div>
  );
};
