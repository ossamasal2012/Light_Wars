import React from 'react';
import {Play, RotateCcw, Trophy, XCircle} from 'lucide-react';
import type {MatchResultSnapshot} from '../game/types';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onQuitToTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  onResume,
  onRestart,
  onQuitToTitle,
}) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-sm rounded-xl border border-slate-700 bg-[#0E1522] p-6 text-center">
        <h2 className="font-display text-2xl font-bold tracking-wide text-white">MATCH PAUSED</h2>
        <p className="mt-1 text-xs text-slate-400">
          Stay stationary and aware of your physical surroundings.
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full rounded-lg bg-cyan-500 py-3 font-display text-sm font-bold tracking-wider text-slate-950 hover:bg-cyan-400 flex items-center justify-center gap-2"
          >
            <Play className="w-4 h-4" />
            RESUME MATCH
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 py-3 font-display text-sm font-bold tracking-wider text-slate-100 hover:border-cyan-500/60 flex items-center justify-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            RESTART
          </button>
          <button
            type="button"
            onClick={onQuitToTitle}
            className="w-full rounded-lg border border-slate-800 bg-transparent py-2.5 text-xs font-semibold text-slate-400 hover:text-white"
          >
            RETURN TO BASE
          </button>
        </div>
      </div>
    </div>
  );
};

interface GameOverModalProps {
  result: MatchResultSnapshot;
  onPlayAgain: () => void;
  onQuitToTitle: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  result,
  onPlayAgain,
  onQuitToTitle,
}) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-md rounded-xl border border-slate-700 bg-[#0E1522] p-6">
        <div className="flex items-center gap-3">
          {result.victory ? (
            <div className="w-11 h-11 rounded-lg bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-amber-400">
              <Trophy className="w-6 h-6" />
            </div>
          ) : (
            <div className="w-11 h-11 rounded-lg bg-rose-500/20 border border-rose-400/50 flex items-center justify-center text-rose-400">
              <XCircle className="w-6 h-6" />
            </div>
          )}
          <div>
            <h2 className="font-display text-2xl font-bold text-white">{result.title}</h2>
            <p className="text-xs text-slate-400">
              {result.teamSummary ||
                (result.mode === 'solo_drones'
                  ? `Solo Drones · ${result.wavesCleared} waves cleared`
                  : 'Multiplayer Arena Summary')}
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2.5">
          <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-3">
            <div className="text-[10px] uppercase text-slate-400">Score</div>
            <div className="font-mono-num text-xl font-bold text-white mt-0.5">{result.score}</div>
          </div>
          <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-3">
            <div className="text-[10px] uppercase text-slate-400">Tags</div>
            <div className="font-mono-num text-xl font-bold text-cyan-300 mt-0.5">{result.tags}</div>
          </div>
          <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-3">
            <div className="text-[10px] uppercase text-slate-400">Shaka XP</div>
            <div className="font-mono-num text-xl font-bold text-amber-300 mt-0.5">
              +{result.xpEarned}
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between text-xs text-slate-400 font-mono-num">
          <span>Best: {result.bestScore}</span>
          <span>Accuracy: {result.accuracyPct}%</span>
          <span>Duration: {result.durationSec}s</span>
        </div>

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="flex-1 rounded-lg bg-cyan-500 py-3 font-display text-sm font-bold tracking-wider text-slate-950 hover:bg-cyan-400"
          >
            PLAY AGAIN
          </button>
          <button
            type="button"
            onClick={onQuitToTitle}
            className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-xs font-semibold text-slate-200 hover:border-cyan-500/60"
          >
            BASE
          </button>
        </div>
      </div>
    </div>
  );
};
