import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { CHARACTERS } from '../../../../shared/gameData';
import type {
  AnimationState,
  CharacterId,
  ModelVariant,
} from '../../../../shared/types';
import { useGameStore } from '../../store/useGameStore';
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
  variant?: ModelVariant;
  detailLevel?: 'high' | 'performance';
}

type VexMood = 'calm' | 'stressed' | 'panic';

function drawVexFace(ctx: CanvasRenderingContext2D, mood: VexMood): void {
  ctx.fillStyle = '#121410';
  ctx.fillRect(0, 0, 256, 192);

  // Subtle CRT glass vignette & scanlines
  for (let y = 0; y < 192; y += 6) {
    ctx.fillStyle = 'rgba(255, 220, 90, 0.04)';
    ctx.fillRect(0, y, 256, 2);
  }

  const drawLedGrid = (
    x: number,
    y: number,
    cols: number,
    rows: number,
    cell: number,
    color: string
  ) => {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = color;
        ctx.fillRect(x + c * cell + 1, y + r * cell + 1, cell - 2, cell - 2);
      }
    }
  };

  if (mood === 'panic') {
    const col = '#ff4d6d';
    drawLedGrid(42, 48, 3, 2, 10, col);
    drawLedGrid(58, 68, 3, 2, 10, col);
    drawLedGrid(42, 88, 3, 2, 10, col);
    drawLedGrid(184, 48, 3, 2, 10, col);
    drawLedGrid(168, 68, 3, 2, 10, col);
    drawLedGrid(184, 88, 3, 2, 10, col);
    drawLedGrid(72, 130, 11, 2, 10, col);
  } else if (mood === 'stressed') {
    const col = '#ffaa33';
    drawLedGrid(52, 48, 3, 4, 11, col);
    drawLedGrid(172, 48, 3, 4, 11, col);
    drawLedGrid(78, 132, 3, 1, 10, col);
    drawLedGrid(108, 122, 4, 1, 10, col);
    drawLedGrid(148, 132, 3, 1, 10, col);
  } else {
    // Matching portrait warm amber LED pixel blocks ^_^ smile
    const col = '#ffd54f';
    drawLedGrid(56, 56, 3, 3, 11, col);
    drawLedGrid(67, 45, 1, 1, 11, col);
    drawLedGrid(166, 56, 3, 3, 11, col);
    drawLedGrid(177, 45, 1, 1, 11, col);
    drawLedGrid(92, 118, 1, 1, 10, col);
    drawLedGrid(152, 118, 1, 1, 10, col);
    drawLedGrid(102, 128, 5, 1, 10, col);
  }
}

function createVexBezelGeometry(seg: number): THREE.ExtrudeGeometry {
  const w = 0.72;
  const h = 0.58;
  const r = 0.095;
  const outer = new THREE.Shape();
  outer.moveTo(-w / 2 + r, -h / 2);
  outer.lineTo(w / 2 - r, -h / 2);
  outer.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  outer.lineTo(w / 2, h / 2 - r);
  outer.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  outer.lineTo(-w / 2 + r, h / 2);
  outer.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  outer.lineTo(-w / 2, -h / 2 + r);
  outer.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);

  const hw = 0.52;
  const hh = 0.4;
  const hr = 0.055;
  const hole = new THREE.Path();
  hole.moveTo(-hw / 2 + hr, -hh / 2);
  hole.lineTo(hw / 2 - hr, -hh / 2);
  hole.quadraticCurveTo(hw / 2, -hh / 2, hw / 2, -hh / 2 + hr);
  hole.lineTo(hw / 2, hh / 2 - hr);
  hole.quadraticCurveTo(hw / 2, hh / 2, hw / 2 - hr, hh / 2);
  hole.lineTo(-hw / 2 + hr, hh / 2);
  hole.quadraticCurveTo(-hw / 2, hh / 2, -hw / 2, hh / 2 - hr);
  hole.lineTo(-hw / 2, -hh / 2 + hr);
  hole.quadraticCurveTo(-hw / 2, -hh / 2, -hw / 2 + hr, -hh / 2);
  outer.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.028,
    bevelSegments: seg > 0.7 ? 5 : 2,
    curveSegments: seg > 0.7 ? 18 : 10,
  });
  geo.center();
  return geo;
}

function createClockHandGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.014, 0);
  s.lineTo(-0.01, 0.13);
  s.lineTo(-0.034, 0.16);
  s.lineTo(0, 0.24);
  s.lineTo(0.034, 0.16);
  s.lineTo(0.01, 0.13);
  s.lineTo(0.014, 0);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
}

function createOrnateKeyBowGeometry(seg: number): THREE.ExtrudeGeometry {
  const outer = new THREE.Shape();
  outer.absarc(-0.09, 0, 0.1, 0, Math.PI * 2, false);
  const loop2 = new THREE.Shape();
  loop2.absarc(0.09, 0, 0.1, 0, Math.PI * 2, false);
  // Build clean bow using two separate holes inside a rounded bridge shape
  const bridge = new THREE.Shape();
  bridge.moveTo(-0.18, -0.055);
  bridge.quadraticCurveTo(-0.2, 0.11, -0.09, 0.11);
  bridge.quadraticCurveTo(0, 0.11, 0, 0.045);
  bridge.quadraticCurveTo(0, 0.11, 0.09, 0.11);
  bridge.quadraticCurveTo(0.2, 0.11, 0.18, -0.055);
  bridge.quadraticCurveTo(0.15, -0.11, 0.08, -0.11);
  bridge.quadraticCurveTo(0, -0.04, -0.08, -0.11);
  bridge.quadraticCurveTo(-0.15, -0.11, -0.18, -0.055);

  const hL = new THREE.Path();
  hL.absarc(-0.095, 0.005, 0.052, 0, Math.PI * 2, true);
  const hR = new THREE.Path();
  hR.absarc(0.095, 0.005, 0.052, 0, Math.PI * 2, true);
  bridge.holes.push(hL, hR);

  const geo = new THREE.ExtrudeGeometry(bridge, {
    depth: 0.026,
    bevelEnabled: true,
    bevelSize: 0.006,
    bevelThickness: 0.006,
    curveSegments: seg > 0.7 ? 16 : 8,
  });
  geo.center();
  return geo;
}

