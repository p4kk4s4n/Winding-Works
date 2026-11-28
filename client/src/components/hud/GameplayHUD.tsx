import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Coins,
  Eye,
  Heart,
  Moon,
  Settings,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import { CHARACTERS, SHOP_ITEMS } from '../../../../shared/gameData';
import { isTouchLayoutActive, useGameStore } from '../../store/useGameStore';

export const GameplayHUD: React.FC = () => {
  const snapshot = useGameStore((s) => s.snapshot);
  const myId = useGameStore((s) => s.myId);
  const triggerAbility = useGameStore((s) => s.triggerAbility);
  const useItem = useGameStore((s) => s.useItem);
  const cycleSpectator = useGameStore((s) => s.cycleSpectator);
  const spectateTargetId = useGameStore((s) => s.spectateTargetId);
  const muted = useGameStore((s) => s.muted);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const mouseLookActive = useGameStore((s) => s.mouseLookActive);
  const pickupToast = useGameStore((s) => s.pickupToast);
  const setSettingsOpen = useGameStore((s) => s.setSettingsOpen);
  const touchControlsMode = useGameStore((s) => s.touchControlsMode);
  const detectedTouch = useGameStore((s) => s.detectedTouch);
  const touchActive = isTouchLayoutActive(touchControlsMode, detectedTouch);

  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 120);
    return () => clearInterval(id);
  }, []);

  if (!snapshot) return null;
  const me = snapshot.players.find((p) => p.id === myId);
  if (!me) return null;

  const charDef = CHARACTERS[me.characterId];
  const completedCores = snapshot.cores.filter((c) => c.completed).length;
  const totalCores = snapshot.cores.length;
  const panicSec =
    snapshot.phase === 'panic' && snapshot.panicEndsAt
      ? Math.max(0, Math.ceil((snapshot.panicEndsAt - now) / 1000))
      : null;

  const isExhausted = (me.exhaustedUntil ?? 0) > now;
  const staminaPct = Math.max(
    0,
    Math.min(100, (me.stamina / Math.max(1, me.maxStamina)) * 100)
  );

  const aliveOthers = snapshot.players.filter((p) => p.alive);
  const spectated =
    aliveOthers.find((p) => p.id === spectateTargetId) ?? aliveOthers[0];

  const toggleMouseLook = () => {
    const canvas = document.querySelector('canvas');
    if (!canvas) return;
    if (document.pointerLockElement === canvas) {
      document.exitPointerLock();
    } else {
      canvas.requestPointerLock?.();
    }
  };

  return (
    <div className="pointer-events-none safe-inset absolute inset-0 flex flex-col justify-between p-2.5 sm:p-4 z-20">
      {/* Top Row: Floor / Cores (+ compact Mobile Status) / Panic Banner / Camera + Audio + Settings */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-1.5 items-start">
          <div className="rounded-2xl bg-[#1a1310]/85 border border-amber-500/35 px-3 py-1.5 sm:px-3.5 sm:py-2 backdrop-blur-md shadow-xl">
            <div className="flex items-center gap-2 sm:gap-3 text-[11px] sm:text-sm font-bold text-amber-100">
              <span>Fl {snapshot.floor}</span>
              <span className="text-amber-500/60">•</span>
              <span className="inline-flex items-center gap-1 text-emerald-300">
                <Wrench className="w-3.5 h-3.5" />
                {completedCores}/{totalCores}
              </span>
              <span className="text-amber-500/60">•</span>
              <span className="inline-flex items-center gap-1 text-amber-300">
                <Coins className="w-3.5 h-3.5" />
                {me.brassTokens}
              </span>
            </div>
            {snapshot.isBlackout && (
              <div className="mt-1 inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold text-sky-300">
                <Moon className="w-3 h-3" /> BLACKOUT — Sweep camera to aim light!
              </div>
            )}
          </div>

          {/* Compact Top-Left Hearts + Stamina Card for Touch/Tablet Mode (keeps bottom clear) */}
          {touchActive && (
            <div className="rounded-2xl bg-[#1a1310]/85 border border-amber-500/35 px-3 py-1.5 backdrop-blur-md shadow-xl min-w-[185px] sm:min-w-[215px]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold text-amber-200">{charDef.name}</span>
                  {me.isCrouching && (
                    <span className="px-1 py-0.5 rounded bg-sky-500/25 border border-sky-400/50 text-[8px] font-black text-sky-200 uppercase">
                      Sneak
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-0.5">
                  {Array.from({ length: me.maxHearts }).map((_, i) => (
                    <Heart
                      key={i}
                      className={`w-3.5 h-3.5 ${
                        i < me.hearts ? 'fill-rose-500 text-rose-500' : 'text-rose-900/60'
                      }`}
                    />
                  ))}
                </div>
              </div>
              <div className="mt-1 flex items-center gap-2">
                <div className="flex-1 h-2 rounded-full bg-black/60 overflow-hidden border border-amber-500/25">
                  <div
                    className={`h-full transition-all duration-75 ${
                      isExhausted
                        ? 'bg-gradient-to-r from-rose-600 to-amber-500 animate-pulse'
                        : 'bg-gradient-to-r from-amber-400 to-emerald-400'
                    }`}
                    style={{ width: `${staminaPct}%` }}
                  />
                </div>
                <span
                  className={`text-[9px] font-bold tabular-nums ${
                    isExhausted ? 'text-rose-300 animate-pulse' : 'text-amber-100/85'
                  }`}
                >
                  {isExhausted ? 'WINDED' : `${Math.round(me.stamina)}`}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Center Panic or Pickup Banner */}
        <div className="flex flex-col items-center gap-1.5">
          {panicSec !== null && (
            <div className="rounded-2xl bg-rose-950/90 border-2 border-rose-400 px-3 sm:px-4 py-1.5 sm:py-2 text-center shadow-2xl animate-pulse">
              <div className="flex items-center justify-center gap-1.5 text-rose-200 font-black text-xs sm:text-base uppercase">
                <AlertTriangle className="w-4 h-4 text-amber-300" />
                Panic: {panicSec}s
              </div>
              <div className="text-[10px] sm:text-[11px] text-rose-100">
                Race back into the Brass Service Lift!
              </div>
            </div>
          )}

          {pickupToast && (
            <div className="rounded-full bg-emerald-950/90 border border-emerald-400 px-3 sm:px-4 py-1 text-[11px] sm:text-xs font-black text-emerald-200 shadow-lg">
              {pickupToast}
            </div>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          {!touchActive && (
            <button
              onClick={toggleMouseLook}
              title="Toggle Mouse-Look Camera (L)"
              className={`px-2.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1 ${
                mouseLookActive
                  ? 'bg-emerald-500 text-black border-emerald-300'
                  : 'bg-[#1a1310]/85 border-amber-500/35 text-amber-200 hover:bg-amber-500/20'
              }`}
            >
              <Camera className="w-4 h-4" />
              <span className="hidden sm:inline">{mouseLookActive ? 'Mouse Lock ON' : 'Cam [L]'}</span>
            </button>
          )}
          <button
            onClick={toggleMute}
            className="p-2 rounded-xl bg-[#1a1310]/85 border border-amber-500/35 text-amber-200 hover:bg-amber-500/20"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            onClick={() => setSettingsOpen(true)}
            className="p-2 rounded-xl bg-[#1a1310]/85 border border-amber-500/35 text-amber-200 hover:bg-amber-500/20"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Spectator Follow-Cam Banner when eliminated */}
      {!me.alive && (
        <div className="pointer-events-auto self-center rounded-2xl bg-[#1a1310]/90 border border-rose-400/50 px-4 py-2.5 text-center shadow-xl">
          <div className="text-xs font-bold uppercase tracking-wider text-rose-300">
            Eliminated — Spectator Follow-Cam
          </div>
          <div className="mt-1 flex items-center justify-center gap-3 text-sm text-amber-100">
            <span className="inline-flex items-center gap-1">
              <Eye className="w-4 h-4 text-sky-300" />
              Watching: <strong>{spectated?.name ?? 'None'}</strong>
            </span>
            {aliveOthers.length > 1 && (
              <button
                onClick={cycleSpectator}
                className="px-2.5 py-1 rounded-lg bg-amber-500/25 hover:bg-amber-500/40 text-xs font-bold text-amber-100"
              >
                Next Teammate
              </button>
            )}
          </div>
        </div>
      )}

      {/* Desktop Bottom Row (hidden when TouchControls handles bottom hotbar/actions) */}
      {!touchActive ? (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="rounded-2xl bg-[#1a1310]/88 border border-amber-500/35 px-3.5 py-2.5 backdrop-blur-md shadow-xl min-w-[245px]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-amber-200">{charDef.name}</span>
                {me.isCrouching && (
                  <span className="px-1.5 py-0.5 rounded bg-sky-500/25 border border-sky-400/50 text-[9px] font-black text-sky-200 uppercase">
                    Crouching (Stealth)
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1">
                {Array.from({ length: me.maxHearts }).map((_, i) => (
                  <Heart
                    key={i}
                    className={`w-4 h-4 ${
                      i < me.hearts
                        ? 'fill-rose-500 text-rose-500'
                        : 'text-rose-900/60'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Responsive Stamina Bar */}
            <div className="mt-2">
              <div className="flex justify-between text-[10px] mb-0.5">
                <span className={isExhausted ? 'text-rose-300 font-black animate-pulse' : 'text-amber-200/75'}>
                  {isExhausted ? 'WINDED!' : 'Stamina (Shift)'}
                </span>
                <span className="text-amber-100 font-semibold">
                  {Math.round(me.stamina)}/{Math.round(me.maxStamina)}
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-black/55 overflow-hidden border border-amber-500/20">
                <div
                  className={`h-full transition-all duration-75 ${
                    isExhausted
                      ? 'bg-gradient-to-r from-rose-600 to-amber-500 animate-pulse'
                      : 'bg-gradient-to-r from-amber-400 to-emerald-400'
                  }`}
                  style={{ width: `${staminaPct}%` }}
                />
              </div>
            </div>

            <div className="mt-1.5 text-[10px] text-amber-200/70">
              <strong>Right-Drag</strong> / <strong>L</strong> Look • <strong>Scroll</strong> Zoom •{' '}
              <strong>C / Ctrl</strong> Crouch • <strong>E</strong> Crank
            </div>
          </div>

          {/* Ability + 3-Slot Consumable Bar */}
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              disabled={!me.alive || charDef.abilityType === 'passive' || me.abilityCooldown > 0}
              onClick={triggerAbility}
              className="px-3 py-2 rounded-xl bg-[#1a1310]/90 border border-amber-500/40 hover:border-amber-300 disabled:opacity-50 text-left min-w-[120px] shadow-lg"
            >
              <div className="flex items-center justify-between text-[10px] font-bold text-amber-300 uppercase">
                <span className="inline-flex items-center gap-1">
                  <Zap className="w-3 h-3" /> Q: {charDef.abilityName}
                </span>
              </div>
              <div className="text-xs font-bold text-amber-50 mt-0.5">
                {charDef.abilityType === 'passive'
                  ? 'Passive'
                  : charDef.abilityType === 'toggle'
                    ? me.lumaGlow
                      ? 'GLOW ON'
                      : 'DIM MODE'
                    : me.abilityCooldown > 0
                      ? `${Math.ceil(me.abilityCooldown)}s`
                      : 'Ready'}
              </div>
            </button>

            {me.inventory.map((itemId, idx) => {
              const item = itemId ? SHOP_ITEMS[itemId] : null;
              return (
                <button
                  key={idx}
                  disabled={!me.alive || !item}
                  onClick={() => useItem(idx)}
                  className="w-16 h-14 rounded-xl bg-[#1a1310]/90 border border-amber-500/35 hover:border-amber-300 disabled:opacity-45 flex flex-col items-center justify-center p-1 text-center shadow-lg"
                >
                  <span className="text-[9px] text-amber-300/75 font-bold">[{idx + 1}]</span>
                  <span className="text-[10px] font-semibold text-amber-100 leading-tight line-clamp-2">
                    {item ? item.name : 'Empty'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="h-1" />
      )}
    </div>
  );
};
