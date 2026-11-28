import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { EnemyType } from '../../../../shared/types';
import { proceduralTextures } from './proceduralTextures';

interface EnemyMeshProps {
  type: EnemyType;
  state: 'patrol' | 'alert' | 'chase' | 'investigate';
  highlighted: boolean;
}

function createToothedGearGeometry(outerR: number, innerR: number, teeth: number, depth: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.25;
    const a2 = a0 + step * 0.5;
    const a3 = a0 + step * 0.75;
    if (i === 0) shape.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    else shape.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    shape.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
    shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    shape.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
  }
  shape.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, innerR * 0.35, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006 });
  geo.center();
  return geo;
}

const GlowingXEye: React.FC<{
  position: [number, number, number];
  color: string;
  size?: number;
  intensity?: number;
}> = ({ position, color, size = 0.088, intensity = 2.6 }) => (
  <group position={position}>
    <mesh position={[0, 0, -0.008]}>
      <circleGeometry args={[size * 0.72, 12]} />
      <meshStandardMaterial color="#141010" roughness={0.9} />
    </mesh>
    <mesh rotation={[0, 0, Math.PI / 4]}>
      <boxGeometry args={[size, size * 0.24, 0.02]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={intensity} />
    </mesh>
    <mesh rotation={[0, 0, -Math.PI / 4]}>
      <boxGeometry args={[size, size * 0.24, 0.02]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={intensity} />
    </mesh>
  </group>
);

export const EnemyMesh: React.FC<EnemyMeshProps> = ({
  type,
  state,
  highlighted,
}) => {
  const bodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const crankRef = useRef<THREE.Group>(null);
  const keyRef = useRef<THREE.Group>(null);
  const gearsRef = useRef<THREE.Mesh[]>([]);
  const legsRef = useRef<THREE.Group[]>([]);
  const crossbarRef = useRef<THREE.Group>(null);
  const wispsRef = useRef<THREE.Mesh[]>([]);

  // Jack helical coil spring + curved drooping 3-tail jester horns
  const jackGeos = useMemo(() => {
    if (type !== 'jack') return null;
    const pts: THREE.Vector3[] = [];
    const turns = 6;
    const steps = 72;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const angle = u * turns * Math.PI * 2;
      const radius = 0.14 + Math.sin(u * Math.PI) * 0.04;
      pts.push(new THREE.Vector3(Math.cos(angle) * radius, u * 0.68, Math.sin(angle) * radius));
    }
    const hornL = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.12, 0.2, 0),
      new THREE.Vector3(-0.32, 0.36, -0.02),
      new THREE.Vector3(-0.46, 0.22, 0.04),
    ]);
    const hornM = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.24, -0.02),
      new THREE.Vector3(0, 0.52, -0.1),
      new THREE.Vector3(0, 0.58, -0.22),
    ]);
    const hornR = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.12, 0.2, 0),
      new THREE.Vector3(0.32, 0.36, -0.02),
      new THREE.Vector3(0.46, 0.22, 0.04),
    ]);
    return {
      spring: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 84, 0.024, 10, false),
      hornL: new THREE.TubeGeometry(hornL, 14, 0.068, 10, false),
      hornM: new THREE.TubeGeometry(hornM, 14, 0.068, 10, false),
      hornR: new THREE.TubeGeometry(hornR, 14, 0.068, 10, false),
    };
  }, [type]);

  // Hound true toothed ExtrudeGeometry cogwheels
  const houndGears = useMemo(() => {
    if (type !== 'hound') return null;
    return [
      createToothedGearGeometry(0.15, 0.115, 10, 0.036),
      createToothedGearGeometry(0.115, 0.088, 8, 0.036),
      createToothedGearGeometry(0.095, 0.072, 8, 0.036),
    ];
  }, [type]);

  const tex = useMemo(() => {
    return {
      jackBox: type === 'jack' ? proceduralTextures.getJackBox() : null,
      jackMask: type === 'jack' ? proceduralTextures.getCrackedPorcelain(false) : null,
      houndPlush: type === 'hound' ? proceduralTextures.getStitchedPlush() : null,
      marionetteFace: type === 'marionette' ? proceduralTextures.getCrackedPorcelain(true) : null,
      marionetteDress: type === 'marionette' ? proceduralTextures.getWeatheredDress() : null,
    };
  }, [type]);

  useEffect(() => {
    return () => {
      jackGeos?.spring.dispose();
      jackGeos?.hornL.dispose();
      jackGeos?.hornM.dispose();
      jackGeos?.hornR.dispose();
      houndGears?.forEach((g) => g.dispose());
    };
  }, [jackGeos, houndGears]);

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
        headRef.current.rotation.x = chasing ? 0.22 + Math.sin(t * 9) * 0.1 : Math.sin(t * 3) * 0.08;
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
      mat.opacity = (1 - p) * 0.34;
    });
  });

  const chaseBoost = state === 'chase' ? 3.2 : 2.1;

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
        <ringGeometry args={[0.58, 0.75, 26]} />
        <meshBasicMaterial
          color={highlighted ? '#6effb3' : state === 'chase' ? '#ff2a4b' : '#ff7b3b'}
          transparent
          opacity={highlighted ? 0.85 : 0.45}
        />
      </mesh>

      {highlighted && (
        <mesh position={[0, 2.55, 0]}>
          <octahedronGeometry args={[0.2, 0]} />
          <meshStandardMaterial color="#6effb3" emissive="#6effb3" emissiveIntensity={1.7} />
        </mesh>
      )}

      {[0, 1, 2, 3].map((i) => (
        <mesh
          key={i}
          ref={(el) => {
            if (el) wispsRef.current[i] = el;
          }}
          position={[0, 0.2, 0]}
        >
          <sphereGeometry args={[0.11, 8, 8]} />
          <meshStandardMaterial color="#121417" transparent opacity={0.3} roughness={1} depthWrite={false} />
        </mesh>
      ))}

      <group ref={bodyRef}>
        {/* 1. UNRAVELED JACK-IN-THE-BOX */}
        {type === 'jack' && (
          <group>
            <mesh position={[0, 0.36, 0]} castShadow>
              <boxGeometry args={[0.72, 0.7, 0.72]} />
              <meshStandardMaterial
                map={tex.jackBox?.map}
                bumpMap={tex.jackBox?.bumpMap}
                bumpScale={0.025}
                roughness={0.8}
              />
            </mesh>
            <mesh position={[0, 0.715, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.58, 0.58]} />
              <meshStandardMaterial color="#110e0d" roughness={1} />
            </mesh>
            <mesh position={[0, 0.94, -0.44]} rotation={[-1.15, 0, 0]} castShadow>
              <boxGeometry args={[0.72, 0.08, 0.7]} />
              <meshStandardMaterial
                map={tex.jackBox?.map}
                bumpMap={tex.jackBox?.bumpMap}
                bumpScale={0.02}
                roughness={0.8}
              />
            </mesh>
            <group ref={crankRef} position={[-0.38, 0.42, 0]}>
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.028, 0.028, 0.16, 8]} />
                <meshStandardMaterial color="#4a403a" metalness={0.78} roughness={0.35} />
              </mesh>
              <mesh position={[-0.08, 0.1, 0]}>
                <boxGeometry args={[0.035, 0.22, 0.035]} />
                <meshStandardMaterial color="#4a403a" metalness={0.78} roughness={0.35} />
              </mesh>
              <mesh position={[-0.18, 0.19, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.036, 0.03, 0.18, 10]} />
                <meshStandardMaterial color="#6e513e" roughness={0.65} />
              </mesh>
            </group>

            {jackGeos && (
              <mesh geometry={jackGeos.spring} position={[0, 0.68, 0]} castShadow>
                <meshStandardMaterial color="#685b52" metalness={0.88} roughness={0.3} />
              </mesh>
            )}

            <group ref={headRef} position={[0, 1.48, 0.04]}>
              {/* Multi-pleated dark jester ruff */}
              {Array.from({ length: 12 }).map((_, idx) => {
                const a = (idx / 12) * Math.PI * 2;
                return (
                  <mesh
                    key={idx}
                    position={[Math.cos(a) * 0.22, -0.21, Math.sin(a) * 0.22]}
                    rotation={[0, -a, 0.45]}
                    castShadow
                  >
                    <coneGeometry args={[0.1, 0.24, 5]} />
                    <meshStandardMaterial color="#362c2b" roughness={0.88} flatShading />
                  </mesh>
                );
              })}

              <mesh castShadow>
                <sphereGeometry args={[0.28, 22, 20]} />
                <meshPhysicalMaterial
                  map={tex.jackMask?.map}
                  bumpMap={tex.jackMask?.bumpMap}
                  bumpScale={0.015}
                  clearcoat={0.55}
                  roughness={0.32}
                />
              </mesh>
              <GlowingXEye position={[-0.1, 0.04, 0.255]} color="#ffad33" intensity={chaseBoost} />
              <GlowingXEye position={[0.1, 0.04, 0.255]} color="#ffad33" intensity={chaseBoost} />
              <mesh position={[0, -0.09, 0.245]} rotation={[0, 0, Math.PI]}>
                <torusGeometry args={[0.1, 0.018, 6, 14, Math.PI]} />
                <meshStandardMaterial color="#1c1515" roughness={0.7} />
              </mesh>

              {/* Curved drooping 3-tail jester horns + brass jingle bells */}
              {jackGeos && (
                <>
                  <mesh geometry={jackGeos.hornL} castShadow>
                    <meshStandardMaterial color="#2e2a2c" roughness={0.85} />
                  </mesh>
                  <mesh geometry={jackGeos.hornM} castShadow>
                    <meshStandardMaterial color="#453b38" roughness={0.85} />
                  </mesh>
                  <mesh geometry={jackGeos.hornR} castShadow>
                    <meshStandardMaterial color="#2e2a2c" roughness={0.85} />
                  </mesh>
                  {[
                    [-0.46, 0.2, 0.04],
                    [0, 0.58, -0.22],
                    [0.46, 0.2, 0.04],
                  ].map((bPos, bi) => (
                    <mesh key={bi} position={bPos as [number, number, number]}>
                      <sphereGeometry args={[0.048, 12, 12]} />
                      <meshStandardMaterial color="#b3883c" metalness={0.84} roughness={0.28} />
                    </mesh>
                  ))}
                </>
              )}
            </group>
          </group>
        )}

        {/* 2. UNRAVELED WIND-UP HOUND */}
        {type === 'hound' && (
          <group>
            <mesh position={[0, 0.62, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <capsuleGeometry args={[0.25, 0.66, 12, 18]} />
              <meshStandardMaterial
                map={tex.houndPlush?.map}
                bumpMap={tex.houndPlush?.bumpMap}
                bumpScale={0.028}
                roughness={0.9}
              />
            </mesh>

            {/* Dorsal gear cavity + true toothed ExtrudeGeometry interlocking brass cogwheels */}
            <mesh position={[0, 0.82, 0.02]}>
              <boxGeometry args={[0.2, 0.12, 0.54]} />
              <meshStandardMaterial color="#181210" roughness={0.92} />
            </mesh>
            {houndGears &&
              [
                { pos: [0.055, 0.88, 0.18], idx: 0 },
                { pos: [-0.05, 0.86, -0.02], idx: 1 },
                { pos: [0.045, 0.85, -0.18], idx: 2 },
              ].map((g) => (
                <mesh
                  key={g.idx}
                  ref={(el) => {
                    if (el) gearsRef.current[g.idx] = el;
                  }}
                  geometry={houndGears[g.idx]}
                  position={g.pos as [number, number, number]}
                  rotation={[0, Math.PI / 2, 0]}
                  castShadow
                >
                  <meshStandardMaterial color="#c99738" metalness={0.86} roughness={0.24} />
                </mesh>
              ))}

            <group ref={keyRef} position={[0, 0.96, -0.18]} rotation={[-0.48, 0, 0]}>
              <mesh>
                <cylinderGeometry args={[0.045, 0.045, 0.34, 12]} />
                <meshStandardMaterial color="#d8a848" metalness={0.86} roughness={0.22} />
              </mesh>
              <mesh position={[-0.14, 0.2, 0]}>
                <torusGeometry args={[0.115, 0.035, 10, 20]} />
                <meshStandardMaterial color="#d8a848" metalness={0.86} roughness={0.22} />
              </mesh>
              <mesh position={[0.14, 0.2, 0]}>
                <torusGeometry args={[0.115, 0.035, 10, 20]} />
                <meshStandardMaterial color="#d8a848" metalness={0.86} roughness={0.22} />
              </mesh>
            </group>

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
                  <capsuleGeometry args={[0.072, 0.34, 8, 12]} />
                  <meshStandardMaterial
                    map={tex.houndPlush?.map}
                    bumpMap={tex.houndPlush?.bumpMap}
                    bumpScale={0.025}
                    roughness={0.9}
                  />
                </mesh>
                <mesh position={[0, -0.42, 0.05]} scale={[1, 0.65, 1.3]} castShadow>
                  <sphereGeometry args={[0.095, 12, 10]} />
                  <meshStandardMaterial color="#4a3d4c" roughness={0.88} />
                </mesh>
              </group>
            ))}

            <mesh position={[0, 0.62, -0.52]} rotation={[-0.7, 0, 0]} castShadow>
              <capsuleGeometry args={[0.045, 0.28, 6, 10]} />
              <meshStandardMaterial color="#3a2c3c" roughness={0.9} />
            </mesh>

            <group ref={headRef} position={[0, 0.68, 0.52]}>
              <mesh castShadow>
                <sphereGeometry args={[0.24, 18, 16]} />
                <meshStandardMaterial
                  map={tex.houndPlush?.map}
                  bumpMap={tex.houndPlush?.bumpMap}
                  bumpScale={0.025}
                  roughness={0.9}
                />
              </mesh>
              <mesh position={[0, -0.06, 0.2]} scale={[0.9, 0.8, 1.1]} castShadow>
                <sphereGeometry args={[0.14, 14, 12]} />
                <meshStandardMaterial color="#3d3240" roughness={0.88} />
              </mesh>
              <mesh position={[0, -0.02, 0.34]}>
                <sphereGeometry args={[0.045, 10, 10]} />
                <meshStandardMaterial color="#18151a" roughness={0.4} />
              </mesh>
              <mesh position={[-0.22, -0.08, -0.02]} rotation={[0.1, 0, 0.18]} castShadow>
                <capsuleGeometry args={[0.075, 0.34, 8, 12]} />
                <meshStandardMaterial
                  map={tex.houndPlush?.map}
                  bumpMap={tex.houndPlush?.bumpMap}
                  bumpScale={0.025}
                  roughness={0.9}
                />
              </mesh>
              <mesh position={[0.22, -0.08, -0.02]} rotation={[0.1, 0, -0.18]} castShadow>
                <capsuleGeometry args={[0.075, 0.34, 8, 12]} />
                <meshStandardMaterial
                  map={tex.houndPlush?.map}
                  bumpMap={tex.houndPlush?.bumpMap}
                  bumpScale={0.025}
                  roughness={0.9}
                />
              </mesh>
              <GlowingXEye position={[-0.1, 0.05, 0.21]} color="#ff2a3c" size={0.09} intensity={chaseBoost + 0.5} />
              <GlowingXEye position={[0.1, 0.05, 0.21]} color="#ff2a3c" size={0.09} intensity={chaseBoost + 0.5} />
            </group>
          </group>
        )}

        {/* 3. UNRAVELED PORCELAIN MARIONETTE */}
        {type === 'marionette' && (
          <group>
            {[-0.12, 0.12].map((lx, i) => (
              <group key={i} position={[lx, 0.45, 0]}>
                <mesh position={[0, -0.18, 0]} castShadow>
                  <capsuleGeometry args={[0.045, 0.32, 8, 10]} />
                  <meshPhysicalMaterial
                    map={tex.marionetteFace?.map}
                    bumpMap={tex.marionetteFace?.bumpMap}
                    bumpScale={0.015}
                    clearcoat={0.75}
                    roughness={0.26}
                  />
                </mesh>
                <mesh position={[0, -0.38, 0.03]} scale={[0.9, 0.6, 1.3]}>
                  <sphereGeometry args={[0.065, 10, 10]} />
                  <meshStandardMaterial color="#3c2f29" roughness={0.6} />
                </mesh>
              </group>
            ))}

            <mesh position={[0, 0.68, 0]} castShadow>
              <coneGeometry args={[0.32, 0.62, 16]} />
              <meshStandardMaterial map={tex.marionetteDress} roughness={0.85} />
            </mesh>
            <mesh position={[0, 1.05, 0]} castShadow>
              <cylinderGeometry args={[0.16, 0.13, 0.34, 16]} />
              <meshStandardMaterial map={tex.marionetteDress} roughness={0.85} />
            </mesh>
            {/* 16-pleat sculpted radial neck ruff */}
            {Array.from({ length: 16 }).map((_, idx) => {
              const a = (idx / 16) * Math.PI * 2;
              return (
                <mesh
                  key={idx}
                  position={[Math.cos(a) * 0.21, 1.24, Math.sin(a) * 0.21]}
                  rotation={[0, -a, 0.55]}
                  castShadow
                >
                  <coneGeometry args={[0.075, 0.22, 4]} />
                  <meshStandardMaterial map={tex.marionetteDress} roughness={0.86} flatShading />
                </mesh>
              );
            })}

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
                  <sphereGeometry args={[0.1, 14, 12]} />
                  <meshStandardMaterial map={tex.marionetteDress} roughness={0.85} />
                </mesh>
                <mesh position={[0, -0.26, 0.04]} castShadow>
                  <capsuleGeometry args={[0.042, 0.34, 8, 10]} />
                  <meshPhysicalMaterial
                    map={tex.marionetteFace?.map}
                    bumpMap={tex.marionetteFace?.bumpMap}
                    bumpScale={0.015}
                    clearcoat={0.75}
                    roughness={0.24}
                  />
                </mesh>
                <mesh position={[0, -0.45, 0.05]}>
                  <sphereGeometry args={[0.05, 10, 10]} />
                  <meshPhysicalMaterial color="#eae3d8" clearcoat={0.75} roughness={0.24} />
                </mesh>
              </group>
            ))}

            <group ref={headRef} position={[0, 1.48, 0.02]}>
              <mesh castShadow>
                <sphereGeometry args={[0.22, 22, 20]} />
                <meshPhysicalMaterial
                  map={tex.marionetteFace?.map}
                  bumpMap={tex.marionetteFace?.bumpMap}
                  bumpScale={0.018}
                  clearcoat={0.85}
                  roughness={0.18}
                />
              </mesh>
              <mesh position={[-0.075, 0.02, 0.195]}>
                <sphereGeometry args={[0.042, 12, 12]} />
                <meshStandardMaterial
                  color="#c2f8ff"
                  emissive="#72f2ff"
                  emissiveIntensity={chaseBoost + 0.6}
                />
              </mesh>
              <mesh position={[0.075, 0.02, 0.195]}>
                <sphereGeometry args={[0.042, 12, 12]} />
                <meshStandardMaterial
                  color="#c2f8ff"
                  emissive="#72f2ff"
                  emissiveIntensity={chaseBoost + 0.6}
                />
              </mesh>
              <mesh position={[0, -0.09, 0.2]}>
                <boxGeometry args={[0.06, 0.015, 0.01]} />
                <meshStandardMaterial color="#3c2f2d" />
              </mesh>
            </group>

            <group ref={crossbarRef} position={[0, 2.26, 0]}>
              <mesh castShadow>
                <boxGeometry args={[0.82, 0.06, 0.075]} />
                <meshStandardMaterial color="#5e402d" roughness={0.8} />
              </mesh>
              <mesh castShadow>
                <boxGeometry args={[0.075, 0.06, 0.82]} />
                <meshStandardMaterial color="#5e402d" roughness={0.8} />
              </mesh>
              {[
                { x: -0.34, z: 0, h: 1.45, rz: -0.06 },
                { x: 0.34, z: 0, h: 1.45, rz: 0.06 },
                { x: -0.22, z: 0.02, h: 1.08, rz: 0 },
                { x: 0.22, z: 0.02, h: 1.08, rz: 0 },
                { x: 0, z: 0.22, h: 0.72, rz: 0 },
                { x: 0, z: -0.18, h: 0.85, rz: 0 },
              ].map((str, idx) => (
                <mesh
                  key={idx}
                  position={[str.x, -str.h / 2, str.z]}
                  rotation={[0, 0, str.rz]}
                >
                  <cylinderGeometry args={[0.007, 0.007, str.h, 6]} />
                  <meshStandardMaterial color="#b59876" roughness={0.9} />
                </mesh>
              ))}
            </group>
          </group>
        )}
      </group>
    </group>
  );
};
