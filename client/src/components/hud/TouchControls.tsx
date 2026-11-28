import React, { useEffect, useRef, useState } from 'react';
import { liveSceneBridge, useGameStore } from '../../store/useGameStore';

export const TouchControls: React.FC = () => {
  const touchControlsMode = useGameStore((s) => s.touchControlsMode);
  const snapshot = useGameStore((s) => s.snapshot);
  const triggerAbility = useGameStore((s) => s.triggerAbility);

  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [crouching, setCrouching] = useState(false);
  const padRef = useRef<HTMLDivElement>(null);
  const lookLastRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const hasTouch =
      'ontouchstart' in window || (navigator.maxTouchPoints ?? 0) > 0;
    setIsTouchDevice(hasTouch);
  }, []);

  const enabled =
    touchControlsMode === 'on' || (touchControlsMode === 'auto' && isTouchDevice);

  if (!enabled || !snapshot) return null;
  if (
    snapshot.phase === 'intermission_vote' ||
    snapshot.phase === 'intermission_shop' ||
    snapshot.phase === 'gameover'
  ) {
    return null;
  }

  const updateStick = (clientX: number, clientY: number) => {
    const rect = padRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width / 2 - 14;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobOffset({ x: dx, y: dy });
    liveSceneBridge.touchMove.x = dx / maxR;
    liveSceneBridge.touchMove.z = dy / maxR;
  };

  const resetStick = () => {
    setKnobOffset({ x: 0, y: 0 });
    liveSceneBridge.touchMove.x = 0;
    liveSceneBridge.touchMove.z = 0;
  };

  const toggleCrouch = () => {
    const next = !crouching;
    setCrouching(next);
    liveSceneBridge.touchCrouch = next;
  };

  return (
    <>
      {/* Right-half touch-drag camera look zone */}
      <div
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          lookLastRef.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          if (!lookLastRef.current) return;
          const dx = e.clientX - lookLastRef.current.x;
          const dy = e.clientY - lookLastRef.current.y;
          lookLastRef.current = { x: e.clientX, y: e.clientY };
          liveSceneBridge.cameraYaw -= dx * 0.006;
          liveSceneBridge.cameraPitch = Math.max(
            0.22,
            Math.min(1.08, liveSceneBridge.cameraPitch + dy * 0.0045)
          );
        }}
        onPointerUp={() => {
          lookLastRef.current = null;
        }}
        onPointerCancel={() => {
          lookLastRef.current = null;
        }}
        className="absolute top-16 right-0 bottom-44 w-1/2 z-10 touch-none"
      />

      <div className="pointer-events-none absolute inset-x-0 bottom-20 sm:bottom-24 flex items-end justify-between px-5 z-20">
        {/* Left Virtual Thumbstick */}
        <div
          ref={padRef}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            updateStick(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (e.buttons > 0 || e.pointerType === 'touch') {
              updateStick(e.clientX, e.clientY);
            }
          }}
          onPointerUp={resetStick}
          onPointerCancel={resetStick}
          className="pointer-events-auto relative w-28 h-28 rounded-full bg-black/45 border-2 border-amber-400/40 backdrop-blur-sm flex items-center justify-center"
        >
          <div
            className="w-12 h-12 rounded-full bg-amber-400/80 shadow-lg"
            style={{
              transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
            }}
          />
        </div>

        {/* Right Action Buttons */}
        <div className="pointer-events-auto grid grid-cols-2 gap-2">
          <button
            onPointerDown={() => {
              liveSceneBridge.touchSprint = true;
            }}
            onPointerUp={() => {
              liveSceneBridge.touchSprint = false;
            }}
            onPointerCancel={() => {
              liveSceneBridge.touchSprint = false;
            }}
            className="w-16 h-14 rounded-full bg-sky-500/75 active:bg-sky-400 border border-sky-200/50 text-white font-black text-[11px] shadow-lg"
          >
            SPRINT
          </button>
          <button
            onPointerDown={() => {
              liveSceneBridge.touchInteract = true;
            }}
            onPointerUp={() => {
              liveSceneBridge.touchInteract = false;
            }}
            onPointerCancel={() => {
              liveSceneBridge.touchInteract = false;
            }}
            className="w-16 h-14 rounded-full bg-emerald-500/75 active:bg-emerald-400 border border-emerald-200/50 text-black font-black text-[11px] shadow-lg"
          >
            CRANK
          </button>
          <button
            onClick={toggleCrouch}
            className={`py-2 rounded-full border font-black text-[11px] shadow-lg ${
              crouching
                ? 'bg-sky-400 text-black border-sky-200'
                : 'bg-slate-700/80 text-slate-100 border-slate-400/40'
            }`}
          >
            CROUCH
          </button>
          <button
            onClick={triggerAbility}
            className="py-2 rounded-full bg-amber-500/85 active:bg-amber-400 border border-amber-200/50 text-black font-black text-[11px] shadow-lg"
          >
            ABILITY
          </button>
        </div>
      </div>
    </>
  );
};
