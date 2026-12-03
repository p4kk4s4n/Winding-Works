import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { EnemyType, ModelVariant } from '../../../../shared/types';
import { useGameStore } from '../../store/useGameStore';
import { proceduralTextures } from './proceduralTextures';

interface EnemyMeshProps {
  type: EnemyType;
  state: 'patrol' | 'alert' | 'chase' | 'investigate';
  highlighted: boolean;
  variant?: ModelVariant;
  detailLevel?: 'high' | 'performance';
}

function createToothedGearGeometry(
  outerR: number,
  innerR: number,
  teeth: number,
  depth: number
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.5;
    const a3 = a0 + step * 0.72;
    if (i === 0) shape.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    else shape.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    shape.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
    shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    shape.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
  }
  shape.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, innerR * 0.36, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSize: 0.006,
    bevelThickness: 0.006,
  });
  geo.center();
  return geo;
}

function createBrassKeyBowGeometry(seg: number): THREE.ExtrudeGeometry {
  const bridge = new THREE.Shape();
  bridge.moveTo(-0.22, -0.07);
  bridge.quadraticCurveTo(-0.24, 0.14, -0.11, 0.14);
  bridge.quadraticCurveTo(0, 0.14, 0, 0.055);
  bridge.quadraticCurveTo(0, 0.14, 0.11, 0.14);
  bridge.quadraticCurveTo(0.24, 0.14, 0.22, -0.07);
  bridge.quadraticCurveTo(0.18, -0.135, 0.1, -0.135);
  bridge.quadraticCurveTo(0, -0.05, -0.1, -0.135);
  bridge.quadraticCurveTo(-0.18, -0.135, -0.22, -0.07);

  const hL = new THREE.Path();
  hL.absarc(-0.115, 0.005, 0.064, 0, Math.PI * 2, true);
  const hR = new THREE.Path();
  hR.absarc(0.115, 0.005, 0.064, 0, Math.PI * 2, true);
  bridge.holes.push(hL, hR);

  const geo = new THREE.ExtrudeGeometry(bridge, {
    depth: 0.036,
    bevelEnabled: true,
    bevelSize: 0.008,
    bevelThickness: 0.008,
    curveSegments: seg > 0.7 ? 18 : 9,
  });
  geo.center();
  return geo;
}

