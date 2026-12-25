import React, {useState} from 'react';
import {ArrowLeft, Check, Gift, Lock} from 'lucide-react';
import {soundEngine} from '../audio/soundEngine';
import {SHAKA_PASS_TIERS} from '../game/rules';
import type {PlayerProfile} from '../game/types';

interface ShakaPassScreenProps {
  profile: PlayerProfile;
  onClaimTier: (tier: number) => void;
  onOpenSupplyDrop: () => string;
  onBack: () => void;
}

export const ShakaPassScreen: React.FC<ShakaPassScreenProps> = ({
  profile,
  onClaimTier,
  onOpenSupplyDrop,
  onBack,
}) => {
  const [dropReveal, setDropReveal] = useState<string | null>(null);

  const nextTierObj = SHAKA_PASS_TIERS.find((t) => t.xpRequired > profile.xp);
  const prevXp =
    SHAKA_PASS_TIERS.filter((t) => t.xpRequired <= profile.xp).slice(-1)[0]?.xpRequired ?? 0;
  const progressPct = nextTierObj
    ? Math.min(100, ((profile.xp - prevXp) / Math.max(1, nextTierObj.xpRequired - prevXp)) * 100)
    : 100;

  const handleOpenCrate = () => {
    if (profile.supplyDrops <= 0) return;
    soundEngine.playUnlockFanfare();
    const msg = onOpenSupplyDrop();
    setDropReveal(msg);
  };

  return (
    <div className="w-full h-full bg-[#070B12] text-slate-100 overflow-y-auto p-5 sm:p-8">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to Title"
              className="w-10 h-10 rounded-lg border border-slate-700 bg-[#0E1522] flex items-center justify-center hover:border-cyan-500"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="font-display text-2xl font-bold text-white">SHAKA PASS</h1>
              <p className="text-xs text-slate-400">
                Earn XP from Solo Drones & Multiplayer matches to unlock blasters and finishes
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={profile.supplyDrops <= 0}
            onClick={handleOpenCrate}
            className="rounded-lg bg-amber-500 px-4 py-2.5 font-display text-xs font-bold tracking-wider text-slate-950 hover:bg-amber-400 disabled:opacity-45 inline-flex items-center gap-2"
          >
            <Gift className="w-4 h-4" />
            OPEN SUPPLY DROP ({profile.supplyDrops})
          </button>
        </div>

        {/* XP Progress Summary */}
        <div className="mt-5 rounded-xl border border-slate-800 bg-[#0E1522] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <div>
              <span className="font-display text-lg font-bold text-cyan-300">
                TIER {profile.level} / 12
              </span>
              <span className="ml-3 font-mono-num text-xs text-slate-400">
                {profile.xp} XP Total
              </span>
            </div>
            <span className="font-mono-num text-xs text-slate-400">
              {nextTierObj
                ? `${nextTierObj.xpRequired - profile.xp} XP to Tier ${nextTierObj.tier}`
                : 'Max Tier Reached'}
            </span>
          </div>
          <div className="mt-3 h-2.5 bg-slate-800 rounded-sm overflow-hidden">
            <div
              className="h-full bg-cyan-400 transition-transform duration-300 origin-left"
              style={{transform: `scaleX(${progressPct / 100})`}}
            />
          </div>
          {dropReveal && (
            <div className="mt-3 rounded-lg border border-amber-500/50 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-200">
              Supply Drop Unlocked: {dropReveal}
            </div>
          )}
        </div>

        {/* Tiers Grid */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {SHAKA_PASS_TIERS.map((tier) => {
            const reached = profile.xp >= tier.xpRequired;
            const claimed = profile.claimedTiers.includes(tier.tier);
            return (
              <div
                key={tier.tier}
                className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                  claimed
                    ? 'border-emerald-500/40 bg-[#0E1522]'
                    : reached
                      ? 'border-cyan-400 bg-cyan-500/10'
                      : 'border-slate-800 bg-slate-950/60 opacity-75'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono-num font-bold text-cyan-300">TIER {tier.tier}</span>
                    <span className="font-mono-num text-slate-400">{tier.xpRequired} XP</span>
                  </div>
                  <div className="mt-1.5 font-display font-bold text-white">
                    {tier.rewardName}
                  </div>
                </div>

                {claimed ? (
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                    <Check className="w-4 h-4" />
                    Unlocked & Claimed
                  </div>
                ) : reached ? (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playUnlockFanfare();
                      onClaimTier(tier.tier);
                    }}
                    className="w-full rounded-lg bg-cyan-500 py-2 font-display text-xs font-bold tracking-wider text-slate-950 hover:bg-cyan-400"
                  >
                    CLAIM REWARD
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                    <Lock className="w-3.5 h-3.5" />
                    Locked
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
