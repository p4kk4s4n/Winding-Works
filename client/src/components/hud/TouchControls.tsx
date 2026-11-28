import React, { useEffect, useRef, useState } from 'react';
import { Eye, Footprints, Wrench, Zap } from 'lucide-react';
import { CHARACTERS, SHOP_ITEMS } from '../../../../shared/gameData';
import {
  isTouchLayoutActive,
  liveSceneBridge,
  useGameStore,
} from '../../store/useGameStore';

interface StickVisual {
  active: boolean;
  originX: number;
  originY: number;
  knobX: number;
  knobY: number;
}

const STICK_RADIUS = 50;
const STICK_DEADZONE = 0.12;

export const TouchControls: React.FC = () => {
  const touchControlsMode = useGameStore((s) => s.touchControlsMode);
  const detectedTouch = useGameStore((s) => s.detectedTouch);
  const lobbyDrawerOpen = useGameStore((s) => s.lobbyDrawerOpen);
  const snapshot = useGameStore((s) => s.snapshot);
  const myId = useGameStore((s) => s.myId);
  const triggerAbility = useGameStore((s) => s.triggerAbility);
  const useItem = useGameStore((s) => s.useItem);

  const [sprintOn, setSprintOn] = useState(false);
  const [crouchOn, setCrouchOn] = useState(false);
  const [extractOn, setExtractOn] = useState(false);
  const [stick, setStick] = useState<StickVisual>({
    active: false,
    originX: 0,
    originY: 0,
    knobX: 0,
    knobY: 0,
  });

  const leftZoneRef = useRef<HTMLDivElement>(null);
  const stickPointerIdRef = useRef<number | null>(null);
  const stickOriginRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const camPointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchDistRef = useRef<number | null>(null);

  const enabled = isTouchLayoutActive(touchControlsMode, detectedTouch);

  // Keep UI toggles synced with liveSceneBridge (e.g. movement auto-cancels Extract)
  useEffect(() => {
    const id = window.setInterval(() => {
      setSprintOn(liveSceneBridge.touchSprint);
      setCrouchOn(liveSceneBridge.touchCrouch);
      setExtractOn(liveSceneBridge.touchInteract);
    }, 100);
    return () => window.clearInterval(id);
  }, []);

  // Reset touch state cleanly when phase changes or controls disable
  const phase = snapshot?.phase;
  useEffect(() => {
    liveSceneBridge.touchSprint = false;
    liveSceneBridge.touchCrouch = false;
    liveSceneBridge.touchInteract = false;
    liveSceneBridge.touchMove.x = 0;
    liveSceneBridge.touchMove.z = 0;
    setSprintOn(false);
    setCrouchOn(false);
    setExtractOn(false);
    stickPointerIdRef.current = null;
    camPointersRef.current.clear();
    pinchDistRef.current = null;
    setStick({ active: false, originX: 0, originY: 0, knobX: 0, knobY: 0 });
  }, [phase, enabled]);

  if (!enabled || !snapshot) return null;
  if (
    snapshot.phase === 'intermission_vote' ||
    snapshot.phase === 'intermission_shop' ||
    snapshot.phase === 'gameover' ||
    (snapshot.phase === 'lobby' && lobbyDrawerOpen)
  ) {
    return null;
  }

  const me = snapshot.players.find((p) => p.id === myId);
  const inMatch = snapshot.phase === 'playing' || snapshot.phase === 'panic';
  const charDef = me ? CHARACTERS[me.characterId] : null;
  const now = Date.now();
  const isWinded = Boolean(me && (me.exhaustedUntil ?? 0) > now);

  const nearCore = Boolean(
    me &&
      me.alive &&
      snapshot.phase === 'playing' &&
      snapshot.cores.some(
        (c) => !c.completed && Math.hypot(c.x - me.x, c.z - me.z) <= 2.65
      )
  );

  // Left Floating Thumbstick Handlers
  const updateStickAt = (clientX: number, clientY: number) => {
    const origin = stickOriginRef.current;
    let dx = clientX - origin.x;
    let dy = clientY - origin.y;
    const dist = Math.hypot(dx, dy);
    if (dist > STICK_RADIUS) {
      dx = (dx / dist) * STICK_RADIUS;
      dy = (dy / dist) * STICK_RADIUS;
    }
    const nx = dx / STICK_RADIUS;
    const ny = dy / STICK_RADIUS;
    const normMag = Math.hypot(nx, ny);

    if (normMag < STICK_DEADZONE) {
      liveSceneBridge.touchMove.x = 0;
      liveSceneBridge.touchMove.z = 0;
    } else {
      const scaled = (normMag - STICK_DEADZONE) / (1 - STICK_DEADZONE);
      liveSceneBridge.touchMove.x = (nx / normMag) * scaled;
      liveSceneBridge.touchMove.z = (ny / normMag) * scaled;
      if (scaled > 0.16 && liveSceneBridge.touchInteract) {
        liveSceneBridge.touchInteract = false;
        setExtractOn(false);
      }
    }

    setStick({
      active: true,
      originX: origin.x,
      originY: origin.y,
      knobX: dx,
      knobY: dy,
    });
  };

  const resetStick = (pointerId: number) => {
    if (stickPointerIdRef.current !== pointerId) return;
    stickPointerIdRef.current = null;
    liveSceneBridge.touchMove.x = 0;
    liveSceneBridge.touchMove.z = 0;
    setStick({ active: false, originX: 0, originY: 0, knobX: 0, knobY: 0 });
  };

  // Multi-Touch Camera Orbit & Pinch-to-Zoom Handlers
  const getPinchDistance = () => {
    const pts = Array.from(camPointersRef.current.values());
    if (pts.length < 2) return null;
    return Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
  };

  const onCameraPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    camPointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (camPointersRef.current.size === 2) {
      pinchDistRef.current = getPinchDistance();
    }
  };

  const onCameraPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const prev = camPointersRef.current.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    camPointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (camPointersRef.current.size >= 2) {
      const dist = getPinchDistance();
      if (dist !== null && pinchDistRef.current !== null) {
        const delta = dist - pinchDistRef.current;
        liveSceneBridge.cameraDistance = Math.max(
          4.2,
          Math.min(13.5, liveSceneBridge.cameraDistance - delta * 0.025)
        );
      }
      pinchDistRef.current = dist;
    } else {
      liveSceneBridge.cameraYaw -= dx * 0.0062;
      liveSceneBridge.cameraPitch = Math.max(
        0.22,
        Math.min(1.08, liveSceneBridge.cameraPitch + dy * 0.0046)
      );
    }
  };

  const onCameraPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    camPointersRef.current.delete(e.pointerId);
    if (camPointersRef.current.size < 2) {
      pinchDistRef.current = null;
    }
  };

  // Tap-Toggle Button Handlers
  const toggleSprint = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const next = !liveSceneBridge.touchSprint;
    liveSceneBridge.touchSprint = next;
    setSprintOn(next);
    if (next && liveSceneBridge.touchCrouch) {
      liveSceneBridge.touchCrouch = false;
      setCrouchOn(false);
    }
  };

  const toggleCrouch = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const next = !liveSceneBridge.touchCrouch;
    liveSceneBridge.touchCrouch = next;
    setCrouchOn(next);
    if (next && liveSceneBridge.touchSprint) {
      liveSceneBridge.touchSprint = false;
      setSprintOn(false);
    }
  };

  const toggleExtract = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const next = !liveSceneBridge.touchInteract;
    liveSceneBridge.touchInteract = next;
    setExtractOn(next);
  };

  const abilityLabel = !charDef
    ? 'ABILITY'
    : charDef.abilityType === 'passive'
      ? 'PASSIVE'
      : charDef.abilityType === 'toggle'
        ? me?.lumaGlow
          ? 'GLOW ON'
          : 'DIMMED'
        : me && me.abilityCooldown > 0
          ? `${Math.ceil(me.abilityCooldown)}s`
          : 'ABILITY';

  return (
    <>
      {/* Full-screen Multi-Touch Camera Orbit + Two-Finger Pinch Zoom Layer */}
      <div
        onPointerDown={onCameraPointerDown}
        onPointerMove={onCameraPointerMove}
        onPointerUp={onCameraPointerUp}
        onPointerCancel={onCameraPointerUp}
        className="absolute inset-0 z-10 touch-none"
      />

      {/* Dynamic Floating Left Thumbstick Zone (Lower-Left Quadrant) */}
      <div
        ref={leftZoneRef}
        onPointerDown={(e) => {
          e.stopPropagation();
          if (stickPointerIdRef.current !== null) return;
          stickPointerIdRef.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          const rect = e.currentTarget.getBoundingClientRect();
          const pad = STICK_RADIUS + 14;
          const localX = Math.max(
            pad,
            Math.min(rect.width - pad, e.clientX - rect.left)
          );
          const localY = Math.max(
            pad,
            Math.min(rect.height - pad, e.clientY - rect.top)
          );
          stickOriginRef.current = { x: rect.left + localX, y: rect.top + localY };
          updateStickAt(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (stickPointerIdRef.current !== e.pointerId) return;
          e.stopPropagation();
          updateStickAt(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          resetStick(e.pointerId);
        }}
        onPointerCancel={(e) => {
          e.stopPropagation();
          resetStick(e.pointerId);
        }}
        className="absolute left-0 bottom-0 w-[44%] h-[56%] z-20 touch-none"
      >
        {/* Idle Thumbstick Anchor Ring */}
        {!stick.active && (
          <div className="pointer-events-none absolute left-3 bottom-3 sm:left-7 sm:bottom-7 w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-black/35 border-2 border-amber-400/35 backdrop-blur-sm flex items-center justify-center shadow-lg">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-amber-400/55 border border-amber-200/60" />
            <span className="absolute top-1.5 text-[9px] font-black text-amber-200/55">
              ▲
            </span>
            <span className="absolute bottom-1.5 text-[9px] font-black text-amber-200/55">
              ▼
            </span>
          </div>
        )}
      </div>

      {/* Floating Dynamic Thumbstick Visual when actively dragging */}
      {stick.active && (
        <div
          className="pointer-events-none fixed z-30 w-28 h-28 -ml-14 -mt-14 rounded-full bg-black/45 border-2 border-amber-400/65 backdrop-blur-sm flex items-center justify-center shadow-xl"
          style={{ left: stick.originX, top: stick.originY }}
        >
          <div
            className="w-12 h-12 rounded-full bg-amber-400/90 border-2 border-amber-100 shadow-lg"
            style={{
              transform: `translate(${stick.knobX}px, ${stick.knobY}px)`,
            }}
          />
        </div>
      )}

      {/* Bottom-Center Roblox-Style 3-Slot Item Hotbar */}
      {inMatch && me && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto safe-bottom absolute bottom-2 left-[44%] sm:left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 sm:gap-1.5 px-1.5 py-1 sm:px-2 sm:py-1.5 rounded-2xl bg-[#1a1310]/85 border border-amber-500/35 backdrop-blur-md shadow-xl touch-none"
        >
          {me.inventory.map((itemId, idx) => {
            const item = itemId ? SHOP_ITEMS[itemId] : null;
            return (
              <button
                key={idx}
                type="button"
                disabled={!me.alive || !item}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (me.alive && item) useItem(idx);
                }}
                className={`w-10 h-11 sm:w-14 sm:h-14 rounded-xl border flex flex-col items-center justify-center p-0.5 sm:p-1 text-center transition active:scale-95 ${
                  item
                    ? 'bg-amber-500/20 border-amber-400/70 text-amber-50'
                    : 'bg-black/40 border-amber-500/20 text-amber-200/40'
                }`}
              >
                <span className="text-[8px] sm:text-[9px] font-black text-amber-300/80">
                  {idx + 1}
                </span>
                <span className="text-[8px] sm:text-[10px] font-bold leading-tight line-clamp-2">
                  {item ? item.name.split(' ')[0] : '—'}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Bottom-Right Roblox Dandy's World Curved Action Cluster */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="pointer-events-auto safe-bottom absolute right-2.5 bottom-2.5 sm:right-5 sm:bottom-5 z-20 flex flex-col items-end gap-1.5 sm:gap-2 touch-none"
      >
        <div className="flex items-end gap-1.5 sm:gap-2">
          {/* ABILITY (playing/panic only) */}
          {inMatch && me && (
            <button
              type="button"
              disabled={
                !me.alive ||
                charDef?.abilityType === 'passive' ||
                (charDef?.abilityType === 'active' && me.abilityCooldown > 0)
              }
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                triggerAbility();
              }}
              className={`w-12 h-12 sm:w-16 sm:h-16 rounded-full border-2 flex flex-col items-center justify-center shadow-xl active:scale-95 transition ${
                charDef?.abilityType === 'passive'
                  ? 'bg-slate-800/70 border-slate-500/35 text-slate-300/70 opacity-70'
                  : me.abilityCooldown > 0
                    ? 'bg-black/70 border-amber-500/30 text-amber-300/75'
                    : 'bg-amber-500/85 border-amber-200 text-[#1b120d]'
              }`}
            >
              <Zap className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
              <span className="text-[8px] sm:text-[10px] font-black leading-none mt-0.5">
                {abilityLabel}
              </span>
            </button>
          )}

          {/* SNEAK / CROUCH Toggle */}
          <button
            type="button"
            onPointerDown={toggleCrouch}
            className={`w-12 h-12 sm:w-16 sm:h-16 rounded-full border-2 flex flex-col items-center justify-center shadow-xl active:scale-95 transition ${
              crouchOn
                ? 'bg-sky-400 border-sky-100 text-slate-950'
                : 'bg-slate-800/85 border-slate-400/45 text-slate-100'
            }`}
          >
            <Eye className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
            <span className="text-[8px] sm:text-[10px] font-black leading-none mt-0.5">
              {crouchOn ? 'SNEAKING' : 'SNEAK'}
            </span>
          </button>
        </div>

        <div className="flex items-end gap-1.5 sm:gap-2.5">
          {/* EXTRACT / CRANK Context-Aware Toggle (playing only) */}
          {snapshot.phase === 'playing' && me && (
            <button
              type="button"
              onPointerDown={toggleExtract}
              className={`w-14 h-14 sm:w-[74px] sm:h-[74px] rounded-full border-2 flex flex-col items-center justify-center shadow-2xl active:scale-95 transition ${
                extractOn || me.isExtracting
                  ? 'bg-emerald-400 border-white text-black animate-pulse'
                  : nearCore
                    ? 'bg-emerald-500/90 border-emerald-200 text-black ring-4 ring-emerald-400/40 animate-pulse'
                    : 'bg-emerald-950/80 border-emerald-500/45 text-emerald-200'
              }`}
            >
              <Wrench className="w-4 h-4 sm:w-6 sm:h-6" />
              <span className="text-[9px] sm:text-[10px] font-black leading-none mt-0.5 sm:mt-1">
                {extractOn || me.isExtracting
                  ? 'WINDING'
                  : nearCore
                    ? 'WIND!'
                    : 'EXTRACT'}
              </span>
            </button>
          )}

          {/* RUN / SPRINT Tap-Toggle (Primary Thumb Anchor) */}
          <button
            type="button"
            onPointerDown={toggleSprint}
            className={`w-[60px] h-[60px] sm:w-[78px] sm:h-[78px] rounded-full border-2 flex flex-col items-center justify-center shadow-2xl active:scale-95 transition ${
              isWinded
                ? 'bg-rose-600/85 border-rose-200 text-white animate-pulse'
                : sprintOn
                  ? 'bg-sky-400 border-white text-slate-950 ring-4 ring-sky-300/35'
                  : 'bg-sky-600/80 border-sky-300/60 text-white'
            }`}
          >
            <Footprints className="w-5 h-5 sm:w-7 sm:h-7" />
            <span className="text-[9px] sm:text-[11px] font-black leading-none mt-0.5 sm:mt-1">
              {isWinded ? 'WINDED' : sprintOn ? 'RUNNING' : 'RUN'}
            </span>
          </button>
        </div>
      </div>
    </>
  );
};
