import {useCallback, useEffect, useRef, useState} from 'react';
import {ScreenOrientation} from '@capacitor/screen-orientation';
import {AndroidGuideModal} from './components/AndroidGuideModal';
import {
  ARCombatViewport,
  type CombatControlsHandle,
  type CombatHudSnapshot,
} from './components/ARCombatViewport';
import {ArmoryScreen} from './components/ArmoryScreen';
import {CombatHUD} from './components/CombatHUD';
import {MultiplayerLobby} from './components/MultiplayerLobby';
import {ShakaPassScreen} from './components/ShakaPassScreen';
import {GameOverModal, PauseModal} from './components/StatusModals';
import {TitleScreen} from './components/TitleScreen';
import {soundEngine} from './audio/soundEngine';
import {
  BEAM_COLORS,
  BLASTER_CHASSIS,
  BLASTER_FINISHES,
  BLASTER_PARTS,
  computeBlasterStats,
} from './game/blasters';
import {
  createInitialProfile,
  getUnlockedRewardIdsForTier,
  grantXpToProfile,
} from './game/rules';
import type {
  BlasterLoadout,
  GameMode,
  MatchResultSnapshot,
  PlayerProfile,
  RoomState,
  ScreenState,
} from './game/types';
import {multiplayerClient} from './services/multiplayerClient';

const PROFILE_STORAGE_KEY = 'lightwars_ar_profile_v1';

function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PlayerProfile;
      if (parsed && parsed.loadout && parsed.callsign) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupted storage
  }
  return createInitialProfile();
}

const INITIAL_HUD: CombatHudSnapshot = {
  health: 100,
  maxHealth: 100,
  shield: 50,
  maxShield: 50,
  shieldBroken: false,
  inCover: false,
  ammo: 14,
  magSize: 14,
  reloading: false,
  reloadProgress: 0,
  score: 0,
  wave: 1,
  dronesRemaining: 0,
  isBossWave: false,
  bossHpPct: null,
  tags: 0,
  combo: 0,
  shotsFired: 0,
  shotsHit: 0,
  cameraActive: false,
  gyroActive: false,
  hitMarker: 'none',
  damageFlashNonce: 0,
  radarBlips: [],
  detectedTargets: [],
  killFeed: [],
  respawnSec: 0,
};

