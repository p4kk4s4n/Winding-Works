import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type {
  CapsuleState,
  DecoyState,
  DynamoCoreState,
  FloorLayout,
  FloorPickupState,
  GamePhase,
  ObstacleProp,
  SteamZoneState,
} from '../../../../shared/types';
import { proceduralTextures } from './proceduralTextures';

interface WorkshopLevelProps {
  layout: FloorLayout;
  phase: GamePhase;
  cores: DynamoCoreState[];
  capsules: CapsuleState[];
  pickups: FloorPickupState[];
  steamZones: SteamZoneState[];
  decoys: DecoyState[];
  vexHighlighted: boolean;
  performanceMode?: boolean;
}

export const WorkshopLevel: React.FC<WorkshopLevelProps> = ({
  layout,
  phase,
  cores,
  capsules,
  pickups,
  steamZones,
  decoys,
  vexHighlighted,
  performanceMode = false,
}) => {
  const { width, height, tileSize, grid, liftBounds, obstacles } = layout;

  const { wallPositions, liftTiles, resolvedObstacles } = useMemo(() => {
    const walls: [number, number][] = [];
    const lift: [number, number][] = [];
    const obsList: ObstacleProp[] = [];
    const obsLookup = new Map<string, ObstacleProp>();
    for (const o of obstacles ?? []) {
      obsLookup.set(`${o.row}-${o.col}`, o);
    }

    for (let r = 0; r < height; r++) {
      for (let c = 0; c < width; c++) {
        const x = (c + 0.5) * tileSize;
        const z = (r + 0.5) * tileSize;
        const cell = grid[r][c];
        if (cell === 1) walls.push([x, z]);
        else if (cell === 3) lift.push([x, z]);
        else if (cell === 2) {
          obsList.push(
            obsLookup.get(`${r}-${c}`) ?? {
              row: r,
              col: c,
              variant: 'tall_shelf',
              rotationY: 0,
              blocksFullLos: true,
            }
          );
        }
      }
    }
    return { wallPositions: walls, liftTiles: lift, resolvedObstacles: obsList };
  }, [grid, width, height, tileSize, obstacles]);

  const woodTex = useMemo(
    () => proceduralTextures.getWoodGrain('propWood', '#704b33', '#4b3121'),
    []
  );

  const floorWidth = width * tileSize;
  const floorDepth = height * tileSize;
  const liftCenterX = (liftBounds.minX + liftBounds.maxX) / 2;
  const liftWidth = liftBounds.maxX - liftBounds.minX;
  const liftOpen = phase === 'lobby' || phase === 'panic';

  return (
    <group>
      {/* Main Workshop Floor */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[floorWidth / 2, 0, floorDepth / 2]}
        receiveShadow
      >
        <planeGeometry args={[floorWidth, floorDepth]} />
        <meshStandardMaterial color="#3c2f27" roughness={0.88} />
      </mesh>

      {/* Subtle Workshop Tile Grid Lines */}
      <gridHelper
        args={[
          Math.max(floorWidth, floorDepth),
          Math.max(width, height),
          '#5b4638',
          '#2e231c',
        ]}
        position={[floorWidth / 2, 0.01, floorDepth / 2]}
      />

      {/* Brass Service Lift Floor & Framing */}
      {liftTiles.map(([x, z], i) => (
        <mesh key={`lift-${i}`} position={[x, 0.025, z]} receiveShadow>
          <boxGeometry args={[tileSize, 0.05, tileSize]} />
          <meshStandardMaterial color="#b38839" metalness={0.68} roughness={0.32} />
        </mesh>
      ))}

      {/* Service Lift Overhead Archway & Status Light */}
      <group position={[liftCenterX, 0, layout.liftDoorZ]}>
        <mesh position={[0, 3.1, 0]} castShadow>
          <boxGeometry args={[liftWidth + 0.4, 0.55, 0.45]} />
          <meshStandardMaterial color="#8f6a29" metalness={0.78} roughness={0.28} />
        </mesh>
        <mesh position={[0, 3.45, 0.25]}>
          <sphereGeometry args={[0.2, 14, 14]} />
          <meshStandardMaterial
            color={liftOpen ? '#34d399' : '#ef4444'}
            emissive={liftOpen ? '#34d399' : '#ef4444'}
            emissiveIntensity={2.2}
          />
        </mesh>
        <LiftGateDoor side={-1} open={liftOpen} halfWidth={liftWidth / 4} />
        <LiftGateDoor side={1} open={liftOpen} halfWidth={liftWidth / 4} />
        <pointLight
          position={[0, 2.7, -1.2]}
          color={liftOpen ? '#a7f3d0' : '#ffcf87'}
          intensity={6}
          distance={12}
        />
      </group>

      {/* Perimeter & Workroom Walls */}
      {wallPositions.map(([x, z], idx) => (
        <group key={`w-${idx}`} position={[x, 1.75, z]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[tileSize, 3.5, tileSize]} />
            <meshStandardMaterial color="#4e3d34" roughness={0.85} />
          </mesh>
          <mesh position={[0, -1.3, 0]}>
            <boxGeometry args={[tileSize + 0.04, 0.75, tileSize + 0.04]} />
            <meshStandardMaterial color="#30241d" roughness={0.75} />
          </mesh>
        </group>
      ))}

      {/* Multi-Prop Procedural Cover Obstacles */}
      {resolvedObstacles.map((obs) => (
        <CoverPropMesh
          key={`obs-${obs.row}-${obs.col}`}
          obstacle={obs}
          tileSize={tileSize}
          woodTex={woodTex}
        />
      ))}

      {/* Dynamo Cores */}
      {cores.map((core) => (
        <DynamoCoreMesh
          key={core.id}
          core={core}
          vexHighlighted={vexHighlighted}
          performanceMode={performanceMode}
        />
      ))}

      {/* Research Capsules */}
      {capsules.map(
        (cap) => !cap.collected && <ResearchCapsuleMesh key={cap.id} capsule={cap} />
      )}

      {/* Glowing Floor Pickups (Oil Cans, Spark Batteries, Bandage Ribbons) */}
      {pickups.map(
        (pk) => !pk.collected && <FloorPickupMesh key={pk.id} pickup={pk} />
      )}

      {/* Gordo Steam Veil Zones */}
      {steamZones.map((zone) => (
        <SteamVeilMesh key={zone.id} zone={zone} />
      ))}

      {/* Wind-Up Decoys */}
      {decoys.map((d) => (
        <WindUpDecoyMesh key={d.id} decoy={d} />
      ))}
    </group>
  );
};

