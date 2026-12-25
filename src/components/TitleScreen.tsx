import React from 'react';
import {Award, Crosshair, Users, Wrench} from 'lucide-react';
import type {PlayerProfile} from '../game/types';
import {BlasterPreview3D} from './BlasterPreview3D';
import {PWAInstallButton} from './PWAInstallButton';

interface TitleScreenProps {
  profile: PlayerProfile;
  onStartSolo: () => void;
  onOpenMultiplayer: () => void;
  onOpenArmory: () => void;
  onOpenPass: () => void;
  onOpenAndroidGuide: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  profile,
  onStartSolo,
  onOpenMultiplayer,
  onOpenArmory,
  onOpenPass,
  onOpenAndroidGuide,
}) => {
  return (
    <div className="relative w-full h-full bg-[#070B12] text-slate-100 overflow-hidden flex flex-col justify-between p-5 sm:p-8">
      {/* Background Subtle Radial Glow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 68% 48%, rgba(6, 182, 212, 0.14), rgba(7, 11, 18, 0.96) 62%)',
        }}
      />

      {/* Top Row: Player Summary & Android/PWA Install */}
      <div className="relative z-10 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-xs text-slate-400">
          <span className="font-display font-bold text-slate-100 tracking-wide">
            {profile.callsign}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-num text-cyan-300">Tier {profile.level}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-num">{profile.bestSoloScore} Best</span>
        </div>

        <PWAInstallButton onOpenAndroidGuide={onOpenAndroidGuide} />
      </div>

      {/* Main Split Stage: Left Title Lockup + CTAs | Right 3D Blaster Showcase */}
      <div className="relative z-10 flex-1 grid grid-cols-1 lg:grid-cols-12 items-center gap-6 my-2 min-h-0">
        {/* Left Calm Negative-Space Column */}
        <div className="lg:col-span-5 flex flex-col items-start max-w-lg">
          {/* Custom SVG Emblem Lockup */}
          <svg
            viewBox="0 0 360 88"
            className="w-72 sm:w-80 h-auto mb-3"
            role="img"
            aria-label="Light Wars AR"
          >
            <g fill="none" stroke="#22D3EE" strokeWidth="2.5">
              <circle cx="34" cy="44" r="24" strokeOpacity="0.4" />
              <polygon points="34,20 50,44 34,68 18,44" stroke="#22D3EE" />
              <circle cx="34" cy="44" r="5" fill="#F59E0B" stroke="none" />
            </g>
            <text
              x="76"
              y="44"
              fill="#F8FAFC"
              fontFamily="Chakra Petch, sans-serif"
              fontWeight="700"
              fontSize="30"
              letterSpacing="2"
            >
              LIGHT WARS
            </text>
            <text
              x="78"
              y="68"
              fill="#22D3EE"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="700"
              fontSize="13"
              letterSpacing="4"
            >
              AR LASER TAG PARTY
            </text>
          </svg>

          <p className="text-sm text-slate-300 leading-relaxed max-w-md">
            Your smartphone becomes an AR laser blaster. Pivot safely in open indoor spaces, track
            opponents via camera vision, and recharge your Visor Shield behind real cover.
          </p>

          {/* Primary Actions (Clean 3-4 tactical buttons) */}
          <div className="mt-6 w-full max-w-sm flex flex-col gap-2.5">
            <button
              type="button"
              data-start="true"
              onClick={onStartSolo}
              className="w-full rounded-lg bg-cyan-500 px-5 py-3.5 font-display text-base font-bold tracking-wider text-slate-950 hover:bg-cyan-400 active:scale-[0.99] transition flex items-center justify-between"
            >
              <span className="flex items-center gap-2.5">
                <Crosshair className="w-5 h-5" />
                SOLO DRONES
              </span>
              <span className="font-mono-num text-xs font-bold opacity-80">PVE AR</span>
            </button>

            <button
              type="button"
              onClick={onOpenMultiplayer}
              className="w-full rounded-lg border border-cyan-500/45 bg-[#0E1522] px-5 py-3 font-display text-sm font-bold tracking-wider text-white hover:border-cyan-400 transition flex items-center justify-between"
            >
              <span className="flex items-center gap-2.5">
                <Users className="w-4 h-4 text-cyan-400" />
                MULTIPLAYER AR
              </span>
              <span className="font-mono-num text-xs text-slate-400">FFA 4P / TEAMS 6P</span>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onOpenArmory}
                className="rounded-lg border border-slate-700/80 bg-[#0E1522] px-4 py-2.5 font-display text-xs font-bold tracking-wider text-slate-100 hover:border-cyan-500/60 transition flex items-center justify-center gap-2"
              >
                <Wrench className="w-4 h-4 text-cyan-400" />
                GUNSMITH
              </button>

              <button
                type="button"
                onClick={onOpenPass}
                className="rounded-lg border border-slate-700/80 bg-[#0E1522] px-4 py-2.5 font-display text-xs font-bold tracking-wider text-slate-100 hover:border-amber-400/60 transition flex items-center justify-center gap-2"
              >
                <Award className="w-4 h-4 text-amber-400" />
                SHAKA PASS
              </button>
            </div>
          </div>
        </div>

        {/* Right 3D Blaster Centerpiece */}
        <div className="lg:col-span-7 h-56 sm:h-72 lg:h-[420px] w-full relative">
          <BlasterPreview3D loadout={profile.loadout} interactive={false} />
        </div>
      </div>

      {/* Bottom Safe Margin: Flat Single-Line Control Hint & Safety Note */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
        <span>Drag or WASD Aim · Space / Tap Fire · R Reload · C Cover · P Pause</span>
        <span>Play stationary in clear indoor spaces · 18+ safety advisory</span>
      </div>
    </div>
  );
};