const GlowingXEye: React.FC<{
  position: [number, number, number];
  color: string;
  size?: number;
  intensity?: number;
}> = ({ position, color, size = 0.09, intensity = 2.6 }) => (
  <group position={position}>
    <mesh position={[0, 0, -0.01]}>
      <circleGeometry args={[size * 0.78, 16]} />
      <meshStandardMaterial color="#120e0e" roughness={0.92} />
    </mesh>
    <mesh rotation={[0, 0, Math.PI / 4]}>
      <boxGeometry args={[size, size * 0.24, 0.022]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={intensity} />
    </mesh>
    <mesh rotation={[0, 0, -Math.PI / 4]}>
      <boxGeometry args={[size, size * 0.24, 0.022]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={intensity} />
    </mesh>
  </group>
);

export const EnemyMesh: React.FC<EnemyMeshProps> = ({
  type,
  state,
  highlighted,
  variant,
  detailLevel,
}) => {
  const storeVariant = useGameStore(
    (s) => s.progression.selectedVariants[type] ?? 'A'
  );
  const storeQuality = useGameStore((s) => s.graphicsQuality);
  const activeVariant: ModelVariant = variant ?? storeVariant;
  const effectiveDetail = detailLevel ?? storeQuality;
  const seg = effectiveDetail === 'high' ? 1 : 0.55;
  const S = (high: number) => Math.max(6, Math.round(high * seg));

  const bodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const crankRef = useRef<THREE.Group>(null);
  const keyRef = useRef<THREE.Group>(null);
  const gearsRef = useRef<THREE.Mesh[]>([]);
  const legsRef = useRef<THREE.Group[]>([]);
  const crossbarRef = useRef<THREE.Group>(null);
  const wispsRef = useRef<THREE.Mesh[]>([]);

  const geos = useMemo(() => {
    if (type === 'jack') {
      const pts: THREE.Vector3[] = [];
      const turns = 6.5;
      const steps = S(96);
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const angle = u * turns * Math.PI * 2;
        const radius = 0.145 + Math.sin(u * Math.PI) * 0.045;
        pts.push(
          new THREE.Vector3(Math.cos(angle) * radius, u * 0.72, Math.sin(angle) * radius)
        );
      }
      const hornL = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.12, 0.2, 0),
        new THREE.Vector3(-0.34, 0.37, -0.02),
        new THREE.Vector3(-0.48, 0.2, 0.05),
      ]);
      const hornM = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.24, -0.02),
        new THREE.Vector3(0, 0.54, -0.12),
        new THREE.Vector3(0, 0.59, -0.25),
      ]);
      const hornR = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.12, 0.2, 0),
        new THREE.Vector3(0.34, 0.37, -0.02),
        new THREE.Vector3(0.48, 0.2, 0.05),
      ]);
      return {
        spring: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), S(108), 0.025, S(12), false),
        hornL: new THREE.TubeGeometry(hornL, S(22), 0.068, S(14), false),
        hornM: new THREE.TubeGeometry(hornM, S(22), 0.07, S(14), false),
        hornR: new THREE.TubeGeometry(hornR, S(22), 0.068, S(14), false),
        houndTorso: null,
        houndGears: null,
        houndKey: null,
      };
    }

    if (type === 'hound') {
      // Arched gaunt hound silhouette (shoulder hump -> tucked waist -> hip)
      const torsoPts = [
        new THREE.Vector2(0.0, -0.45),
        new THREE.Vector2(0.18, -0.34),
        new THREE.Vector2(0.15, -0.1),
        new THREE.Vector2(0.24, 0.22),
        new THREE.Vector2(0.22, 0.42),
        new THREE.Vector2(0.0, 0.48),
      ];
      return {
        spring: null,
        hornL: null,
        hornM: null,
        hornR: null,
        houndTorso: new THREE.LatheGeometry(torsoPts, S(36)),
        houndGears: [
          createToothedGearGeometry(0.16, 0.122, 12, 0.038),
          createToothedGearGeometry(0.125, 0.095, 10, 0.038),
          createToothedGearGeometry(0.105, 0.078, 8, 0.038),
          createToothedGearGeometry(0.088, 0.064, 8, 0.036),
        ],
        houndKey: createBrassKeyBowGeometry(seg),
      };
    }

    return {
      spring: null,
      hornL: null,
      hornM: null,
      hornR: null,
      houndTorso: null,
      houndGears: null,
      houndKey: null,
    };
  }, [type, seg]);

  const tex = useMemo(() => {
    return {
      jackBox: type === 'jack' ? proceduralTextures.getJackBox() : null,
      jackMask: type === 'jack' ? proceduralTextures.getCrackedPorcelain(false) : null,
      houndPlush: type === 'hound' ? proceduralTextures.getStitchedPlush() : null,
      marionetteFace:
        type === 'marionette' ? proceduralTextures.getCrackedPorcelain(true) : null,
      marionetteDress:
        type === 'marionette' ? proceduralTextures.getWeatheredDress() : null,
    };
  }, [type]);

  useEffect(() => {
    return () => {
      geos.spring?.dispose();
      geos.hornL?.dispose();
      geos.hornM?.dispose();
      geos.hornR?.dispose();
      geos.houndTorso?.dispose();
      geos.houndGears?.forEach((g) => g.dispose());
      geos.houndKey?.dispose();
    };
  }, [geos]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const chasing = state === 'chase';
    const mult = chasing ? 2.1 : 1;

    if (bodyRef.current) {
      if (type === 'jack') {
        bodyRef.current.position.y = Math.abs(Math.sin(t * 5.2 * mult)) * 0.18;
        bodyRef.current.rotation.z = Math.sin(t * 4.2 * mult) * 0.1;
      } else if (type === 'hound') {
        bodyRef.current.position.y = Math.abs(Math.sin(t * 9.2 * mult)) * 0.11;
        bodyRef.current.rotation.x = Math.sin(t * 9.2 * mult) * 0.07;
      } else {
        bodyRef.current.position.y = 0.14 + Math.sin(t * 3.1 * mult) * 0.1;
        bodyRef.current.rotation.z = Math.sin(t * 5.5) * 0.07;
      }
    }

    if (headRef.current) {
      if (type === 'jack') {
        headRef.current.rotation.y = Math.sin(t * 3.8 * mult) * 0.35;
        headRef.current.rotation.x = chasing
          ? 0.22 + Math.sin(t * 9) * 0.1
          : Math.sin(t * 3) * 0.08;
      } else if (type === 'marionette') {
        headRef.current.rotation.z = Math.sin(t * 4.5) * 0.15;
      }
    }

    if (crankRef.current) {
      crankRef.current.rotation.x = t * (chasing ? 8 : 2.8);
    }
    if (keyRef.current) {
      keyRef.current.rotation.z = t * (chasing ? 10 : 3.5);
    }

    gearsRef.current.forEach((gear, idx) => {
      if (!gear) return;
      const dir = idx % 2 === 0 ? 1 : -1;
      gear.rotation.z = t * (chasing ? 6.5 : 2.2) * dir;
    });

    legsRef.current.forEach((limb, idx) => {
      if (!limb) return;
      if (type === 'hound') {
        const phase = idx < 2 ? 0 : Math.PI;
        limb.rotation.x = Math.sin(t * 9.2 * mult + phase) * (chasing ? 0.72 : 0.42);
      } else if (type === 'marionette') {
        const side = idx % 2 === 0 ? 1 : -1;
        limb.rotation.x = 0.25 + Math.sin(t * 3.8 * mult + side) * 0.32;
      }
    });

    if (crossbarRef.current) {
      crossbarRef.current.rotation.z = Math.sin(t * 2.5) * 0.1;
      crossbarRef.current.rotation.y = Math.sin(t * 1.8) * 0.14;
    }

    wispsRef.current.forEach((wisp, idx) => {
      if (!wisp) return;
      const p = (t * 0.55 + idx * 0.27) % 1;
      const angle = idx * 2.1 + t * 0.8;
      const radius = 0.32 + p * 0.26;
      wisp.position.x = Math.cos(angle) * radius;
      wisp.position.z = Math.sin(angle) * radius;
      wisp.position.y = 0.12 + p * 0.65;
      wisp.scale.setScalar(0.7 + p * 0.9);
      const mat = wisp.material as THREE.MeshStandardMaterial;
      mat.opacity = (1 - p) * 0.36;
    });
  });

  const chaseBoost = state === 'chase' ? 3.2 : 2.2;

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
        <ringGeometry args={[0.58, 0.75, S(34)]} />
        <meshBasicMaterial
          color={highlighted ? '#6effb3' : state === 'chase' ? '#ff2a4b' : '#ff7b3b'}
          transparent
          opacity={highlighted ? 0.85 : 0.45}
        />
      </mesh>

      {highlighted && (
        <mesh position={[0, 2.58, 0]}>
          <octahedronGeometry args={[0.2, 0]} />
          <meshStandardMaterial color="#6effb3" emissive="#6effb3" emissiveIntensity={1.7} />
        </mesh>
      )}

      {[0, 1, 2, 3, 4].map((i) => (
        <mesh
          key={i}
          ref={(el) => {
            if (el) wispsRef.current[i] = el;
          }}
          position={[0, 0.2, 0]}
        >
          <sphereGeometry args={[0.115, 10, 10]} />
          <meshStandardMaterial
            color="#101215"
            transparent
            opacity={0.32}
            roughness={1}
            depthWrite={false}
          />
        </mesh>
      ))}

      <group ref={bodyRef}>
        {/* ================= 1. UNRAVELED JACK-IN-THE-BOX ================= */}
        {type === 'jack' && (
          <group>
            {/* Weathered Framed Wooden Cube & Recessed Peeling Mint Panels */}
            <mesh position={[0, 0.36, 0]} castShadow>
              <boxGeometry args={[0.72, 0.7, 0.72]} />
              <meshStandardMaterial
                map={tex.jackBox?.map}
                bumpMap={tex.jackBox?.bumpMap}
                bumpScale={0.028}
                roughness={0.8}
              />
            </mesh>
            {/* Corner iron brackets */}
            {[
              [-0.365, -0.365],
              [0.365, -0.365],
              [-0.365, 0.365],
              [0.365, 0.365],
            ].map(([bx, bz], bi) => (
              <mesh key={bi} position={[bx, 0.36, bz]}>
                <boxGeometry args={[0.05, 0.72, 0.05]} />
                <meshStandardMaterial color="#3c342e" metalness={0.65} roughness={0.45} />
              </mesh>
            ))}
            <mesh position={[0, 0.715, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.58, 0.58]} />
              <meshStandardMaterial color="#110e0d" roughness={1} />
            </mesh>
            <mesh position={[0, 0.94, -0.44]} rotation={[-1.15, 0, 0]} castShadow>
              <boxGeometry args={[0.72, 0.08, 0.7]} />
              <meshStandardMaterial
                map={tex.jackBox?.map}
                bumpMap={tex.jackBox?.bumpMap}
                bumpScale={0.022}
                roughness={0.8}
              />
            </mesh>
            {activeVariant === 'B' && (
              <mesh position={[0.28, 1.05, -0.5]} rotation={[-1.15, 0, 0.25]}>
                <boxGeometry args={[0.16, 0.05, 0.32]} />
                <meshStandardMaterial color="#584234" roughness={0.86} />
              </mesh>
            )}
            <group ref={crankRef} position={[-0.38, 0.42, 0]}>
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.028, 0.028, 0.16, S(12)]} />
                <meshStandardMaterial color="#4a403a" metalness={0.8} roughness={0.32} />
              </mesh>
              <mesh position={[-0.08, 0.1, 0]}>
                <boxGeometry args={[0.036, 0.22, 0.036]} />
                <meshStandardMaterial color="#4a403a" metalness={0.8} roughness={0.32} />
              </mesh>
              <mesh position={[-0.18, 0.19, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.038, 0.032, 0.19, S(14)]} />
                <meshStandardMaterial color="#6e513e" roughness={0.62} />
              </mesh>
            </group>

            {geos.spring && (
              <mesh geometry={geos.spring} position={[0, 0.68, 0]} castShadow>
                <meshStandardMaterial color="#706258" metalness={0.88} roughness={0.28} />
              </mesh>
            )}

            <group ref={headRef} position={[0, 1.5, 0.04]}>
              {/* Two-Tier Sculpted 18-Pleat Dark Jester Ruff */}
              {Array.from({ length: 18 }).map((_, idx) => {
                const a = (idx / 18) * Math.PI * 2;
                return (
                  <group key={idx}>
                    <mesh
                      position={[Math.cos(a) * 0.23, -0.21, Math.sin(a) * 0.23]}
                      rotation={[0, -a, 0.48]}
                      castShadow
                    >
                      <coneGeometry args={[0.095, 0.26, 6]} />
                      <meshStandardMaterial color="#362c2b" roughness={0.88} flatShading />
                    </mesh>
                    <mesh
                      position={[Math.cos(a + 0.17) * 0.18, -0.15, Math.sin(a + 0.17) * 0.18]}
                      rotation={[0, -(a + 0.17), 0.35]}
                    >
                      <coneGeometry args={[0.075, 0.18, 5]} />
                      <meshStandardMaterial color="#483b39" roughness={0.88} flatShading />
                    </mesh>
                  </group>
                );
              })}

              <mesh castShadow>
                <sphereGeometry args={[0.285, S(36), S(28)]} />
                <meshPhysicalMaterial
                  map={tex.jackMask?.map}
                  bumpMap={tex.jackMask?.bumpMap}
                  bumpScale={0.018}
                  clearcoat={0.6}
                  roughness={0.3}
                  emissive={activeVariant === 'B' ? '#ff6b1a' : '#000000'}
                  emissiveIntensity={activeVariant === 'B' ? 0.15 : 0}
                />
              </mesh>
              <GlowingXEye
                position={[-0.1, 0.04, 0.258]}
                color="#ffad33"
                intensity={chaseBoost}
              />
              <GlowingXEye
                position={[0.1, 0.04, 0.258]}
                color="#ffad33"
                intensity={chaseBoost}
              />
              <mesh position={[0, -0.09, 0.248]} rotation={[0, 0, Math.PI]}>
                <torusGeometry args={[0.102, 0.018, S(8), S(20), Math.PI]} />
                <meshStandardMaterial color="#1c1515" roughness={0.68} />
              </mesh>

              {geos.hornL && geos.hornM && geos.hornR && (
                <>
                  <mesh geometry={geos.hornL} castShadow>
                    <meshStandardMaterial color="#2e2a2c" roughness={0.85} />
                  </mesh>
                  <mesh geometry={geos.hornM} castShadow>
                    <meshStandardMaterial color="#453b38" roughness={0.85} />
                  </mesh>
                  <mesh geometry={geos.hornR} castShadow>
                    <meshStandardMaterial color="#2e2a2c" roughness={0.85} />
                  </mesh>
                  {[
                    [-0.48, 0.19, 0.05],
                    [0, 0.59, -0.25],
                    [0.48, 0.19, 0.05],
                  ].map((bPos, bi) => (
                    <group key={bi} position={bPos as [number, number, number]}>
                      <mesh>
                        <sphereGeometry args={[0.052, S(16), S(14)]} />
                        <meshStandardMaterial color="#b88c3e" metalness={0.85} roughness={0.26} />
                      </mesh>
                      {activeVariant === 'B' && (
                        <mesh position={[0, -0.1, 0]}>
                          <boxGeometry args={[0.024, 0.16, 0.012]} />
                          <meshStandardMaterial color="#5e3a32" roughness={0.9} />
                        </mesh>
                      )}
                    </group>
                  ))}
                </>
              )}
            </group>
          </group>
        )}

        {/* ================= 2. UNRAVELED WIND-UP HOUND ================= */}
        {type === 'hound' && (
          <group>
            {/* Arched Gaunt Anatomical Plush Torso */}
            {geos.houndTorso && (
              <mesh
                geometry={geos.houndTorso}
                position={[0, 0.62, 0]}
                rotation={[Math.PI / 2, 0, 0]}
                castShadow
              >
                <meshStandardMaterial
                  map={tex.houndPlush?.map}
                  bumpMap={tex.houndPlush?.bumpMap}
                  bumpScale={0.032}
                  roughness={0.9}
                />
              </mesh>
            )}
            {/* 3D Raised Tan Cross-Stitches down spine & flanks */}
            {[-0.2, -0.05, 0.1, 0.25].map((sz, si) => (
              <mesh key={si} position={[0.17, 0.64, sz]} rotation={[0.4, 0.2, 0]}>
                <boxGeometry args={[0.014, 0.08, 0.018]} />
                <meshStandardMaterial color="#cbb084" roughness={0.85} />
              </mesh>
            ))}

            {activeVariant === 'B' &&
              [-0.12, 0.02, 0.16].map((rz, ri) => (
                <mesh key={ri} position={[0, 0.58, rz]} rotation={[0.1, 0, Math.PI / 2]}>
                  <torusGeometry args={[0.19, 0.014, 8, 22, Math.PI * 1.4]} />
                  <meshStandardMaterial color="#c99738" metalness={0.85} roughness={0.26} />
                </mesh>
              ))}

            {/* Dorsal Gear Bay + 4 Interlocking Extruded Toothed Brass Gears */}
            <mesh position={[0, 0.81, 0.04]}>
              <boxGeometry args={[0.21, 0.12, 0.58]} />
              <meshStandardMaterial color="#181210" roughness={0.92} />
            </mesh>
            {geos.houndGears &&
              [
                { pos: [0.055, 0.89, 0.21], idx: 0 },
                { pos: [-0.05, 0.87, 0.02], idx: 1 },
                { pos: [0.045, 0.85, -0.14], idx: 2 },
                { pos: [-0.04, 0.84, -0.26], idx: 3 },
              ].map((g) => (
                <mesh
                  key={g.idx}
                  ref={(el) => {
                    if (el) gearsRef.current[g.idx] = el;
                  }}
                  geometry={geos.houndGears![g.idx]}
                  position={g.pos as [number, number, number]}
                  rotation={[0, Math.PI / 2, 0]}
                  castShadow
                >
                  <meshStandardMaterial color="#c99738" metalness={0.88} roughness={0.22} />
                </mesh>
              ))}

            {/* Massive Ornate Brass Wind-Up Key */}
            <group ref={keyRef} position={[0, 0.96, -0.18]} rotation={[-0.48, 0, 0]}>
              <mesh>
                <cylinderGeometry args={[0.046, 0.046, 0.36, S(16)]} />
                <meshStandardMaterial color="#d8a848" metalness={0.88} roughness={0.2} />
              </mesh>
              {geos.houndKey && (
                <mesh geometry={geos.houndKey} position={[0, 0.24, 0]}>
                  <meshStandardMaterial color="#d8a848" metalness={0.88} roughness={0.2} />
                </mesh>
              )}
            </group>

            {/* 4 Stitched Legs with Splayed Clawed Paws */}
            {[
              [-0.2, 0.48, 0.3, 0],
              [0.2, 0.48, 0.3, 1],
              [-0.2, 0.48, -0.3, 2],
              [0.2, 0.48, -0.3, 3],
            ].map(([lx, ly, lz, idx]) => (
              <group
                key={idx}
                ref={(el) => {
                  if (el) legsRef.current[idx] = el;
                }}
                position={[lx, ly, lz]}
              >
                <mesh position={[0, -0.22, 0]} castShadow>
                  <capsuleGeometry args={[0.072, 0.34, S(12), S(18)]} />
                  <meshStandardMaterial map={tex.houndPlush?.map} bumpMap={tex.houndPlush?.bumpMap} bumpScale={0.028} roughness={0.9} />
                </mesh>
                <mesh position={[0, -0.42, 0.05]} scale={[1, 0.65, 1.32]} castShadow>
                  <sphereGeometry args={[0.098, S(18), S(14)]} />
                  <meshStandardMaterial color="#4a3d4c" roughness={0.88} />
                </mesh>
                {[-0.045, 0, 0.045].map((cx, ci) => (
                  <mesh key={ci} position={[cx, -0.45, 0.16]} rotation={[Math.PI / 2, 0, 0]}>
                    <coneGeometry args={[0.015, 0.05, 6]} />
                    <meshStandardMaterial color="#cbb89e" roughness={0.45} />
                  </mesh>
                ))}
              </group>
            ))}

            <mesh position={[0, 0.62, -0.52]} rotation={[-0.7, 0, 0]} castShadow>
              <capsuleGeometry args={[0.046, 0.29, S(8), S(14)]} />
              <meshStandardMaterial color="#3a2c3c" roughness={0.9} />
            </mesh>

            <group ref={headRef} position={[0, 0.66, 0.54]} rotation={[0.16, 0, 0]}>
              <mesh castShadow>
                <sphereGeometry args={[0.245, S(28), S(22)]} />
                <meshStandardMaterial map={tex.houndPlush?.map} bumpMap={tex.houndPlush?.bumpMap} bumpScale={0.028} roughness={0.9} />
              </mesh>
              <mesh position={[0, -0.06, 0.2]} scale={[0.92, 0.82, 1.15]} castShadow>
                <sphereGeometry args={[0.145, S(22), S(16)]} />
                <meshStandardMaterial color="#3d3240" roughness={0.88} />
              </mesh>
              <mesh position={[0, -0.02, 0.35]}>
                <sphereGeometry args={[0.048, S(14), S(14)]} />
                <meshStandardMaterial color="#18151a" roughness={0.4} />
              </mesh>
              {[-0.22, 0.22].map((ex, ei) => (
                <mesh key={ei} position={[ex, -0.1, -0.02]} rotation={[0.14, 0, ei === 0 ? 0.2 : -0.2]} castShadow>
                  <capsuleGeometry args={[0.078, 0.38, S(12), S(18)]} />
                  <meshStandardMaterial map={tex.houndPlush?.map} bumpMap={tex.houndPlush?.bumpMap} bumpScale={0.026} roughness={0.9} />
                </mesh>
              ))}
              <GlowingXEye position={[-0.1, 0.05, 0.215]} color="#ff2a3c" size={0.095} intensity={chaseBoost + 0.5} />
              <GlowingXEye position={[0.1, 0.05, 0.215]} color="#ff2a3c" size={0.095} intensity={chaseBoost + 0.5} />
            </group>
          </group>
        )}

        {/* ================= 3. UNRAVELED PORCELAIN MARIONETTE ================= */}
        {type === 'marionette' && (
          <group>
            {[-0.12, 0.12].map((lx, i) => (
              <group key={i} position={[lx, 0.45, 0]}>
                <mesh position={[0, -0.02, 0]}>
                  <sphereGeometry args={[0.052, S(14), S(12)]} />
                  <meshPhysicalMaterial color="#eae3d8" clearcoat={0.75} roughness={0.24} />
                </mesh>
                <mesh position={[0, -0.19, 0]} castShadow>
                  <capsuleGeometry args={[0.046, 0.32, S(12), S(16)]} />
                  <meshPhysicalMaterial map={tex.marionetteFace?.map} bumpMap={tex.marionetteFace?.bumpMap} bumpScale={0.018} clearcoat={0.75} roughness={0.24} />
                </mesh>
                <mesh position={[0, -0.38, 0.03]} scale={[0.9, 0.6, 1.32]}>
                  <sphereGeometry args={[0.068, S(14), S(12)]} />
                  <meshStandardMaterial color="#3c2f29" roughness={0.58} />
                </mesh>
              </group>
            ))}

            {/* Victorian Tunic + Bloomers/Skirt + Optional Tattered Petticoat Tier */}
            <mesh position={[0, 0.68, 0]} castShadow>
              <coneGeometry args={[0.33, 0.64, S(28)]} />
              <meshStandardMaterial map={tex.marionetteDress} roughness={0.84} />
            </mesh>
            {activeVariant === 'B' && (
              <mesh position={[0, 0.56, 0]} castShadow>
                <coneGeometry args={[0.37, 0.34, S(24)]} />
                <meshStandardMaterial map={tex.marionetteDress} transparent opacity={0.85} roughness={0.9} />
              </mesh>
            )}
            <mesh position={[0, 1.05, 0]} castShadow>
              <cylinderGeometry args={[0.165, 0.135, 0.35, S(24)]} />
              <meshStandardMaterial map={tex.marionetteDress} roughness={0.84} />
            </mesh>

            {/* Double-Layer 18-Pleat Radial Accordion Neck Ruff */}
            {Array.from({ length: 18 }).map((_, idx) => {
              const a = (idx / 18) * Math.PI * 2;
              return (
                <group key={idx}>
                  <mesh
                    position={[Math.cos(a) * 0.22, 1.24, Math.sin(a) * 0.22]}
                    rotation={[0, -a, 0.58]}
                    castShadow
                  >
                    <coneGeometry args={[0.075, 0.24, 5]} />
                    <meshStandardMaterial map={tex.marionetteDress} roughness={0.86} flatShading />
                  </mesh>
                  <mesh
                    position={[Math.cos(a + 0.18) * 0.17, 1.27, Math.sin(a + 0.18) * 0.17]}
                    rotation={[0, -(a + 0.18), 0.44]}
                  >
                    <coneGeometry args={[0.058, 0.17, 4]} />
                    <meshStandardMaterial map={tex.marionetteDress} roughness={0.86} flatShading />
                  </mesh>
                </group>
              );
            })}

            {/* Ball-Jointed Porcelain Arms + Puffed Sleeves */}
            {[
              { x: -0.22, idx: 0 },
              { x: 0.22, idx: 1 },
            ].map((arm) => (
              <group
                key={arm.idx}
                ref={(el) => {
                  if (el) legsRef.current[arm.idx] = el;
                }}
                position={[arm.x, 1.15, 0]}
              >
                <mesh position={[0, -0.04, 0]} castShadow>
                  <sphereGeometry args={[0.105, S(20), S(16)]} />
                  <meshStandardMaterial map={tex.marionetteDress} roughness={0.84} />
                </mesh>
                <mesh position={[0, -0.26, 0.04]} castShadow>
                  <capsuleGeometry args={[0.042, 0.34, S(12), S(16)]} />
                  <meshPhysicalMaterial map={tex.marionetteFace?.map} bumpMap={tex.marionetteFace?.bumpMap} bumpScale={0.016} clearcoat={0.75} roughness={0.24} />
                </mesh>
                <mesh position={[0, -0.45, 0.05]}>
                  <sphereGeometry args={[0.052, S(14), S(12)]} />
                  <meshPhysicalMaterial color="#eae3d8" clearcoat={0.75} roughness={0.24} />
                </mesh>
              </group>
            ))}

            <group ref={headRef} position={[0, 1.49, 0.02]}>
              <mesh castShadow>
                <sphereGeometry args={[0.225, S(36), S(28)]} />
                <meshPhysicalMaterial
                  map={tex.marionetteFace?.map}
                  bumpMap={tex.marionetteFace?.bumpMap}
                  bumpScale={0.02}
                  clearcoat={0.88}
                  roughness={0.16}
                  emissive={activeVariant === 'B' ? '#38bdf8' : '#000000'}
                  emissiveIntensity={activeVariant === 'B' ? 0.16 : 0}
                />
              </mesh>
              {[-0.075, 0.075].map((ex, ei) => (
                <group key={ei} position={[ex, 0.02, 0.198]}>
                  <mesh>
                    <sphereGeometry args={[0.044, S(16), S(14)]} />
                    <meshStandardMaterial color="#d0faff" emissive="#72f2ff" emissiveIntensity={chaseBoost + 0.6} />
                  </mesh>
                  <mesh position={[0, 0, 0.024]}>
                    <sphereGeometry args={[0.02, S(10), S(10)]} />
                    <meshBasicMaterial color="#ffffff" />
                  </mesh>
                </group>
              ))}
              <mesh position={[0, -0.09, 0.205]}>
                <boxGeometry args={[0.064, 0.016, 0.012]} />
                <meshStandardMaterial color="#3c2f2d" />
              </mesh>
            </group>

            <group ref={crossbarRef} position={[0, 2.28, 0]}>
              <mesh castShadow>
                <boxGeometry args={[0.84, 0.062, 0.078]} />
                <meshStandardMaterial color="#5e402d" roughness={0.8} />
              </mesh>
              <mesh castShadow>
                <boxGeometry args={[0.078, 0.062, 0.84]} />
                <meshStandardMaterial color="#5e402d" roughness={0.8} />
              </mesh>
              {activeVariant === 'B' &&
                [
                  [-0.42, 0, 0],
                  [0.42, 0, 0],
                  [0, 0, -0.42],
                  [0, 0, 0.42],
                ].map(([cx, cy, cz], ci) => (
                  <mesh key={ci} position={[cx, cy, cz]}>
                    <sphereGeometry args={[0.05, S(12), S(12)]} />
                    <meshStandardMaterial color="#c89c4e" metalness={0.86} roughness={0.22} />
                  </mesh>
                ))}
              {[
                { x: -0.34, z: 0, h: 1.15, rz: -0.1 },
                { x: 0.34, z: 0, h: 1.15, rz: 0.1 },
                { x: -0.22, z: 0.02, h: 1.08, rz: 0 },
                { x: 0.22, z: 0.02, h: 1.08, rz: 0 },
                { x: 0, z: 0.22, h: 0.72, rz: 0 },
                { x: 0, z: -0.18, h: 0.86, rz: 0 },
              ].map((str, idx) => (
                <mesh key={idx} position={[str.x, -str.h / 2, str.z]} rotation={[0, 0, str.rz]}>
                  <cylinderGeometry args={[0.008, 0.008, str.h, S(8)]} />
                  <meshStandardMaterial color="#b59876" roughness={0.88} />
                </mesh>
              ))}
            </group>
          </group>
        )}
      </group>
    </group>
  );
};