const CoverPropMesh: React.FC<{
  obstacle: ObstacleProp;
  tileSize: number;
  woodTex: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };
}> = ({ obstacle, tileSize, woodTex }) => {
  const x = (obstacle.col + 0.5) * tileSize;
  const z = (obstacle.row + 0.5) * tileSize;
  const w = tileSize * 0.86;
  const gearRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (gearRef.current) {
      gearRef.current.rotation.y = clock.getElapsedTime() * 0.7;
    }
  });

  return (
    <group position={[x, 0, z]} rotation={[0, obstacle.rotationY, 0]}>
      {obstacle.variant === 'tall_shelf' && (
        <group>
          {/* Side posts */}
          <mesh position={[-w * 0.44, 1.15, -w * 0.38]} castShadow>
            <boxGeometry args={[0.16, 2.3, 0.16]} />
            <meshStandardMaterial map={woodTex.map} bumpMap={woodTex.bumpMap} bumpScale={0.02} roughness={0.8} />
          </mesh>
          <mesh position={[w * 0.44, 1.15, -w * 0.38]} castShadow>
            <boxGeometry args={[0.16, 2.3, 0.16]} />
            <meshStandardMaterial map={woodTex.map} bumpMap={woodTex.bumpMap} bumpScale={0.02} roughness={0.8} />
          </mesh>
          <mesh position={[-w * 0.44, 1.15, w * 0.38]} castShadow>
            <boxGeometry args={[0.16, 2.3, 0.16]} />
            <meshStandardMaterial map={woodTex.map} bumpMap={woodTex.bumpMap} bumpScale={0.02} roughness={0.8} />
          </mesh>
          <mesh position={[w * 0.44, 1.15, w * 0.38]} castShadow>
            <boxGeometry args={[0.16, 2.3, 0.16]} />
            <meshStandardMaterial map={woodTex.map} bumpMap={woodTex.bumpMap} bumpScale={0.02} roughness={0.8} />
          </mesh>
          {/* Backboard & 3 Shelves */}
          <mesh position={[0, 1.15, -w * 0.38]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.92, 2.2, 0.1]} />
            <meshStandardMaterial color="#4a3121" roughness={0.85} />
          </mesh>
          {[0.35, 1.15, 1.95].map((sy, i) => (
            <mesh key={i} position={[0, sy, 0]} castShadow receiveShadow>
              <boxGeometry args={[w * 0.96, 0.12, w * 0.88]} />
              <meshStandardMaterial map={woodTex.map} bumpMap={woodTex.bumpMap} bumpScale={0.02} roughness={0.78} />
            </mesh>
          ))}
          {/* Toy props on shelves */}
          <mesh position={[-0.4, 1.38, 0.15]} castShadow>
            <boxGeometry args={[0.32, 0.32, 0.32]} />
            <meshStandardMaterial color="#e07a5f" roughness={0.45} />
          </mesh>
          <mesh position={[0.35, 1.38, -0.1]} castShadow>
            <cylinderGeometry args={[0.18, 0.18, 0.34, 14]} />
            <meshStandardMaterial color="#d4a243" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh position={[0.1, 2.18, 0.12]} castShadow>
            <sphereGeometry args={[0.22, 12, 12]} />
            <meshStandardMaterial color="#81b29a" roughness={0.35} />
          </mesh>
        </group>
      )}

      {obstacle.variant === 'crate_stack' && (
        <group>
          {/* Large bottom crate */}
          <mesh position={[0, 0.65, 0]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.92, 1.3, w * 0.92]} />
            <meshStandardMaterial map={woodTex.map} bumpMap={woodTex.bumpMap} bumpScale={0.03} roughness={0.85} />
          </mesh>
          {/* Iron corner straps */}
          <mesh position={[0, 0.65, 0]}>
            <boxGeometry args={[w * 0.95, 0.14, w * 0.95]} />
            <meshStandardMaterial color="#3c4146" metalness={0.75} roughness={0.35} />
          </mesh>
          {/* Top offset shipping crate */}
          <mesh position={[0.18, 1.72, -0.14]} rotation={[0, 0.28, 0]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.6, 0.85, w * 0.6]} />
            <meshStandardMaterial color="#875d3f" bumpMap={woodTex.bumpMap} bumpScale={0.03} roughness={0.82} />
          </mesh>
        </group>
      )}

      {obstacle.variant === 'workbench' && (
        <group>
          {/* Mid-height clockmaker workbench (crouch behind to hide!) */}
          <mesh position={[0, 0.92, 0]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.96, 0.14, w * 0.78]} />
            <meshStandardMaterial map={woodTex.map} bumpMap={woodTex.bumpMap} bumpScale={0.025} roughness={0.7} />
          </mesh>
          {/* Lower shelf & legs */}
          <mesh position={[0, 0.42, 0]} castShadow>
            <boxGeometry args={[w * 0.88, 0.78, w * 0.66]} />
            <meshStandardMaterial color="#4a3426" roughness={0.85} />
          </mesh>
          {/* Parchment blueprint & brass vise on benchtop */}
          <mesh position={[-0.25, 1.0, 0.05]} rotation={[-Math.PI / 2, 0, 0.15]}>
            <planeGeometry args={[0.7, 0.5]} />
            <meshStandardMaterial color="#e8d8ba" roughness={0.75} />
          </mesh>
          <mesh position={[0.45, 1.08, 0.12]} castShadow>
            <boxGeometry args={[0.25, 0.18, 0.2]} />
            <meshStandardMaterial color="#64748b" metalness={0.8} roughness={0.3} />
          </mesh>
          {/* Warm desk lamp */}
          <mesh position={[0.45, 1.32, -0.24]} castShadow>
            <coneGeometry args={[0.16, 0.2, 12]} />
            <meshStandardMaterial color="#c99738" metalness={0.75} roughness={0.3} />
          </mesh>
        </group>
      )}

      {obstacle.variant === 'gear_pillar' && (
        <group>
          {/* Heavy cast-iron & brass pillar */}
          <mesh position={[0, 1.35, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.68, 0.78, 2.7, 16]} />
            <meshStandardMaterial color="#3c434a" metalness={0.65} roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.2, 0]} castShadow>
            <cylinderGeometry args={[0.92, 0.96, 0.4, 16]} />
            <meshStandardMaterial color="#9e7430" metalness={0.78} roughness={0.3} />
          </mesh>
          <mesh ref={gearRef} position={[0, 1.55, 0]} castShadow>
            <cylinderGeometry args={[0.96, 0.96, 0.18, 12]} />
            <meshStandardMaterial color="#c89b3c" metalness={0.82} roughness={0.28} />
          </mesh>
        </group>
      )}

      {obstacle.variant === 'armoire' && (
        <group>
          {/* Tall painted workshop supply armoire */}
          <mesh position={[0, 1.28, 0]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.88, 2.56, w * 0.74]} />
            <meshStandardMaterial color="#485d63" roughness={0.72} />
          </mesh>
          {/* Trim crown */}
          <mesh position={[0, 2.58, 0]} castShadow>
            <boxGeometry args={[w * 0.96, 0.14, w * 0.82]} />
            <meshStandardMaterial color="#38494e" roughness={0.75} />
          </mesh>
          {/* Brass door handles */}
          <mesh position={[-0.14, 1.25, w * 0.38]}>
            <sphereGeometry args={[0.055, 10, 10]} />
            <meshStandardMaterial color="#d4a243" metalness={0.85} roughness={0.2} />
          </mesh>
          <mesh position={[0.14, 1.25, w * 0.38]}>
            <sphereGeometry args={[0.055, 10, 10]} />
            <meshStandardMaterial color="#d4a243" metalness={0.85} roughness={0.2} />
          </mesh>
        </group>
      )}
    </group>
  );
};

