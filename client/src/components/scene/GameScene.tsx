import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import {
  PLAYER_RADIUS,
  getPlayerMoveSpeed,
  resolveCircleGridCollision,
} from '../../../../shared/gameData';
import type { FloorLayout, GameSnapshot, PlayerState } from '../../../../shared/types';
import { soundEngine } from '../../audio/soundEngine';
import { liveSceneBridge, useGameStore } from '../../store/useGameStore';
import { CharacterMesh } from './CharacterMesh';
import { EnemyMesh } from './EnemyMesh';
import { WorkshopLevel } from './WorkshopLevel';

function lerpAngle(a: number, b: number, t: number): number {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function clampSpringArmDistance(
  originX: number,
  originZ: number,
  dirX: number,
  dirZ: number,
  desiredHorizDist: number,
  layout: FloorLayout
): number {
  const step = 0.35;
  const steps = Math.ceil(desiredHorizDist / step);
  for (let i = 1; i <= steps; i++) {
    const d = (i / steps) * desiredHorizDist;
    const px = originX + dirX * d;
    const pz = originZ + dirZ * d;
    const col = Math.floor(px / layout.tileSize);
    const row = Math.floor(pz / layout.tileSize);
    const cell = layout.grid[row]?.[col];
    if (cell === undefined || cell === 1) {
      return Math.max(1.5, d - 0.45);
    }
    if (cell === 2) {
      const prop = layout.obstacles?.find((o) => o.row === row && o.col === col);
      if (!prop || prop.blocksFullLos) {
        return Math.max(1.5, d - 0.45);
      }
    }
  }
  return desiredHorizDist;
}

const SceneController: React.FC<{
  snapshot: GameSnapshot;
  layout: FloorLayout;
  myId: string | null;
  spectateTargetId: string | null;
  graphicsQuality: 'high' | 'performance';
}> = ({ snapshot, layout, myId, spectateTargetId, graphicsQuality }) => {
  const { camera, scene, gl } = useThree();
  const selectedVariants = useGameStore((s) => s.progression.selectedVariants);
  const keysRef = useRef<Record<string, boolean>>({});
  const seqRef = useRef(0);
  const lastSendRef = useRef(0);
  const rightDraggingRef = useRef(false);
  const lastMouseRef = useRef({ x: 0, y: 0 });
  const playerGroupsRef = useRef<Record<string, THREE.Group | null>>({});
  const enemyGroupsRef = useRef<Record<string, THREE.Group | null>>({});
  const flashlightTargetRef = useRef<THREE.Object3D>(new THREE.Object3D());
  const flashlightRef = useRef<THREE.SpotLight>(null);

  useEffect(() => {
    scene.add(flashlightTargetRef.current);
    return () => {
      scene.remove(flashlightTargetRef.current);
    };
  }, [scene]);

  // Camera orbit: right-drag, pointer-lock mouse look, and scroll wheel zoom
  useEffect(() => {
    const canvas = gl.domElement;

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 2) {
        rightDraggingRef.current = true;
        lastMouseRef.current = { x: e.clientX, y: e.clientY };
      } else if (e.button === 1) {
        e.preventDefault();
        if (document.pointerLockElement === canvas) {
          document.exitPointerLock();
        } else {
          canvas.requestPointerLock?.();
        }
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 2) {
        rightDraggingRef.current = false;
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      let dx = 0;
      let dy = 0;
      if (document.pointerLockElement === canvas) {
        dx = e.movementX;
        dy = e.movementY;
      } else if (rightDraggingRef.current) {
        dx = e.clientX - lastMouseRef.current.x;
        dy = e.clientY - lastMouseRef.current.y;
        lastMouseRef.current = { x: e.clientX, y: e.clientY };
      } else {
        return;
      }

      liveSceneBridge.cameraYaw -= dx * 0.0048;
      liveSceneBridge.cameraPitch = Math.max(
        0.22,
        Math.min(1.08, liveSceneBridge.cameraPitch + dy * 0.0036)
      );
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      liveSceneBridge.cameraDistance = Math.max(
        4.2,
        Math.min(13.5, liveSceneBridge.cameraDistance + e.deltaY * 0.005)
      );
    };

    const onPointerLockChange = () => {
      const locked = document.pointerLockElement === canvas;
      useGameStore.getState().setMouseLookActive(locked);
    };

    canvas.addEventListener('contextmenu', onContextMenu);
    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    document.addEventListener('pointerlockchange', onPointerLockChange);

    return () => {
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('wheel', onWheel);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
    };
  }, [gl]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      const code = e.code;
      keysRef.current[code] = true;

      const store = useGameStore.getState();
      if (code === 'KeyQ') {
        store.triggerAbility();
      } else if (code === 'KeyL') {
        const canvas = gl.domElement;
        if (document.pointerLockElement === canvas) {
          document.exitPointerLock();
        } else {
          canvas.requestPointerLock?.();
        }
      } else if (code === 'Digit1') {
        store.useItem(0);
      } else if (code === 'Digit2') {
        store.useItem(1);
      } else if (code === 'Digit3') {
        store.useItem(2);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [gl]);

  useFrame((_, delta) => {
    const dt = Math.min(0.05, delta);
    const now = Date.now();
    const currSnap = liveSceneBridge.currSnapshot ?? snapshot;
    const prevSnap = liveSceneBridge.prevSnapshot ?? currSnap;
    const interpT = Math.min(1, (performance.now() - liveSceneBridge.lastSnapshotAt) / 50);

    const me = currSnap.players.find((p) => p.id === myId);
    const keys = keysRef.current;

    // 1. Collect raw local input relative to viewer screen
    let inputRight = liveSceneBridge.touchMove.x;
    let inputForward = -liveSceneBridge.touchMove.z; // Up on stick = +forward
    if (keys['KeyA'] || keys['ArrowLeft']) inputRight -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) inputRight += 1;
    if (keys['KeyW'] || keys['ArrowUp']) inputForward += 1;
    if (keys['KeyS'] || keys['ArrowDown']) inputForward -= 1;

    const rawMag = Math.hypot(inputRight, inputForward);
    if (rawMag > 1) {
      inputRight /= rawMag;
      inputForward /= rawMag;
    }

    // Transform into camera-relative world XZ movement
    const camYaw = liveSceneBridge.cameraYaw;
    const fwdX = -Math.sin(camYaw);
    const fwdZ = -Math.cos(camYaw);
    const rightX = Math.cos(camYaw);
    const rightZ = -Math.sin(camYaw);

    const moveX = fwdX * inputForward + rightX * inputRight;
    const moveZ = fwdZ * inputForward + rightZ * inputRight;
    const mag = Math.hypot(moveX, moveZ);

    // Auto-cancel toggle Extract when player moves their thumbstick or WASD
    if (liveSceneBridge.touchInteract && mag > 0.14) {
      liveSceneBridge.touchInteract = false;
    }

    const crouch = Boolean(
      keys['ControlLeft'] || keys['ControlRight'] || keys['KeyC'] || liveSceneBridge.touchCrouch
    );
    const sprint = Boolean(
      (keys['ShiftLeft'] || keys['ShiftRight'] || liveSceneBridge.touchSprint) && !crouch
    );
    const interacting = Boolean(keys['KeyE'] || liveSceneBridge.touchInteract);

    // 2. Local 60 FPS Client Prediction & Server Reconciliation
    if (me && me.alive) {
      const moving = mag > 0.08;
      if (moving) {
        const canSprint =
          sprint && me.stamina > 0 && now >= (me.exhaustedUntil ?? 0);
        const speed = getPlayerMoveSpeed(me, canSprint, crouch, currSnap.activePerks, now);
        const liftClosed = currSnap.phase === 'playing';
        const pred = resolveCircleGridCollision(
          liveSceneBridge.localPredPos.x + moveX * speed * dt,
          liveSceneBridge.localPredPos.z + moveZ * speed * dt,
          PLAYER_RADIUS,
          layout,
          liftClosed
        );
        liveSceneBridge.localPredPos.x = pred.x;
        liveSceneBridge.localPredPos.z = pred.z;
        liveSceneBridge.localPredPos.yaw = lerpAngle(
          liveSceneBridge.localPredPos.yaw,
          Math.atan2(moveX, moveZ),
          0.26
        );
      } else if (crouch) {
        // When stationary & crouching, face camera forward so peeking feels responsive
        liveSceneBridge.localPredPos.yaw = lerpAngle(
          liveSceneBridge.localPredPos.yaw,
          Math.atan2(fwdX, fwdZ),
          0.18
        );
      }

      const errDist = Math.hypot(
        me.x - liveSceneBridge.localPredPos.x,
        me.z - liveSceneBridge.localPredPos.z
      );
      if (errDist > 3.2) {
        liveSceneBridge.localPredPos.x = me.x;
        liveSceneBridge.localPredPos.z = me.z;
      } else {
        const blend = moving ? 0.14 : 0.25;
        liveSceneBridge.localPredPos.x = THREE.MathUtils.lerp(
          liveSceneBridge.localPredPos.x,
          me.x,
          blend
        );
        liveSceneBridge.localPredPos.z = THREE.MathUtils.lerp(
          liveSceneBridge.localPredPos.z,
          me.z,
          blend
        );
      }

      if (now - lastSendRef.current >= 42) {
        lastSendRef.current = now;
        seqRef.current += 1;
        useGameStore.getState().sendInput({
          seq: seqRef.current,
          moveX,
          moveZ,
          sprint,
          crouch,
          yaw: liveSceneBridge.localPredPos.yaw,
          interacting,
        });
      }
    }

    // 3. Position all Player 3D groups
    for (const p of currSnap.players) {
      const grp = playerGroupsRef.current[p.id];
      if (!grp) continue;
      if (p.id === myId && p.alive) {
        grp.position.set(
          liveSceneBridge.localPredPos.x,
          0,
          liveSceneBridge.localPredPos.z
        );
        grp.rotation.y = liveSceneBridge.localPredPos.yaw;
      } else {
        const prevP = prevSnap.players.find((pp) => pp.id === p.id) ?? p;
        const ix = THREE.MathUtils.lerp(prevP.x, p.x, interpT);
        const iz = THREE.MathUtils.lerp(prevP.z, p.z, interpT);
        grp.position.set(ix, 0, iz);
        grp.rotation.y = lerpAngle(prevP.yaw, p.yaw, interpT);
      }
    }

    // 4. Interpolate Unraveled enemies & update proximity heartbeat
    let closestEnemyDist = Infinity;
    for (const enemy of currSnap.enemies) {
      const grp = enemyGroupsRef.current[enemy.id];
      if (grp) {
        const prevE = prevSnap.enemies.find((ee) => ee.id === enemy.id) ?? enemy;
        grp.position.set(
          THREE.MathUtils.lerp(prevE.x, enemy.x, interpT),
          0,
          THREE.MathUtils.lerp(prevE.z, enemy.z, interpT)
        );
        grp.rotation.y = lerpAngle(prevE.yaw, enemy.yaw, interpT);
      }
      if (me && me.alive) {
        const d = Math.hypot(
          enemy.x - liveSceneBridge.localPredPos.x,
          enemy.z - liveSceneBridge.localPredPos.z
        );
        if (d < closestEnemyDist) closestEnemyDist = d;
      }
    }
    if (currSnap.phase === 'playing' || currSnap.phase === 'panic') {
      soundEngine.updateHeartbeat(closestEnemyDist);
    }

    // 5. Free Third-Person Orbit Camera with Wall-Collision Spring Arm
    let focusX = layout.spawnPoint.x;
    let focusZ = layout.spawnPoint.z;

    if (me && me.alive) {
      focusX = liveSceneBridge.localPredPos.x;
      focusZ = liveSceneBridge.localPredPos.z;
    } else {
      const aliveList = currSnap.players.filter((p) => p.alive);
      const spec =
        aliveList.find((p) => p.id === spectateTargetId) ?? aliveList[0];
      if (spec) {
        const grp = playerGroupsRef.current[spec.id];
        focusX = grp ? grp.position.x : spec.x;
        focusZ = grp ? grp.position.z : spec.z;
      }
    }

    const backDirX = -fwdX;
    const backDirZ = -fwdZ;
    const desiredHoriz = liveSceneBridge.cameraDistance * Math.cos(liveSceneBridge.cameraPitch);
    const safeHoriz = clampSpringArmDistance(
      focusX,
      focusZ,
      backDirX,
      backDirZ,
      desiredHoriz,
      layout
    );
    const ratio = safeHoriz / Math.max(0.01, desiredHoriz);
    const safeVert = liveSceneBridge.cameraDistance * Math.sin(liveSceneBridge.cameraPitch) * Math.max(0.45, ratio);

    const targetHeight = me?.isCrouching ? 0.95 : 1.3;
    const desiredCamPos = new THREE.Vector3(
      focusX + backDirX * safeHoriz,
      targetHeight + safeVert,
      focusZ + backDirZ * safeHoriz
    );
    camera.position.lerp(desiredCamPos, 0.2);
    camera.lookAt(focusX + fwdX * 1.2, targetHeight * 0.85, focusZ + fwdZ * 1.2);

    // Sweep flashlight along camera look direction so peeking corners illuminates shadows
    if (flashlightRef.current) {
      flashlightRef.current.position.set(focusX, targetHeight, focusZ);
      flashlightTargetRef.current.position.set(
        focusX + fwdX * 9,
        0.4,
        focusZ + fwdZ * 9
      );
      flashlightTargetRef.current.updateMatrixWorld();
      flashlightRef.current.target = flashlightTargetRef.current;
    }
  });

  const now = snapshot.serverTime;
  const isPanic = snapshot.phase === 'panic';
  const isBlackout =
    snapshot.isBlackout && (snapshot.phase === 'playing' || snapshot.phase === 'panic');
  const lumaGlowing = snapshot.players.some(
    (p) => p.alive && p.characterId === 'luma' && p.lumaGlow
  );
  const vexPingActive = snapshot.vexPingUntil > now;
  const enemyHighlighted = vexPingActive || lumaGlowing;
  const hasBackupBattery = snapshot.activePerks.includes('backup_battery');

  const ambientIntensity = isBlackout ? 0.06 : isPanic ? 0.38 : 0.55;
  const keyIntensity = isBlackout ? 0.14 : isPanic ? 0.95 : 1.35;
  const fogColor = isBlackout ? '#050608' : isPanic ? '#2b0d10' : '#1b1412';

  return (
    <>
      <color attach="background" args={[fogColor]} />
      <fog attach="fog" args={[fogColor, isBlackout ? 6 : 18, isBlackout ? 24 : 52]} />

      {/* Studio IBL Environment reflections in High graphics quality */}
      {graphicsQuality === 'high' && !isBlackout && (
        <Environment resolution={128} frames={1}>
          <Lightformer
            form="rect"
            intensity={1.6}
            color="#fff0d8"
            scale={[14, 14, 1]}
            position={[0, 12, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          />
          <Lightformer
            form="rect"
            intensity={1.1}
            color="#a9dcff"
            scale={[10, 6, 1]}
            position={[-14, 5, -6]}
            rotation={[0, Math.PI / 2, 0]}
          />
          <Lightformer
            form="rect"
            intensity={0.95}
            color="#ffd39a"
            scale={[10, 6, 1]}
            position={[14, 4, 6]}
            rotation={[0, -Math.PI / 2, 0]}
          />
        </Environment>
      )}

      <hemisphereLight
        args={[isPanic ? '#ff9988' : '#ffe9cc', '#2c2019', isBlackout ? 0.08 : 0.55]}
      />
      <ambientLight
        intensity={ambientIntensity}
        color={isPanic ? '#ff8a80' : '#ffe8cc'}
      />
      <directionalLight
        position={[24, 34, 20]}
        intensity={keyIntensity}
        color={isPanic ? '#ff7043' : '#fff0d4'}
        castShadow
        shadow-mapSize-width={graphicsQuality === 'high' ? 2048 : 1024}
        shadow-mapSize-height={graphicsQuality === 'high' ? 2048 : 1024}
      />
      {/* Cool subtle studio rim light */}
      {!isBlackout && (
        <directionalLight
          position={[-18, 16, -20]}
          intensity={0.45}
          color="#a6d4ff"
        />
      )}

      <spotLight
        ref={flashlightRef}
        angle={0.58}
        penumbra={0.5}
        intensity={isBlackout ? (hasBackupBattery ? 26 : 18) : 4.0}
        distance={hasBackupBattery ? 26 : 20}
        decay={1.35}
        color="#fff6e0"
        castShadow={isBlackout}
      />

      <WorkshopLevel
        layout={layout}
        phase={snapshot.phase}
        cores={snapshot.cores}
        capsules={snapshot.capsules}
        pickups={snapshot.pickups ?? []}
        steamZones={snapshot.steamZones}
        decoys={snapshot.decoys}
        vexHighlighted={vexPingActive}
        performanceMode={graphicsQuality === 'performance'}
      />

      {snapshot.players.map((p: PlayerState) => (
        <group
          key={p.id}
          ref={(el) => {
            playerGroupsRef.current[p.id] = el;
          }}
          position={[p.x, 0, p.z]}
        >
          <CharacterMesh
            characterId={p.characterId}
            name={p.isBot ? `${p.name} [BOT]` : p.name}
            animationState={p.animationState}
            isCrouching={p.isCrouching}
            lumaGlow={p.lumaGlow}
            abilityActive={p.abilityActiveUntil > now}
            hitFlash={p.hitFlashUntil > now}
            isPanic={isPanic}
            isLocal={p.id === myId}
            variant={selectedVariants[p.characterId] ?? 'A'}
            detailLevel={graphicsQuality}
          />
        </group>
      ))}

      {snapshot.enemies.map((enemy) => (
        <group
          key={enemy.id}
          ref={(el) => {
            enemyGroupsRef.current[enemy.id] = el;
          }}
          position={[enemy.x, 0, enemy.z]}
        >
          <EnemyMesh
            type={enemy.type}
            state={enemy.state}
            highlighted={enemyHighlighted}
            variant={selectedVariants[enemy.type] ?? 'A'}
            detailLevel={graphicsQuality}
          />
        </group>
      ))}
    </>
  );
};

export const GameScene: React.FC = () => {
  const snapshot = useGameStore((s) => s.snapshot);
  const layout = useGameStore((s) => s.layout);
  const myId = useGameStore((s) => s.myId);
  const spectateTargetId = useGameStore((s) => s.spectateTargetId);
  const graphicsQuality = useGameStore((s) => s.graphicsQuality);
  const setGraphicsQuality = useGameStore((s) => s.setGraphicsQuality);

  const [contextLost, setContextLost] = useState(false);
  const canvasElRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasElRef.current;
    if (!canvas) return;
    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => {
      setContextLost(false);
    };
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);
    return () => {
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
    };
  }, [snapshot?.phase]);

  const fallbackSnapshot = useMemo<GameSnapshot | null>(() => snapshot, [snapshot]);
  if (!fallbackSnapshot) return null;

  return (
    <div className="absolute inset-0 w-full h-full touch-none">
      <Canvas
        shadows
        dpr={graphicsQuality === 'high' ? [1, 2] : [1, 1.25]}
        gl={{
          antialias: graphicsQuality === 'high',
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
        }}
        camera={{ fov: 50, near: 0.1, far: 130, position: [15, 10, 26] }}
        onCreated={({ gl }) => {
          canvasElRef.current = gl.domElement;
          gl.domElement.addEventListener(
            'webglcontextlost',
            (e) => {
              e.preventDefault();
              setContextLost(true);
            },
            { passive: false }
          );
          gl.domElement.addEventListener('webglcontextrestored', () => {
            setContextLost(false);
          });
        }}
      >
        <SceneController
          snapshot={fallbackSnapshot}
          layout={layout}
          myId={myId}
          spectateTargetId={spectateTargetId}
          graphicsQuality={graphicsQuality}
        />
      </Canvas>

      {contextLost && (
        <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-[#120e0d]/92 p-6 text-center">
          <div className="max-w-sm rounded-2xl bg-[#1e1714] border border-amber-500/40 p-5 shadow-2xl">
            <div className="text-base font-black text-amber-100">
              Restoring Graphics Context...
            </div>
            <p className="mt-1.5 text-xs text-amber-200/75">
              Mobile GPU paused the 3D view briefly. Switch to Performance Mode or reload if it does not resume automatically.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              {graphicsQuality === 'high' && (
                <button
                  type="button"
                  onClick={() => setGraphicsQuality('performance')}
                  className="w-full py-2 rounded-xl bg-amber-500 text-[#1b120d] font-black text-xs"
                >
                  Use Performance Graphics
                </button>
              )}
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="w-full py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs"
              >
                Reload Workshop
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
