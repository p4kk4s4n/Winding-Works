import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { PERK_CARDS } from '../../../../shared/gameData';
import { useGameStore } from '../../store/useGameStore';

export const CardVoteOverlay: React.FC = () => {
  const snapshot = useGameStore((s) => s.snapshot);
  const myId = useGameStore((s) => s.myId);
  const castVote = useGameStore((s) => s.castVote);

  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, []);

  if (!snapshot || snapshot.phase !== 'intermission_vote' || !snapshot.voteState) {
    return null;
  }

  const { options, votes, endsAt } = snapshot.voteState;
  const myVote = myId ? votes[myId] : undefined;
  const secsLeft = Math.max(0, Math.ceil((endsAt - now) / 1000));

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="max-w-3xl w-full rounded-3xl bg-[#1c1411] border border-amber-500/40 p-6 shadow-2xl text-center">
        <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
          <Sparkles className="w-4 h-4" />
          Floor {snapshot.floor} Cleared — Team Card Vote ({secsLeft}s)
        </div>
        <h2 className="mt-1 text-2xl font-black text-amber-50">
          Choose a Permanent Run Perk
        </h2>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
          {options.map((perkId) => {
            const card = PERK_CARDS[perkId];
            const voteCount = Object.values(votes).filter((v) => v === perkId).length;
            const chosen = myVote === perkId;
            return (
              <button
                key={perkId}
                onClick={() => castVote(perkId)}
                className={`p-4 rounded-2xl border-2 text-left transition flex flex-col justify-between ${
                  chosen
                    ? 'border-amber-400 bg-amber-500/20 scale-[1.02]'
                    : 'border-amber-500/25 bg-black/35 hover:border-amber-400/60'
                }`}
              >
                <div>
                  <span
                    className="inline-block w-3 h-3 rounded-full mb-2"
                    style={{ backgroundColor: card.badgeColor }}
                  />
                  <h3 className="text-base font-black text-amber-100">{card.name}</h3>
                  <p className="mt-1.5 text-xs text-amber-200/80 leading-relaxed">
                    {card.description}
                  </p>
                </div>
                <div className="mt-4 pt-2 border-t border-amber-500/15 flex items-center justify-between text-xs font-bold">
                  <span className="text-amber-300">
                    {voteCount} {voteCount === 1 ? 'Vote' : 'Votes'}
                  </span>
                  {chosen && <span className="text-emerald-300">Selected</span>}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
