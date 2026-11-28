import React, { useEffect, useState } from 'react';
import { useGameStore } from '../../store/useGameStore';

export const SkillCheckOverlay: React.FC = () => {
  const activeSkillCheck = useGameStore((s) => s.activeSkillCheck);
  const feedback = useGameStore((s) => s.skillCheckFeedback);
  const submitSkillCheck = useGameStore((s) => s.submitSkillCheck);

  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!activeSkillCheck) return;
    let rafId = 0;

    const tick = () => {
      const elapsed = Date.now() - activeSkillCheck.startedAt;
      const frac = elapsed / activeSkillCheck.durationMs;
      if (frac >= 1) {
        submitSkillCheck('fail');
        return;
      }
      setProgress(frac);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [activeSkillCheck, submitSkillCheck]);

  const triggerHit = () => {
    if (!activeSkillCheck) return;
    const { safeStart, safeSize, perfectStart, perfectSize } = activeSkillCheck;
    if (progress >= perfectStart && progress <= perfectStart + perfectSize) {
      submitSkillCheck('perfect');
    } else if (progress >= safeStart && progress <= safeStart + safeSize) {
      submitSkillCheck('good');
    } else {
      submitSkillCheck('fail');
    }
  };

  useEffect(() => {
    if (!activeSkillCheck) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        triggerHit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!activeSkillCheck && !feedback) return null;

  if (!activeSkillCheck && feedback) {
    return (
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div
          className={`px-5 py-2 rounded-full font-black text-lg shadow-xl border ${
            feedback === 'perfect'
              ? 'bg-amber-400 text-black border-amber-200'
              : feedback === 'good'
                ? 'bg-emerald-500 text-black border-emerald-200'
                : 'bg-rose-600 text-white border-rose-300'
          }`}
        >
          {feedback === 'perfect'
            ? 'PERFECT +10%!'
            : feedback === 'good'
              ? 'GREAT WIND!'
              : 'CLANG! UNRAVELED ALERTED!'}
        </div>
      </div>
    );
  }

  if (!activeSkillCheck) return null;

  const radius = 56;
  const circ = 2 * Math.PI * radius;
  const safeOffset = -activeSkillCheck.safeStart * circ;
  const safeLen = activeSkillCheck.safeSize * circ;
  const perfOffset = -activeSkillCheck.perfectStart * circ;
  const perfLen = activeSkillCheck.perfectSize * circ;
  const needleDeg = progress * 360;

  return (
    <div
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        triggerHit();
      }}
      className="absolute inset-0 flex items-center justify-center bg-black/25 backdrop-blur-[1px] cursor-pointer z-30 touch-none"
    >
      <div className="relative flex flex-col items-center">
        <svg width="160" height="160" viewBox="0 0 160 160" className="-rotate-90">
          <circle
            cx="80"
            cy="80"
            r={radius}
            fill="rgba(18,14,12,0.8)"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="12"
          />
          {/* Safe Zone */}
          <circle
            cx="80"
            cy="80"
            r={radius}
            fill="none"
            stroke="#e5e7eb"
            strokeWidth="12"
            strokeDasharray={`${safeLen} ${circ}`}
            strokeDashoffset={safeOffset}
          />
          {/* Gold Perfect Zone */}
          <circle
            cx="80"
            cy="80"
            r={radius}
            fill="none"
            stroke="#fbbf24"
            strokeWidth="14"
            strokeDasharray={`${perfLen} ${circ}`}
            strokeDashoffset={perfOffset}
          />
        </svg>

        {/* Rotating Needle */}
        <div
          className="absolute inset-0 flex items-center justify-center pointer-events-none"
          style={{ transform: `rotate(${needleDeg}deg)` }}
        >
          <div className="w-1 h-16 bg-rose-500 rounded-full -translate-y-7 shadow-[0_0_8px_#f43f5e]" />
        </div>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            triggerHit();
          }}
          className="mt-3 px-8 py-3 rounded-full bg-amber-500 active:bg-amber-300 border-2 border-amber-200 text-sm font-black text-[#1b120d] shadow-2xl"
        >
          TAP! <span className="hidden sm:inline font-bold opacity-80">(or SPACE)</span>
        </button>
      </div>
    </div>
  );
};
