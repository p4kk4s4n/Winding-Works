import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { CHARACTERS } from '../../../../shared/gameData';
import type { AnimationState, CharacterId } from '../../../../shared/types';
import { proceduralTextures } from './proceduralTextures';

export interface CharacterMeshProps {
  characterId: CharacterId;
  name?: string;
  animationState: AnimationState;
  isCrouching?: boolean;
  lumaGlow?: boolean;
  abilityActive?: boolean;
  hitFlash?: boolean;
  isPanic?: boolean;
  isLocal?: boolean;
  showLabel?: boolean;
}

type VexMood = 'calm' | 'stressed' | 'panic';

function drawVexFace(ctx: CanvasRenderingContext2D, mood: VexMood): void {
  ctx.fillStyle = '#141612';
  ctx.fillRect(0, 0, 128, 96);

  ctx.fillStyle = 'rgba(255, 210, 76, 0.06)';
  for (let y = 0; y < 96; y += 4) {
    ctx.fillRect(0, y, 128, 2);
  }

  if (mood === 'panic') {
    ctx.fillStyle = '#ff4d6d';
    ctx.fillRect(22, 24, 18, 8);
    ctx.fillRect(32, 32, 16, 8);
    ctx.fillRect(22, 40, 18, 8);
    ctx.fillRect(88, 24, 18, 8);
    ctx.fillRect(80, 32, 16, 8);
    ctx.fillRect(88, 40, 18, 8);
    ctx.fillRect(36, 66, 56, 12);
    ctx.fillStyle = '#141612';
    ctx.fillRect(46, 68, 8, 8);
    ctx.fillRect(62, 68, 8, 8);
    ctx.fillRect(78, 68, 8, 8);
  } else if (mood === 'stressed') {
    ctx.fillStyle = '#ffaa33';
    ctx.fillRect(26, 22, 16, 22);
    ctx.fillRect(86, 22, 16, 22);
    ctx.fillStyle = '#141612';
    ctx.fillRect(31, 29, 6, 8);
    ctx.fillRect(91, 29, 6, 8);
    ctx.fillStyle = '#ffaa33';
    ctx.fillRect(38, 66, 14, 6);
    ctx.fillRect(52, 60, 24, 6);
    ctx.fillRect(76, 66, 14, 6);
  } else {
    ctx.fillStyle = '#ffd24c';
    ctx.fillRect(28, 26, 14, 18);
    ctx.fillRect(32, 22, 6, 4);
    ctx.fillRect(86, 26, 14, 18);
    ctx.fillRect(90, 22, 6, 4);
    ctx.fillRect(44, 58, 8, 6);
    ctx.fillRect(76, 58, 8, 6);
    ctx.fillRect(52, 64, 24, 6);
  }
}

