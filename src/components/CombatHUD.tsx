import React from 'react';
import {
  Camera,
  CameraOff,
  Compass,
  Pause,
  RotateCw,
  Shield,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {ComputedBlasterStats, GameMode, RoomState} from '../game/types';
import type {CombatControlsHandle, CombatHudSnapshot} from './ARCombatViewport';

interface CombatHUDProps {
  hud: CombatHudSnapshot;
  mode: GameMode;
  blasterStats: ComputedBlasterStats;
  roomState: RoomState | null;
  muted: boolean;
  controlsRef: React.MutableRefObject<CombatControlsHandle | null>;
  onPause: () => void;
  onToggleMute: () => void;
}

export const CombatHUD: React.FC<CombatHUDProps> = ({
  hud,
  mode,
  blasterStats,
  roomState,
  muted,
  controlsRef,
  onPause,
  onToggleMute,
}) => {
  const hpPct = Math.max(0, Math.min(100, (hud.health / Math.max(1, hud.maxHealth)) * 100));
  const shieldPct = Math.max(0, Math.min(100, (hud.shield / Math.max(1, hud.maxShield)) * 100));
  const lowHp = hud.health <= 30;
  const lockedCvTarget = hud.detectedTargets.find(
    (t) =>
      Math.abs(t.centerX - 0.5) <= t.w * 0.55 + 0.04 &&
      Math.abs(t.centerY - 0.5) <= t.h * 0.55 + 0.05,
  );

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden">
      {/* Peripheral Damage / Low-HP Visor Vignette */}
      {lowHp && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 90px 24px rgba(239, 68, 68, 0.42)',
          }}
        />
      )}
      {hud.damageFlashNonce > 0 && (
        <div
          key={hud.damageFlashNonce}
          className="absolute inset-0 pointer-events-none animate-hit-flash"
          style={{
            boxShadow: 'inset 0 0 110px 36px rgba(239, 68, 68, 0.65)',
          }}
        />
      )}

      {/* Cover Visor Overlay */}
      {hud.inCover && (
        <div
          className="absolute inset-x-0 bottom-0 h-20 pointer-events-none"
          style={{
            background: 'linear-gradient(to top, rgba(6, 182, 212, 0.22), transparent)',
          }}
        />
      )}

      {/* Computer Vision Player Silhouette Lock Boxes */}
      {hud.cameraActive &&
        hud.detectedTargets.map((target) => (
          <div
            key={target.id}
            style={{
              left: `${target.x * 100}%`,
              top: `${target.y * 100}%`,
              width: `${target.w * 100}%`,
              height: `${target.h * 100}%`,
            }}
            className="absolute border-2 border-amber-400/85 rounded-sm"
          >
            <span className="absolute -top-5 left-0 bg-amber-500 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-slate-950 whitespace-nowrap">
              {target.label} · {Math.round(target.confidence * 100)}%
            </span>
          </div>
        ))}

      {/* Top HUD Bar: Responsive non-overlapping layout on mobile & 3-corner layout on sm+ */}
      <div className="absolute top-3 inset-x-3 flex flex-col gap-2 sm:block">
        <div className="flex items-start justify-between gap-2">
          {/* Top-Left Cluster: Visor Shield + Health Vitals */}
          <div className="flex flex-col gap-2 w-44 sm:w-60 shrink-0">
            <div className="bg-[#080E18]/88 border border-slate-700/80 rounded-lg p-2.5 sm:p-3">
              <div className="flex items-center justify-between text-[11px] sm:text-xs mb-1">
                <span className="font-display font-bold tracking-wider text-cyan-300 flex items-center gap-1">
                  <Shield className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">VISOR</span>
                </span>
                <span className="font-mono-num font-bold text-cyan-200">{hud.shield}</span>
              </div>
              <div className="h-1.5 sm:h-2 w-full bg-slate-800 rounded-sm overflow-hidden">
                <div
                  className="h-full bg-cyan-400 transition-transform duration-150 origin-left"
                  style={{transform: `scaleX(${shieldPct / 100})`}}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] sm:text-xs mt-2 mb-1">
                <span className="font-display font-bold tracking-wider text-slate-200">HEALTH</span>
                <span
                  className={`font-mono-num font-bold ${lowHp ? 'text-rose-400' : 'text-emerald-300'}`}
                >
                  {hud.health}
                </span>
              </div>
              <div className="h-2 sm:h-2.5 w-full bg-slate-800 rounded-sm overflow-hidden">
                <div
                  className={`h-full transition-transform duration-150 origin-left ${
                    lowHp ? 'bg-rose-500' : 'bg-emerald-400'
                  }`}
                  style={{transform: `scaleX(${hpPct / 100})`}}
                />
              </div>
              {hud.inCover && (
                <div className="mt-1.5 font-mono-num text-[10px] sm:text-[11px] font-semibold text-cyan-300">
                  IN COVER · CHARGING
                </div>
              )}
            </div>

            {hud.killFeed.length > 0 && (
              <div className="flex flex-col gap-1">
                {hud.killFeed.map((line, i) => (
                  <div
                    key={`${line}_${i}`}
                    className="bg-[#080E18]/80 px-2 py-1 rounded text-[11px] font-mono-num text-amber-300"
                  >
                    {line}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Top-Right Cluster: Tactical Radar + Utility Icon Controls */}
          <div className="flex items-start gap-2">
            <div className="relative w-20 h-20 rounded-full bg-[#080E18]/88 border border-cyan-500/40 overflow-hidden hidden md:block">
              <div className="absolute inset-0 border border-cyan-500/15 rounded-full scale-50" />
              <div className="absolute left-1/2 top-0 bottom-0 w-px bg-cyan-500/15" />
              <div className="absolute top-1/2 left-0 right-0 h-px bg-cyan-500/15" />
              <div className="absolute left-1/2 top-1/2 w-2 h-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" />
              {hud.radarBlips.map((b, idx) => (
                <div
                  key={idx}
                  style={{
                    left: `${50 + b.x * 42}%`,
                    top: `${50 + b.z * 42}%`,
                  }}
                  className={`absolute w-2 h-2 -translate-x-1/2 -translate-y-1/2 rounded-full ${
                    b.type === 'boss'
                      ? 'bg-amber-400 w-2.5 h-2.5'
                      : b.type === 'ally'
                        ? 'bg-cyan-400'
                        : 'bg-rose-500'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-1.5 pointer-events-auto">
              <button
                type="button"
                tabIndex={-1}
                aria-label={hud.cameraActive ? 'Disable AR Camera' : 'Enable AR Camera'}
                onClick={(e) => {
                  e.currentTarget.blur();
                  controlsRef.current?.toggleCamera();
                }}
                className={`w-9 h-9 sm:w-10 sm:h-10 rounded-lg border flex items-center justify-center transition ${
                  hud.cameraActive
                    ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                    : 'bg-[#080E18]/90 text-slate-200 border-slate-700 hover:border-cyan-500'
                }`}
              >
                {hud.cameraActive ? (
                  <Camera className="w-4 h-4" />
                ) : (
                  <CameraOff className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                tabIndex={-1}
                aria-label={hud.gyroActive ? 'Disable Gyroscope Aim' : 'Enable Gyroscope Aim'}
                onClick={(e) => {
                  e.currentTarget.blur();
                  controlsRef.current?.toggleGyro();
                }}
                className={`w-9 h-9 sm:w-10 sm:h-10 rounded-lg border flex items-center justify-center transition ${
                  hud.gyroActive
                    ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                    : 'bg-[#080E18]/90 text-slate-200 border-slate-700 hover:border-cyan-500'
                }`}
              >
                <Compass className="w-4 h-4" />
              </button>

              <button
                type="button"
                tabIndex={-1}
                aria-label={muted ? 'Unmute Sound [M]' : 'Mute Sound [M]'}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleMute();
                }}
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#080E18]/90 border border-slate-700 text-slate-200 hover:border-cyan-500 flex items-center justify-center"
              >
                {muted ? (
                  <VolumeX className="w-4 h-4 text-rose-400" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                tabIndex={-1}
                aria-label="Pause Game [P]"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onPause();
                }}
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#080E18]/90 border border-slate-700 text-slate-200 hover:border-cyan-500 flex items-center justify-center"
              >
                <Pause className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Top-Center Scoreboard: Stacked neatly below top row on mobile, centered on sm+ */}
        <div className="sm:absolute sm:top-0 sm:left-1/2 sm:-translate-x-1/2 flex flex-col items-center gap-1.5 self-center">
          <div className="bg-[#080E18]/88 border border-slate-700/80 rounded-lg px-3.5 py-1.5 sm:px-4 sm:py-2 flex items-center gap-4">
            {mode === 'solo_drones' ? (
              <>
                <div className="text-center">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">Wave</div>
                  <div className="font-mono-num text-base sm:text-xl font-bold text-cyan-300 leading-tight">
                    {hud.wave}
                  </div>
                </div>
                <div className="h-5 w-px bg-slate-700" />
                <div className="text-center">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">Drones</div>
                  <div className="font-mono-num text-base sm:text-xl font-bold text-amber-300 leading-tight">
                    {hud.dronesRemaining}
                  </div>
                </div>
                <div className="h-5 w-px bg-slate-700" />
                <div className="text-center">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">Score</div>
                  <div
                    data-testid="hud-score"
                    className="font-mono-num text-base sm:text-xl font-bold text-white leading-tight"
                  >
                    {hud.score}
                  </div>
                </div>
              </>
            ) : (
              <>
                {roomState?.mode === 'teams' ? (
                  <div className="flex items-center gap-3 font-mono-num text-base sm:text-lg font-bold">
                    <span className="text-cyan-400">ALPHA {roomState.alphaScore}</span>
                    <span className="text-slate-500">:</span>
                    <span className="text-rose-400">{roomState.bravoScore} BRAVO</span>
                  </div>
                ) : (
                  <div className="text-center">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">Tags</div>
                    <div className="font-mono-num text-lg font-bold text-cyan-300">{hud.tags}</div>
                  </div>
                )}
                <div className="h-5 w-px bg-slate-700" />
                <div className="text-center">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">Time</div>
                  <div className="font-mono-num text-base sm:text-lg font-bold text-white">
                    {Math.floor((roomState?.timeRemainingSec ?? 0) / 60)}:
                    {String((roomState?.timeRemainingSec ?? 0) % 60).padStart(2, '0')}
                  </div>
                </div>
              </>
            )}
          </div>

          {hud.isBossWave && hud.bossHpPct !== null && (
            <div className="w-60 sm:w-64 bg-[#080E18]/90 border border-amber-500/70 rounded px-3 py-1.5">
              <div className="flex justify-between text-[11px] font-display font-bold text-amber-300 mb-1">
                <span>OVERLORD CORE BOSS</span>
                <span className="font-mono-num">{hud.bossHpPct}%</span>
              </div>
              <div className="h-2 bg-slate-800 rounded-sm overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-transform duration-150 origin-left"
                  style={{transform: `scaleX(${hud.bossHpPct / 100})`}}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Exact Center (0,0) Optical Reticle & Hitmarker */}
      <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none flex items-center justify-center">
        <svg width="64" height="64" viewBox="0 0 64 64" className="overflow-visible">
          <circle
            cx="32"
            cy="32"
            r="16"
            fill="none"
            stroke={lockedCvTarget ? '#F59E0B' : blasterStats.beamColorHex}
            strokeWidth="1.5"
            strokeOpacity="0.85"
          />
          <path
            d="M32 6 V14 M32 50 V58 M6 32 H14 M50 32 H58"
            stroke={lockedCvTarget ? '#F59E0B' : '#E2E8F0'}
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="32" cy="32" r="2.2" fill={lockedCvTarget ? '#F59E0B' : '#FFFFFF'} />
          {hud.hitMarker !== 'none' && (
            <path
              d="M21 21 L27 27 M43 21 L37 27 M21 43 L27 37 M43 43 L37 37"
              stroke={
                hud.hitMarker === 'kill'
                  ? '#EF4444'
                  : hud.hitMarker === 'crit'
                    ? '#F59E0B'
                    : '#FFFFFF'
              }
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          )}
        </svg>
        {hud.reloading && (
          <div className="absolute top-12 px-2 py-0.5 rounded bg-[#080E18]/90 font-mono-num text-[11px] font-bold text-amber-300 whitespace-nowrap">
            RELOADING {Math.round(hud.reloadProgress * 100)}%
          </div>
        )}
        {lockedCvTarget && !hud.reloading && (
          <div className="absolute top-12 px-2 py-0.5 rounded bg-amber-500 font-mono-num text-[10px] font-bold text-slate-950 whitespace-nowrap">
            TARGET LOCK
          </div>
        )}
      </div>

      {/* Respawn Overlay (Multiplayer) */}
      {hud.respawnSec > 0 && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/55">
          <div className="bg-[#080E18] border border-rose-500/60 rounded-xl px-6 py-4 text-center">
            <div className="font-display text-xl font-bold text-rose-400">TAGGED OUT</div>
            <div className="font-mono-num text-sm text-slate-200 mt-1">
              Respawning in {hud.respawnSec}s...
            </div>
          </div>
        </div>
      )}

      {/* Bottom HUD Bar: Zero overlap between Ammo/Reload/Cover and FIRE trigger */}
      <div className="absolute bottom-3 inset-x-3 flex items-end justify-between gap-2 pointer-events-none">
        <div className="flex flex-wrap items-end gap-2 max-w-[calc(100vw-108px)] pointer-events-auto">
          <div className="bg-[#080E18]/90 border border-slate-700/80 rounded-lg px-3 py-2 min-w-[130px] sm:min-w-[165px]">
            <div className="text-[10px] sm:text-[11px] uppercase tracking-wider text-cyan-300 font-display font-bold truncate">
              {blasterStats.chassisName}
            </div>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span className="font-mono-num text-xl sm:text-2xl font-bold text-white">
                {hud.ammo}
              </span>
              <span className="font-mono-num text-xs text-slate-400">/ {hud.magSize}</span>
            </div>
          </div>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Reload Blaster [R]"
            onClick={(e) => {
              e.currentTarget.blur();
              controlsRef.current?.reload();
            }}
            className="h-11 px-3 rounded-lg bg-[#080E18]/90 border border-slate-700 text-xs font-semibold text-slate-100 hover:border-cyan-500 flex items-center gap-1.5"
          >
            <RotateCw className="w-4 h-4 text-cyan-400" />
            Reload
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Hold to Take Cover [C]"
            onPointerDown={() => controlsRef.current?.setCover(true)}
            onPointerUp={() => controlsRef.current?.setCover(false)}
            onPointerLeave={() => controlsRef.current?.setCover(false)}
            className={`h-11 px-3 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition ${
              hud.inCover
                ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                : 'bg-[#080E18]/90 border-slate-700 text-slate-100 hover:border-cyan-500'
            }`}
          >
            <Shield className="w-4 h-4" />
            Cover
          </button>
        </div>

        {/* Bottom-Right Mobile Thumb Trigger */}
        <div className="pointer-events-auto shrink-0">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Fire Laser Blaster"
            onPointerDown={(e) => {
              e.stopPropagation();
              controlsRef.current?.fireStart();
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              controlsRef.current?.fireEnd();
            }}
            onPointerLeave={() => controlsRef.current?.fireEnd()}
            className="w-18 h-18 sm:w-20 sm:h-20 rounded-full bg-cyan-500/90 active:scale-95 border-4 border-cyan-300 text-slate-950 font-display font-bold text-sm tracking-wider shadow-lg flex items-center justify-center"
          >
            FIRE
          </button>
        </div>
      </div>
    </div>
  );
};
