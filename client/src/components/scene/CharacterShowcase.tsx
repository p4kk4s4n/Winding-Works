import React, { useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { ArrowLeft, Check, RotateCw } from 'lucide-react';
import { CHARACTERS, ENEMY_ARCHETYPES } from '../../../../shared/gameData';
import type { CharacterId, EnemyType, ModelVariant } from '../../../../shared/types';
import { useGameStore } from '../../store/useGameStore';
import { CharacterMesh } from './CharacterMesh';
import { EnemyMesh } from './EnemyMesh';

export type ShowcaseSubject = CharacterId | EnemyType;

const SUBJECT_LIST: { id: ShowcaseSubject; label: string; kind: 'hero' | 'enemy'; styleALabel: string; styleBLabel: string }[] = [
  { id: 'pip', label: 'Pip', kind: 'hero', styleALabel: 'Faithful Glazed Teacup', styleBLabel: 'Fluted Saucer-Collar' },
  { id: 'bram', label: 'Bram', kind: 'hero', styleALabel: 'Faithful Pocket-Watch', styleBLabel: 'Monocle & Exposed Gear' },
  { id: 'kiki', label: 'Kiki', kind: 'hero', styleALabel: 'Faithful Plush Cat', styleBLabel: 'Tufted Street-Skater' },
  { id: 'luma', label: 'Luma', kind: 'hero', styleALabel: 'Faithful Hooded Firefly', styleBLabel: 'Brass Filigree Lantern' },
  { id: 'mochi', label: 'Mochi', kind: 'hero', styleALabel: 'Faithful Origami Fox', styleBLabel: 'Washi Pleated Collar' },
  { id: 'gordo', label: 'Gordo', kind: 'hero', styleALabel: 'Faithful Kettle Bear', styleBLabel: 'Foundry Boiler Gauge' },
  { id: 'sora', label: 'Sora', kind: 'hero', styleALabel: 'Faithful Wood Songbird', styleBLabel: 'Music-Box & Hubcaps' },
  { id: 'vex', label: 'Vex', kind: 'hero', styleALabel: 'Faithful Mint CRT Imp', styleBLabel: 'Broadcast Rotary Dials' },
  { id: 'jack', label: 'Unraveled Jack', kind: 'enemy', styleALabel: 'Faithful Spring Box', styleBLabel: 'Splintered Ember Jack' },
  { id: 'hound', label: 'Unraveled Hound', kind: 'enemy', styleALabel: 'Faithful Stitched Hound', styleBLabel: 'Brass-Rib Clockwork' },
  { id: 'marionette', label: 'Unraveled Marionette', kind: 'enemy', styleALabel: 'Faithful Cracked Doll', styleBLabel: 'Stage Lace Marionette' },
];

export const CharacterShowcase: React.FC = () => {
  const selectedVariants = useGameStore((s) => s.progression.selectedVariants);
  const setModelVariant = useGameStore((s) => s.setModelVariant);
  const setShowcaseOpen = useGameStore((s) => s.setShowcaseOpen);

  const [subjectId, setSubjectId] = useState<ShowcaseSubject>(() => {
    const p = new URLSearchParams(window.location.search).get('char');
    const hit = SUBJECT_LIST.find((s) => s.id === p);
    return hit ? hit.id : 'pip';
  });
  const [turntable, setTurntable] = useState(false);

  const entry = SUBJECT_LIST.find((s) => s.id === subjectId) ?? SUBJECT_LIST[0];
  const chosen: ModelVariant = selectedVariants[entry.id] ?? 'A';

  const subtitle =
    entry.kind === 'hero'
      ? CHARACTERS[entry.id as CharacterId].subtitle
      : ENEMY_ARCHETYPES[entry.id as EnemyType].name;

  const heroAngle = entry.id === 'sora' || entry.id === 'vex' ? 0.56 : 0.34;
  const enemyAngle = entry.id === 'hound' ? 0.82 : 0.42;
  const yawAngle = entry.kind === 'enemy' ? enemyAngle : heroAngle;
  const camY = entry.kind === 'enemy' ? 1.45 : 1.15;
  const camZ = entry.kind === 'enemy' ? 5.3 : 4.75;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#2b3438] text-amber-50">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-[#1a1f22]/90 border-b border-amber-500/25">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowcaseOpen(false)}
            className="px-3 py-1.5 rounded-xl bg-black/45 hover:bg-black/70 border border-amber-500/35 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4 text-amber-400" />
            Back
          </button>
          <div>
            <div className="text-sm sm:text-base font-black text-amber-100">
              {entry.label} — Style Comparison Studio
            </div>
            <div className="text-[11px] text-amber-200/75">{subtitle}</div>
          </div>
        </div>

        <button
          onClick={() => setTurntable((t) => !t)}
          className={`px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 ${
            turntable
              ? 'bg-emerald-500 text-black border-emerald-300'
              : 'bg-black/45 text-amber-100 border-amber-500/30'
          }`}
        >
          <RotateCw className="w-3.5 h-3.5" />
          Turntable {turntable ? 'ON' : 'OFF'}
        </button>
      </div>

      {/* Main Side-by-Side 3D Studio Viewport */}
      <div className="relative flex-1 min-h-0">
        <Canvas
          shadows
          dpr={[1, 2]}
          gl={{
            antialias: true,
            preserveDrawingBuffer: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.12,
          }}
          camera={{ position: [0, camY, camZ], fov: 38 }}
        >
          <color attach="background" args={['#384449']} />
          <Environment resolution={256} frames={1}>
            <Lightformer form="rect" intensity={2.2} color="#fff3dc" scale={[10, 10, 1]} position={[0, 8, 2]} rotation={[Math.PI / 2, 0, 0]} />
            <Lightformer form="rect" intensity={1.4} color="#a6dbff" scale={[8, 6, 1]} position={[-7, 3, 2]} rotation={[0, Math.PI / 2, 0]} />
            <Lightformer form="rect" intensity={1.3} color="#ffd59a" scale={[8, 6, 1]} position={[7, 3, 2]} rotation={[0, -Math.PI / 2, 0]} />
          </Environment>
          <ambientLight intensity={0.68} color="#fff4e4" />
          <directionalLight position={[4, 7, 5]} intensity={1.6} color="#fff2dd" castShadow />
          <directionalLight position={[-4, 4, -3]} intensity={0.75} color="#9ad4ff" />

          {/* Studio Pedestal Floor */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
            <circleGeometry args={[7.5, 48]} />
            <meshStandardMaterial color="#2f3a3f" roughness={0.78} />
          </mesh>

          {/* Left: Style A (Faithful Sculpt) */}
          <group position={[-1.18, 0, 0]} rotation={[0, yawAngle, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
              <ringGeometry args={[0.58, 0.66, 40]} />
              <meshBasicMaterial color={chosen === 'A' ? '#fbbf24' : '#64748b'} />
            </mesh>
            {entry.kind === 'hero' ? (
              <CharacterMesh
                characterId={entry.id as CharacterId}
                animationState="idle"
                lumaGlow={true}
                showLabel={false}
                variant="A"
                detailLevel="high"
              />
            ) : (
              <EnemyMesh
                type={entry.id as EnemyType}
                state="patrol"
                highlighted={false}
                variant="A"
                detailLevel="high"
              />
            )}
          </group>

          {/* Right: Style B (Artisan Re-Imagination) */}
          <group position={[1.18, 0, 0]} rotation={[0, -yawAngle, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
              <ringGeometry args={[0.58, 0.66, 40]} />
              <meshBasicMaterial color={chosen === 'B' ? '#fbbf24' : '#64748b'} />
            </mesh>
            {entry.kind === 'hero' ? (
              <CharacterMesh
                characterId={entry.id as CharacterId}
                animationState="idle"
                lumaGlow={true}
                showLabel={false}
                variant="B"
                detailLevel="high"
              />
            ) : (
              <EnemyMesh
                type={entry.id as EnemyType}
                state="patrol"
                highlighted={false}
                variant="B"
                detailLevel="high"
              />
            )}
          </group>

          <OrbitControls
            key={entry.id}
            target={[0, entry.kind === 'enemy' ? 1.05 : 0.72, 0]}
            autoRotate={turntable}
            autoRotateSpeed={1.6}
            enablePan={false}
            minDistance={2.2}
            maxDistance={7.5}
          />
        </Canvas>

        {/* Bottom Style A vs B Selection Overlay Cards */}
        <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-4 px-4">
          {(['A', 'B'] as const).map((v) => {
            const active = chosen === v;
            const title = v === 'A' ? `Style A: ${entry.styleALabel}` : `Style B: ${entry.styleBLabel}`;
            return (
              <button
                key={v}
                onClick={() => setModelVariant(entry.id, v)}
                className={`pointer-events-auto px-4 py-2 rounded-2xl border backdrop-blur-md text-xs font-bold inline-flex items-center gap-2 shadow-xl transition ${
                  active
                    ? 'bg-amber-500 text-black border-amber-200'
                    : 'bg-[#1a1f22]/85 text-amber-100 border-amber-500/35 hover:bg-black/75'
                }`}
              >
                {active && <Check className="w-3.5 h-3.5" />}
                <span>{title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Character Switcher Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto px-3 py-2 bg-[#1a1f22]/95 border-t border-amber-500/25">
        {SUBJECT_LIST.map((item) => {
          const active = item.id === subjectId;
          const imgSrc =
            item.kind === 'hero'
              ? `./portraits/${item.id}.jpg`
              : `./enemies/${item.id}.jpg`;
          return (
            <button
              key={item.id}
              onClick={() => setSubjectId(item.id)}
              className={`shrink-0 flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs font-bold transition ${
                active
                  ? 'border-amber-400 bg-amber-500/25 text-amber-50'
                  : 'border-amber-500/20 bg-black/35 text-amber-200/80 hover:bg-black/55'
              }`}
            >
              <img
                src={imgSrc}
                alt={item.label}
                className="w-7 h-7 rounded-lg object-cover border border-amber-400/35"
              />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