const FloorPickupMesh: React.FC<{ pickup: FloorPickupState }> = ({ pickup }) => {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.getElapsedTime();
    ref.current.rotation.y = t * 2.1;
    ref.current.position.y = 0.45 + Math.sin(t * 3.4) * 0.1;
  });

  const glowColor =
    pickup.type === 'oil_drop'
      ? '#fbbf24'
      : pickup.type === 'spark_battery'
        ? '#38bdf8'
        : '#fb7185';

  return (
    <group position={[pickup.x, 0, pickup.z]}>
      {/* Floor beacon ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <ringGeometry args={[0.32, 0.44, 20]} />
        <meshBasicMaterial color={glowColor} transparent opacity={0.75} />
      </mesh>
      <group ref={ref} position={[0, 0.45, 0]}>
        {pickup.type === 'oil_drop' && (
          <group>
            <mesh castShadow>
              <cylinderGeometry args={[0.14, 0.2, 0.32, 14]} />
              <meshStandardMaterial
                color="#d49b35"
                metalness={0.8}
                roughness={0.25}
                emissive="#f59e0b"
                emissiveIntensity={0.6}
              />
            </mesh>
            <mesh position={[0.14, 0.18, 0]} rotation={[0, 0, -0.65]}>
              <cylinderGeometry args={[0.02, 0.04, 0.24, 8]} />
              <meshStandardMaterial color="#d49b35" metalness={0.85} roughness={0.2} />
            </mesh>
          </group>
        )}
        {pickup.type === 'spark_battery' && (
          <group>
            <mesh castShadow>
              <cylinderGeometry args={[0.16, 0.16, 0.38, 16]} />
              <meshStandardMaterial
                color="#0ea5e9"
                emissive="#38bdf8"
                emissiveIntensity={1.2}
                roughness={0.2}
              />
            </mesh>
            <mesh position={[0, 0.22, 0]}>
              <cylinderGeometry args={[0.07, 0.07, 0.08, 12]} />
              <meshStandardMaterial color="#fbbf24" metalness={0.85} roughness={0.2} />
            </mesh>
          </group>
        )}
        {pickup.type === 'bandage_spool' && (
          <group>
            <mesh castShadow>
              <cylinderGeometry args={[0.18, 0.18, 0.28, 16]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.5} />
            </mesh>
            <mesh>
              <cylinderGeometry args={[0.19, 0.19, 0.1, 16]} />
              <meshStandardMaterial
                color="#f43f5e"
                emissive="#f43f5e"
                emissiveIntensity={0.65}
              />
            </mesh>
          </group>
        )}
      </group>
    </group>
  );
};

const LiftGateDoor: React.FC<{ side: -1 | 1; open: boolean; halfWidth: number }> = ({
  side,
  open,
  halfWidth,
}) => {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(() => {
    if (!ref.current) return;
    const targetX = open ? side * (halfWidth * 2.15) : side * halfWidth;
    ref.current.position.x = THREE.MathUtils.lerp(ref.current.position.x, targetX, 0.14);
  });

  return (
    <mesh ref={ref} position={[side * halfWidth, 1.4, 0]} castShadow>
      <boxGeometry args={[halfWidth * 1.95, 2.8, 0.16]} />
      <meshStandardMaterial
        color="#c69338"
        metalness={0.82}
        roughness={0.28}
        transparent
        opacity={0.92}
      />
    </mesh>
  );
};

const DynamoCoreMesh: React.FC<{
  core: DynamoCoreState;
  vexHighlighted: boolean;
  performanceMode: boolean;
}> = ({ core, vexHighlighted, performanceMode }) => {
  const gearRef = useRef<THREE.Mesh>(null);
  const beaconRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (gearRef.current) {
      const spin = core.completed ? 4.5 : core.activePlayerIds.length > 0 ? 3.2 : 0.4;
      gearRef.current.rotation.y += 0.016 * spin;
    }
    if (beaconRef.current) {
      beaconRef.current.position.y = 2.6 + Math.sin(t * 3) * 0.15;
    }
  });

  const color = core.completed ? '#10b981' : '#ef4444';

  return (
    <group position={[core.x, 0, core.z]}>
      <mesh position={[0, 0.45, 0]} castShadow>
        <cylinderGeometry args={[0.52, 0.65, 0.9, 18]} />
        <meshStandardMaterial color="#4e3d30" metalness={0.55} roughness={0.45} />
      </mesh>
      <mesh position={[0, 1.15, 0]} castShadow>
        <cylinderGeometry args={[0.38, 0.38, 0.72, 20]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={core.completed ? 1.8 : 1.1 + (core.progress / 100) * 0.9}
          roughness={0.22}
        />
      </mesh>
      <mesh ref={gearRef} position={[0, 1.68, 0]} castShadow>
        <cylinderGeometry args={[0.46, 0.46, 0.12, 8]} />
        <meshStandardMaterial color="#d4a243" metalness={0.8} roughness={0.26} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
        <ringGeometry args={[0.85, 1.02, 32, 1, 0, (core.progress / 100) * Math.PI * 2]} />
        <meshBasicMaterial color={core.completed ? '#34d399' : '#fbbf24'} />
      </mesh>
      {!performanceMode && (
        <pointLight
          position={[0, 1.5, 0]}
          color={color}
          intensity={core.completed ? 4.5 : 3}
          distance={8}
        />
      )}
      {vexHighlighted && !core.completed && (
        <mesh ref={beaconRef} position={[0, 2.6, 0]}>
          <octahedronGeometry args={[0.25, 0]} />
          <meshStandardMaterial color="#6effb3" emissive="#6effb3" emissiveIntensity={2} />
        </mesh>
      )}
    </group>
  );
};

const ResearchCapsuleMesh: React.FC<{ capsule: CapsuleState }> = ({ capsule }) => {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.getElapsedTime();
    ref.current.rotation.y = t * 2.2;
    ref.current.position.y = 0.55 + Math.sin(t * 3) * 0.12;
  });

  return (
    <mesh ref={ref} position={[capsule.x, 0.55, capsule.z]} castShadow>
      <capsuleGeometry args={[0.18, 0.25, 8, 12]} />
      <meshStandardMaterial
        color="#38bdf8"
        emissive="#0ea5e9"
        emissiveIntensity={1.2}
        roughness={0.2}
      />
    </mesh>
  );
};

const SteamVeilMesh: React.FC<{ zone: SteamZoneState }> = ({ zone }) => {
  const groupRef = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (groupRef.current) {
      groupRef.current.rotation.y = clock.getElapsedTime() * 0.6;
    }
  });

  const offsets: [number, number, number, number][] = [
    [0, 1.1, 0, 1.65],
    [1.1, 0.9, 0.7, 1.25],
    [-1.1, 1.0, -0.6, 1.3],
    [0.6, 1.2, -1.0, 1.2],
    [-0.7, 0.85, 1.0, 1.25],
  ];

  return (
    <group ref={groupRef} position={[zone.x, 0, zone.z]}>
      {offsets.map(([ox, oy, oz, r], i) => (
        <mesh key={i} position={[ox, oy, oz]}>
          <sphereGeometry args={[r, 14, 12]} />
          <meshStandardMaterial
            color="#e2e8f0"
            transparent
            opacity={0.78}
            roughness={1}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
};

const WindUpDecoyMesh: React.FC<{ decoy: DecoyState }> = ({ decoy }) => {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.getElapsedTime();
    ref.current.rotation.y = t * 8;
    ref.current.position.y = Math.abs(Math.sin(t * 12)) * 0.25;
  });

  return (
    <group ref={ref} position={[decoy.x, 0, decoy.z]}>
      <mesh position={[0, 0.3, 0]} castShadow>
        <cylinderGeometry args={[0.22, 0.28, 0.45, 12]} />
        <meshStandardMaterial
          color="#fb7185"
          emissive="#f43f5e"
          emissiveIntensity={0.8}
          roughness={0.35}
        />
      </mesh>
    </group>
  );
};
