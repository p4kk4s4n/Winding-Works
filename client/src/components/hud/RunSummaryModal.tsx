import React from 'react';
import { Award, RotateCcw, Sparkles } from 'lucide-react';
import { useGameStore } from '../../store/useGameStore';

export const RunSummaryModal: React.FC = () => {
  const snapshot = useGameStore((s) => s.snapshot);
  const progression = useGameStore((s) => s.progression);
  const returnToLobby = useGameStore((s) => s.returnToLobby);

  if (!snapshot || snapshot.phase !== 'gameover') return null;

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="max-w-md w-full rounded-3xl bg-[#1c1411] border border-amber-500/40 p-6 text-center shadow-2xl">
        <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center mx-auto mb-3">
          <Award className="w-6 h-6 text-amber-300" />
        </div>
        <h2 className="text-2xl font-black text-amber-50">Shift Complete</h2>
        <p className="text-sm text-amber-200/75 mt-1">
          The Service Lift pulled up at Floor {snapshot.floor}.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3 text-left">
          <div className="p-3 rounded-xl bg-black/40 border border-amber-500/20">
            <div className="text-[11px] text-amber-200/70">Floors Cleared</div>
            <div className="text-xl font-black text-amber-100">
              {snapshot.runStats.floorsCleared}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-black/40 border border-amber-500/20">
            <div className="text-[11px] text-amber-200/70">Cores Wound</div>
            <div className="text-xl font-black text-emerald-300">
              {snapshot.runStats.coresCompleted}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-black/40 border border-amber-500/20">
            <div className="text-[11px] text-amber-200/70">Spark Shards Earned</div>
            <div className="text-xl font-black text-amber-300 flex items-center gap-1">
              <Sparkles className="w-4 h-4" />+{snapshot.runStats.sparkShardsEarned}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-black/40 border border-amber-500/20">
            <div className="text-[11px] text-amber-200/70">Total Spark Shards</div>
            <div className="text-xl font-black text-amber-100">
              {progression.sparkShards}
            </div>
          </div>
        </div>

        <button
          onClick={returnToLobby}
          className="mt-6 w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-black"
        >
          <RotateCcw className="w-4 h-4" />
          Return to Workshop Lobby
        </button>
      </div>
    </div>
  );
};
