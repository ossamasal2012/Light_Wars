import React, {useState} from 'react';
import {ArrowLeft, Lock} from 'lucide-react';
import {
  BEAM_COLORS,
  BLASTER_CHASSIS,
  BLASTER_FINISHES,
  BLASTER_PARTS,
  computeBlasterStats,
} from '../game/blasters';
import type {BlasterLoadout, BlasterPartSlot, PlayerProfile} from '../game/types';
import {BlasterPreview3D} from './BlasterPreview3D';

interface ArmoryScreenProps {
  profile: PlayerProfile;
  onUpdateLoadout: (loadout: BlasterLoadout) => void;
  onBack: () => void;
}

const PART_SLOTS: Array<{id: BlasterPartSlot; label: string}> = [
  {id: 'optic', label: 'Optic'},
  {id: 'emitter', label: 'Emitter'},
  {id: 'grip', label: 'Grip'},
  {id: 'laser', label: 'Laser'},
  {id: 'cell', label: 'Power Cell'},
];

export const ArmoryScreen: React.FC<ArmoryScreenProps> = ({
  profile,
  onUpdateLoadout,
  onBack,
}) => {
  const [activeTab, setActiveTab] = useState<'chassis' | BlasterPartSlot | 'cosmetics'>('chassis');
  const loadout = profile.loadout;
  const stats = computeBlasterStats(loadout);

  const isUnlocked = (id: string, tier: number) =>
    profile.unlockedIds.includes(id) || profile.level >= tier;

  const setPart = (slot: BlasterPartSlot, partId: string) => {
    const keyMap: Record<BlasterPartSlot, keyof BlasterLoadout> = {
      optic: 'opticId',
      emitter: 'emitterId',
      grip: 'gripId',
      laser: 'laserId',
      cell: 'cellId',
    };
    onUpdateLoadout({...loadout, [keyMap[slot]]: partId});
  };

  const getEquippedPartId = (slot: BlasterPartSlot): string => {
    const keyMap: Record<BlasterPartSlot, keyof BlasterLoadout> = {
      optic: 'opticId',
      emitter: 'emitterId',
      grip: 'gripId',
      laser: 'laserId',
      cell: 'cellId',
    };
    return loadout[keyMap[slot]];
  };

  return (
    <div className="w-full h-full bg-[#070B12] text-slate-100 overflow-y-auto p-5 sm:p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-800">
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
              <h1 className="font-display text-2xl font-bold text-white">BUILD YOUR BLASTER</h1>
              <p className="text-xs text-slate-400">
                Drag 3D model to inspect · Modular parts update stats and beam live
              </p>
            </div>
          </div>
          <div className="font-mono-num text-xs text-cyan-300">
            Shaka Tier {profile.level}
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Interactive 3D Preview + Stat Bars */}
          <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#0E1522] p-5">
            <div className="flex items-center justify-between">
              <span className="font-display text-lg font-bold text-white">{stats.chassisName}</span>
              <span className="font-mono-num text-xs uppercase text-cyan-300">
                {stats.blasterClass}
              </span>
            </div>

            <div className="h-60 sm:h-68 w-full my-2">
              <BlasterPreview3D loadout={loadout} interactive={true} />
            </div>

            {/* Live Tabular Stat Bars */}
            <div className="space-y-2.5 pt-3 border-t border-slate-800 text-xs">
              {[
                {
                  label: 'Damage',
                  val: `${stats.damage}${stats.pelletsPerShot > 1 ? ` x${stats.pelletsPerShot}` : ''}`,
                  pct: Math.min(100, (stats.damage * stats.pelletsPerShot) / 0.8),
                  color: 'bg-cyan-400',
                },
                {
                  label: 'Fire Rate',
                  val: `${stats.fireRateRpm} RPM`,
                  pct: Math.min(100, stats.fireRateRpm / 7.5),
                  color: 'bg-emerald-400',
                },
                {
                  label: 'Capacity',
                  val: `${stats.magSize} Shots`,
                  pct: Math.min(100, (stats.magSize / 40) * 100),
                  color: 'bg-amber-400',
                },
                {
                  label: 'Shield Break',
                  val: `${stats.shieldBreakMult}x`,
                  pct: Math.min(100, (stats.shieldBreakMult / 2.0) * 100),
                  color: 'bg-sky-400',
                },
                {
                  label: 'Effective Range',
                  val: `${stats.rangeMeters}m`,
                  pct: Math.min(100, (stats.rangeMeters / 65) * 100),
                  color: 'bg-slate-200',
                },
              ].map((row) => (
                <div key={row.label}>
                  <div className="flex justify-between mb-1">
                    <span className="text-slate-400">{row.label}</span>
                    <span className="font-mono-num font-bold text-slate-100">{row.val}</span>
                  </div>
                  <div className="h-1.5 bg-slate-800 rounded-sm overflow-hidden">
                    <div
                      className={`h-full ${row.color} transition-transform duration-200 origin-left`}
                      style={{transform: `scaleX(${row.pct / 100})`}}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Modular Gunsmith Tabs */}
          <div className="lg:col-span-7">
            <div className="flex flex-wrap gap-1.5 p-1 rounded-lg bg-[#0E1522] border border-slate-800">
              <button
                type="button"
                onClick={() => setActiveTab('chassis')}
                className={`px-3 py-2 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                  activeTab === 'chassis'
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Chassis
              </button>
              {PART_SLOTS.map((slot) => (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => setActiveTab(slot.id)}
                  className={`px-3 py-2 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                    activeTab === slot.id
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {slot.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setActiveTab('cosmetics')}
                className={`px-3 py-2 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                  activeTab === 'cosmetics'
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Finishes & Beam
              </button>
            </div>

            {/* Chassis Selection */}
            {activeTab === 'chassis' && (
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {BLASTER_CHASSIS.map((ch) => {
                  const unlocked = isUnlocked(ch.id, ch.unlockTier);
                  const equipped = loadout.chassisId === ch.id;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => onUpdateLoadout({...loadout, chassisId: ch.id})}
                      className={`text-left rounded-xl border p-4 transition ${
                        equipped
                          ? 'border-cyan-400 bg-cyan-500/15'
                          : unlocked
                            ? 'border-slate-800 bg-[#0E1522] hover:border-slate-600'
                            : 'border-slate-800/60 bg-slate-950/60 opacity-55 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-display font-bold text-white">{ch.name}</span>
                        {!unlocked ? (
                          <span className="inline-flex items-center gap-1 font-mono-num text-[11px] text-amber-400">
                            <Lock className="w-3 h-3" /> Tier {ch.unlockTier}
                          </span>
                        ) : (
                          <span className="font-mono-num text-[11px] uppercase text-cyan-300">
                            {equipped ? 'EQUIPPED' : ch.blasterClass}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-400">{ch.role}</p>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Modular Part Selection */}
            {PART_SLOTS.some((s) => s.id === activeTab) && (
              <div className="mt-4 grid grid-cols-1 gap-3">
                {BLASTER_PARTS.filter((p) => p.slot === activeTab).map((part) => {
                  const unlocked = isUnlocked(part.id, part.unlockTier);
                  const equipped = getEquippedPartId(part.slot) === part.id;
                  return (
                    <button
                      key={part.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => setPart(part.slot, part.id)}
                      className={`text-left rounded-xl border p-4 transition flex items-center justify-between gap-4 ${
                        equipped
                          ? 'border-cyan-400 bg-cyan-500/15'
                          : unlocked
                            ? 'border-slate-800 bg-[#0E1522] hover:border-slate-600'
                            : 'border-slate-800/60 bg-slate-950/60 opacity-55 cursor-not-allowed'
                      }`}
                    >
                      <div>
                        <div className="font-display font-bold text-white">{part.name}</div>
                        <div className="text-xs text-slate-400 mt-0.5">{part.description}</div>
                      </div>
                      {!unlocked ? (
                        <span className="inline-flex items-center gap-1 font-mono-num text-xs text-amber-400 whitespace-nowrap">
                          <Lock className="w-3.5 h-3.5" /> Tier {part.unlockTier}
                        </span>
                      ) : (
                        <span className="font-mono-num text-xs font-bold text-cyan-300 whitespace-nowrap">
                          {equipped ? 'EQUIPPED' : 'EQUIP'}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Cosmetics: Finishes + Beam Color */}
            {activeTab === 'cosmetics' && (
              <div className="mt-4 space-y-5">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
                    Blaster Finish
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {BLASTER_FINISHES.map((fin) => {
                      const unlocked = isUnlocked(fin.id, fin.unlockTier);
                      const equipped = loadout.finishId === fin.id;
                      return (
                        <button
                          key={fin.id}
                          type="button"
                          disabled={!unlocked}
                          onClick={() => onUpdateLoadout({...loadout, finishId: fin.id})}
                          className={`rounded-xl border p-3.5 flex items-center justify-between transition ${
                            equipped
                              ? 'border-cyan-400 bg-cyan-500/15'
                              : unlocked
                                ? 'border-slate-800 bg-[#0E1522] hover:border-slate-600'
                                : 'border-slate-800/50 bg-slate-950/60 opacity-55'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span
                              className="w-7 h-7 rounded-md border border-slate-600"
                              style={{backgroundColor: fin.primaryHex}}
                            />
                            <span className="text-sm font-semibold text-white">{fin.name}</span>
                          </div>
                          {!unlocked ? (
                            <span className="font-mono-num text-[11px] text-amber-400">
                              Tier {fin.unlockTier}
                            </span>
                          ) : equipped ? (
                            <span className="font-mono-num text-[11px] text-cyan-300">ACTIVE</span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
                    Laser Beam Color
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {BEAM_COLORS.map((beam) => {
                      const unlocked = isUnlocked(beam.id, beam.unlockTier);
                      const equipped = loadout.beamColorId === beam.id;
                      return (
                        <button
                          key={beam.id}
                          type="button"
                          disabled={!unlocked}
                          onClick={() => onUpdateLoadout({...loadout, beamColorId: beam.id})}
                          className={`rounded-xl border p-3 flex items-center gap-2.5 transition ${
                            equipped
                              ? 'border-cyan-400 bg-cyan-500/15'
                              : unlocked
                                ? 'border-slate-800 bg-[#0E1522] hover:border-slate-600'
                                : 'border-slate-800/50 bg-slate-950/60 opacity-55'
                          }`}
                        >
                          <span
                            className="w-4 h-4 rounded-full shrink-0"
                            style={{backgroundColor: beam.hex}}
                          />
                          <span className="text-xs font-semibold text-white truncate">
                            {beam.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