export default function App() {
  const [profile, setProfile] = useState<PlayerProfile>(loadProfile);
  const [screen, setScreen] = useState<ScreenState>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return 'playing';
    if (params.get('room')) return 'lobby';
    return 'title';
  });
  const [mode, setMode] = useState<GameMode>('solo_drones');
  const [matchKey, setMatchKey] = useState(1);
  const [hud, setHud] = useState<CombatHudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);
  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [localPlayerId, setLocalPlayerId] = useState<string | null>(null);
  const [matchResult, setMatchResult] = useState<MatchResultSnapshot | null>(null);
  const [showAndroidGuide, setShowAndroidGuide] = useState(false);
  const [showGithubToast, setShowGithubToast] = useState(false);

  const controlsRef = useRef<CombatControlsHandle | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // ignore quota
    }
  }, [profile]);

  // Lock landscape on Android Capacitor native runtime
  useEffect(() => {
    ScreenOrientation.lock({orientation: 'landscape'}).catch(() => {});
  }, []);

  // Mirror game state to document.body.dataset.state
  useEffect(() => {
    if (screen === 'playing') document.body.dataset.state = 'playing';
    else if (screen === 'paused') document.body.dataset.state = 'paused';
    else if (screen === 'gameover') document.body.dataset.state = 'gameover';
    else document.body.dataset.state = 'title';
  }, [screen]);

  const handleStartSolo = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setMode('solo_drones');
    setMatchResult(null);
    setMatchKey((k) => k + 1);
    setScreen('playing');
  }, []);

  // Enter / Space on Title screen starts Solo Drones
  useEffect(() => {
    if (screen !== 'title' || showAndroidGuide) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        handleStartSolo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, showAndroidGuide, handleStartSolo]);

  // Transition into multiplayer combat when server room becomes active
  useEffect(() => {
    if (roomState && roomState.status === 'active' && screen === 'lobby') {
      setMode(roomState.mode);
      setMatchResult(null);
      setMatchKey((k) => k + 1);
      setScreen('playing');
    }
  }, [roomState, screen]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.muted = next;
      return next;
    });
  }, []);

  const handleMatchEnd = useCallback((result: MatchResultSnapshot) => {
    setMatchResult(result);
    setProfile((prev) => {
      const next = grantXpToProfile(prev, result.xpEarned, result.tags);
      const newlyUnlocked = new Set(next.unlockedIds);
      for (let t = 1; t <= next.level; t++) {
        getUnlockedRewardIdsForTier(t).forEach((id) => newlyUnlocked.add(id));
      }
      return {
        ...next,
        unlockedIds: Array.from(newlyUnlocked),
        bestSoloScore:
          result.mode === 'solo_drones'
            ? Math.max(prev.bestSoloScore, result.score)
            : prev.bestSoloScore,
        bestSoloWave:
          result.mode === 'solo_drones'
            ? Math.max(prev.bestSoloWave, result.wavesCleared)
            : prev.bestSoloWave,
      };
    });
    setScreen('gameover');
  }, []);

  const handlePlayAgain = useCallback(() => {
    if (mode === 'solo_drones') {
      handleStartSolo();
    } else {
      setMatchResult(null);
      setScreen('lobby');
    }
  }, [mode, handleStartSolo]);

  const handleQuitToTitle = useCallback(() => {
    if (roomState) {
      multiplayerClient.send({type: 'room:leave'});
      setRoomState(null);
    }
    setMatchResult(null);
    setScreen('title');
  }, [roomState]);

  const handleUpdateLoadout = useCallback((loadout: BlasterLoadout) => {
    setProfile((prev) => ({...prev, loadout}));
  }, []);

  const handleClaimTier = useCallback((tier: number) => {
    setProfile((prev) => {
      if (prev.claimedTiers.includes(tier)) return prev;
      const unlocked = new Set(prev.unlockedIds);
      getUnlockedRewardIdsForTier(tier).forEach((id) => unlocked.add(id));
      return {
        ...prev,
        unlockedIds: Array.from(unlocked),
        claimedTiers: [...prev.claimedTiers, tier],
      };
    });
  }, []);

  const handleOpenSupplyDrop = useCallback((): string => {
    if (profile.supplyDrops <= 0) return 'No supply drops available';
    const candidates = [
      ...BLASTER_CHASSIS.map((c) => ({id: c.id, name: c.name})),
      ...BLASTER_PARTS.map((p) => ({id: p.id, name: p.name})),
      ...BLASTER_FINISHES.map((f) => ({id: f.id, name: f.name})),
      ...BEAM_COLORS.map((b) => ({id: b.id, name: b.name})),
    ].filter((item) => !profile.unlockedIds.includes(item.id));

    if (candidates.length > 0) {
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      setProfile((prev) => ({
        ...prev,
        supplyDrops: Math.max(0, prev.supplyDrops - 1),
        unlockedIds: prev.unlockedIds.includes(pick.id)
          ? prev.unlockedIds
          : [...prev.unlockedIds, pick.id],
      }));
      return pick.name;
    }

    setProfile((prev) => {
      const next = grantXpToProfile(prev, 220, 0);
      return {
        ...next,
        supplyDrops: Math.max(0, next.supplyDrops - 1),
      };
    });
    return '+220 Bonus Shaka XP';
  }, [profile]);

  const blasterStats = computeBlasterStats(profile.loadout);
  const inCombat = screen === 'playing' || screen === 'paused' || screen === 'gameover';

  return (
    <main className="w-full h-full relative bg-[#070B12] overflow-hidden">
      {screen === 'title' && (
        <TitleScreen
          profile={profile}
          onStartSolo={handleStartSolo}
          onOpenMultiplayer={() => setScreen('lobby')}
          onOpenArmory={() => setScreen('armory')}
          onOpenPass={() => setScreen('pass')}
          onOpenAndroidGuide={() => setShowAndroidGuide(true)}
        />
      )}

      {screen === 'lobby' && (
        <MultiplayerLobby
          callsign={profile.callsign}
          loadout={profile.loadout}
          roomState={roomState}
          localPlayerId={localPlayerId}
          onChangeCallsign={(name) => setProfile((p) => ({...p, callsign: name}))}
          onRoomState={setRoomState}
          onSetLocalPlayerId={setLocalPlayerId}
          onBack={() => setScreen('title')}
        />
      )}

      {screen === 'armory' && (
        <ArmoryScreen
          profile={profile}
          onUpdateLoadout={handleUpdateLoadout}
          onBack={() => setScreen('title')}
        />
      )}

      {screen === 'pass' && (
        <ShakaPassScreen
          profile={profile}
          onClaimTier={handleClaimTier}
          onOpenSupplyDrop={handleOpenSupplyDrop}
          onBack={() => setScreen('title')}
        />
      )}

      {inCombat && (
        <>
          <ARCombatViewport
            key={matchKey}
            active={screen === 'playing'}
            paused={screen !== 'playing'}
            mode={mode}
            loadout={profile.loadout}
            bestScore={profile.bestSoloScore}
            roomState={roomState}
            localPlayerId={localPlayerId}
            controlsRef={controlsRef}
            onHudUpdate={setHud}
            onMatchEnd={handleMatchEnd}
            onPauseRequest={() =>
              setScreen((s) => (s === 'playing' ? 'paused' : s === 'paused' ? 'playing' : s))
            }
            onToggleMuteRequest={handleToggleMute}
          />

          <CombatHUD
            hud={hud}
            mode={mode}
            blasterStats={blasterStats}
            roomState={roomState}
            muted={muted}
            controlsRef={controlsRef}
            onPause={() => setScreen('paused')}
            onToggleMute={handleToggleMute}
          />
        </>
      )}

      {screen === 'paused' && (
        <PauseModal
          onResume={() => setScreen('playing')}
          onRestart={() => {
            if (mode === 'solo_drones') handleStartSolo();
            else setScreen('playing');
          }}
          onQuitToTitle={handleQuitToTitle}
        />
      )}

      {screen === 'gameover' && matchResult && (
        <GameOverModal
          result={matchResult}
          onPlayAgain={handlePlayAgain}
          onQuitToTitle={handleQuitToTitle}
        />
      )}

      {showAndroidGuide && (
        <AndroidGuideModal
          onClose={() => setShowAndroidGuide(false)}
          onTriggerGithubPanel={() => setShowGithubToast(true)}
        />
      )}

      {showGithubToast && (
        <div className="fixed bottom-4 right-4 z-50 rounded-lg border border-emerald-500/60 bg-[#0E1522] px-4 py-3 text-xs text-emerald-200 shadow-lg flex items-center gap-3">
          <span>Use the GitHub button in chat or top bar to push to ossamasal2012/Light_Wars.</span>
          <button
            type="button"
            onClick={() => setShowGithubToast(false)}
            className="text-slate-400 hover:text-white font-semibold"
          >
            OK
          </button>
        </div>
      )}
    </main>
  );
}