function createOrigamiFoxHeadGeo(): THREE.BufferGeometry {
  // Symmetric angular origami crystal fox head with sharp folded snout ridge
  const verts = new Float32Array([
    // Top crown triangle -> snout bridge
    0, 0.25, -0.04,   -0.25, 0.16, 0.02,   0, 0.12, 0.2,
    0, 0.25, -0.04,    0, 0.12, 0.2,       0.25, 0.16, 0.02,
    // Forehead to left cheek & outer ear fold
    -0.25, 0.16, 0.02, -0.35, -0.02, 0.02,  0, 0.12, 0.2,
     0.25, 0.16, 0.02,  0, 0.12, 0.2,       0.35, -0.02, 0.02,
    // Nose bridge to protruding nose tip
    0, 0.12, 0.2,     -0.14, 0.02, 0.16,   0, 0.03, 0.34,
    0, 0.12, 0.2,      0, 0.03, 0.34,      0.14, 0.02, 0.16,
    // Side snout cheeks
    -0.35, -0.02, 0.02, -0.14, 0.02, 0.16,  0, 0.12, 0.2,
     0.35, -0.02, 0.02,  0, 0.12, 0.2,      0.14, 0.02, 0.16,
    // Back cranium planes
    0, 0.25, -0.04,   -0.24, 0.08, -0.24, -0.25, 0.16, 0.02,
    0, 0.25, -0.04,    0.25, 0.16, 0.02,   0.24, 0.08, -0.24,
    0, 0.25, -0.04,    0.24, 0.08, -0.24, -0.24, 0.08, -0.24,
    -0.25, 0.16, 0.02, -0.24, 0.08, -0.24, -0.35, -0.02, 0.02,
    0.25, 0.16, 0.02,  0.35, -0.02, 0.02,  0.24, 0.08, -0.24,
    -0.24, 0.08, -0.24, 0.24, 0.08, -0.24, 0, -0.12, -0.2,
    -0.24, 0.08, -0.24, 0, -0.12, -0.2,   -0.35, -0.02, 0.02,
    0.24, 0.08, -0.24,  0.35, -0.02, 0.02, 0, -0.12, -0.2,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  return geo;
}

function createOrigamiCreamJawGeo(): THREE.BufferGeometry {
  const verts = new Float32Array([
    // Lower left & right folded white paper cheeks + chin
    -0.35, -0.02, 0.02, -0.12, -0.16, 0.08, -0.14, 0.02, 0.16,
    -0.14, 0.02, 0.16,  -0.12, -0.16, 0.08,  0, -0.09, 0.22,
    -0.14, 0.02, 0.16,   0, -0.09, 0.22,      0, 0.03, 0.34,
     0.35, -0.02, 0.02,  0.14, 0.02, 0.16,    0.12, -0.16, 0.08,
     0.14, 0.02, 0.16,   0, 0.03, 0.34,       0, -0.09, 0.22,
     0.14, 0.02, 0.16,   0, -0.09, 0.22,      0.12, -0.16, 0.08,
    -0.12, -0.16, 0.08,  0, -0.16, -0.02,     0, -0.09, 0.22,
     0.12, -0.16, 0.08,  0, -0.09, 0.22,      0, -0.16, -0.02,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  return geo;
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
  variant,
  detailLevel,
}) => {
  const storeVariant = useGameStore(
    (s) => s.progression.selectedVariants[characterId] ?? 'A'
  );
  const storeQuality = useGameStore((s) => s.graphicsQuality);
  const activeVariant: ModelVariant = variant ?? storeVariant;
  const effectiveDetail = detailLevel ?? storeQuality;
  const seg = effectiveDetail === 'high' ? 1 : 0.55;
  const S = (high: number) => Math.max(6, Math.round(high * seg));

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
  const sideGearRef = useRef<THREE.Mesh>(null);
  const windKeyRef = useRef<THREE.Group>(null);
  const tailRef = useRef<THREE.Group>(null);
  const wingsRef = useRef<THREE.Group[]>([]);
  const skateWheelsRef = useRef<THREE.Mesh[]>([]);
  const steamPuffsRef = useRef<THREE.Mesh[]>([]);
  const fireflyCoreRef = useRef<THREE.Mesh>(null);
  const auraRingRef = useRef<THREE.Mesh>(null);
  const crouchBlendRef = useRef(0);
  const lastVexMoodRef = useRef<VexMood | null>(null);

  const geos = useMemo(() => {
    const rSeg = S(56);
    const tSeg = S(40);
    // Pip curved porcelain teacup & sweater bell torso
    const pipCupPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.21, 0.0),
      new THREE.Vector2(0.28, 0.07),
      new THREE.Vector2(0.35, 0.2),
      new THREE.Vector2(0.39, 0.36),
      new THREE.Vector2(0.415, 0.49),
      new THREE.Vector2(0.375, 0.49),
      new THREE.Vector2(0.33, 0.36),
      new THREE.Vector2(0.0, 0.33),
    ];
    const pipSweaterPts = [
      new THREE.Vector2(0.0, -0.2),
      new THREE.Vector2(0.27, -0.2),
      new THREE.Vector2(0.28, -0.08),
      new THREE.Vector2(0.25, 0.08),
      new THREE.Vector2(0.22, 0.19),
      new THREE.Vector2(0.0, 0.2),
    ];
    const pipHandleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.35, 0.39, 0),
      new THREE.Vector3(-0.56, 0.42, 0),
      new THREE.Vector3(-0.57, 0.22, 0),
      new THREE.Vector3(-0.46, 0.1, 0),
      new THREE.Vector3(-0.32, 0.09, 0),
    ]);

    // Bram pocket watch bezel + vest profile + mustache
    const bramMustacheCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.14, -0.01, 0.005),
      new THREE.Vector3(-0.085, 0.025, 0.015),
      new THREE.Vector3(-0.02, -0.008, 0.022),
      new THREE.Vector3(0.02, -0.008, 0.022),
      new THREE.Vector3(0.085, 0.025, 0.015),
      new THREE.Vector3(0.14, -0.01, 0.005),
    ]);

    // Luma pear frosted glass body
    const lumaPearPts = [
      new THREE.Vector2(0.0, 0.02),
      new THREE.Vector2(0.14, 0.06),
      new THREE.Vector2(0.24, 0.19),
      new THREE.Vector2(0.23, 0.35),
      new THREE.Vector2(0.17, 0.5),
      new THREE.Vector2(0.0, 0.54),
    ];

    // Gordo spun copper kettle lid profile
    const gordoLidPts = [
      new THREE.Vector2(0.0, 0.16),
      new THREE.Vector2(0.068, 0.155),
      new THREE.Vector2(0.048, 0.115),
      new THREE.Vector2(0.056, 0.095),
      new THREE.Vector2(0.18, 0.068),
      new THREE.Vector2(0.255, 0.018),
      new THREE.Vector2(0.275, 0.0),
      new THREE.Vector2(0.235, -0.022),
    ];

    // Sora seamless sculpted songbird body
    const soraBodyPts = [
      new THREE.Vector2(0.0, -0.26),
      new THREE.Vector2(0.21, -0.22),
      new THREE.Vector2(0.32, -0.08),
      new THREE.Vector2(0.33, 0.1),
      new THREE.Vector2(0.26, 0.28),
      new THREE.Vector2(0.245, 0.44),
      new THREE.Vector2(0.2, 0.6),
      new THREE.Vector2(0.09, 0.67),
      new THREE.Vector2(0.0, 0.685),
    ];

    // Vex coiled 360° power-cord tail + zigzag antennas
    const cordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.32, -0.15),
      new THREE.Vector3(0.14, 0.25, -0.34),
      new THREE.Vector3(0.29, 0.33, -0.3),
      new THREE.Vector3(0.22, 0.46, -0.22),
      new THREE.Vector3(0.16, 0.37, -0.36),
      new THREE.Vector3(0.32, 0.38, -0.45),
      new THREE.Vector3(0.45, 0.55, -0.44),
    ]);
    const leftAntCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.07, 0, 0),
      new THREE.Vector3(-0.15, 0.09, 0),
      new THREE.Vector3(-0.12, 0.18, 0.01),
      new THREE.Vector3(-0.24, 0.28, 0),
    ]);
    const rightAntCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.07, 0, 0),
      new THREE.Vector3(0.15, 0.09, 0),
      new THREE.Vector3(0.12, 0.18, 0.01),
      new THREE.Vector3(0.24, 0.28, 0),
    ]);

    return {
      pipCup: characterId === 'pip' ? new THREE.LatheGeometry(pipCupPts, rSeg) : null,
      pipSweater:
        characterId === 'pip' ? new THREE.LatheGeometry(pipSweaterPts, tSeg) : null,
      pipHandle:
        characterId === 'pip'
          ? new THREE.TubeGeometry(pipHandleCurve, S(36), 0.044, S(16), false)
          : null,
      bramMustache:
        characterId === 'bram'
          ? new THREE.TubeGeometry(bramMustacheCurve, S(28), 0.022, S(12), false)
          : null,
      bramHand: characterId === 'bram' ? createClockHandGeometry() : null,
      lumaPear:
        characterId === 'luma' ? new THREE.LatheGeometry(lumaPearPts, rSeg) : null,
      mochiHead: characterId === 'mochi' ? createOrigamiFoxHeadGeo() : null,
      mochiJaw: characterId === 'mochi' ? createOrigamiCreamJawGeo() : null,
      gordoLid:
        characterId === 'gordo' ? new THREE.LatheGeometry(gordoLidPts, rSeg) : null,
      soraBody:
        characterId === 'sora' ? new THREE.LatheGeometry(soraBodyPts, rSeg) : null,
      soraKeyBow: characterId === 'sora' ? createOrnateKeyBowGeometry(seg) : null,
      vexBezel: characterId === 'vex' ? createVexBezelGeometry(seg) : null,
      vexCord:
        characterId === 'vex'
          ? new THREE.TubeGeometry(cordCurve, S(48), 0.028, S(14), false)
          : null,
      vexLeftAnt:
        characterId === 'vex'
          ? new THREE.TubeGeometry(leftAntCurve, S(20), 0.016, S(10), false)
          : null,
      vexRightAnt:
        characterId === 'vex'
          ? new THREE.TubeGeometry(rightAntCurve, S(20), 0.016, S(10), false)
          : null,
    };
  }, [characterId, seg]);

  const tex = useMemo(() => {
    return {
      pipCup: characterId === 'pip' ? proceduralTextures.getPipCup() : null,
      pipKnit:
        characterId === 'pip'
          ? proceduralTextures.getKnit('pip', '#349099', '#236870', '#54b7c2')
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
      brassBump:
        characterId === 'bram' || characterId === 'sora'
          ? proceduralTextures.getBrushedBrassBump()
          : null,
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
      gordoIronBump:
        characterId === 'gordo' ? proceduralTextures.getCastIronBump() : null,
      gordoDenim:
        characterId === 'gordo' ? proceduralTextures.getDenimOveralls() : null,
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

  const vexScreen = useMemo(() => {
    if (characterId !== 'vex') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 192;
    const ctx = canvas.getContext('2d');
    if (ctx) drawVexFace(ctx, 'calm');
    const screenTex = new THREE.CanvasTexture(canvas);
    screenTex.magFilter = THREE.LinearFilter;
    screenTex.colorSpace = THREE.SRGBColorSpace;
    return { canvas, ctx, tex: screenTex };
  }, [characterId]);

  useEffect(() => {
    return () => {
      Object.values(geos).forEach((g) => g?.dispose());
      vexScreen?.tex.dispose();
    };
  }, [geos, vexScreen]);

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
        characterId === 'luma'
          ? 0.22 + Math.sin(t * 5) * 0.03
          : Math.sin(t * 7) * 0.025;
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
        leftLegRef.current.rotation.x = THREE.MathUtils.lerp(
          leftLegRef.current.rotation.x,
          0,
          0.2
        );
        rightLegRef.current.rotation.x = THREE.MathUtils.lerp(
          rightLegRef.current.rotation.x,
          0,
          0.2
        );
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
      const spinMult = abilityActive ? 8 : 0.15;
      clockHandHrRef.current.rotation.z = 2.25 - t * spinMult * 0.25;
      clockHandMinRef.current.rotation.z = -2.28 - t * spinMult;
      if (sideGearRef.current) sideGearRef.current.rotation.x = t * 2.4;
    }
    if (characterId === 'sora' && windKeyRef.current) {
      windKeyRef.current.rotation.z = t * (abilityActive ? 8 : 2.2);
    }
    if (
      (characterId === 'kiki' || characterId === 'mochi' || characterId === 'vex') &&
      tailRef.current
    ) {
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
        const baseY = characterId === 'gordo' ? 1.28 : 1.22;
        puff.position.y = baseY + phase * 0.55;
        puff.position.x =
          (characterId === 'gordo' ? 0.14 : -0.1) + Math.sin(t * 2 + idx) * 0.06;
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
          <ringGeometry args={[0.42, 0.54, S(36)]} />
          <meshBasicMaterial
            color={isCrouching ? '#38bdf8' : def.palette.accent}
            transparent
            opacity={0.65}
          />
        </mesh>
      )}

      {abilityActive && (
        <mesh ref={auraRingRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
          <ringGeometry args={[0.58, 0.72, S(40)]} />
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
        {/* ================= 1. PIP ================= */}
        {characterId === 'pip' && (
          <group>
            {[
              { ref: leftLegRef, x: -0.11 },
              { ref: rightLegRef, x: 0.11 },
            ].map((leg, idx) => (
              <group key={idx} ref={leg.ref} position={[leg.x, 0.22, 0]}>
                <mesh position={[0, -0.09, 0]} castShadow>
                  <capsuleGeometry args={[0.062, 0.1, S(12), S(20)]} />
                  <meshPhysicalMaterial color="#f4ecdc" clearcoat={0.95} roughness={0.14} />
                </mesh>
                <mesh position={[0, -0.18, 0.035]} scale={[1, 0.72, 1.3]} castShadow>
                  <sphereGeometry args={[0.072, S(18), S(14)]} />
                  <meshStandardMaterial color="#2b3d6b" roughness={0.38} />
                </mesh>
              </group>
            ))}

            {/* Sculpted Lathe bell knit sweater */}
            {geos.pipSweater && (
              <mesh geometry={geos.pipSweater} position={[0, 0.44, 0]} castShadow>
                <meshStandardMaterial
                  map={tex.pipKnit?.map}
                  bumpMap={tex.pipKnit?.bumpMap}
                  bumpScale={0.032}
                  roughness={0.9}
                  emissive={hitEmissive}
                  emissiveIntensity={hitIntensity}
                />
              </mesh>
            )}
            {/* Ribbed sweater hem & chunky turtleneck */}
            <mesh position={[0, 0.255, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <torusGeometry args={[0.25, 0.042, S(16), S(36)]} />
              <meshStandardMaterial map={tex.pipKnit?.map} bumpMap={tex.pipKnit?.bumpMap} bumpScale={0.025} roughness={0.9} />
            </mesh>
            <mesh position={[0, 0.65, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <torusGeometry args={[0.215, 0.072, S(18), S(40)]} />
              <meshStandardMaterial map={tex.pipKnit?.map} bumpMap={tex.pipKnit?.bumpMap} bumpScale={0.03} roughness={0.9} />
            </mesh>

            {/* Variant B: Porcelain Saucer Ruffle Collar & Braided Chest Trim */}
            {activeVariant === 'B' && (
              <>
                <mesh position={[0, 0.6, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <torusGeometry args={[0.285, 0.036, S(14), S(36)]} />
                  <meshPhysicalMaterial color="#f4ecdc" clearcoat={1} roughness={0.12} />
                </mesh>
                <mesh position={[0, 0.44, 0.24]} castShadow>
                  <boxGeometry args={[0.06, 0.32, 0.04]} />
                  <meshStandardMaterial color="#256c73" roughness={0.92} />
                </mesh>
              </>
            )}

            {/* Arms with folded knit cuffs & thumb-nub porcelain hands */}
            {[-1, 1].map((side) => (
              <group
                key={side}
                ref={side < 0 ? leftArmRef : rightArmRef}
                position={[side * 0.24, 0.54, 0]}
              >
                <mesh position={[side * 0.04, -0.1, 0]} rotation={[0, 0, -side * 0.34]} castShadow>
                  <capsuleGeometry args={[0.074, 0.15, S(12), S(20)]} />
                  <meshStandardMaterial map={tex.pipKnit?.map} bumpMap={tex.pipKnit?.bumpMap} bumpScale={0.025} roughness={0.9} />
                </mesh>
                <mesh position={[side * 0.08, -0.185, 0]} rotation={[0.38, 0, -side * 0.34]}>
                  <torusGeometry args={[0.076, 0.022, S(12), S(24)]} />
                  <meshStandardMaterial map={tex.pipKnit?.map} roughness={0.9} />
                </mesh>
                <mesh position={[side * 0.095, -0.235, 0]} castShadow>
                  <sphereGeometry args={[0.064, S(18), S(16)]} />
                  <meshPhysicalMaterial color="#f4ecdc" clearcoat={0.95} roughness={0.12} />
                </mesh>
                <mesh position={[side * 0.05, -0.23, 0.042]}>
                  <sphereGeometry args={[0.024, S(10), S(10)]} />
                  <meshPhysicalMaterial color="#f4ecdc" clearcoat={0.95} roughness={0.12} />
                </mesh>
              </group>
            ))}

            {/* Oversized Porcelain Teacup Head */}
            <group ref={headRef} position={[0, 0.66, 0]}>
              {geos.pipCup && (
                <mesh geometry={geos.pipCup} castShadow>
                  <meshPhysicalMaterial
                    map={tex.pipCup}
                    clearcoat={1}
                    clearcoatRoughness={0.05}
                    roughness={0.11}
                    envMapIntensity={1.25}
                    emissive={hitEmissive}
                    emissiveIntensity={hitIntensity}
                  />
                </mesh>
              )}
              {activeVariant === 'B' &&
                Array.from({ length: 18 }).map((_, ri) => {
                  const a = (ri / 18) * Math.PI * 2;
                  return (
                    <mesh
                      key={ri}
                      position={[Math.sin(a) * 0.315, 0.16, Math.cos(a) * 0.315]}
                      rotation={[Math.cos(a) * 0.35, a, 0]}
                    >
                      <capsuleGeometry args={[0.012, 0.16, 6, 8]} />
                      <meshPhysicalMaterial color="#f4ecdc" clearcoat={1} roughness={0.12} />
                    </mesh>
                  );
                })}
              <mesh position={[0, 0.49, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.39, 0.024, S(16), S(48)]} />
                <meshStandardMaterial color="#d8b25a" metalness={0.86} roughness={0.18} />
              </mesh>
              <mesh position={[0, 0.39, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <circleGeometry args={[0.31, S(36)]} />
                <meshStandardMaterial color="#a96030" roughness={0.16} />
              </mesh>
              {geos.pipHandle && (
                <mesh geometry={geos.pipHandle} castShadow>
                  <meshPhysicalMaterial color="#f4ecdc" clearcoat={1} roughness={0.12} />
                </mesh>
              )}
              <mesh position={[-0.36, 0.095, 0]}>
                <sphereGeometry args={[0.048, S(14), S(14)]} />
                <meshPhysicalMaterial color="#f4ecdc" clearcoat={1} roughness={0.12} />
              </mesh>
              <group position={[-0.18, 0.56, -0.05]} rotation={[0, 0, 0.42]}>
                <mesh castShadow>
                  <cylinderGeometry args={[0.018, 0.014, 0.44, S(14)]} />
                  <meshStandardMaterial color="#d4a243" metalness={0.86} roughness={0.18} />
                </mesh>
                <mesh position={[0, 0.23, 0]} scale={[1, 1.5, 0.38]}>
                  <sphereGeometry args={[0.062, S(18), S(14)]} />
                  <meshStandardMaterial color="#d4a243" metalness={0.86} roughness={0.18} />
                </mesh>
              </group>
              <CuteEyes y={0.23} z={0.345} spacing={0.11} eyeColor="#1e2444" segFn={S} />
              {[-0.17, 0.17].map((bx, bi) => (
                <mesh key={bi} position={[bx, 0.17, 0.315]} scale={[1.35, 0.7, 0.5]}>
                  <sphereGeometry args={[0.052, S(14), S(12)]} />
                  <meshStandardMaterial color="#f29b8e" roughness={0.55} />
                </mesh>
              ))}
              <mesh position={[0, 0.16, 0.355]} rotation={[0, 0, Math.PI]}>
                <torusGeometry args={[0.042, 0.01, S(10), S(20), Math.PI]} />
                <meshStandardMaterial color="#1e2444" />
              </mesh>
            </group>

            {(activeVariant === 'B' || isPanic) &&
              [0, 1, 2].map((i) => (
                <mesh
                  key={i}
                  ref={(el) => {
                    if (el) steamPuffsRef.current[i] = el;
                  }}
                  position={[-0.1, 1.22, 0]}
                >
                  <sphereGeometry args={[0.06, S(12), S(12)]} />
                  <meshStandardMaterial color="#ffffff" transparent opacity={0.35} roughness={1} />
                </mesh>
              ))}
          </group>
        )}

        {/* ================= 2. BRAM ================= */}
        {characterId === 'bram' && (
          <group>
            {[
              { ref: leftLegRef, x: -0.13 },
              { ref: rightLegRef, x: 0.13 },
            ].map((leg, li) => (
              <group key={li} ref={leg.ref} position={[leg.x, 0.28, 0]}>
                <mesh castShadow>
                  <sphereGeometry args={[0.058, S(16), S(14)]} />
                  <meshStandardMaterial color="#c89c4e" metalness={0.86} roughness={0.22} />
                </mesh>
                <mesh position={[0, -0.12, 0]} castShadow>
                  <cylinderGeometry args={[0.048, 0.042, 0.22, S(18)]} />
                  <meshStandardMaterial color="#c89c4e" bumpMap={tex.brassBump} bumpScale={0.008} metalness={0.86} roughness={0.22} />
                </mesh>
                <mesh position={[0, -0.24, 0.04]} scale={[1, 0.78, 1.25]} castShadow>
                  <sphereGeometry args={[0.086, S(18), S(14)]} />
                  <meshStandardMaterial color="#b3883c" metalness={0.84} roughness={0.24} />
                </mesh>
              </group>
            ))}

            {/* Maroon Vest Torso */}
            <group position={[0, 0.48, 0]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.215, 0.235, 0.42, S(36)]} />
                <meshStandardMaterial
                  map={tex.bramVest?.map}
                  bumpMap={tex.bramVest?.bumpMap}
                  bumpScale={0.018}
                  roughness={0.78}
                  emissive={hitEmissive}
                  emissiveIntensity={hitIntensity}
                />
              </mesh>
              {/* Crisp shirt V & folded white lapels + teal necktie */}
              <mesh position={[0, 0.155, 0.165]} rotation={[0.2, 0, 0]}>
                <coneGeometry args={[0.105, 0.14, 3]} />
                <meshStandardMaterial color="#f5f2eb" roughness={0.55} />
              </mesh>
              <mesh position={[-0.045, 0.15, 0.215]} rotation={[0, 0, 0.36]}>
                <boxGeometry args={[0.05, 0.14, 0.022]} />
                <meshStandardMaterial color="#601e29" roughness={0.78} />
              </mesh>
              <mesh position={[0.045, 0.15, 0.215]} rotation={[0, 0, -0.36]}>
                <boxGeometry args={[0.05, 0.14, 0.022]} />
                <meshStandardMaterial color="#601e29" roughness={0.78} />
              </mesh>
              <mesh position={[0, 0.14, 0.225]}>
                <boxGeometry args={[0.055, 0.05, 0.032]} />
                <meshStandardMaterial color="#4aa69b" roughness={0.45} />
              </mesh>
              <mesh position={[0, 0.06, 0.222]}>
                <coneGeometry args={[0.042, 0.14, 4]} />
                <meshStandardMaterial color="#4aa69b" roughness={0.45} />
              </mesh>
              <mesh position={[-0.1, 0.02, 0.218]}>
                <boxGeometry args={[0.08, 0.024, 0.016]} />
                <meshStandardMaterial color="#5c1e28" roughness={0.7} />
              </mesh>
              {[0.01, -0.09].map((by, bi) => (
                <mesh key={bi} position={[0.035, by, 0.228]}>
                  <sphereGeometry args={[0.024, S(14), S(12)]} />
                  <meshStandardMaterial color="#e0b55a" metalness={0.9} roughness={0.16} />
                </mesh>
              ))}
              {activeVariant === 'B' && (
                <mesh position={[0, -0.04, 0.22]} rotation={[0.45, 0, 0]}>
                  <torusGeometry args={[0.11, 0.012, S(8), S(20), Math.PI]} />
                  <meshStandardMaterial color="#e0b55a" metalness={0.9} roughness={0.18} />
                </mesh>
              )}
            </group>

            {[-1, 1].map((side) => (
              <group
                key={side}
                ref={side < 0 ? leftArmRef : rightArmRef}
                position={[side * 0.27, 0.63, 0]}
              >
                <mesh castShadow>
                  <sphereGeometry args={[0.068, S(16), S(14)]} />
                  <meshStandardMaterial color="#c89c4e" metalness={0.86} roughness={0.22} />
                </mesh>
                <mesh position={[side * 0.03, -0.15, 0]} rotation={[0, 0, -side * 0.15]} castShadow>
                  <cylinderGeometry args={[0.046, 0.042, 0.24, S(18)]} />
                  <meshStandardMaterial color="#c89c4e" bumpMap={tex.brassBump} bumpScale={0.008} metalness={0.86} roughness={0.22} />
                </mesh>
                <mesh position={[side * 0.05, -0.28, 0]}>
                  <sphereGeometry args={[0.058, S(16), S(14)]} />
                  <meshStandardMaterial color="#b3883c" metalness={0.86} roughness={0.22} />
                </mesh>
              </group>
            ))}

            {/* Pocket-Watch Head */}
            <group ref={headRef} position={[0, 1.03, 0]}>
              <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.375, 0.375, 0.22, S(48)]} />
                <meshStandardMaterial
                  color="#c89c4e"
                  bumpMap={tex.brassBump}
                  bumpScale={0.012}
                  metalness={0.86}
                  roughness={0.22}
                  emissive={hitEmissive}
                  emissiveIntensity={hitIntensity}
                />
              </mesh>
              <mesh position={[0, 0, 0.1]}>
                <torusGeometry args={[0.345, 0.038, S(18), S(48)]} />
                <meshStandardMaterial color="#d8ae5d" metalness={0.9} roughness={0.16} />
              </mesh>
              {activeVariant === 'B' && (
                <>
                  <mesh position={[0, 0, -0.1]}>
                    <torusGeometry args={[0.345, 0.036, S(16), S(40)]} />
                    <meshStandardMaterial color="#b3883c" metalness={0.88} roughness={0.22} />
                  </mesh>
                  <mesh ref={sideGearRef} position={[0.39, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
                    <cylinderGeometry args={[0.09, 0.09, 0.032, 10]} />
                    <meshStandardMaterial color="#e0b55a" metalness={0.88} roughness={0.2} />
                  </mesh>
                  {/* Brass Monocle */}
                  <mesh position={[0.098, 0.072, 0.138]}>
                    <torusGeometry args={[0.056, 0.008, S(10), S(24)]} />
                    <meshStandardMaterial color="#e0b55a" metalness={0.9} roughness={0.18} />
                  </mesh>
                </>
              )}
              <mesh position={[0, 0, 0.115]}>
                <circleGeometry args={[0.32, S(48)]} />
                <meshStandardMaterial map={tex.bramDial} roughness={0.36} />
              </mesh>
              <mesh position={[0, 0, 0.125]} scale={[1, 1, 0.14]}>
                <sphereGeometry args={[0.31, S(32), S(20), 0, Math.PI * 2, 0, Math.PI / 2]} />
                <meshPhysicalMaterial color="#ffffff" transparent opacity={0.16} roughness={0.05} clearcoat={1} />
              </mesh>
              {/* Sculpted knurled crown */}
              <mesh position={[0, 0.42, 0]} castShadow>
                <cylinderGeometry args={[0.078, 0.066, 0.12, S(24)]} />
                <meshStandardMaterial color="#c89c4e" metalness={0.86} roughness={0.22} />
              </mesh>
              <mesh position={[0, 0.54, 0]}>
                <torusGeometry args={[0.115, 0.028, S(16), S(32)]} />
                <meshStandardMaterial color="#d8ae5d" metalness={0.88} roughness={0.18} />
              </mesh>
              <CuteEyes y={0.072} z={0.128} spacing={0.098} eyeColor="#2d1f16" size={0.038} segFn={S} />
              <mesh position={[-0.098, 0.132, 0.129]} rotation={[0, 0, 0.16]}>
                <capsuleGeometry args={[0.011, 0.065, 6, 8]} />
                <meshStandardMaterial color="#2b231d" roughness={0.4} />
              </mesh>
              <mesh position={[0.098, 0.132, 0.129]} rotation={[0, 0, -0.16]}>
                <capsuleGeometry args={[0.011, 0.065, 6, 8]} />
                <meshStandardMaterial color="#2b231d" roughness={0.4} />
              </mesh>
              {geos.bramMustache && (
                <mesh geometry={geos.bramMustache} position={[0, -0.05, 0.132]}>
                  <meshStandardMaterial color="#2b231d" roughness={0.45} />
                </mesh>
              )}
              <mesh position={[0, 0, 0.145]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.024, 0.024, 0.024, S(16)]} />
                <meshStandardMaterial color="#c89c4e" metalness={0.88} roughness={0.18} />
              </mesh>
              {geos.bramHand && (
                <>
                  <group ref={clockHandHrRef} position={[0, 0, 0.132]} scale={[0.9, 0.66, 1]}>
                    <mesh geometry={geos.bramHand}>
                      <meshStandardMaterial color="#28313b" metalness={0.55} roughness={0.32} />
                    </mesh>
                  </group>
                  <group ref={clockHandMinRef} position={[0, 0, 0.138]} scale={[0.76, 0.86, 1]}>
                    <mesh geometry={geos.bramHand}>
                      <meshStandardMaterial color="#28313b" metalness={0.55} roughness={0.32} />
                    </mesh>
                  </group>
                </>
              )}
            </group>
          </group>
        )}

        {/* ================= 3. KIKI ================= */}
        {characterId === 'kiki' && (
          <group>
            {[
              { ref: leftLegRef, x: -0.15 },
              { ref: rightLegRef, x: 0.15 },
            ].map((leg, lIdx) => (
              <group key={lIdx} ref={leg.ref} position={[leg.x, 0.28, 0]}>
                <mesh position={[0, -0.08, 0]} castShadow>
                  <capsuleGeometry args={[0.082, 0.14, S(12), S(20)]} />
                  <meshStandardMaterial map={tex.kikiFur?.map} bumpMap={tex.kikiFur?.bumpMap} bumpScale={0.028} roughness={0.95} />
                </mesh>
                <group position={[0, -0.22, 0.03]}>
                  <RoundedBox args={[0.16, 0.125, 0.26]} radius={0.035} smoothness={3} castShadow>
                    <meshStandardMaterial color="#8d5fb3" roughness={0.4} />
                  </RoundedBox>
                  <mesh position={[0, -0.055, 0.135]}>
                    <cylinderGeometry args={[0.03, 0.036, 0.04, S(14)]} />
                    <meshStandardMaterial color="#6bffc8" emissive="#6bffc8" emissiveIntensity={0.65} />
                  </mesh>
                  {[
                    [-0.08, -0.055, 0.08, '#6bffc8', lIdx * 4 + 0],
                    [0.08, -0.055, 0.08, '#ff7ae0', lIdx * 4 + 1],
                    [-0.08, -0.055, -0.08, '#ff7ae0', lIdx * 4 + 2],
                    [0.08, -0.055, -0.08, '#6bffc8', lIdx * 4 + 3],
                  ].map(([wx, wy, wz, wColor, wIdx]) => (
                    <group
                      key={wIdx as number}
                      position={[wx as number, wy as number, wz as number]}
                    >
                      <mesh
                        ref={(el) => {
                          if (el) skateWheelsRef.current[wIdx as number] = el;
                        }}
                        rotation={[0, 0, Math.PI / 2]}
                      >
                        <cylinderGeometry args={[0.046, 0.046, 0.042, S(20)]} />
                        <meshStandardMaterial
                          color={wColor as string}
                          emissive={wColor as string}
                          emissiveIntensity={activeVariant === 'B' ? 1.45 : 1.0}
                          roughness={0.18}
                        />
                      </mesh>
                    </group>
                  ))}
                </group>
              </group>
            ))}

            {/* Track Jacket Torso + Ribbed Mint Collar & Chest */}
            <group position={[0, 0.54, 0]}>
              <mesh castShadow>
                <capsuleGeometry args={[0.245, 0.2, S(18), S(32)]} />
                <meshStandardMaterial color="#c96ec8" roughness={0.85} emissive={hitEmissive} emissiveIntensity={hitIntensity} />
              </mesh>
              <mesh position={[0, -0.01, 0.145]}>
                <boxGeometry args={[0.21, 0.34, 0.18]} />
                <meshStandardMaterial map={tex.kikiKnit?.map} bumpMap={tex.kikiKnit?.bumpMap} bumpScale={0.025} roughness={0.9} />
              </mesh>
              {/* Mint diagonal pocket trims */}
              {[-0.14, 0.14].map((px, pi) => (
                <mesh key={pi} position={[px, -0.06, 0.21]} rotation={[0, px * 2, pi === 0 ? -0.45 : 0.45]}>
                  <boxGeometry args={[0.075, 0.022, 0.016]} />
                  <meshStandardMaterial map={tex.kikiKnit?.map} roughness={0.9} />
                </mesh>
              ))}
              <mesh position={[0, 0.22, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <torusGeometry args={[0.205, 0.074, S(18), S(36)]} />
                <meshStandardMaterial map={tex.kikiKnit?.map} bumpMap={tex.kikiKnit?.bumpMap} bumpScale={0.028} roughness={0.9} />
              </mesh>
              {activeVariant === 'B' && (
                <mesh position={[0, 0.06, 0.24]}>
                  <octahedronGeometry args={[0.036, 0]} />
                  <meshStandardMaterial color="#ffd24c" metalness={0.88} roughness={0.2} />
                </mesh>
              )}
            </group>

            {[-1, 1].map((side) => (
              <group
                key={side}
                ref={side < 0 ? leftArmRef : rightArmRef}
                position={[side * 0.31, 0.65, 0]}
              >
                <mesh position={[side * 0.04, -0.11, 0]} rotation={[0, 0, -side * 0.34]} castShadow>
                  <capsuleGeometry args={[0.082, 0.16, S(12), S(20)]} />
                  <meshStandardMaterial color="#c96ec8" roughness={0.85} />
                </mesh>
                {/* Track sleeve mint stripe */}
                <mesh position={[side * 0.07, -0.1, 0.045]} rotation={[0, 0, -side * 0.34]}>
                  <boxGeometry args={[0.032, 0.2, 0.032]} />
                  <meshStandardMaterial map={tex.kikiKnit?.map} roughness={0.9} />
                </mesh>
                <mesh position={[side * 0.1, -0.23, 0]} castShadow>
                  <sphereGeometry args={[0.088, S(20), S(18)]} />
                  <meshStandardMaterial map={tex.kikiFur?.map} bumpMap={tex.kikiFur?.bumpMap} bumpScale={0.028} roughness={0.95} />
                </mesh>
              </group>
            ))}

            <group ref={tailRef} position={[0, 0.42, -0.24]}>
              <mesh rotation={[0.75, 0, 0]} position={[0, 0.12, -0.16]} castShadow>
                <capsuleGeometry args={[0.062, 0.28, S(12), S(18)]} />
                <meshStandardMaterial map={tex.kikiFur?.map} bumpMap={tex.kikiFur?.bumpMap} bumpScale={0.025} roughness={0.95} />
              </mesh>
            </group>

            <group ref={headRef} position={[0, 1.03, 0]}>
              <mesh scale={[1.09, 0.96, 1]} castShadow>
                <sphereGeometry args={[0.315, S(36), S(28)]} />
                <meshStandardMaterial map={tex.kikiFur?.map} bumpMap={tex.kikiFur?.bumpMap} bumpScale={0.034} roughness={0.95} emissive={hitEmissive} emissiveIntensity={hitIntensity} />
              </mesh>
              {/* Soft outer plush halo shell */}
              <mesh scale={[1.125, 0.995, 1.035]}>
                <sphereGeometry args={[0.315, S(24), S(18)]} />
                <meshStandardMaterial color="#e8a6e2" transparent opacity={0.18} roughness={1} depthWrite={false} />
              </mesh>
              {/* Mint forehead patch & muzzle */}
              <mesh position={[0.075, 0.19, 0.175]} scale={[0.9, 1.2, 0.6]}>
                <sphereGeometry args={[0.102, S(18), S(16)]} />
                <meshStandardMaterial map={tex.kikiMintFur?.map} bumpMap={tex.kikiMintFur?.bumpMap} bumpScale={0.025} roughness={0.95} />
              </mesh>
              <mesh position={[0, -0.05, 0.26]} scale={[1.15, 0.9, 0.7]}>
                <sphereGeometry args={[0.115, S(22), S(18)]} />
                <meshStandardMaterial map={tex.kikiMintFur?.map} bumpMap={tex.kikiMintFur?.bumpMap} bumpScale={0.025} roughness={0.95} />
              </mesh>
              <mesh position={[0, -0.01, 0.345]}>
                <sphereGeometry args={[0.03, S(14), S(14)]} />
                <meshStandardMaterial color="#4e3342" roughness={0.35} />
              </mesh>
              <mesh position={[-0.025, -0.055, 0.34]} rotation={[0, 0, Math.PI]}>
                <torusGeometry args={[0.024, 0.008, S(8), S(14), Math.PI]} />
                <meshStandardMaterial color="#4e3342" />
              </mesh>
              <mesh position={[0.025, -0.055, 0.34]} rotation={[0, 0, Math.PI]}>
                <torusGeometry args={[0.024, 0.008, S(8), S(14), Math.PI]} />
                <meshStandardMaterial color="#4e3342" />
              </mesh>
              {[-1, 1].map((side) => (
                <group key={side}>
                  <mesh position={[side * 0.2, 0.25, 0]} rotation={[0, 0, -side * 0.28]} castShadow>
                    <coneGeometry args={[0.125, 0.25, S(20)]} />
                    <meshStandardMaterial map={tex.kikiFur?.map} bumpMap={tex.kikiFur?.bumpMap} bumpScale={0.025} roughness={0.95} />
                  </mesh>
                  <mesh position={[side * 0.19, 0.23, 0.04]} rotation={[0, 0, -side * 0.28]}>
                    <coneGeometry args={[0.072, 0.16, S(18)]} />
                    <meshStandardMaterial map={tex.kikiMintFur?.map} roughness={0.95} />
                  </mesh>
                  {activeVariant === 'B' && (
                    <mesh position={[side * 0.31, -0.05, 0.06]} rotation={[0, 0, -side * 0.9]}>
                      <coneGeometry args={[0.05, 0.12, S(12)]} />
                      <meshStandardMaterial map={tex.kikiFur?.map} roughness={0.95} />
                    </mesh>
                  )}
                </group>
              ))}
              <CuteEyes y={0.03} z={0.285} spacing={0.12} eyeColor="#231426" segFn={S} />
              {[-1, 1].map((side) =>
                [-0.015, -0.048, -0.082].map((wy, wi) => (
                  <mesh
                    key={`${side}-${wi}`}
                    position={[side * 0.285, wy, 0.22]}
                    rotation={[0, side * -0.18, Math.PI / 2 + side * (0.14 - wi * 0.14)]}
                  >
                    <cylinderGeometry args={[0.0055, 0.0055, 0.145, S(8)]} />
                    <meshStandardMaterial color="#e8d6d0" roughness={0.6} />
                  </mesh>
                ))
              )}
            </group>
          </group>
        )}

        {/* ================= 4. LUMA ================= */}
        {characterId === 'luma' && (
          <group position={[0, 0.2, 0]}>
            {geos.lumaPear && (
              <mesh geometry={geos.lumaPear} castShadow>
                <meshStandardMaterial
                  color="#fff3d1"
                  transparent
                  opacity={0.78}
                  roughness={0.22}
                  emissive="#ffbe4f"
                  emissiveIntensity={lumaGlow ? 1.55 : 0.45}
                />
              </mesh>
            )}
            <mesh ref={fireflyCoreRef} position={[0, 0.34, 0]}>
              <sphereGeometry args={[0.165, S(22), S(22)]} />
              <meshStandardMaterial
                color="#ffea99"
                emissive="#ffbb38"
                emissiveIntensity={lumaGlow ? 2.4 : 0.7}
              />
            </mesh>
            {/* Sage-Green Open-Front Hooded Capelet */}
            <mesh position={[0, 0.45, -0.02]} rotation={[0.08, 0, 0]} castShadow>
              <coneGeometry args={[0.33, 0.36, S(36), 1, true, Math.PI * 0.22, Math.PI * 1.56]} />
              <meshStandardMaterial map={tex.lumaLinen?.map} bumpMap={tex.lumaLinen?.bumpMap} bumpScale={0.024} roughness={0.86} side={THREE.DoubleSide} emissive={hitEmissive} emissiveIntensity={hitIntensity} />
            </mesh>
            {activeVariant === 'B' && (
              <>
                {[0, 1, 2, 3].map((fi) => (
                  <mesh key={fi} position={[0, 0.14 + fi * 0.06, 0]} rotation={[Math.PI / 2, 0, 0]}>
                    <torusGeometry args={[0.23 - fi * 0.025, 0.009, S(8), S(28)]} />
                    <meshStandardMaterial color="#c89c4e" metalness={0.86} roughness={0.22} />
                  </mesh>
                ))}
              </>
            )}
            {/* Tied front ribbon bow */}
            <mesh position={[0, 0.56, 0.22]}>
              <sphereGeometry args={[0.036, S(14), S(14)]} />
              <meshStandardMaterial color="#677a61" roughness={0.85} />
            </mesh>
            <mesh position={[-0.048, 0.56, 0.22]} rotation={[0, 0, 0.35]}>
              <torusGeometry args={[0.03, 0.011, S(8), S(16)]} />
              <meshStandardMaterial color="#677a61" roughness={0.85} />
            </mesh>
            <mesh position={[0.048, 0.56, 0.22]} rotation={[0, 0, -0.35]}>
              <torusGeometry args={[0.03, 0.011, S(8), S(16)]} />
              <meshStandardMaterial color="#677a61" roughness={0.85} />
            </mesh>

            {[-1, 1].map((side) => (
              <group
                key={side}
                ref={side < 0 ? leftArmRef : rightArmRef}
                position={[side * 0.24, 0.48, 0.05]}
              >
                <mesh position={[side * 0.04, -0.08, 0]} rotation={[0, 0, -side * 0.35]}>
                  <capsuleGeometry args={[0.056, 0.1, S(10), S(14)]} />
                  <meshStandardMaterial color="#f5e6cf" emissive="#ffd175" emissiveIntensity={0.45} roughness={0.3} />
                </mesh>
              </group>
            ))}

            {/* Glowing Frosted Face Peeking Out of Open Sage Hood Arch */}
            <group ref={headRef} position={[0, 0.82, 0]}>
              <mesh castShadow>
                <sphereGeometry args={[0.255, S(34), S(28)]} />
                <meshStandardMaterial color="#f7ebd8" emissive="#ffbd4a" emissiveIntensity={lumaGlow ? 1.15 : 0.4} roughness={0.26} />
              </mesh>
              {/* Open-Front Arched Sage Hood Dome (covers top, sides & back while leaving front face open) */}
              <mesh position={[0, 0.01, -0.035]} castShadow>
                <sphereGeometry args={[0.315, S(36), S(28), Math.PI * 0.72, Math.PI * 1.56, 0, Math.PI * 0.84]} />
                <meshStandardMaterial map={tex.lumaLinen?.map} bumpMap={tex.lumaLinen?.bumpMap} bumpScale={0.022} roughness={0.86} side={THREE.DoubleSide} />
              </mesh>
              {/* Thick rolled sage hood trim arch framing the face */}
              <mesh position={[0, 0.01, 0.17]} rotation={[-0.14, 0, 0]} castShadow>
                <torusGeometry args={[0.255, 0.042, S(16), S(36)]} />
                <meshStandardMaterial map={tex.lumaLinen?.map} bumpMap={tex.lumaLinen?.bumpMap} bumpScale={0.02} roughness={0.86} />
              </mesh>
              <mesh position={[0, 0.33, -0.03]}>
                <boxGeometry args={[0.064, 0.072, 0.052]} />
                <meshStandardMaterial map={tex.lumaLinen?.map} roughness={0.86} />
              </mesh>
              <mesh position={[0, 0.42, -0.03]}>
                <torusGeometry args={[0.098, 0.023, S(16), S(32)]} />
                <meshStandardMaterial color="#a69b8d" metalness={0.78} roughness={0.26} />
              </mesh>
              <CuteEyes y={0.02} z={0.238} spacing={0.092} eyeColor="#381912" segFn={S} />
              <mesh position={[0, -0.05, 0.248]} rotation={[0, 0, Math.PI]}>
                <torusGeometry args={[0.036, 0.009, S(8), S(16), Math.PI]} />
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
                  <meshStandardMaterial map={tex.lumaWing} transparent opacity={0.9} side={THREE.DoubleSide} depthWrite={false} emissive="#ffe29a" emissiveIntensity={lumaGlow ? 0.35 : 0.1} />
                </mesh>
              </group>
            ))}
          </group>
        )}

        {/* ================= 5. MOCHI ================= */}
        {characterId === 'mochi' && (
          <group>
            {[
              { ref: leftLegRef, x: -0.12 },
              { ref: rightLegRef, x: 0.12 },
            ].map((leg, li) => (
              <group key={li} ref={leg.ref} position={[leg.x, 0.25, 0]}>
                <mesh position={[0, -0.11, 0]} rotation={[Math.PI, 0, 0]} castShadow>
                  <coneGeometry args={[0.088, 0.26, 4]} />
                  <meshStandardMaterial map={tex.mochiOrange?.map} bumpMap={tex.mochiOrange?.bumpMap} bumpScale={0.015} flatShading roughness={0.7} />
                </mesh>
              </group>
            ))}

            <group position={[0, 0.52, 0]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.19, 0.28, 0.48, 5]} />
                <meshStandardMaterial map={tex.mochiOrange?.map} bumpMap={tex.mochiOrange?.bumpMap} bumpScale={0.015} flatShading roughness={0.7} emissive={hitEmissive} emissiveIntensity={hitIntensity} />
              </mesh>
              <mesh position={[0, -0.02, 0.16]} rotation={[0.12, 0, 0]}>
                <boxGeometry args={[0.18, 0.38, 0.1]} />
                <meshStandardMaterial map={tex.mochiCream?.map} bumpMap={tex.mochiCream?.bumpMap} bumpScale={0.015} flatShading roughness={0.7} />
              </mesh>
              {/* Leather Crossbody Strap + Stitched Hip Satchel */}
              <mesh position={[0.01, 0.02, 0.03]} rotation={[0.1, 0.15, 0.72]} scale={[1.05, 1.12, 0.92]}>
                <torusGeometry args={[0.262, 0.03, S(12), S(28)]} />
                <meshStandardMaterial map={tex.mochiLeather?.map} bumpMap={tex.mochiLeather?.bumpMap} bumpScale={0.02} roughness={0.5} />
              </mesh>
              <mesh position={[-0.22, -0.16, 0.12]} rotation={[0, 0.4, 0]} castShadow>
                <boxGeometry args={[0.15, 0.16, 0.095]} />
                <meshStandardMaterial map={tex.mochiLeather?.map} bumpMap={tex.mochiLeather?.bumpMap} bumpScale={0.018} roughness={0.52} />
              </mesh>
              {activeVariant === 'B' && (
                <>
                  <mesh position={[-0.22, -0.15, 0.17]} rotation={[0, 0.4, 0]}>
                    <boxGeometry args={[0.045, 0.045, 0.02]} />
                    <meshStandardMaterial color="#d4a243" metalness={0.85} roughness={0.2} />
                  </mesh>
                  <mesh position={[0, 0.22, 0]} rotation={[0.2, 0, 0]}>
                    <coneGeometry args={[0.24, 0.12, 6]} />
                    <meshStandardMaterial map={tex.mochiCream?.map} flatShading roughness={0.72} />
                  </mesh>
                </>
              )}
            </group>

            {[-1, 1].map((side) => (
              <group
                key={side}
                ref={side < 0 ? leftArmRef : rightArmRef}
                position={[side * 0.26, 0.65, 0]}
              >
                <mesh position={[side * 0.04, -0.12, 0]} rotation={[0, 0, -side * 0.28]} castShadow>
                  <cylinderGeometry args={[0.062, 0.04, 0.24, 4]} />
                  <meshStandardMaterial map={tex.mochiOrange?.map} flatShading roughness={0.7} />
                </mesh>
                <mesh position={[side * 0.08, -0.25, 0]} rotation={[Math.PI, 0, -side * 0.28]}>
                  <coneGeometry args={[0.046, 0.1, 4]} />
                  <meshStandardMaterial color="#4a3128" flatShading roughness={0.75} />
                </mesh>
              </group>
            ))}

            <group ref={tailRef} position={[0, 0.35, -0.22]}>
              <mesh rotation={[-0.65, 0, 0]} position={[0, 0.15, -0.16]} castShadow>
                <coneGeometry args={[0.145, 0.44, 4]} />
                <meshStandardMaterial map={tex.mochiCream?.map} flatShading roughness={0.7} />
              </mesh>
            </group>

            {/* Vertex-Exact Origami Fox Head */}
            <group ref={headRef} position={[0, 0.96, 0.02]}>
              {geos.mochiHead && (
                <mesh geometry={geos.mochiHead} castShadow>
                  <meshStandardMaterial map={tex.mochiOrange?.map} bumpMap={tex.mochiOrange?.bumpMap} bumpScale={0.016} flatShading roughness={0.7} emissive={hitEmissive} emissiveIntensity={hitIntensity} />
                </mesh>
              )}
              {geos.mochiJaw && (
                <mesh geometry={geos.mochiJaw}>
                  <meshStandardMaterial map={tex.mochiCream?.map} bumpMap={tex.mochiCream?.bumpMap} bumpScale={0.014} flatShading roughness={0.72} />
                </mesh>
              )}
              {/* Dark Folded Triangular Origami Nose */}
              <mesh position={[0, 0.015, 0.335]} rotation={[Math.PI / 2, 0, Math.PI]}>
                <coneGeometry args={[0.044, 0.055, 3]} />
                <meshStandardMaterial color="#3c2822" flatShading roughness={0.55} />
              </mesh>
              {[-1, 1].map((side) => (
                <group key={side}>
                  <mesh position={[side * 0.19, 0.28, -0.02]} rotation={[0, 0, -side * 0.12]} castShadow>
                    <coneGeometry args={[0.115, 0.32, 4]} />
                    <meshStandardMaterial map={tex.mochiOrange?.map} flatShading roughness={0.7} />
                  </mesh>
                  <mesh position={[side * 0.19, 0.26, 0.025]} rotation={[0, 0, -side * 0.12]}>
                    <coneGeometry args={[0.068, 0.23, 4]} />
                    <meshStandardMaterial map={tex.mochiCream?.map} flatShading roughness={0.7} />
                  </mesh>
                </group>
              ))}
              <CuteEyes y={0.065} z={0.215} spacing={0.11} eyeColor="#2c1d18" segFn={S} />
            </group>
          </group>
        )}

        {/* ================= 6. GORDO ================= */}
        {characterId === 'gordo' && (
          <group>
            {[
              { ref: leftLegRef, x: -0.15 },
              { ref: rightLegRef, x: 0.15 },
            ].map((leg, li) => (
              <group key={li} ref={leg.ref} position={[leg.x, 0.28, 0]}>
                <mesh position={[0, -0.1, 0]} castShadow>
                  <capsuleGeometry args={[0.102, 0.14, S(12), S(20)]} />
                  <meshStandardMaterial map={tex.gordoDenim?.map} bumpMap={tex.gordoDenim?.bumpMap} bumpScale={0.024} roughness={0.88} />
                </mesh>
                <mesh position={[0, -0.22, 0.03]} castShadow>
                  <sphereGeometry args={[0.098, S(18), S(16)]} />
                  <meshStandardMaterial color="#4c5766" bumpMap={tex.gordoIronBump} bumpScale={0.018} metalness={0.35} roughness={0.62} />
                </mesh>
              </group>
            ))}

            <group position={[0, 0.5, 0]}>
              <mesh castShadow>
                <sphereGeometry args={[0.315, S(32), S(24)]} />
                <meshStandardMaterial color="#4c5766" bumpMap={tex.gordoIronBump} bumpScale={0.018} metalness={0.35} roughness={0.62} emissive={hitEmissive} emissiveIntensity={hitIntensity} />
              </mesh>
              <mesh position={[0, -0.05, 0]} castShadow>
                <cylinderGeometry args={[0.295, 0.315, 0.35, S(32)]} />
                <meshStandardMaterial map={tex.gordoDenim?.map} bumpMap={tex.gordoDenim?.bumpMap} bumpScale={0.024} roughness={0.88} />
              </mesh>
              <mesh position={[0, 0.11, 0.21]}>
                <boxGeometry args={[0.265, 0.21, 0.12]} />
                <meshStandardMaterial map={tex.gordoDenim?.map} bumpMap={tex.gordoDenim?.bumpMap} bumpScale={0.024} roughness={0.88} />
              </mesh>
              {[-0.1, 0.1].map((sx, si) => (
                <group key={si}>
                  <mesh position={[sx, 0.21, 0.14]} rotation={[0.3, 0, 0]}>
                    <boxGeometry args={[0.058, 0.19, 0.19]} />
                    <meshStandardMaterial map={tex.gordoDenim?.map} roughness={0.88} />
                  </mesh>
                  <mesh position={[sx, 0.16, 0.278]}>
                    <sphereGeometry args={[0.026, S(14), S(12)]} />
                    <meshStandardMaterial color="#d4a243" metalness={0.88} roughness={0.2} />
                  </mesh>
                </group>
              ))}
              <mesh position={[0, 0.08, 0.275]}>
                <boxGeometry args={[0.145, 0.115, 0.022]} />
                <meshStandardMaterial map={tex.gordoDenim?.map} roughness={0.88} />
              </mesh>
              {activeVariant === 'B' && (
                <mesh position={[0.08, 0.02, 0.285]} rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.045, 0.045, 0.025, S(18)]} />
                  <meshStandardMaterial color="#e0b55a" metalness={0.86} roughness={0.2} />
                </mesh>
              )}
            </group>

            {[-1, 1].map((side) => (
              <group
                key={side}
                ref={side < 0 ? leftArmRef : rightArmRef}
                position={[side * 0.33, 0.62, 0]}
              >
                <mesh position={[side * 0.04, -0.14, 0]} rotation={[0, 0, -side * 0.25]} castShadow>
                  <capsuleGeometry args={[0.088, 0.2, S(12), S(20)]} />
                  <meshStandardMaterial color="#4c5766" bumpMap={tex.gordoIronBump} bumpScale={0.018} metalness={0.35} roughness={0.62} />
                </mesh>
              </group>
            ))}

            <group ref={headRef} position={[0, 0.99, 0]}>
              <mesh scale={[1.08, 0.96, 1]} castShadow>
                <sphereGeometry args={[0.325, S(36), S(28)]} />
                <meshStandardMaterial color="#4c5766" bumpMap={tex.gordoIronBump} bumpScale={0.02} metalness={0.35} roughness={0.58} emissive={hitEmissive} emissiveIntensity={hitIntensity} />
              </mesh>
              <mesh position={[0, -0.05, 0.27]} scale={[1.12, 0.86, 0.76]}>
                <sphereGeometry args={[0.125, S(24), S(18)]} />
                <meshStandardMaterial color="#586475" bumpMap={tex.gordoIronBump} bumpScale={0.014} metalness={0.3} roughness={0.55} />
              </mesh>
              <mesh position={[0, -0.01, 0.355]}>
                <sphereGeometry args={[0.038, S(14), S(14)]} />
                <meshStandardMaterial color="#2c323b" roughness={0.4} />
              </mesh>
              {[-0.25, 0.22].map((ex, ei) => (
                <group key={ei} position={[ex < 0 ? -0.25 : 0.25, 0.22, 0]}>
                  <mesh castShadow>
                    <sphereGeometry args={[0.092, S(20), S(16)]} />
                    <meshStandardMaterial color="#4c5766" bumpMap={tex.gordoIronBump} bumpScale={0.016} metalness={0.35} roughness={0.58} />
                  </mesh>
                  <mesh position={[0, 0, 0.045]} scale={[0.68, 0.68, 0.45]}>
                    <sphereGeometry args={[0.08, S(14), S(12)]} />
                    <meshStandardMaterial color="#363e4a" roughness={0.7} />
                  </mesh>
                </group>
              ))}
              {geos.gordoLid && (
                <mesh
                  geometry={geos.gordoLid}
                  position={[0, 0.265, 0.01]}
                  rotation={[0.05, 0, -0.05]}
                  scale={[1.18, 1.35, 1.18]}
                  castShadow
                >
                  <meshStandardMaterial color="#df834c" metalness={0.68} roughness={0.28} />
                </mesh>
              )}
              <CuteEyes y={0.04} z={0.305} spacing={0.12} eyeColor="#1a1d22" segFn={S} />
            </group>

            {[0, 1, 2].map((i) => (
              <mesh
                key={i}
                ref={(el) => {
                  if (el) steamPuffsRef.current[i] = el;
                }}
                position={[0.14, 1.28, 0]}
              >
                <sphereGeometry args={[0.075, S(12), S(12)]} />
                <meshStandardMaterial color="#e0f2fe" transparent opacity={0.4} roughness={1} />
              </mesh>
            ))}
          </group>
        )}

        {/* ================= 7. SORA ================= */}
        {characterId === 'sora' && (
          <group>
            {/* 4-Wheel Pull-Toy Base */}
            <group position={[0, 0.085, 0]}>
              <RoundedBox args={[0.4, 0.068, 0.46]} radius={0.015} smoothness={3} castShadow receiveShadow>
                <meshStandardMaterial map={tex.soraBellyWood?.map} bumpMap={tex.soraBellyWood?.bumpMap} bumpScale={0.016} roughness={0.65} />
              </RoundedBox>
              {activeVariant === 'B' && (
                <mesh position={[0, -0.02, 0]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.06, 0.06, 0.28, S(18)]} />
                  <meshStandardMaterial color="#d4a243" metalness={0.86} roughness={0.22} />
                </mesh>
              )}
              {[
                [-0.22, -0.01, 0.15, 0],
                [0.22, -0.01, 0.15, 1],
                [-0.22, -0.01, -0.15, 2],
                [0.22, -0.01, -0.15, 3],
              ].map(([wx, wy, wz, wIdx]) => (
                <group key={wIdx as number} position={[wx as number, wy as number, wz as number]}>
                  <mesh
                    ref={(el) => {
                      if (el) skateWheelsRef.current[wIdx as number] = el;
                    }}
                    rotation={[0, 0, Math.PI / 2]}
                    castShadow
                  >
                    <cylinderGeometry args={[0.085, 0.085, 0.058, S(24)]} />
                    <meshStandardMaterial color="#6e503b" roughness={0.64} />
                  </mesh>
                  {activeVariant === 'B' && (
                    <mesh rotation={[0, 0, Math.PI / 2]}>
                      <cylinderGeometry args={[0.035, 0.035, 0.066, S(14)]} />
                      <meshStandardMaterial color="#d4a243" metalness={0.86} roughness={0.2} />
                    </mesh>
                  )}
                </group>
              ))}
              {[-0.09, 0.09].map((px, pi) => (
                <mesh key={pi} position={[px, 0.145, 0]} castShadow>
                  <cylinderGeometry args={[0.032, 0.032, 0.24, S(14)]} />
                  <meshStandardMaterial map={tex.soraBellyWood?.map} roughness={0.65} />
                </mesh>
              ))}
            </group>

            {/* Seamless Lathe Painted Wood Songbird Silhouette */}
            <group position={[0, 0.56, 0]}>
              {geos.soraBody && (
                <mesh geometry={geos.soraBody} position={[0, -0.02, 0]} castShadow>
                  <meshStandardMaterial map={tex.soraBlueWood?.map} bumpMap={tex.soraBlueWood?.bumpMap} bumpScale={0.016} roughness={0.5} emissive={hitEmissive} emissiveIntensity={hitIntensity} />
                </mesh>
              )}
              {/* Pale natural wood lower belly */}
              <mesh position={[0, -0.09, 0.08]} scale={[0.88, 0.78, 0.96]}>
                <sphereGeometry args={[0.3, S(30), S(24)]} />
                <meshStandardMaterial map={tex.soraBellyWood?.map} bumpMap={tex.soraBellyWood?.bumpMap} bumpScale={0.016} roughness={0.58} />
              </mesh>
              {/* Sculpted Scalloped Feather Neck Bib Ring */}
              {[-0.45, -0.22, 0, 0.22, 0.45].map((ang, bi) => (
                <mesh
                  key={bi}
                  position={[Math.sin(ang) * 0.24, 0.18, Math.cos(ang) * 0.24]}
                  rotation={[0.35, ang, 0]}
                  scale={[1, 1.35, 0.5]}
                >
                  <sphereGeometry args={[0.075, S(14), S(12)]} />
                  <meshStandardMaterial map={tex.soraBlueWood?.map} roughness={0.5} />
                </mesh>
              ))}
              {/* Sculpted Songbird Tail Fan */}
              <mesh position={[0, 0.02, -0.4]} rotation={[0.45, 0, 0]} scale={[1.22, 0.32, 1.5]} castShadow>
                <sphereGeometry args={[0.14, S(18), S(14)]} />
                <meshStandardMaterial map={tex.soraBlueWood?.map} roughness={0.5} />
              </mesh>

              {/* Carved Tiered Wings */}
              {[-1, 1].map((side) => (
                <group
                  key={side}
                  ref={side < 0 ? leftArmRef : rightArmRef}
                  position={[side * 0.29, 0.04, -0.02]}
                >
                  <mesh rotation={[0.18, 0, -side * 0.22]} scale={[0.34, 0.76, 1.12]} castShadow>
                    <sphereGeometry args={[0.2, S(22), S(18)]} />
                    <meshStandardMaterial map={tex.soraBlueWood?.map} bumpMap={tex.soraBlueWood?.bumpMap} bumpScale={0.016} roughness={0.5} />
                  </mesh>
                  {[0, 1, 2].map((fi) => (
                    <mesh
                      key={fi}
                      position={[side * 0.02, -0.08 + fi * 0.055, -0.15]}
                      rotation={[0.3, -side * 0.15, -side * 0.2]}
                      scale={[0.3, 0.38, 1.1]}
                    >
                      <sphereGeometry args={[0.072, S(12), S(10)]} />
                      <meshStandardMaterial map={tex.soraBellyWood?.map} roughness={0.58} />
                    </mesh>
                  ))}
                </group>
              ))}

              {/* Ornate Extruded Antique Brass Wind-Up Key */}
              <group ref={windKeyRef} position={[0, 0.24, -0.29]} rotation={[-0.65, 0, 0]}>
                <mesh rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.042, 0.042, 0.2, S(18)]} />
                  <meshStandardMaterial color="#c89c4e" bumpMap={tex.brassBump} bumpScale={0.01} metalness={0.86} roughness={0.2} />
                </mesh>
                {geos.soraKeyBow && (
                  <mesh geometry={geos.soraKeyBow} position={[0, 0, -0.11]}>
                    <meshStandardMaterial color="#c89c4e" bumpMap={tex.brassBump} bumpScale={0.01} metalness={0.86} roughness={0.2} />
                  </mesh>
                )}
              </group>

              <group ref={headRef} position={[0, 0.42, 0.04]}>
                {/* Hinged Two-Part Golden Beak */}
                <mesh position={[0, 0.012, 0.24]} rotation={[Math.PI / 2 - 0.14, 0, 0]} castShadow>
                  <coneGeometry args={[0.065, 0.13, S(18)]} />
                  <meshStandardMaterial color="#e6a832" roughness={0.32} />
                </mesh>
                <mesh position={[0, -0.024, 0.23]} rotation={[Math.PI / 2 + 0.18, 0, 0]} castShadow>
                  <coneGeometry args={[0.052, 0.1, S(16)]} />
                  <meshStandardMaterial color="#d89624" roughness={0.35} />
                </mesh>
                <CuteEyes y={0.045} z={0.215} spacing={0.11} eyeColor="#1e1c1a" segFn={S} />
              </group>
            </group>
          </group>
        )}

        {/* ================= 8. VEX ================= */}
        {characterId === 'vex' && (
          <group>
            {[
              { ref: leftLegRef, x: -0.12 },
              { ref: rightLegRef, x: 0.12 },
            ].map((leg, li) => (
              <group key={li} ref={leg.ref} position={[leg.x, 0.25, 0]}>
                <mesh position={[0, -0.1, 0]} castShadow>
                  <capsuleGeometry args={[0.072, 0.14, S(12), S(20)]} />
                  <meshStandardMaterial color="#8ccab0" roughness={0.36} />
                </mesh>
              </group>
            ))}

            <mesh position={[0, 0.44, 0]} castShadow>
              <capsuleGeometry args={[0.205, 0.18, S(14), S(24)]} />
              <meshStandardMaterial color="#8ccab0" roughness={0.34} emissive={hitEmissive} emissiveIntensity={hitIntensity} />
            </mesh>

            {[-1, 1].map((side) => (
              <group
                key={side}
                ref={side < 0 ? leftArmRef : rightArmRef}
                position={[side * 0.22, 0.52, 0]}
              >
                <mesh position={[side * 0.03, -0.1, 0]} rotation={[0, 0, -side * 0.28]} castShadow>
                  <capsuleGeometry args={[0.062, 0.14, S(12), S(18)]} />
                  <meshStandardMaterial color="#8ccab0" roughness={0.36} />
                </mesh>
              </group>
            ))}

            <group ref={tailRef}>
              {geos.vexCord && (
                <mesh geometry={geos.vexCord} castShadow>
                  <meshStandardMaterial color="#42494d" roughness={0.5} />
                </mesh>
              )}
              <mesh position={[0.45, 0.57, -0.44]} castShadow>
                <cylinderGeometry args={[0.048, 0.042, 0.09, S(16)]} />
                <meshStandardMaterial color="#8ccab0" roughness={0.34} />
              </mesh>
              {[-0.015, 0.015].map((px, pi) => (
                <mesh key={pi} position={[0.45 + px, 0.65, -0.44]}>
                  <boxGeometry args={[0.012, 0.06, 0.022]} />
                  <meshStandardMaterial
                    color={activeVariant === 'B' ? '#e5b84b' : '#d4d4d8'}
                    metalness={0.88}
                    roughness={0.18}
                  />
                </mesh>
              ))}
            </group>

            {/* True Recessed Extruded CRT Bezel & Gloss Screen */}
            <group ref={headRef} position={[0, 0.94, 0]}>
              <RoundedBox args={[0.7, 0.56, 0.4]} radius={0.08} smoothness={4} position={[0, 0, -0.04]} castShadow>
                <meshStandardMaterial color="#8ccab0" roughness={0.32} emissive={hitEmissive} emissiveIntensity={hitIntensity} />
              </RoundedBox>
              {geos.vexBezel && (
                <mesh geometry={geos.vexBezel} position={[0, 0, 0.14]} castShadow>
                  <meshStandardMaterial color="#96d4ba" roughness={0.28} emissive={hitEmissive} emissiveIntensity={hitIntensity} />
                </mesh>
              )}
              {vexScreen && (
                <mesh position={[0, 0, 0.172]} scale={[1, 1, 0.25]}>
                  <sphereGeometry args={[0.255, S(24), S(18), 0, Math.PI * 2, 0, Math.PI * 0.45]} />
                  <meshStandardMaterial map={vexScreen.tex} emissiveMap={vexScreen.tex} emissive="#ffffff" emissiveIntensity={1.05} roughness={0.1} />
                </mesh>
              )}
              {vexScreen && (
                <mesh position={[0, 0, 0.168]}>
                  <planeGeometry args={[0.5, 0.38]} />
                  <meshStandardMaterial map={vexScreen.tex} emissiveMap={vexScreen.tex} emissive="#ffffff" emissiveIntensity={1.0} roughness={0.12} />
                </mesh>
              )}

              {activeVariant === 'B' && (
                <>
                  {/* Rotary TV Channel Dials on right bezel side */}
                  {[0.08, -0.06].map((dy, di) => (
                    <mesh key={di} position={[0.37, dy, 0.04]} rotation={[0, 0, Math.PI / 2]}>
                      <cylinderGeometry args={[0.045, 0.045, 0.035, S(16)]} />
                      <meshStandardMaterial color="#4a5256" roughness={0.4} />
                    </mesh>
                  ))}
                  {/* Front emerald status LED */}
                  <mesh position={[0.26, -0.23, 0.24]}>
                    <sphereGeometry args={[0.015, 10, 10]} />
                    <meshStandardMaterial color="#4ade80" emissive="#4ade80" emissiveIntensity={2} />
                  </mesh>
                </>
              )}

              <group position={[0, 0.285, 0]}>
                <mesh>
                  <sphereGeometry args={[0.095, S(18), S(14), 0, Math.PI * 2, 0, Math.PI / 2]} />
                  <meshStandardMaterial color="#4a5256" roughness={0.45} />
                </mesh>
                {geos.vexLeftAnt && (
                  <mesh geometry={geos.vexLeftAnt}>
                    <meshStandardMaterial color="#4a5256" metalness={0.55} roughness={0.32} />
                  </mesh>
                )}
                {geos.vexRightAnt && (
                  <mesh geometry={geos.vexRightAnt}>
                    <meshStandardMaterial color="#4a5256" metalness={0.55} roughness={0.32} />
                  </mesh>
                )}
                <mesh position={[-0.24, 0.28, 0]}>
                  <sphereGeometry args={[0.046, S(16), S(14)]} />
                  <meshStandardMaterial color="#8ccab0" roughness={0.3} />
                </mesh>
                <mesh position={[0.24, 0.28, 0]}>
                  <sphereGeometry args={[0.046, S(16), S(14)]} />
                  <meshStandardMaterial color="#8ccab0" roughness={0.3} />
                </mesh>
              </group>
            </group>
          </group>
        )}
      </group>

      {/* Hide overhead name tag over your OWN local character so it never blocks Skill Checks */}
      {showLabel && name && !isLocal && (
        <Html position={[0, 1.68, 0]} center distanceFactor={14} zIndexRange={[10, 0]}>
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
  segFn?: (n: number) => number;
}> = ({ y, z, spacing, eyeColor, size = 0.044, segFn = (n) => n }) => (
  <group position={[0, y, z]}>
    <mesh position={[-spacing, 0, 0]} scale={[0.9, 1.15, 0.75]}>
      <sphereGeometry args={[size, segFn(18), segFn(14)]} />
      <meshStandardMaterial color={eyeColor} roughness={0.14} />
    </mesh>
    <mesh position={[spacing, 0, 0]} scale={[0.9, 1.15, 0.75]}>
      <sphereGeometry args={[size, segFn(18), segFn(14)]} />
      <meshStandardMaterial color={eyeColor} roughness={0.14} />
    </mesh>
    <mesh position={[-spacing + size * 0.25, size * 0.35, size * 0.65]}>
      <sphereGeometry args={[size * 0.3, 10, 10]} />
      <meshBasicMaterial color="#ffffff" />
    </mesh>
    <mesh position={[spacing + size * 0.25, size * 0.35, size * 0.65]}>
      <sphereGeometry args={[size * 0.3, 10, 10]} />
      <meshBasicMaterial color="#ffffff" />
    </mesh>
  </group>
);