export const CharacterMesh: React.FC<CharacterMeshProps> = ({
  characterId,
  name,
  animationState,
  isCrouching = false,
  lumaGlow = false,
  abilityActive = false,
  hitFlash = false,
  isPanic = false,
  isLocal = false,
  showLabel = true,
}) => {
  const def = CHARACTERS[characterId];
  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const clockHandMinRef = useRef<THREE.Group>(null);
  const clockHandHrRef = useRef<THREE.Group>(null);
  const windKeyRef = useRef<THREE.Group>(null);
  const tailRef = useRef<THREE.Group>(null);
  const wingsRef = useRef<THREE.Group[]>([]);
  const skateWheelsRef = useRef<THREE.Mesh[]>([]);
  const steamPuffsRef = useRef<THREE.Mesh[]>([]);
  const fireflyCoreRef = useRef<THREE.Mesh>(null);
  const auraRingRef = useRef<THREE.Mesh>(null);
  const crouchBlendRef = useRef(0);
  const lastVexMoodRef = useRef<VexMood | null>(null);

  // Pip sculpted porcelain teacup & curled handle
  const pipGeos = useMemo(() => {
    const cupPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.24, 0.0),
      new THREE.Vector2(0.33, 0.14),
      new THREE.Vector2(0.39, 0.36),
      new THREE.Vector2(0.41, 0.48),
      new THREE.Vector2(0.37, 0.48),
      new THREE.Vector2(0.31, 0.36),
      new THREE.Vector2(0.0, 0.34),
    ];
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.35, 0.38, 0),
      new THREE.Vector3(-0.56, 0.39, 0),
      new THREE.Vector3(-0.54, 0.15, 0),
      new THREE.Vector3(-0.33, 0.1, 0),
    ]);
    return {
      cup: new THREE.LatheGeometry(cupPts, 32),
      handle: new THREE.TubeGeometry(handleCurve, 20, 0.042, 12, false),
    };
  }, []);

  // Gordo spun copper kettle lid (LatheGeometry)
  const gordoLidGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.0, 0.13),
      new THREE.Vector2(0.06, 0.12),
      new THREE.Vector2(0.05, 0.08),
      new THREE.Vector2(0.18, 0.06),
      new THREE.Vector2(0.24, 0.01),
      new THREE.Vector2(0.26, 0.0),
      new THREE.Vector2(0.22, -0.02),
    ];
    return new THREE.LatheGeometry(pts, 28);
  }, []);

  // Bram twirled handlebar mustache
  const bramMustacheGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.15, -0.005, 0),
      new THREE.Vector3(-0.08, 0.02, 0.012),
      new THREE.Vector3(0, -0.012, 0.018),
      new THREE.Vector3(0.08, 0.02, 0.012),
      new THREE.Vector3(0.15, -0.005, 0),
    ]);
    return new THREE.TubeGeometry(curve, 20, 0.022, 8, false);
  }, []);

  // Vex coiled power-cord tail + twin zigzag antennas
  const vexGeos = useMemo(() => {
    const cordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.32, -0.14),
      new THREE.Vector3(0.14, 0.25, -0.32),
      new THREE.Vector3(0.28, 0.36, -0.26),
      new THREE.Vector3(0.2, 0.46, -0.36),
      new THREE.Vector3(0.35, 0.42, -0.46),
      new THREE.Vector3(0.45, 0.56, -0.45),
    ]);
    const leftAntCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.08, 0, 0),
      new THREE.Vector3(-0.18, 0.08, 0),
      new THREE.Vector3(-0.14, 0.17, 0),
      new THREE.Vector3(-0.26, 0.27, 0),
    ]);
    const rightAntCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.08, 0, 0),
      new THREE.Vector3(0.18, 0.08, 0),
      new THREE.Vector3(0.14, 0.17, 0),
      new THREE.Vector3(0.26, 0.27, 0),
    ]);
    return {
      cord: new THREE.TubeGeometry(cordCurve, 28, 0.028, 10, false),
      leftAnt: new THREE.TubeGeometry(leftAntCurve, 14, 0.016, 8, false),
      rightAnt: new THREE.TubeGeometry(rightAntCurve, 14, 0.016, 8, false),
    };
  }, []);

  // Shared cached procedural diffuse & bump textures
  const tex = useMemo(() => {
    return {
      pipCup: characterId === 'pip' ? proceduralTextures.getPipCup() : null,
      pipKnit:
        characterId === 'pip'
          ? proceduralTextures.getKnit('pip', '#349099', '#256c73', '#49adb8')
          : null,
      kikiFur:
        characterId === 'kiki'
          ? proceduralTextures.getPlushFur('kikiPink', '#df93d8', '#c876c2')
          : null,
      kikiMintFur:
        characterId === 'kiki'
          ? proceduralTextures.getPlushFur('kikiMint', '#9ae8d4', '#74cdb6')
          : null,
      kikiKnit:
        characterId === 'kiki'
          ? proceduralTextures.getKnit('kiki', '#7ae0c8', '#52b8a0', '#a7f0df')
          : null,
      bramDial: characterId === 'bram' ? proceduralTextures.getBramDial() : null,
      brassBump: characterId === 'bram' ? proceduralTextures.getBrushedBrassBump() : null,
      bramVest:
        characterId === 'bram'
          ? proceduralTextures.getKnit('bramVest', '#7a2b36', '#5e1e28', '#963b47')
          : null,
      lumaLinen:
        characterId === 'luma'
          ? proceduralTextures.getKnit('lumaCloak', '#7f9478', '#687c62', '#95aa8e')
          : null,
      lumaWing: characterId === 'luma' ? proceduralTextures.getLumaWing() : null,
      mochiOrange:
        characterId === 'mochi'
          ? proceduralTextures.getOrigamiPaper('orange', '#d36841')
          : null,
      mochiCream:
        characterId === 'mochi'
          ? proceduralTextures.getOrigamiPaper('cream', '#e8cdb0')
          : null,
      mochiLeather:
        characterId === 'mochi'
          ? proceduralTextures.getOrigamiPaper('leather', '#b45c3b')
          : null,
      gordoIronBump: characterId === 'gordo' ? proceduralTextures.getCastIronBump() : null,
      gordoDenim: characterId === 'gordo' ? proceduralTextures.getDenimOveralls() : null,
      soraBlueWood:
        characterId === 'sora'
          ? proceduralTextures.getWoodGrain('soraBlue', '#7bbbe0', '#63a3c8')
          : null,
      soraBellyWood:
        characterId === 'sora'
          ? proceduralTextures.getWoodGrain('soraBelly', '#e5c69e', '#cca77b')
          : null,
    };
  }, [characterId]);

  // Vex dynamic CanvasTexture CRT screen
  const vexScreen = useMemo(() => {
    if (characterId !== 'vex') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    if (ctx) drawVexFace(ctx, 'calm');
    const screenTex = new THREE.CanvasTexture(canvas);
    screenTex.magFilter = THREE.NearestFilter;
    screenTex.colorSpace = THREE.SRGBColorSpace;
    return { canvas, ctx, tex: screenTex };
  }, [characterId]);

  useEffect(() => {
    return () => {
      pipGeos.cup.dispose();
      pipGeos.handle.dispose();
      gordoLidGeo.dispose();
      bramMustacheGeo.dispose();
      vexGeos.cord.dispose();
      vexGeos.leftAnt.dispose();
      vexGeos.rightAnt.dispose();
      vexScreen?.tex.dispose();
    };
  }, [pipGeos, gordoLidGeo, bramMustacheGeo, vexGeos, vexScreen]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    if (vexScreen?.ctx) {
      const mood: VexMood = isPanic
        ? 'panic'
        : hitFlash || animationState === 'sprint'
          ? 'stressed'
          : 'calm';
      if (lastVexMoodRef.current !== mood) {
        lastVexMoodRef.current = mood;
        drawVexFace(vexScreen.ctx, mood);
        vexScreen.tex.needsUpdate = true;
      }
    }

    if (!bodyRef.current) return;

    if (animationState === 'dead') {
      bodyRef.current.rotation.z = Math.PI * 0.45;
      bodyRef.current.position.y = 0.25;
      return;
    }
    bodyRef.current.rotation.z = 0;

    // Smooth crouch compression blend (ducks clearly behind workbenches/cover)
    crouchBlendRef.current = THREE.MathUtils.lerp(
      crouchBlendRef.current,
      isCrouching ? 1 : 0,
      0.22
    );
    const crouchScaleY = 1 - crouchBlendRef.current * 0.28;
    const crouchScaleXZ = 1 + crouchBlendRef.current * 0.1;

    if (animationState === 'walk' || animationState === 'sprint') {
      const freq = animationState === 'sprint' ? 14 : isCrouching ? 7.5 : 9.5;
      const amp = animationState === 'sprint' ? 0.82 : isCrouching ? 0.35 : 0.54;
      const stride = Math.sin(t * freq);
      const bounce = Math.abs(Math.sin(t * freq));

      if (characterId === 'luma') {
        bodyRef.current.position.y =
          (isCrouching ? 0.08 : 0.24) + Math.sin(t * 5) * 0.06;
        bodyRef.current.rotation.x = animationState === 'sprint' ? 0.16 : 0.08;
        bodyRef.current.scale.set(crouchScaleXZ, crouchScaleY, crouchScaleXZ);
      } else if (characterId === 'sora') {
        bodyRef.current.position.y = Math.sin(t * freq) * 0.025;
        bodyRef.current.rotation.x = isCrouching ? 0.14 : 0;
        bodyRef.current.rotation.z = Math.sin(t * freq * 0.5) * 0.04;
        bodyRef.current.scale.set(crouchScaleXZ, crouchScaleY, crouchScaleXZ);
      } else {
        bodyRef.current.position.y = bounce * (isCrouching ? 0.03 : 0.09);
        bodyRef.current.rotation.x = isCrouching ? 0.14 : 0;
        bodyRef.current.scale.set(
          crouchScaleXZ * (1 + (0.06 - bounce * 0.08)),
          crouchScaleY * (1 + bounce * 0.07),
          crouchScaleXZ * (1 + (0.06 - bounce * 0.08))
        );
      }

      if (leftLegRef.current && rightLegRef.current) {
        leftLegRef.current.rotation.x = stride * amp;
        rightLegRef.current.rotation.x = -stride * amp;
      }
      if (leftArmRef.current && rightArmRef.current) {
        leftArmRef.current.rotation.x = -stride * amp * 0.8;
        rightArmRef.current.rotation.x = stride * amp * 0.8;
      }
      if (headRef.current) {
        headRef.current.rotation.z = Math.sin(t * freq * 0.5) * 0.05;
      }
    } else if (animationState === 'extract') {
      bodyRef.current.position.y =
        characterId === 'luma' ? 0.22 + Math.sin(t * 5) * 0.03 : Math.sin(t * 7) * 0.025;
      bodyRef.current.scale.set(crouchScaleXZ, crouchScaleY, crouchScaleXZ);
      bodyRef.current.rotation.x = characterId === 'sora' ? 0.18 : 0.05;
      if (leftLegRef.current && rightLegRef.current) {
        leftLegRef.current.rotation.x = 0.1;
        rightLegRef.current.rotation.x = -0.1;
      }
      if (leftArmRef.current && rightArmRef.current) {
        rightArmRef.current.rotation.x = -1.1 + Math.sin(t * 10) * 0.45;
        rightArmRef.current.rotation.y = Math.cos(t * 10) * 0.25;
        leftArmRef.current.rotation.x = -0.9 + Math.cos(t * 10) * 0.3;
      }
    } else if (animationState === 'hit') {
      bodyRef.current.position.y = 0.1;
      bodyRef.current.rotation.x = -0.25;
      if (leftArmRef.current && rightArmRef.current) {
        leftArmRef.current.rotation.x = -0.8;
        rightArmRef.current.rotation.x = -0.8;
      }
    } else {
      const bob = Math.sin(t * 2.6) * 0.03;
      bodyRef.current.position.y =
        characterId === 'luma'
          ? (isCrouching ? 0.08 : 0.22) + Math.sin(t * 2.4) * 0.06
          : bob;
      bodyRef.current.rotation.x = isCrouching ? 0.12 : 0;
      bodyRef.current.scale.set(
        crouchScaleXZ * (1 - bob * 0.25),
        crouchScaleY * (1 + bob * 0.4),
        crouchScaleXZ * (1 - bob * 0.25)
      );
      if (leftLegRef.current && rightLegRef.current) {
        leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, 0, 0.2);
        rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, 0, 0.2);
      }
      if (leftArmRef.current && rightArmRef.current) {
        leftArmRef.current.rotation.x = Math.sin(t * 2.2) * 0.06;
        rightArmRef.current.rotation.x = -Math.sin(t * 2.2) * 0.06;
        rightArmRef.current.rotation.y = 0;
      }
      if (headRef.current) {
        headRef.current.rotation.z = Math.sin(t * 1.5) * 0.03;
      }
    }

    if (characterId === 'bram' && clockHandMinRef.current && clockHandHrRef.current) {
      const spinMult = abilityActive ? 8 : 0.7;
      clockHandMinRef.current.rotation.z = -2.4 - t * spinMult;
      clockHandHrRef.current.rotation.z = 2.4 - t * spinMult * 0.25;
    }
    if (characterId === 'sora' && windKeyRef.current) {
      windKeyRef.current.rotation.z = t * (abilityActive ? 8 : 2.2);
    }
    if ((characterId === 'kiki' || characterId === 'mochi' || characterId === 'vex') && tailRef.current) {
      tailRef.current.rotation.y = Math.sin(t * 4.5) * 0.28;
    }
    if (characterId === 'kiki' || characterId === 'sora') {
      const wheelSpeed =
        animationState === 'sprint'
          ? 0.42
          : animationState === 'walk'
            ? 0.22
            : 0.02;
      for (const w of skateWheelsRef.current) {
        if (w) w.rotation.x += wheelSpeed;
      }
    }
    if (characterId === 'luma') {
      const flapFreq = animationState === 'sprint' ? 18 : 11;
      wingsRef.current.forEach((wing, idx) => {
        if (!wing) return;
        const side = idx % 2 === 0 ? -1 : 1;
        wing.rotation.y = side * (0.35 + Math.sin(t * flapFreq + idx) * 0.26);
      });
      if (fireflyCoreRef.current) {
        const pulse = lumaGlow ? 0.92 + Math.sin(t * 5.5) * 0.16 : 0.55;
        fireflyCoreRef.current.scale.setScalar(pulse);
      }
    }
    if (characterId === 'gordo' || characterId === 'pip') {
      steamPuffsRef.current.forEach((puff, idx) => {
        if (!puff) return;
        const phase = (t * 0.75 + idx * 0.33) % 1;
        const baseY = characterId === 'gordo' ? 1.24 : 1.18;
        puff.position.y = baseY + phase * 0.55;
        puff.position.x = (characterId === 'gordo' ? 0.14 : -0.1) + Math.sin(t * 2 + idx) * 0.06;
        puff.scale.setScalar(0.5 + phase * 0.75);
        const mat = puff.material as THREE.MeshStandardMaterial;
        mat.opacity = (1 - phase) * 0.42;
      });
    }
    if (auraRingRef.current) {
      auraRingRef.current.rotation.z = t * 1.8;
    }
  });

  const hitEmissive = hitFlash ? '#ff2a4b' : '#000000';
  const hitIntensity = hitFlash ? 0.85 : 0;

  return (
    <group ref={rootRef}>
      {isLocal && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
          <ringGeometry args={[0.42, 0.54, 28]} />
          <meshBasicMaterial
            color={isCrouching ? '#38bdf8' : def.palette.accent}
            transparent
            opacity={0.65}
          />
        </mesh>
      )}

      {abilityActive && (
        <mesh ref={auraRingRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
          <ringGeometry args={[0.58, 0.72, 32]} />
          <meshBasicMaterial color={def.palette.glow} transparent opacity={0.75} />
        </mesh>
      )}

      {characterId === 'luma' && lumaGlow && (
        <pointLight
          position={[0, 1.0, 0]}
          color="#ffcf6b"
          intensity={9.5}
          distance={14}
          decay={1.7}
        />
      )}

      <group ref={bodyRef}>
        {/* 1. PIP — Porcelain Teacup Head + Chunky Knit Teal Sweater */}
        {characterId === 'pip' && (
          <group>
            <group ref={leftLegRef} position={[-0.12, 0.22, 0]}>
              <mesh position={[0, -0.1, 0]} castShadow>
                <capsuleGeometry args={[0.06, 0.1, 8, 12]} />
                <meshPhysicalMaterial color="#f4ecdc" clearcoat={0.95} roughness={0.14} />
              </mesh>
              <mesh position={[0, -0.18, 0.03]} castShadow>
                <sphereGeometry args={[0.075, 12, 10]} />
                <meshStandardMaterial color="#2b3d6b" roughness={0.4} />
              </mesh>
            </group>
            <group ref={rightLegRef} position={[0.12, 0.22, 0]}>
              <mesh position={[0, -0.1, 0]} castShadow>
                <capsuleGeometry args={[0.06, 0.1, 8, 12]} />
                <meshPhysicalMaterial color="#f4ecdc" clearcoat={0.95} roughness={0.14} />
              </mesh>
              <mesh position={[0, -0.18, 0.03]} castShadow>
                <sphereGeometry args={[0.075, 12, 10]} />
                <meshStandardMaterial color="#2b3d6b" roughness={0.4} />
              </mesh>
            </group>

            <mesh position={[0, 0.44, 0]} castShadow>
              <cylinderGeometry args={[0.24, 0.28, 0.42, 24]} />
              <meshStandardMaterial
                map={tex.pipKnit?.map}
                bumpMap={tex.pipKnit?.bumpMap}
                bumpScale={0.03}
                roughness={0.92}
                emissive={hitEmissive}
                emissiveIntensity={hitIntensity}
              />
            </mesh>
            <mesh position={[0, 0.65, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <torusGeometry args={[0.21, 0.068, 14, 28]} />
              <meshStandardMaterial
                map={tex.pipKnit?.map}
                bumpMap={tex.pipKnit?.bumpMap}
                bumpScale={0.03}
                roughness={0.92}
              />
            </mesh>

            <group ref={leftArmRef} position={[-0.29, 0.56, 0]}>
              <mesh position={[-0.04, -0.1, 0]} rotation={[0, 0, 0.35]} castShadow>
                <capsuleGeometry args={[0.075, 0.16, 8, 12]} />
                <meshStandardMaterial
                  map={tex.pipKnit?.map}
                  bumpMap={tex.pipKnit?.bumpMap}
                  bumpScale={0.025}
                  roughness={0.92}
                />
              </mesh>
              <mesh position={[-0.08, -0.19, 0]} rotation={[0.4, 0, 0.35]}>
                <torusGeometry args={[0.078, 0.02, 8, 16]} />
                <meshStandardMaterial map={tex.pipKnit?.map} roughness={0.92} />
              </mesh>
              <mesh position={[-0.1, -0.24, 0]} castShadow>
                <sphereGeometry args={[0.068, 12, 12]} />
                <meshPhysicalMaterial color="#f4ecdc" clearcoat={0.95} roughness={0.14} />
              </mesh>
            </group>
            <group ref={rightArmRef} position={[0.29, 0.56, 0]}>
              <mesh position={[0.04, -0.1, 0]} rotation={[0, 0, -0.35]} castShadow>
                <capsuleGeometry args={[0.075, 0.16, 8, 12]} />
                <meshStandardMaterial
                  map={tex.pipKnit?.map}
                  bumpMap={tex.pipKnit?.bumpMap}
                  bumpScale={0.025}
                  roughness={0.92}
                />
              </mesh>
              <mesh position={[0.08, -0.19, 0]} rotation={[0.4, 0, -0.35]}>
                <torusGeometry args={[0.078, 0.02, 8, 16]} />
                <meshStandardMaterial map={tex.pipKnit?.map} roughness={0.92} />
              </mesh>
              <mesh position={[0.1, -0.24, 0]} castShadow>
                <sphereGeometry args={[0.068, 12, 12]} />
                <meshPhysicalMaterial color="#f4ecdc" clearcoat={0.95} roughness={0.14} />
              </mesh>
            </group>

            <group ref={headRef} position={[0, 0.66, 0]}>
              <mesh geometry={pipGeos.cup} castShadow>
                <meshPhysicalMaterial
                  map={tex.pipCup}
                  clearcoat={1}
                  clearcoatRoughness={0.06}
                  roughness={0.12}
                  envMapIntensity={1.2}
                  emissive={hitEmissive}
                  emissiveIntensity={hitIntensity}
                />
              </mesh>
              <mesh position={[0, 0.48, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.385, 0.024, 12, 32]} />
                <meshStandardMaterial color="#d8b25a" metalness={0.86} roughness={0.2} />
              </mesh>
              <mesh position={[0, 0.39, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <circleGeometry args={[0.31, 24]} />
                <meshStandardMaterial color="#a96030" roughness={0.18} />
              </mesh>
              <mesh geometry={pipGeos.handle} castShadow>
                <meshPhysicalMaterial color="#f4ecdc" clearcoat={1} roughness={0.12} />
              </mesh>
              {/* Handle scroll bead */}
              <mesh position={[-0.36, 0.09, 0]}>
                <sphereGeometry args={[0.048, 10, 10]} />
                <meshPhysicalMaterial color="#f4ecdc" clearcoat={1} roughness={0.12} />
              </mesh>
              {/* Diagonal brass teaspoon */}
              <group position={[-0.18, 0.56, -0.05]} rotation={[0, 0, 0.42]}>
                <mesh castShadow>
                  <cylinderGeometry args={[0.018, 0.014, 0.42, 10]} />
                  <meshStandardMaterial color="#d4a243" metalness={0.86} roughness={0.18} />
                </mesh>
                <mesh position={[0, 0.22, 0]} scale={[1, 1.45, 0.38]}>
                  <sphereGeometry args={[0.058, 12, 10]} />
                  <meshStandardMaterial color="#d4a243" metalness={0.86} roughness={0.18} />
                </mesh>
              </group>
              <CuteEyes y={0.23} z={0.34} spacing={0.11} eyeColor="#1e2444" />
              <mesh position={[-0.17, 0.17, 0.31]} scale={[1.3, 0.7, 0.5]}>
                <sphereGeometry args={[0.05, 10, 10]} />
                <meshStandardMaterial color="#f29b8e" roughness={0.6} />
              </mesh>
              <mesh position={[0.17, 0.17, 0.31]} scale={[1.3, 0.7, 0.5]}>
                <sphereGeometry args={[0.05, 10, 10]} />
                <meshStandardMaterial color="#f29b8e" roughness={0.6} />
              </mesh>
              <mesh position={[0, 0.16, 0.35]} rotation={[0, 0, Math.PI]}>
                <torusGeometry args={[0.04, 0.009, 6, 12, Math.PI]} />
                <meshStandardMaterial color="#1e2444" />
              </mesh>
            </group>

            {[0, 1, 2].map((i) => (
              <mesh
                key={i}
                ref={(el) => {
                  if (el) steamPuffsRef.current[i] = el;
                }}
                position={[-0.1, 1.2, 0]}
              >
                <sphereGeometry args={[0.065, 10, 10]} />
                <meshStandardMaterial color="#ffffff" transparent opacity={0.35} roughness={1} />
              </mesh>
            ))}
          </group>
        )}

        {/* 2. BRAM — Brass Pocket-Watch Automaton + Maroon Vest & Teal Tie */}
        {characterId === 'bram' && (
          <group>
            <group ref={leftLegRef} position={[-0.13, 0.28, 0]}>
              <mesh castShadow>
                <sphereGeometry args={[0.055, 10, 10]} />
                <meshStandardMaterial color="#c89c4e" metalness={0.85} roughness={0.22} />
              </mesh>
              <mesh position={[0, -0.12, 0]} castShadow>
                <cylinderGeometry args={[0.045, 0.04, 0.22, 12]} />
                <meshStandardMaterial color="#c89c4e" bumpMap={tex.brassBump} bumpScale={0.008} metalness={0.85} roughness={0.24} />
              </mesh>
              <mesh position={[0, -0.24, 0.04]} castShadow>
                <sphereGeometry args={[0.085, 12, 12]} />
                <meshStandardMaterial color="#b3883c" metalness={0.84} roughness={0.24} />
              </mesh>
            </group>
            <group ref={rightLegRef} position={[0.13, 0.28, 0]}>
              <mesh castShadow>
                <sphereGeometry args={[0.055, 10, 10]} />
                <meshStandardMaterial color="#c89c4e" metalness={0.85} roughness={0.22} />
              </mesh>
              <mesh position={[0, -0.12, 0]} castShadow>
                <cylinderGeometry args={[0.045, 0.04, 0.22, 12]} />
                <meshStandardMaterial color="#c89c4e" bumpMap={tex.brassBump} bumpScale={0.008} metalness={0.85} roughness={0.24} />
              </mesh>
              <mesh position={[0, -0.24, 0.04]} castShadow>
                <sphereGeometry args={[0.085, 12, 12]} />
                <meshStandardMaterial color="#b3883c" metalness={0.84} roughness={0.24} />
              </mesh>
            </group>

            <group position={[0, 0.48, 0]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.21, 0.23, 0.4, 24]} />
                <meshStandardMaterial
                  map={tex.bramVest?.map}
                  bumpMap={tex.bramVest?.bumpMap}
                  bumpScale={0.015}
                  roughness={0.8}
                  emissive={hitEmissive}
                  emissiveIntensity={hitIntensity}
                />
              </mesh>
              <mesh position={[0, 0.16, 0.16]} rotation={[0.2, 0, 0]}>
                <coneGeometry args={[0.1, 0.12, 3]} />
                <meshStandardMaterial color="#f5f2eb" roughness={0.6} />
              </mesh>
              <mesh position={[0, 0.08, 0.22]}>
                <boxGeometry args={[0.055, 0.16, 0.025]} />
                <meshStandardMaterial color="#4aa69b" roughness={0.5} />
              </mesh>
              {/* Pocket welt */}
              <mesh position={[-0.1, 0.02, 0.215]}>
                <boxGeometry args={[0.075, 0.022, 0.015]} />
                <meshStandardMaterial color="#5c1e28" roughness={0.7} />
              </mesh>
              <mesh position={[0.03, -0.02, 0.225]}>
                <sphereGeometry args={[0.022, 10, 10]} />
                <meshStandardMaterial color="#e0b55a" metalness={0.88} roughness={0.18} />
              </mesh>
              <mesh position={[0.03, -0.1, 0.225]}>
                <sphereGeometry args={[0.022, 10, 10]} />
                <meshStandardMaterial color="#e0b55a" metalness={0.88} roughness={0.18} />
              </mesh>
            </group>

            <group ref={leftArmRef} position={[-0.27, 0.63, 0]}>
              <mesh castShadow>
                <sphereGeometry args={[0.065, 12, 12]} />
                <meshStandardMaterial color="#c89c4e" metalness={0.85} roughness={0.22} />
              </mesh>
              <mesh position={[-0.03, -0.15, 0]} rotation={[0, 0, 0.15]} castShadow>
                <cylinderGeometry args={[0.045, 0.04, 0.24, 12]} />
                <meshStandardMaterial color="#c89c4e" bumpMap={tex.brassBump} bumpScale={0.008} metalness={0.85} roughness={0.24} />
              </mesh>
              <mesh position={[-0.05, -0.28, 0]}>
                <sphereGeometry args={[0.055, 10, 10]} />
                <meshStandardMaterial color="#b3883c" metalness={0.85} roughness={0.22} />
              </mesh>
            </group>
            <group ref={rightArmRef} position={[0.27, 0.63, 0]}>
              <mesh castShadow>
                <sphereGeometry args={[0.065, 12, 12]} />
                <meshStandardMaterial color="#c89c4e" metalness={0.85} roughness={0.22} />
              </mesh>
              <mesh position={[0.03, -0.15, 0]} rotation={[0, 0, -0.15]} castShadow>
                <cylinderGeometry args={[0.045, 0.04, 0.24, 12]} />
                <meshStandardMaterial color="#c89c4e" bumpMap={tex.brassBump} bumpScale={0.008} metalness={0.85} roughness={0.24} />
              </mesh>
              <mesh position={[0.05, -0.28, 0]}>
                <sphereGeometry args={[0.055, 10, 10]} />
                <meshStandardMaterial color="#b3883c" metalness={0.85} roughness={0.22} />
              </mesh>
            </group>

            <group ref={headRef} position={[0, 1.03, 0]}>
              <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.37, 0.37, 0.22, 36]} />
                <meshStandardMaterial
                  color="#c89c4e"
                  bumpMap={tex.brassBump}
                  bumpScale={0.01}
                  metalness={0.86}
                  roughness={0.22}
                  emissive={hitEmissive}
                  emissiveIntensity={hitIntensity}
                />
              </mesh>
              <mesh position={[0, 0, 0.1]}>
                <torusGeometry args={[0.34, 0.036, 14, 36]} />
                <meshStandardMaterial color="#d8ae5d" metalness={0.9} roughness={0.18} />
              </mesh>
              <mesh position={[0, 0, 0.115]}>
                <circleGeometry args={[0.32, 36]} />
                <meshStandardMaterial map={tex.bramDial} roughness={0.38} />
              </mesh>
              {/* Domed glass watch crystal */}
              <mesh position={[0, 0, 0.125]} scale={[1, 1, 0.15]}>
                <sphereGeometry args={[0.31, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
                <meshPhysicalMaterial
                  color="#ffffff"
                  transparent
                  opacity={0.16}
                  roughness={0.05}
                  clearcoat={1}
                />
              </mesh>
              {/* 20-flute knurled winder crown & ring */}
              <mesh position={[0, 0.42, 0]} castShadow>
                <cylinderGeometry args={[0.075, 0.065, 0.12, 20]} />
                <meshStandardMaterial color="#c89c4e" metalness={0.86} roughness={0.22} />
              </mesh>
              <mesh position={[0, 0.54, 0]}>
                <torusGeometry args={[0.11, 0.026, 12, 24]} />
                <meshStandardMaterial color="#d8ae5d" metalness={0.88} roughness={0.2} />
              </mesh>
              <CuteEyes y={0.05} z={0.125} spacing={0.095} eyeColor="#2d1f16" size={0.038} />
              <mesh position={[-0.095, 0.11, 0.125]} rotation={[0, 0, 0.15]}>
                <boxGeometry args={[0.075, 0.018, 0.015]} />
                <meshStandardMaterial color="#2b231d" />
              </mesh>
              <mesh position={[0.095, 0.11, 0.125]} rotation={[0, 0, -0.15]}>
                <boxGeometry args={[0.075, 0.018, 0.015]} />
                <meshStandardMaterial color="#2b231d" />
              </mesh>
              <mesh geometry={bramMustacheGeo} position={[0, -0.055, 0.13]}>
                <meshStandardMaterial color="#2b231d" roughness={0.48} />
              </mesh>
              <mesh position={[0, 0, 0.142]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.025, 0.025, 0.022, 12]} />
                <meshStandardMaterial color="#c89c4e" metalness={0.88} roughness={0.18} />
              </mesh>
              <group ref={clockHandHrRef} position={[0, 0, 0.132]}>
                <mesh position={[0, 0.08, 0]}>
                  <boxGeometry args={[0.026, 0.16, 0.01]} />
                  <meshStandardMaterial color="#28313b" metalness={0.5} roughness={0.35} />
                </mesh>
                <mesh position={[0, 0.16, 0]}>
                  <coneGeometry args={[0.034, 0.06, 4]} />
                  <meshStandardMaterial color="#28313b" metalness={0.5} roughness={0.35} />
                </mesh>
              </group>
              <group ref={clockHandMinRef} position={[0, 0, 0.138]}>
                <mesh position={[0, 0.11, 0]}>
                  <boxGeometry args={[0.02, 0.22, 0.01]} />
                  <meshStandardMaterial color="#28313b" metalness={0.5} roughness={0.35} />
                </mesh>
                <mesh position={[0, 0.22, 0]}>
                  <coneGeometry args={[0.028, 0.055, 4]} />
                  <meshStandardMaterial color="#28313b" metalness={0.5} roughness={0.35} />
                </mesh>
              </group>
            </group>
          </group>
        )}

        {/* 3. KIKI — Fluffy Lavender/Mint Plush Cat + Track Jacket + Glowing Quad Skates */}
        {characterId === 'kiki' && (
          <group>
            {[
              { ref: leftLegRef, x: -0.15 },
              { ref: rightLegRef, x: 0.15 },
            ].map((leg, lIdx) => (
              <group key={lIdx} ref={leg.ref} position={[leg.x, 0.28, 0]}>
                <mesh position={[0, -0.08, 0]} castShadow>
                  <capsuleGeometry args={[0.08, 0.14, 8, 12]} />
                  <meshStandardMaterial
                    map={tex.kikiFur?.map}
                    bumpMap={tex.kikiFur?.bumpMap}
                    bumpScale={0.025}
                    roughness={0.95}
                  />
                </mesh>
                <group position={[0, -0.22, 0.03]}>
                  <mesh castShadow>
                    <boxGeometry args={[0.15, 0.12, 0.25]} />
                    <meshStandardMaterial color="#8d5fb3" roughness={0.42} />
                  </mesh>
                  {/* Toe stop */}
                  <mesh position={[0, -0.055, 0.13]}>
                    <cylinderGeometry args={[0.028, 0.035, 0.04, 10]} />
                    <meshStandardMaterial color="#6bffc8" emissive="#6bffc8" emissiveIntensity={0.6} />
                  </mesh>
                  {[
                    [-0.075, -0.055, 0.08, '#6bffc8', lIdx * 4 + 0],
                    [0.075, -0.055, 0.08, '#ff7ae0', lIdx * 4 + 1],
                    [-0.075, -0.055, -0.08, '#ff7ae0', lIdx * 4 + 2],
                    [0.075, -0.055, -0.08, '#6bffc8', lIdx * 4 + 3],
                  ].map(([wx, wy, wz, wColor, wIdx]) => (
                    <mesh
                      key={wIdx as number}
                      ref={(el) => {
                        if (el) skateWheelsRef.current[wIdx as number] = el;
                      }}
                      position={[wx as number, wy as number, wz as number]}
                      rotation={[0, 0, Math.PI / 2]}
                    >
                      <cylinderGeometry args={[0.044, 0.044, 0.04, 14]} />
                      <meshStandardMaterial
                        color={wColor as string}
                        emissive={wColor as string}
                        emissiveIntensity={1.0}
                        roughness={0.18}
                      />
                    </mesh>
                  ))}
                </group>
              </group>
            ))}

            <group position={[0, 0.54, 0]}>
              <mesh castShadow>
                <capsuleGeometry args={[0.24, 0.2, 12, 20]} />
                <meshStandardMaterial
                  color="#c96ec8"
                  roughness={0.85}
                  emissive={hitEmissive}
                  emissiveIntensity={hitIntensity}
                />
              </mesh>
              <mesh position={[0, 0, 0.15]}>
                <boxGeometry args={[0.22, 0.34, 0.16]} />
                <meshStandardMaterial
                  map={tex.kikiKnit?.map}
                  bumpMap={tex.kikiKnit?.bumpMap}
                  bumpScale={0.025}
                  roughness={0.9}
                />
              </mesh>
              <mesh position={[0, 0.22, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <torusGeometry args={[0.2, 0.07, 14, 26]} />
                <meshStandardMaterial
                  map={tex.kikiKnit?.map}
                  bumpMap={tex.kikiKnit?.bumpMap}
                  bumpScale={0.025}
                  roughness={0.9}
                />
              </mesh>
            </group>

            <group ref={leftArmRef} position={[-0.31, 0.65, 0]}>
              <mesh position={[-0.04, -0.11, 0]} rotation={[0, 0, 0.32]} castShadow>
                <capsuleGeometry args={[0.08, 0.16, 8, 12]} />
                <meshStandardMaterial color="#c96ec8" roughness={0.85} />
              </mesh>
              <mesh position={[-0.1, -0.23, 0]} castShadow>
                <sphereGeometry args={[0.085, 12, 12]} />
                <meshStandardMaterial
                  map={tex.kikiFur?.map}
                  bumpMap={tex.kikiFur?.bumpMap}
                  bumpScale={0.025}
                  roughness={0.95}
                />
              </mesh>
            </group>
            <group ref={rightArmRef} position={[0.31, 0.65, 0]}>
              <mesh position={[0.04, -0.11, 0]} rotation={[0, 0, -0.32]} castShadow>
                <capsuleGeometry args={[0.08, 0.16, 8, 12]} />
                <meshStandardMaterial color="#c96ec8" roughness={0.85} />
              </mesh>
              <mesh position={[0.1, -0.23, 0]} castShadow>
                <sphereGeometry args={[0.085, 12, 12]} />
                <meshStandardMaterial
                  map={tex.kikiFur?.map}
                  bumpMap={tex.kikiFur?.bumpMap}
                  bumpScale={0.025}
                  roughness={0.95}
                />
              </mesh>
            </group>

            <group ref={tailRef} position={[0, 0.42, -0.24]}>
              <mesh rotation={[0.75, 0, 0]} position={[0, 0.12, -0.16]} castShadow>
                <capsuleGeometry args={[0.06, 0.28, 8, 12]} />
                <meshStandardMaterial
                  map={tex.kikiFur?.map}
                  bumpMap={tex.kikiFur?.bumpMap}
                  bumpScale={0.025}
                  roughness={0.95}
                />
              </mesh>
            </group>

            <group ref={headRef} position={[0, 1.03, 0]}>
              <mesh scale={[1.08, 0.96, 1]} castShadow>
                <sphereGeometry args={[0.31, 24, 20]} />
                <meshStandardMaterial
                  map={tex.kikiFur?.map}
                  bumpMap={tex.kikiFur?.bumpMap}
                  bumpScale={0.03}
                  roughness={0.95}
                  emissive={hitEmissive}
                  emissiveIntensity={hitIntensity}
                />
              </mesh>
              <mesh position={[0.07, 0.19, 0.17]} scale={[0.9, 1.2, 0.6]}>
                <sphereGeometry args={[0.1, 14, 12]} />
                <meshStandardMaterial
                  map={tex.kikiMintFur?.map}
                  bumpMap={tex.kikiMintFur?.bumpMap}
                  bumpScale={0.025}
                  roughness={0.95}
                />
              </mesh>
              <mesh position={[0, -0.05, 0.26]} scale={[1.15, 0.9, 0.7]}>
                <sphereGeometry args={[0.11, 16, 14]} />
                <meshStandardMaterial
                  map={tex.kikiMintFur?.map}
                  bumpMap={tex.kikiMintFur?.bumpMap}
                  bumpScale={0.025}
                  roughness={0.95}
                />
              </mesh>
              <mesh position={[0, -0.01, 0.34]}>
                <sphereGeometry args={[0.028, 10, 10]} />
                <meshStandardMaterial color="#4e3342" roughness={0.35} />
              </mesh>
              {/* Sculpted :3 cat smile */}
              <mesh position={[-0.025, -0.055, 0.335]} rotation={[0, 0, Math.PI]}>
                <torusGeometry args={[0.022, 0.007, 6, 10, Math.PI]} />
                <meshStandardMaterial color="#4e3342" />
              </mesh>
              <mesh position={[0.025, -0.055, 0.335]} rotation={[0, 0, Math.PI]}>
                <torusGeometry args={[0.022, 0.007, 6, 10, Math.PI]} />
                <meshStandardMaterial color="#4e3342" />
              </mesh>
              <mesh position={[-0.2, 0.25, 0]} rotation={[0, 0, 0.28]} castShadow>
                <coneGeometry args={[0.12, 0.24, 14]} />
                <meshStandardMaterial map={tex.kikiFur?.map} bumpMap={tex.kikiFur?.bumpMap} bumpScale={0.025} roughness={0.95} />
              </mesh>
              <mesh position={[-0.19, 0.23, 0.04]} rotation={[0, 0, 0.28]}>
                <coneGeometry args={[0.07, 0.15, 12]} />
                <meshStandardMaterial map={tex.kikiMintFur?.map} roughness={0.95} />
              </mesh>
              <mesh position={[0.2, 0.25, 0]} rotation={[0, 0, -0.28]} castShadow>
                <coneGeometry args={[0.12, 0.24, 14]} />
                <meshStandardMaterial map={tex.kikiFur?.map} bumpMap={tex.kikiFur?.bumpMap} bumpScale={0.025} roughness={0.95} />
              </mesh>
              <mesh position={[0.19, 0.23, 0.04]} rotation={[0, 0, -0.28]}>
                <coneGeometry args={[0.07, 0.15, 12]} />
                <meshStandardMaterial map={tex.kikiMintFur?.map} roughness={0.95} />
              </mesh>
              <CuteEyes y={0.03} z={0.28} spacing={0.12} eyeColor="#231426" />
              {[-1, 1].map((side) =>
                [-0.01, -0.045, -0.08].map((wy, wi) => (
                  <mesh
                    key={`${side}-${wi}`}
                    position={[side * 0.24, wy, 0.22]}
                    rotation={[0, 0, side * (0.14 - wi * 0.12)]}
                  >
                    <cylinderGeometry args={[0.007, 0.007, 0.14, 6]} />
                    <meshStandardMaterial color="#e8d6d0" />
                  </mesh>
                ))
              )}
            </group>
          </group>
        )}

        {/* 4. LUMA — Hovering Frosted Firefly in Sage-Green Hooded Cloak + 4 Veined Wings */}
        {characterId === 'luma' && (
          <group position={[0, 0.22, 0]}>
            <mesh position={[0, 0.28, 0]} castShadow>
              <sphereGeometry args={[0.22, 20, 18]} />
              <meshPhysicalMaterial
                color="#fff3d1"
                transmission={0.38}
                transparent
                opacity={0.9}
                roughness={0.22}
                emissive="#ffbe4f"
                emissiveIntensity={lumaGlow ? 1.55 : 0.45}
              />
            </mesh>
            <mesh ref={fireflyCoreRef} position={[0, 0.45, 0]}>
              <sphereGeometry args={[0.16, 16, 16]} />
              <meshStandardMaterial
                color="#ffea99"
                emissive="#ffbb38"
                emissiveIntensity={lumaGlow ? 2.4 : 0.7}
              />
            </mesh>
            <mesh position={[0, 0.46, 0]} castShadow>
              <coneGeometry args={[0.32, 0.34, 22, 1, true]} />
              <meshStandardMaterial
                map={tex.lumaLinen?.map}
                bumpMap={tex.lumaLinen?.bumpMap}
                bumpScale={0.02}
                roughness={0.88}
                side={THREE.DoubleSide}
                emissive={hitEmissive}
                emissiveIntensity={hitIntensity}
              />
            </mesh>
            {/* Tied front ribbon bow */}
            <mesh position={[0, 0.57, 0.22]}>
              <sphereGeometry args={[0.036, 10, 10]} />
              <meshStandardMaterial color="#677a61" roughness={0.85} />
            </mesh>
            <mesh position={[-0.045, 0.57, 0.22]} rotation={[0, 0, 0.35]}>
              <torusGeometry args={[0.028, 0.01, 6, 12]} />
              <meshStandardMaterial color="#677a61" roughness={0.85} />
            </mesh>
            <mesh position={[0.045, 0.57, 0.22]} rotation={[0, 0, -0.35]}>
              <torusGeometry args={[0.028, 0.01, 6, 12]} />
              <meshStandardMaterial color="#677a61" roughness={0.85} />
            </mesh>

            <group ref={leftArmRef} position={[-0.24, 0.48, 0.05]}>
              <mesh position={[-0.04, -0.08, 0]} rotation={[0, 0, 0.35]}>
                <capsuleGeometry args={[0.055, 0.1, 8, 10]} />
                <meshStandardMaterial color="#f5e6cf" emissive="#ffd175" emissiveIntensity={0.4} roughness={0.3} />
              </mesh>
            </group>
            <group ref={rightArmRef} position={[0.24, 0.48, 0.05]}>
              <mesh position={[0.04, -0.08, 0]} rotation={[0, 0, -0.35]}>
                <capsuleGeometry args={[0.055, 0.1, 8, 10]} />
                <meshStandardMaterial color="#f5e6cf" emissive="#ffd175" emissiveIntensity={0.4} roughness={0.3} />
              </mesh>
            </group>

            <group ref={headRef} position={[0, 0.82, 0]}>
              <mesh castShadow>
                <sphereGeometry args={[0.25, 22, 18]} />
                <meshStandardMaterial
                  color="#f7ebd8"
                  emissive="#ffbd4a"
                  emissiveIntensity={lumaGlow ? 1.15 : 0.35}
                  roughness={0.28}
                />
              </mesh>
              <mesh position={[0, 0.02, -0.04]} castShadow>
                <sphereGeometry args={[0.31, 24, 20, 0, Math.PI * 2, 0, Math.PI * 0.72]} />
                <meshStandardMaterial
                  map={tex.lumaLinen?.map}
                  bumpMap={tex.lumaLinen?.bumpMap}
                  bumpScale={0.02}
                  roughness={0.88}
                  side={THREE.DoubleSide}
                />
              </mesh>
              {/* Hood tab loop & pewter hanging ring */}
              <mesh position={[0, 0.31, -0.02]}>
                <boxGeometry args={[0.06, 0.07, 0.05]} />
                <meshStandardMaterial map={tex.lumaLinen?.map} roughness={0.88} />
              </mesh>
              <mesh position={[0, 0.4, -0.02]}>
                <torusGeometry args={[0.095, 0.022, 12, 24]} />
                <meshStandardMaterial color="#a69b8d" metalness={0.75} roughness={0.28} />
              </mesh>
              <CuteEyes y={0.02} z={0.23} spacing={0.09} eyeColor="#381912" />
              <mesh position={[0, -0.05, 0.24]} rotation={[0, 0, Math.PI]}>
                <torusGeometry args={[0.036, 0.009, 6, 12, Math.PI]} />
                <meshStandardMaterial color="#381912" />
              </mesh>
            </group>

            {[
              { pos: [-0.18, 0.62, -0.18], rotZ: 0.25, scale: 1, idx: 0 },
              { pos: [0.18, 0.62, -0.18], rotZ: -0.25, scale: 1, idx: 1 },
              { pos: [-0.15, 0.45, -0.18], rotZ: -0.2, scale: 0.72, idx: 2 },
              { pos: [0.15, 0.45, -0.18], rotZ: 0.2, scale: 0.72, idx: 3 },
            ].map((w) => (
              <group
                key={w.idx}
                ref={(el) => {
                  if (el) wingsRef.current[w.idx] = el;
                }}
                position={w.pos as [number, number, number]}
                rotation={[0, 0, w.rotZ]}
                scale={w.scale}
              >
                <mesh position={[w.idx % 2 === 0 ? -0.24 : 0.24, 0, 0]}>
                  <planeGeometry args={[0.48, 0.3]} />
                  <meshStandardMaterial
                    map={tex.lumaWing}
                    transparent
                    opacity={0.88}
                    side={THREE.DoubleSide}
                    depthWrite={false}
                    emissive="#ffe29a"
                    emissiveIntensity={lumaGlow ? 0.35 : 0.1}
                  />
                </mesh>
              </group>
            ))}
          </group>
        )}

        {/* 5. MOCHI — Crisp Origami Fox + Cream Jaw/Bib + Leather Crossbody Satchel */}
        {characterId === 'mochi' && (
          <group>
            <group ref={leftLegRef} position={[-0.12, 0.25, 0]}>
              <mesh position={[0, -0.11, 0]} rotation={[Math.PI, 0, 0]} castShadow>
                <coneGeometry args={[0.085, 0.26, 4]} />
                <meshStandardMaterial
                  map={tex.mochiOrange?.map}
                  bumpMap={tex.mochiOrange?.bumpMap}
                  bumpScale={0.012}
                  flatShading
                  roughness={0.72}
                />
              </mesh>
            </group>
            <group ref={rightLegRef} position={[0.12, 0.25, 0]}>
              <mesh position={[0, -0.11, 0]} rotation={[Math.PI, 0, 0]} castShadow>
                <coneGeometry args={[0.085, 0.26, 4]} />
                <meshStandardMaterial
                  map={tex.mochiOrange?.map}
                  bumpMap={tex.mochiOrange?.bumpMap}
                  bumpScale={0.012}
                  flatShading
                  roughness={0.72}
                />
              </mesh>
            </group>

            <group position={[0, 0.52, 0]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.19, 0.28, 0.48, 5]} />
                <meshStandardMaterial
                  map={tex.mochiOrange?.map}
                  bumpMap={tex.mochiOrange?.bumpMap}
                  bumpScale={0.012}
                  flatShading
                  roughness={0.72}
                  emissive={hitEmissive}
                  emissiveIntensity={hitIntensity}
                />
              </mesh>
              <mesh position={[0, -0.02, 0.16]} rotation={[0.12, 0, 0]}>
                <boxGeometry args={[0.18, 0.38, 0.1]} />
                <meshStandardMaterial
                  map={tex.mochiCream?.map}
                  bumpMap={tex.mochiCream?.bumpMap}
                  bumpScale={0.012}
                  flatShading
                  roughness={0.7}
                />
              </mesh>
              <mesh position={[0, 0.02, 0.02]} rotation={[0, 0, 0.72]}>
                <torusGeometry args={[0.25, 0.026, 8, 22]} />
                <meshStandardMaterial
                  map={tex.mochiLeather?.map}
                  bumpMap={tex.mochiLeather?.bumpMap}
                  bumpScale={0.015}
                  roughness={0.55}
                />
              </mesh>
              <mesh position={[-0.22, -0.16, 0.12]} rotation={[0, 0.4, 0]} castShadow>
                <boxGeometry args={[0.14, 0.15, 0.09]} />
                <meshStandardMaterial
                  map={tex.mochiLeather?.map}
                  bumpMap={tex.mochiLeather?.bumpMap}
                  bumpScale={0.015}
                  roughness={0.55}
                />
              </mesh>
            </group>

            <group ref={leftArmRef} position={[-0.26, 0.65, 0]}>
              <mesh position={[-0.04, -0.12, 0]} rotation={[0, 0, 0.28]} castShadow>
                <cylinderGeometry args={[0.06, 0.04, 0.24, 4]} />
                <meshStandardMaterial map={tex.mochiOrange?.map} flatShading roughness={0.72} />
              </mesh>
              <mesh position={[-0.08, -0.25, 0]} rotation={[Math.PI, 0, 0.28]}>
                <coneGeometry args={[0.045, 0.1, 4]} />
                <meshStandardMaterial color="#4a3128" flatShading roughness={0.75} />
              </mesh>
            </group>
            <group ref={rightArmRef} position={[0.26, 0.65, 0]}>
              <mesh position={[0.04, -0.12, 0]} rotation={[0, 0, -0.28]} castShadow>
                <cylinderGeometry args={[0.06, 0.04, 0.24, 4]} />
                <meshStandardMaterial map={tex.mochiOrange?.map} flatShading roughness={0.72} />
              </mesh>
              <mesh position={[0.08, -0.25, 0]} rotation={[Math.PI, 0, -0.28]}>
                <coneGeometry args={[0.045, 0.1, 4]} />
                <meshStandardMaterial color="#4a3128" flatShading roughness={0.75} />
              </mesh>
            </group>

            <group ref={tailRef} position={[0, 0.35, -0.22]}>
              <mesh rotation={[-0.65, 0, 0]} position={[0, 0.15, -0.16]} castShadow>
                <coneGeometry args={[0.14, 0.42, 4]} />
                <meshStandardMaterial map={tex.mochiCream?.map} flatShading roughness={0.72} />
              </mesh>
            </group>

            <group ref={headRef} position={[0, 0.96, 0.02]}>
              <mesh scale={[1.25, 0.85, 0.95]} rotation={[0, Math.PI / 4, 0]} castShadow>
                <octahedronGeometry args={[0.3, 0]} />
                <meshStandardMaterial
                  map={tex.mochiOrange?.map}
                  bumpMap={tex.mochiOrange?.bumpMap}
                  bumpScale={0.015}
                  flatShading
                  roughness={0.72}
                  emissive={hitEmissive}
                  emissiveIntensity={hitIntensity}
                />
              </mesh>
              <mesh position={[0, -0.08, 0.08]} scale={[1.22, 0.45, 0.85]} rotation={[0, Math.PI / 4, 0]}>
                <octahedronGeometry args={[0.26, 0]} />
                <meshStandardMaterial map={tex.mochiCream?.map} flatShading roughness={0.72} />
              </mesh>
              <mesh position={[0, -0.05, 0.3]} rotation={[Math.PI / 2, 0, Math.PI]}>
                <coneGeometry args={[0.048, 0.06, 3]} />
                <meshStandardMaterial color="#3c2822" flatShading roughness={0.6} />
              </mesh>
              <mesh position={[-0.2, 0.27, -0.02]} rotation={[0, 0, 0.14]} castShadow>
                <coneGeometry args={[0.11, 0.3, 4]} />
                <meshStandardMaterial map={tex.mochiOrange?.map} flatShading roughness={0.72} />
              </mesh>
              <mesh position={[-0.2, 0.25, 0.02]} rotation={[0, 0, 0.14]}>
                <coneGeometry args={[0.065, 0.22, 4]} />
                <meshStandardMaterial map={tex.mochiCream?.map} flatShading roughness={0.72} />
              </mesh>
              <mesh position={[0.2, 0.27, -0.02]} rotation={[0, 0, -0.14]} castShadow>
                <coneGeometry args={[0.11, 0.3, 4]} />
                <meshStandardMaterial map={tex.mochiOrange?.map} flatShading roughness={0.72} />
              </mesh>
              <mesh position={[0.2, 0.25, 0.02]} rotation={[0, 0, -0.14]}>
                <coneGeometry args={[0.065, 0.22, 4]} />
                <meshStandardMaterial map={tex.mochiCream?.map} flatShading roughness={0.72} />
              </mesh>
              <CuteEyes y={0.02} z={0.23} spacing={0.11} eyeColor="#2c1d18" />
            </group>
          </group>
        )}

        {/* 6. GORDO — Hammered Cast-Iron Bear + Lathe Copper Kettle Lid + Golden-Stitched Denim Overalls */}
        {characterId === 'gordo' && (
          <group>
            <group ref={leftLegRef} position={[-0.15, 0.28, 0]}>
              <mesh position={[0, -0.1, 0]} castShadow>
                <capsuleGeometry args={[0.1, 0.14, 8, 12]} />
                <meshStandardMaterial
                  map={tex.gordoDenim?.map}
                  bumpMap={tex.gordoDenim?.bumpMap}
                  bumpScale={0.02}
                  roughness={0.88}
                />
              </mesh>
              <mesh position={[0, -0.22, 0.03]} castShadow>
                <sphereGeometry args={[0.095, 12, 12]} />
                <meshStandardMaterial
                  color="#4c5766"
                  bumpMap={tex.gordoIronBump}
                  bumpScale={0.015}
                  metalness={0.35}
                  roughness={0.62}
                />
              </mesh>
            </group>
            <group ref={rightLegRef} position={[0.15, 0.28, 0]}>
              <mesh position={[0, -0.1, 0]} castShadow>
                <capsuleGeometry args={[0.1, 0.14, 8, 12]} />
                <meshStandardMaterial
                  map={tex.gordoDenim?.map}
                  bumpMap={tex.gordoDenim?.bumpMap}
                  bumpScale={0.02}
                  roughness={0.88}
                />
              </mesh>
              <mesh position={[0, -0.22, 0.03]} castShadow>
                <sphereGeometry args={[0.095, 12, 12]} />
                <meshStandardMaterial
                  color="#4c5766"
                  bumpMap={tex.gordoIronBump}
                  bumpScale={0.015}
                  metalness={0.35}
                  roughness={0.62}
                />
              </mesh>
            </group>

            <group position={[0, 0.5, 0]}>
              <mesh castShadow>
                <sphereGeometry args={[0.31, 22, 18]} />
                <meshStandardMaterial
                  color="#4c5766"
                  bumpMap={tex.gordoIronBump}
                  bumpScale={0.015}
                  metalness={0.35}
                  roughness={0.62}
                  emissive={hitEmissive}
                  emissiveIntensity={hitIntensity}
                />
              </mesh>
              <mesh position={[0, -0.05, 0]} castShadow>
                <cylinderGeometry args={[0.29, 0.31, 0.34, 22]} />
                <meshStandardMaterial
                  map={tex.gordoDenim?.map}
                  bumpMap={tex.gordoDenim?.bumpMap}
                  bumpScale={0.02}
                  roughness={0.88}
                />
              </mesh>
              <mesh position={[0, 0.11, 0.21]}>
                <boxGeometry args={[0.26, 0.2, 0.12]} />
                <meshStandardMaterial
                  map={tex.gordoDenim?.map}
                  bumpMap={tex.gordoDenim?.bumpMap}
                  bumpScale={0.02}
                  roughness={0.88}
                />
              </mesh>
              <mesh position={[-0.1, 0.21, 0.14]} rotation={[0.3, 0, 0]}>
                <boxGeometry args={[0.055, 0.18, 0.18]} />
                <meshStandardMaterial map={tex.gordoDenim?.map} roughness={0.88} />
              </mesh>
              <mesh position={[0.1, 0.21, 0.14]} rotation={[0.3, 0, 0]}>
                <boxGeometry args={[0.055, 0.18, 0.18]} />
                <meshStandardMaterial map={tex.gordoDenim?.map} roughness={0.88} />
              </mesh>
              <mesh position={[-0.1, 0.16, 0.275]}>
                <sphereGeometry args={[0.025, 10, 10]} />
                <meshStandardMaterial color="#d4a243" metalness={0.85} roughness={0.22} />
              </mesh>
              <mesh position={[0.1, 0.16, 0.275]}>
                <sphereGeometry args={[0.025, 10, 10]} />
                <meshStandardMaterial color="#d4a243" metalness={0.85} roughness={0.22} />
              </mesh>
              <mesh position={[0, 0.08, 0.272]}>
                <boxGeometry args={[0.14, 0.11, 0.02]} />
                <meshStandardMaterial map={tex.gordoDenim?.map} roughness={0.88} />
              </mesh>
            </group>

            <group ref={leftArmRef} position={[-0.33, 0.62, 0]}>
              <mesh position={[-0.04, -0.14, 0]} rotation={[0, 0, 0.25]} castShadow>
                <capsuleGeometry args={[0.085, 0.2, 8, 12]} />
                <meshStandardMaterial
                  color="#4c5766"
                  bumpMap={tex.gordoIronBump}
                  bumpScale={0.015}
                  metalness={0.35}
                  roughness={0.62}
                />
              </mesh>
            </group>
            <group ref={rightArmRef} position={[0.33, 0.62, 0]}>
              <mesh position={[0.04, -0.14, 0]} rotation={[0, 0, -0.25]} castShadow>
                <capsuleGeometry args={[0.085, 0.2, 8, 12]} />
                <meshStandardMaterial
                  color="#4c5766"
                  bumpMap={tex.gordoIronBump}
                  bumpScale={0.015}
                  metalness={0.35}
                  roughness={0.62}
                />
              </mesh>
            </group>

            <group ref={headRef} position={[0, 0.99, 0]}>
              <mesh scale={[1.08, 0.96, 1]} castShadow>
                <sphereGeometry args={[0.32, 24, 20]} />
                <meshStandardMaterial
                  color="#4c5766"
                  bumpMap={tex.gordoIronBump}
                  bumpScale={0.018}
                  metalness={0.35}
                  roughness={0.58}
                  emissive={hitEmissive}
                  emissiveIntensity={hitIntensity}
                />
              </mesh>
              <mesh position={[0, -0.05, 0.27]} scale={[1.1, 0.85, 0.75]}>
                <sphereGeometry args={[0.12, 16, 12]} />
                <meshStandardMaterial
                  color="#586475"
                  bumpMap={tex.gordoIronBump}
                  bumpScale={0.012}
                  metalness={0.3}
                  roughness={0.55}
                />
              </mesh>
              <mesh position={[0, -0.01, 0.35]}>
                <sphereGeometry args={[0.036, 10, 10]} />
                <meshStandardMaterial color="#2c323b" roughness={0.4} />
              </mesh>
              <mesh position={[-0.25, 0.22, 0]} castShadow>
                <sphereGeometry args={[0.09, 14, 12]} />
                <meshStandardMaterial color="#4c5766" bumpMap={tex.gordoIronBump} bumpScale={0.015} metalness={0.35} roughness={0.58} />
              </mesh>
              <mesh position={[0.25, 0.22, 0]} castShadow>
                <sphereGeometry args={[0.09, 14, 12]} />
                <meshStandardMaterial color="#4c5766" bumpMap={tex.gordoIronBump} bumpScale={0.015} metalness={0.35} roughness={0.58} />
              </mesh>
              {/* Spun copper kettle lid (LatheGeometry) */}
              <mesh geometry={gordoLidGeo} position={[0, 0.28, 0]} castShadow>
                <meshStandardMaterial color="#d47a49" metalness={0.82} roughness={0.22} />
              </mesh>
              <CuteEyes y={0.04} z={0.3} spacing={0.12} eyeColor="#1a1d22" />
            </group>

            {[0, 1, 2].map((i) => (
              <mesh
                key={i}
                ref={(el) => {
                  if (el) steamPuffsRef.current[i] = el;
                }}
                position={[0.14, 1.25, 0]}
              >
                <sphereGeometry args={[0.075, 10, 10]} />
                <meshStandardMaterial color="#e0f2fe" transparent opacity={0.4} roughness={1} />
              </mesh>
            ))}
          </group>
        )}

        {/* 7. SORA — Painted Woodgrain Songbird + Pale-Wood Belly + 4-Wheel Pull-Toy Base */}
        {characterId === 'sora' && (
          <group>
            <group position={[0, 0.08, 0]}>
              <mesh castShadow receiveShadow>
                <boxGeometry args={[0.38, 0.06, 0.44]} />
                <meshStandardMaterial
                  map={tex.soraBellyWood?.map}
                  bumpMap={tex.soraBellyWood?.bumpMap}
                  bumpScale={0.015}
                  roughness={0.68}
                />
              </mesh>
              {[
                [-0.21, -0.01, 0.15, 0],
                [0.21, -0.01, 0.15, 1],
                [-0.21, -0.01, -0.15, 2],
                [0.21, -0.01, -0.15, 3],
              ].map(([wx, wy, wz, wIdx]) => (
                <mesh
                  key={wIdx as number}
                  ref={(el) => {
                    if (el) skateWheelsRef.current[wIdx as number] = el;
                  }}
                  position={[wx as number, wy as number, wz as number]}
                  rotation={[0, 0, Math.PI / 2]}
                  castShadow
                >
                  <cylinderGeometry args={[0.08, 0.08, 0.055, 18]} />
                  <meshStandardMaterial color="#6e503b" roughness={0.68} />
                </mesh>
              ))}
              <mesh position={[-0.09, 0.14, 0]} castShadow>
                <cylinderGeometry args={[0.032, 0.032, 0.24, 10]} />
                <meshStandardMaterial map={tex.soraBellyWood?.map} roughness={0.68} />
              </mesh>
              <mesh position={[0.09, 0.14, 0]} castShadow>
                <cylinderGeometry args={[0.032, 0.032, 0.24, 10]} />
                <meshStandardMaterial map={tex.soraBellyWood?.map} roughness={0.68} />
              </mesh>
            </group>

            <group position={[0, 0.56, 0]}>
              <mesh scale={[0.95, 0.9, 1.15]} castShadow>
                <sphereGeometry args={[0.34, 24, 20]} />
                <meshStandardMaterial
                  map={tex.soraBlueWood?.map}
                  bumpMap={tex.soraBlueWood?.bumpMap}
                  bumpScale={0.015}
                  roughness={0.52}
                  emissive={hitEmissive}
                  emissiveIntensity={hitIntensity}
                />
              </mesh>
              <mesh position={[0, -0.08, 0.08]} scale={[0.88, 0.78, 0.98]}>
                <sphereGeometry args={[0.31, 22, 18]} />
                <meshStandardMaterial
                  map={tex.soraBellyWood?.map}
                  bumpMap={tex.soraBellyWood?.bumpMap}
                  bumpScale={0.015}
                  roughness={0.6}
                />
              </mesh>
              <mesh position={[0, 0.15, 0.05]} rotation={[0.2, 0, 0]}>
                <cylinderGeometry args={[0.25, 0.29, 0.16, 10]} />
                <meshStandardMaterial map={tex.soraBlueWood?.map} roughness={0.52} />
              </mesh>
              <mesh position={[0, 0.02, -0.4]} rotation={[0.45, 0, 0]} scale={[1.2, 0.35, 1.5]} castShadow>
                <sphereGeometry args={[0.14, 14, 12]} />
                <meshStandardMaterial map={tex.soraBlueWood?.map} roughness={0.52} />
              </mesh>

              <group ref={leftArmRef} position={[-0.3, 0.02, -0.02]}>
                <mesh rotation={[0.15, 0, 0.22]} scale={[0.35, 0.75, 1.1]} castShadow>
                  <sphereGeometry args={[0.2, 16, 12]} />
                  <meshStandardMaterial
                    map={tex.soraBlueWood?.map}
                    bumpMap={tex.soraBlueWood?.bumpMap}
                    bumpScale={0.015}
                    roughness={0.52}
                  />
                </mesh>
              </group>
              <group ref={rightArmRef} position={[0.3, 0.02, -0.02]}>
                <mesh rotation={[0.15, 0, -0.22]} scale={[0.35, 0.75, 1.1]} castShadow>
                  <sphereGeometry args={[0.2, 16, 12]} />
                  <meshStandardMaterial
                    map={tex.soraBlueWood?.map}
                    bumpMap={tex.soraBlueWood?.bumpMap}
                    bumpScale={0.015}
                    roughness={0.52}
                  />
                </mesh>
              </group>

              <group ref={windKeyRef} position={[0, 0.26, -0.28]} rotation={[-0.65, 0, 0]}>
                <mesh rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.04, 0.04, 0.18, 12]} />
                  <meshStandardMaterial color="#c89c4e" metalness={0.86} roughness={0.22} />
                </mesh>
                <mesh position={[-0.095, 0, -0.09]}>
                  <torusGeometry args={[0.08, 0.024, 10, 18]} />
                  <meshStandardMaterial color="#c89c4e" metalness={0.86} roughness={0.22} />
                </mesh>
                <mesh position={[0.095, 0, -0.09]}>
                  <torusGeometry args={[0.08, 0.024, 10, 18]} />
                  <meshStandardMaterial color="#c89c4e" metalness={0.86} roughness={0.22} />
                </mesh>
              </group>

              <group ref={headRef} position={[0, 0.34, 0.08]}>
                <mesh castShadow>
                  <sphereGeometry args={[0.25, 24, 20]} />
                  <meshStandardMaterial
                    map={tex.soraBlueWood?.map}
                    bumpMap={tex.soraBlueWood?.bumpMap}
                    bumpScale={0.015}
                    roughness={0.52}
                    emissive={hitEmissive}
                    emissiveIntensity={hitIntensity}
                  />
                </mesh>
                <mesh position={[0, -0.02, 0.25]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <coneGeometry args={[0.065, 0.14, 14]} />
                  <meshStandardMaterial color="#e6a832" roughness={0.32} />
                </mesh>
                <CuteEyes y={0.05} z={0.21} spacing={0.11} eyeColor="#1e1c1a" />
              </group>
            </group>
          </group>
        )}

        {/* 8. VEX — Mint-Green Rounded CRT Monitor Imp + Amber Pixel Face + Power-Cord Tail */}
        {characterId === 'vex' && (
          <group>
            <group ref={leftLegRef} position={[-0.12, 0.25, 0]}>
              <mesh position={[0, -0.1, 0]} castShadow>
                <capsuleGeometry args={[0.07, 0.14, 8, 12]} />
                <meshStandardMaterial color="#8ccab0" roughness={0.38} />
              </mesh>
            </group>
            <group ref={rightLegRef} position={[0.12, 0.25, 0]}>
              <mesh position={[0, -0.1, 0]} castShadow>
                <capsuleGeometry args={[0.07, 0.14, 8, 12]} />
                <meshStandardMaterial color="#8ccab0" roughness={0.38} />
              </mesh>
            </group>

            <mesh position={[0, 0.44, 0]} castShadow>
              <capsuleGeometry args={[0.2, 0.18, 10, 16]} />
              <meshStandardMaterial
                color="#8ccab0"
                roughness={0.36}
                emissive={hitEmissive}
                emissiveIntensity={hitIntensity}
              />
            </mesh>

            <group ref={leftArmRef} position={[-0.22, 0.52, 0]}>
              <mesh position={[-0.03, -0.1, 0]} rotation={[0, 0, 0.28]} castShadow>
                <capsuleGeometry args={[0.06, 0.14, 8, 12]} />
                <meshStandardMaterial color="#8ccab0" roughness={0.38} />
              </mesh>
            </group>
            <group ref={rightArmRef} position={[0.22, 0.52, 0]}>
              <mesh position={[0.03, -0.1, 0]} rotation={[0, 0, -0.28]} castShadow>
                <capsuleGeometry args={[0.06, 0.14, 8, 12]} />
                <meshStandardMaterial color="#8ccab0" roughness={0.38} />
              </mesh>
            </group>

            <group ref={tailRef}>
              <mesh geometry={vexGeos.cord} castShadow>
                <meshStandardMaterial color="#4a5256" roughness={0.55} />
              </mesh>
              <mesh position={[0.45, 0.58, -0.45]} castShadow>
                <cylinderGeometry args={[0.045, 0.04, 0.08, 12]} />
                <meshStandardMaterial color="#8ccab0" roughness={0.36} />
              </mesh>
              <mesh position={[0.45, 0.65, -0.45]}>
                <boxGeometry args={[0.04, 0.06, 0.02]} />
                <meshStandardMaterial color="#d4d4d8" metalness={0.85} roughness={0.18} />
              </mesh>
            </group>

            {/* Smooth RoundedBox CRT housing */}
            <group ref={headRef} position={[0, 0.92, 0]}>
              <RoundedBox args={[0.66, 0.54, 0.48]} radius={0.075} smoothness={4} castShadow>
                <meshStandardMaterial
                  color="#8ccab0"
                  roughness={0.32}
                  emissive={hitEmissive}
                  emissiveIntensity={hitIntensity}
                />
              </RoundedBox>
              {/* Recessed dark screen frame */}
              <RoundedBox args={[0.53, 0.41, 0.04]} radius={0.035} smoothness={3} position={[0, 0, 0.23]}>
                <meshStandardMaterial color="#252926" roughness={0.35} />
              </RoundedBox>
              {vexScreen && (
                <mesh position={[0, 0, 0.252]}>
                  <planeGeometry args={[0.47, 0.35]} />
                  <meshStandardMaterial
                    map={vexScreen.tex}
                    emissiveMap={vexScreen.tex}
                    emissive="#ffffff"
                    emissiveIntensity={1.0}
                    roughness={0.12}
                  />
                </mesh>
              )}
              <group position={[0, 0.27, 0]}>
                <mesh>
                  <sphereGeometry args={[0.09, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
                  <meshStandardMaterial color="#4a5256" roughness={0.48} />
                </mesh>
                <mesh geometry={vexGeos.leftAnt}>
                  <meshStandardMaterial color="#4a5256" metalness={0.55} roughness={0.35} />
                </mesh>
                <mesh geometry={vexGeos.rightAnt}>
                  <meshStandardMaterial color="#4a5256" metalness={0.55} roughness={0.35} />
                </mesh>
                <mesh position={[-0.26, 0.27, 0]}>
                  <sphereGeometry args={[0.045, 12, 12]} />
                  <meshStandardMaterial color="#8ccab0" roughness={0.32} />
                </mesh>
                <mesh position={[0.26, 0.27, 0]}>
                  <sphereGeometry args={[0.045, 12, 12]} />
                  <meshStandardMaterial color="#8ccab0" roughness={0.32} />
                </mesh>
              </group>
            </group>
          </group>
        )}
      </group>

      {showLabel && name && (
        <Html position={[0, 1.65, 0]} center distanceFactor={14}>
          <div className="px-2 py-0.5 rounded-full bg-black/70 border border-amber-400/40 text-[11px] font-semibold text-amber-100 whitespace-nowrap pointer-events-none shadow">
            {name}
          </div>
        </Html>
      )}
    </group>
  );
};

const CuteEyes: React.FC<{
  y: number;
  z: number;
  spacing: number;
  eyeColor: string;
  size?: number;
}> = ({ y, z, spacing, eyeColor, size = 0.044 }) => (
  <group position={[0, y, z]}>
    <mesh position={[-spacing, 0, 0]} scale={[0.9, 1.15, 0.75]}>
      <sphereGeometry args={[size, 14, 12]} />
      <meshStandardMaterial color={eyeColor} roughness={0.14} />
    </mesh>
    <mesh position={[spacing, 0, 0]} scale={[0.9, 1.15, 0.75]}>
      <sphereGeometry args={[size, 14, 12]} />
      <meshStandardMaterial color={eyeColor} roughness={0.14} />
    </mesh>
    <mesh position={[-spacing + size * 0.25, size * 0.35, size * 0.65]}>
      <sphereGeometry args={[size * 0.3, 8, 8]} />
      <meshBasicMaterial color="#ffffff" />
    </mesh>
    <mesh position={[spacing + size * 0.25, size * 0.35, size * 0.65]}>
      <sphereGeometry args={[size * 0.3, 8, 8]} />
      <meshBasicMaterial color="#ffffff" />
    </mesh>
  </group>
);
