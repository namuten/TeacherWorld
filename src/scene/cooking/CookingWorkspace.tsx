import type { CameraControls } from '@react-three/drei';
import { Canvas, useFrame, type RootState } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Color, MathUtils, type Group, type Mesh, type MeshStandardMaterial } from 'three';
import { watchContextLoss } from '../context-loss';
import { qualityProfile, type ResolvedQuality } from '../quality';
import { QualityGovernor } from '../QualityGovernor';
import { hasWebGL } from '../webgl';
import { WorkspaceScene } from '../WorkspaceScene';
import type { EggSoupStage, KoreanDishId, KoreanDishStage, MiniPizzaStage } from './cooking-src';
import { EggSoupScene, type EggSoupAction, type EggSoupState } from './EggSoupScene';
import { KoreanDishesScene, type KoreanDishState } from './KoreanDishesScene';

export interface MiniPizzaState {
  /** Prep stage: whole → sliced */
  readonly tomatoSliced: boolean;
  readonly pepperSliced: boolean;
  /** Assemble stage: sequential layers on bread */
  readonly sauceAdded: boolean;
  readonly tomatoAdded: boolean;
  readonly pepperAdded: boolean;
  readonly cheeseAdded: boolean;
  /** Bake stage: raw -> baking (hot melted) -> cooled (re-solidified cheese, toasted crust) */
  readonly heatPhase: 'raw' | 'baking' | 'baked' | 'cooling' | 'cooled';
  /** 0 (room 22°C) .. 1 (oven 180°C) */
  readonly heatProgress: number;
  /** 0 (melted soft) .. 1 (re-solidified firm) after baking */
  readonly coolProgress: number;
}

export type MiniPizzaAction = 'slice-tomato' | 'slice-pepper' | 'add-sauce' | 'add-tomato' | 'add-pepper' | 'add-cheese';

export type CookingWorkspaceProps = (
  | {
      readonly dish: 'mini-pizza';
      readonly stage: MiniPizzaStage;
      readonly state: MiniPizzaState;
      readonly onAction?: (action: MiniPizzaAction) => void;
    }
  | {
      readonly dish: 'egg-soup';
      readonly stage: EggSoupStage;
      readonly state: EggSoupState;
      readonly onAction?: (action: EggSoupAction) => void;
    }
  | {
      readonly dish: KoreanDishId;
      readonly stage: KoreanDishStage;
      readonly state: KoreanDishState;
    }
) & {
  readonly quality?: 'auto' | 'low' | 'high';
  readonly contrast?: 'normal' | 'high';
  readonly reducedMotion?: boolean;
  readonly onWebglUnavailable?: () => void;
  readonly onContextLost?: () => void;
  readonly onContextRestored?: () => void;
  readonly onReady?: () => void;
  readonly className?: string;
};

const TOMATO_TARGETS: readonly [number, number][] = [
  [-0.85, -0.55],
  [0.75, -0.6],
  [-0.55, 0.7],
  [0.7, 0.65],
  [0.05, 0.05],
];

const PEPPER_TARGETS: readonly [number, number][] = [
  [-0.8, 0.15],
  [0.85, 0.05],
  [0.0, -0.75],
  [0.1, 0.78],
];

const CHEESE_STRANDS: readonly { x: number; z: number; rot: number; len: number; delay: number }[] = [
  { x: -0.95, z: -0.8, rot: 0.4, len: 0.55, delay: 0.0 },
  { x: -0.4, z: -0.9, rot: -0.3, len: 0.6, delay: 0.04 },
  { x: 0.25, z: -0.85, rot: 0.8, len: 0.5, delay: 0.08 },
  { x: 0.9, z: -0.75, rot: -0.6, len: 0.55, delay: 0.12 },
  { x: -1.0, z: -0.2, rot: 1.1, len: 0.52, delay: 0.16 },
  { x: -0.35, z: -0.25, rot: -0.8, len: 0.62, delay: 0.2 },
  { x: 0.35, z: -0.2, rot: 0.25, len: 0.58, delay: 0.24 },
  { x: 0.95, z: -0.15, rot: -1.1, len: 0.52, delay: 0.28 },
  { x: -0.9, z: 0.45, rot: -0.4, len: 0.56, delay: 0.32 },
  { x: -0.25, z: 0.4, rot: 0.9, len: 0.6, delay: 0.36 },
  { x: 0.4, z: 0.45, rot: -0.2, len: 0.58, delay: 0.4 },
  { x: 0.9, z: 0.5, rot: 0.7, len: 0.5, delay: 0.44 },
  { x: -0.6, z: 0.92, rot: 0.15, len: 0.55, delay: 0.48 },
  { x: 0.15, z: 0.9, rot: -0.5, len: 0.58, delay: 0.52 },
  { x: 0.7, z: 0.88, rot: 0.55, len: 0.5, delay: 0.56 },
  { x: 0.0, z: 0.1, rot: -0.95, len: 0.6, delay: 0.6 },
];

const SLICE_PARTICLE_DIRS: readonly [number, number, number][] = [
  [-0.9, 1.1, -0.5],
  [0.85, 1.25, -0.4],
  [-0.6, 1.35, 0.7],
  [0.75, 1.05, 0.65],
  [0.0, 1.45, -0.8],
  [0.15, 1.2, 0.85],
];

const SLICED_TOMATO_OFFSETS: readonly [number, number][] = [
  [-0.75, -0.55],
  [-0.05, -0.5],
  [0.65, -0.45],
  [-0.55, 0.35],
  [0.15, 0.4],
  [0.75, 0.35],
];

const SLICED_PEPPER_OFFSETS: readonly [number, number][] = [
  [-0.55, -0.45],
  [0.4, -0.4],
  [-0.4, 0.45],
  [0.5, 0.4],
];

const CHEESE_BUBBLES: readonly [number, number, number][] = [
  [-0.6, -0.4, 0.18],
  [0.5, -0.45, 0.15],
  [-0.2, 0.5, 0.2],
  [0.65, 0.35, 0.16],
  [0.05, -0.05, 0.22],
];

const easeOutCubic = (t: number) => 1 - Math.pow(1 - MathUtils.clamp(t, 0, 1), 3);
const easeOutBack = (t: number) => {
  const x = MathUtils.clamp(t, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};

/** Wooden cutting board + animated 3D knife chopping, burst particles & fanning slices. */
function PrepScene({ state, onAction, reducedMotion }: { state: MiniPizzaState; onAction?: (a: MiniPizzaAction) => void; reducedMotion: boolean }) {
  const boardRef = useRef<Group>(null);
  const knifeRef = useRef<Group>(null);
  const knifePitchRef = useRef<Group>(null);
  const knifeRollRef = useRef<Group>(null);
  const tomatoSlicesRef = useRef<Group>(null);
  const pepperSlicesRef = useRef<Group>(null);
  const tomatoBurstRef = useRef<Group>(null);
  const pepperBurstRef = useRef<Group>(null);
  const tomatoHintRef = useRef<Mesh>(null);
  const pepperHintRef = useRef<Mesh>(null);

  const knifeAnim = useRef<{ target: 'tomato' | 'pepper' | null; t: number }>({ target: null, t: 0 });
  const tomatoAnim = useRef(state.tomatoSliced ? 1 : 0);
  const pepperAnim = useRef(state.pepperSliced ? 1 : 0);
  const prev = useRef({ t: state.tomatoSliced, p: state.pepperSliced });

  useEffect(() => {
    if (state.tomatoSliced && !prev.current.t) {
      tomatoAnim.current = reducedMotion ? 1 : 0;
      knifeAnim.current = reducedMotion ? { target: null, t: 0 } : { target: 'tomato', t: 0.001 };
    } else if (!state.tomatoSliced && prev.current.t) {
      tomatoAnim.current = 0;
    }
    if (state.pepperSliced && !prev.current.p) {
      pepperAnim.current = reducedMotion ? 1 : 0;
      knifeAnim.current = reducedMotion ? { target: null, t: 0 } : { target: 'pepper', t: 0.001 };
    } else if (!state.pepperSliced && prev.current.p) {
      pepperAnim.current = 0;
    }
    prev.current = { t: state.tomatoSliced, p: state.pepperSliced };
  }, [state.tomatoSliced, state.pepperSliced, reducedMotion]);

  useFrame((clockState, dt) => {
    const clampedDt = Math.min(dt, 0.05);
    const elapsed = clockState.clock.elapsedTime;

    // Subtle pulsing target rings under unsliced ingredients.
    if (tomatoHintRef.current) {
      tomatoHintRef.current.visible = !state.tomatoSliced;
      const pulse = reducedMotion ? 1 : 1 + Math.sin(elapsed * 3.5) * 0.06;
      tomatoHintRef.current.scale.setScalar(pulse);
    }
    if (pepperHintRef.current) {
      pepperHintRef.current.visible = !state.pepperSliced;
      const pulse = reducedMotion ? 1 : 1 + Math.sin(elapsed * 3.5 + 1.2) * 0.06;
      pepperHintRef.current.scale.setScalar(pulse);
    }

    // Knife chopping animation: stand blade upright on its cutting edge -> 3 rocking chops -> lay flat at rest.
    const k = knifeRef.current;
    const kp = knifePitchRef.current;
    const kr = knifeRollRef.current;
    if (k && kp && kr) {
      const ka = knifeAnim.current;
      if (ka.target && !reducedMotion) {
        ka.t += clampedDt * 1.15; // ~0.87s total
        const tx = ka.target === 'tomato' ? -1.45 : 1.25;
        const tz = 0.25;
        if (ka.t < 0.18) {
          const p = easeOutCubic(ka.t / 0.18);
          k.position.set(MathUtils.lerp(-0.2, tx - 0.34, p), MathUtils.lerp(0.36, 1.32, p), MathUtils.lerp(-1.42, tz, p));
          k.rotation.set(0, MathUtils.lerp(0.06, -Math.PI / 2, p), 0);
          kp.rotation.set(0, 0, MathUtils.lerp(0, 0.22, p));
          kr.rotation.set(MathUtils.lerp(0, Math.PI / 2, p), 0, 0);
        } else if (ka.t < 0.78) {
          // 3 distinct vertical edge-down chops advancing across the ingredient.
          const chopPhase = ((ka.t - 0.18) / 0.6) * 3;
          const local = chopPhase % 1;
          const idx = Math.floor(chopPhase);
          const down = Math.sin(local * Math.PI); // 0 -> 1 -> 0
          const xStep = tx + (idx - 1) * 0.34;
          k.position.set(xStep, 1.24 - down * 0.68, tz);
          k.rotation.set(0, -Math.PI / 2, 0);
          // Positive Z pitch dips the tip down first, then levels out on impact.
          kp.rotation.set(0, 0, 0.28 - down * 0.26);
          kr.rotation.set(Math.PI / 2, 0, 0);
          if (boardRef.current) {
            boardRef.current.position.y = down > 0.85 ? -0.025 : 0;
          }
        } else if (ka.t < 1.0) {
          const p = easeOutCubic((ka.t - 0.78) / 0.22);
          k.position.set(MathUtils.lerp(tx + 0.34, -0.2, p), MathUtils.lerp(1.24, 0.36, p), MathUtils.lerp(tz, -1.42, p));
          k.rotation.set(0, MathUtils.lerp(-Math.PI / 2, 0.06, p), 0);
          kp.rotation.set(0, 0, MathUtils.lerp(0.22, 0, p));
          kr.rotation.set(MathUtils.lerp(Math.PI / 2, 0, p), 0, 0);
          if (boardRef.current) boardRef.current.position.y = 0;
        } else {
          ka.target = null;
          ka.t = 0;
          k.position.set(-0.2, 0.36, -1.42);
          k.rotation.set(0, 0.06, 0);
          kp.rotation.set(0, 0, 0);
          kr.rotation.set(0, 0, 0);
          if (boardRef.current) boardRef.current.position.y = 0;
        }
      } else {
        k.position.set(-0.2, 0.36, -1.42);
        k.rotation.set(0, 0.06, 0);
        kp.rotation.set(0, 0, 0);
        kr.rotation.set(0, 0, 0);
        if (boardRef.current) boardRef.current.position.y = 0;
      }
    }

    // Fan-out animation for sliced tomatoes + burst droplets.
    if (state.tomatoSliced && tomatoAnim.current < 1) {
      tomatoAnim.current = Math.min(1, tomatoAnim.current + clampedDt * 1.45);
    }
    if (tomatoSlicesRef.current && state.tomatoSliced) {
      const p = easeOutBack(Math.min(1, Math.max(0, (tomatoAnim.current - 0.2) / 0.8)));
      tomatoSlicesRef.current.children.forEach((child, i) => {
        const target = SLICED_TOMATO_OFFSETS[i];
        if (!target) return;
        const hop = Math.sin(MathUtils.clamp((tomatoAnim.current - 0.2) / 0.65, 0, 1) * Math.PI) * 0.28;
        child.position.set(target[0] * p, 0.07 + hop, target[1] * p);
        child.scale.setScalar(0.3 + p * 0.7);
      });
    }
    if (tomatoBurstRef.current) {
      const active = state.tomatoSliced && tomatoAnim.current > 0.15 && tomatoAnim.current < 0.85 && !reducedMotion;
      tomatoBurstRef.current.visible = active;
      if (active) {
        const bp = (tomatoAnim.current - 0.15) / 0.7;
        tomatoBurstRef.current.children.forEach((drop, i) => {
          const dir = SLICE_PARTICLE_DIRS[i];
          if (!dir) return;
          drop.position.set(dir[0] * bp * 1.1, Math.max(0.05, dir[1] * bp - 1.5 * bp * bp), dir[2] * bp * 1.1);
          drop.scale.setScalar(Math.max(0.01, 1 - bp));
        });
      }
    }

    // Fan-out animation for sliced pepper rings + burst particles.
    if (state.pepperSliced && pepperAnim.current < 1) {
      pepperAnim.current = Math.min(1, pepperAnim.current + clampedDt * 1.45);
    }
    if (pepperSlicesRef.current && state.pepperSliced) {
      const p = easeOutBack(Math.min(1, Math.max(0, (pepperAnim.current - 0.2) / 0.8)));
      pepperSlicesRef.current.children.forEach((child, i) => {
        const target = SLICED_PEPPER_OFFSETS[i];
        if (!target) return;
        const hop = Math.sin(MathUtils.clamp((pepperAnim.current - 0.2) / 0.65, 0, 1) * Math.PI) * 0.32;
        child.position.set(target[0] * p, 0.09 + hop, target[1] * p);
        child.scale.setScalar(0.3 + p * 0.7);
      });
    }
    if (pepperBurstRef.current) {
      const active = state.pepperSliced && pepperAnim.current > 0.15 && pepperAnim.current < 0.85 && !reducedMotion;
      pepperBurstRef.current.visible = active;
      if (active) {
        const bp = (pepperAnim.current - 0.15) / 0.7;
        pepperBurstRef.current.children.forEach((drop, i) => {
          const dir = SLICE_PARTICLE_DIRS[i];
          if (!dir) return;
          drop.position.set(dir[0] * bp * 1.1, Math.max(0.05, dir[1] * bp - 1.5 * bp * bp), dir[2] * bp * 1.1);
          drop.scale.setScalar(Math.max(0.01, 1 - bp));
        });
      }
    }
  });

  return (
    <group>
      <group ref={boardRef}>
        {/* Cutting board */}
        <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
          <boxGeometry args={[6.4, 0.28, 4.2]} />
          <meshStandardMaterial color="#d9b382" roughness={0.75} />
        </mesh>
        {/* Board handle groove */}
        <mesh position={[2.75, 0.15, 0]}>
          <cylinderGeometry args={[0.22, 0.22, 0.3, 18]} />
          <meshStandardMaterial color="#8f6b42" roughness={0.8} />
        </mesh>

        {/* Subtle clickable hint rings on cutting board */}
        <mesh ref={tomatoHintRef} position={[-1.55, 0.285, 0.15]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.02, 1.12, 32]} />
          <meshBasicMaterial color="#e04235" transparent opacity={0.45} />
        </mesh>
        <mesh ref={pepperHintRef} position={[1.25, 0.285, 0.1]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.88, 0.98, 32]} />
          <meshBasicMaterial color="#2f9e44" transparent opacity={0.45} />
        </mesh>

        {/* Cherry tomatoes (left side) — click to slice */}
        <group
          position={[-1.55, 0.28, 0.2]}
          onClick={(e) => {
            e.stopPropagation();
            if (!state.tomatoSliced) onAction?.('slice-tomato');
          }}
        >
          {!state.tomatoSliced ? (
            <>
              {([
                [-0.55, -0.45],
                [0.35, -0.35],
                [-0.1, 0.45],
              ] as const).map(([x, z], i) => (
                <group key={i} position={[x, 0.36, z]}>
                  <mesh castShadow receiveShadow>
                    <sphereGeometry args={[0.38, 22, 18]} />
                    <meshStandardMaterial color="#d93829" roughness={0.28} />
                  </mesh>
                  <mesh position={[0, 0.37, 0]}>
                    <cylinderGeometry args={[0.06, 0.14, 0.08, 6]} />
                    <meshStandardMaterial color="#2f7d32" roughness={0.6} />
                  </mesh>
                </group>
              ))}
            </>
          ) : (
            <group ref={tomatoSlicesRef}>
              {SLICED_TOMATO_OFFSETS.map(([x, z], i) => (
                <group key={i} position={[x, 0.07, z]}>
                  <mesh castShadow receiveShadow>
                    <cylinderGeometry args={[0.34, 0.34, 0.12, 20]} />
                    <meshStandardMaterial color="#e04235" roughness={0.32} />
                  </mesh>
                  <mesh position={[0, 0.065, 0]}>
                    <cylinderGeometry args={[0.25, 0.25, 0.02, 18]} />
                    <meshStandardMaterial color="#f58a7a" roughness={0.4} />
                  </mesh>
                </group>
              ))}
            </group>
          )}
          {/* Red juice burst particles */}
          <group ref={tomatoBurstRef} visible={false}>
            {SLICE_PARTICLE_DIRS.map((_, i) => (
              <mesh key={i}>
                <sphereGeometry args={[0.08, 10, 8]} />
                <meshStandardMaterial color="#ff5a4d" roughness={0.2} />
              </mesh>
            ))}
          </group>
        </group>

        {/* Green bell pepper (right side) — click to slice */}
        <group
          position={[1.25, 0.28, 0.1]}
          onClick={(e) => {
            e.stopPropagation();
            if (!state.pepperSliced) onAction?.('slice-pepper');
          }}
        >
          {!state.pepperSliced ? (
            <group position={[0, 0.52, 0]}>
              {([
                [-0.18, -0.18],
                [0.18, -0.18],
                [-0.18, 0.18],
                [0.18, 0.18],
              ] as const).map(([x, z], i) => (
                <mesh key={i} position={[x, 0, z]} castShadow receiveShadow>
                  <cylinderGeometry args={[0.34, 0.3, 1.0, 16]} />
                  <meshStandardMaterial color="#2f9e44" roughness={0.32} />
                </mesh>
              ))}
              <mesh position={[0, 0.58, 0]}>
                <cylinderGeometry args={[0.07, 0.11, 0.26, 10]} />
                <meshStandardMaterial color="#1f6b2e" roughness={0.7} />
              </mesh>
            </group>
          ) : (
            <group ref={pepperSlicesRef}>
              {SLICED_PEPPER_OFFSETS.map(([x, z], i) => (
                <mesh key={i} position={[x, 0.09, z]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
                  <torusGeometry args={[0.34, 0.085, 10, 22]} />
                  <meshStandardMaterial color="#2f9e44" roughness={0.35} />
                </mesh>
              ))}
            </group>
          )}
          {/* Green crisp burst particles */}
          <group ref={pepperBurstRef} visible={false}>
            {SLICE_PARTICLE_DIRS.map((_, i) => (
              <mesh key={i}>
                <boxGeometry args={[0.1, 0.1, 0.1]} />
                <meshStandardMaterial color="#40c057" roughness={0.3} />
              </mesh>
            ))}
          </group>
        </group>

        {/* Kid-friendly kitchen knife (nested yaw -> pitch -> roll so cutting edge faces -Y when chopping) */}
        <group ref={knifeRef} position={[-0.2, 0.36, -1.42]} rotation={[0, 0.06, 0]}>
          <group ref={knifePitchRef}>
            <group ref={knifeRollRef}>
              {/* Main blade body */}
              <mesh position={[-0.6, 0, -0.02]} castShadow>
                <boxGeometry args={[2.05, 0.05, 0.42]} />
                <meshStandardMaterial color="#cfd6de" metalness={0.55} roughness={0.28} />
              </mesh>
              {/* Shiny beveled cutting edge along +Z (becomes bottom -Y when rolled +90°) */}
              <mesh position={[-0.62, 0, 0.21]} castShadow>
                <boxGeometry args={[2.0, 0.025, 0.07]} />
                <meshStandardMaterial color="#eef2f6" metalness={0.8} roughness={0.14} />
              </mesh>
              {/* Blue handle aligned toward spine */}
              <mesh position={[0.92, 0, -0.08]} castShadow>
                <boxGeometry args={[1.05, 0.16, 0.26]} />
                <meshStandardMaterial color="#2f6fd6" roughness={0.55} />
              </mesh>
            </group>
          </group>
        </group>
      </group>

      {/* Small bowl of red tomato sauce next to board */}
      <group position={[-3.35, 0, -1.25]}>
        <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.78, 0.58, 0.65, 24]} />
          <meshStandardMaterial color="#f5f7fa" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.54, 0]}>
          <cylinderGeometry args={[0.68, 0.68, 0.12, 24]} />
          <meshStandardMaterial color="#c92a2a" roughness={0.3} />
        </mesh>
      </group>
    </group>
  );
}

/** Bread mini pizza assembly (animated spoon spread + parabolic topping drops + cheese sprinkle) & baking/cooling scene. */
function PizzaTrayScene({
  stage,
  state,
  onAction,
  reducedMotion,
}: {
  stage: 'assemble' | 'bake';
  state: MiniPizzaState;
  onAction?: (a: MiniPizzaAction) => void;
  reducedMotion: boolean;
}) {
  const crustMatRef = useRef<MeshStandardMaterial>(null);
  const sauceMeshRef = useRef<Mesh>(null);
  const spoonRef = useRef<Group>(null);
  const tomatoGroupRef = useRef<Group>(null);
  const pepperGroupRef = useRef<Group>(null);
  const cheeseGroupRef = useRef<Group>(null);
  const meltedCheeseRef = useRef<Mesh>(null);
  const meltedCheeseMatRef = useRef<MeshStandardMaterial>(null);
  const bubblesRef = useRef<Group>(null);
  const heaterMatRef = useRef<MeshStandardMaterial>(null);
  const steamRef = useRef<Group>(null);
  const fanBladesRef = useRef<Group>(null);
  const breezeRef = useRef<Group>(null);

  const showSauce = stage === 'bake' || state.sauceAdded;
  const showTomato = stage === 'bake' || state.tomatoAdded;
  const showPepper = stage === 'bake' || state.pepperAdded;
  const showCheese = stage === 'bake' || state.cheeseAdded;

  // Per-layer placement animation timers (0 -> 1 in assemble stage; instant 1 in bake stage).
  const sauceAnim = useRef(showSauce ? 1 : 0);
  const tomatoAnim = useRef(showTomato ? 1 : 0);
  const pepperAnim = useRef(showPepper ? 1 : 0);
  const cheeseAnim = useRef(showCheese ? 1 : 0);
  const prevAdded = useRef({ s: showSauce, t: showTomato, p: showPepper, c: showCheese });

  useEffect(() => {
    const startVal = stage === 'bake' || reducedMotion ? 1 : 0;
    if (showSauce && !prevAdded.current.s) sauceAnim.current = startVal;
    else if (!showSauce) sauceAnim.current = 0;

    if (showTomato && !prevAdded.current.t) tomatoAnim.current = startVal;
    else if (!showTomato) tomatoAnim.current = 0;

    if (showPepper && !prevAdded.current.p) pepperAnim.current = startVal;
    else if (!showPepper) pepperAnim.current = 0;

    if (showCheese && !prevAdded.current.c) cheeseAnim.current = startVal;
    else if (!showCheese) cheeseAnim.current = 0;

    prevAdded.current = { s: showSauce, t: showTomato, p: showPepper, c: showCheese };
  }, [stage, showSauce, showTomato, showPepper, showCheese, reducedMotion]);

  const rawCrust = useMemo(() => new Color('#c98e4b'), []);
  const bakedCrust = useMemo(() => new Color('#8f4c1a'), []);
  const rawCrumb = useMemo(() => new Color('#f7ebd4'), []);
  const bakedCrumb = useMemo(() => new Color('#e8c78e'), []);
  const meltedGold = useMemo(() => new Color('#f7c948'), []);
  const cooledCheese = useMemo(() => new Color('#e8d17c'), []);

  const heat = stage === 'bake' ? state.heatProgress : 0;
  const cool = stage === 'bake' ? state.coolProgress : 0;
  const hasBaked = stage === 'bake' && (state.heatPhase === 'baked' || state.heatPhase === 'cooling' || state.heatPhase === 'cooled' || heat > 0.05);
  const meltFactor = stage === 'bake' ? Math.max(heat, state.heatPhase === 'baked' || state.heatPhase === 'cooling' || state.heatPhase === 'cooled' ? 1 : 0) : 0;
  const crustFactor = meltFactor;

  useFrame((clockState, dt) => {
    const clampedDt = Math.min(dt, 0.05);
    const t = clockState.clock.elapsedTime;

    // 1. Sauce spreading animation + 3D spoon circular swirl.
    if (showSauce && sauceAnim.current < 1) {
      sauceAnim.current = Math.min(1, sauceAnim.current + clampedDt * 1.1);
    }
    if (sauceMeshRef.current && showSauce) {
      const sp = easeOutCubic(sauceAnim.current);
      sauceMeshRef.current.scale.set(Math.max(0.08, sp), 1, Math.max(0.08, sp));
    }
    if (spoonRef.current) {
      const spreading = stage === 'assemble' && showSauce && sauceAnim.current < 0.99 && !reducedMotion;
      spoonRef.current.visible = spreading;
      if (spreading) {
        const angle = sauceAnim.current * Math.PI * 4;
        const radius = 0.25 + sauceAnim.current * 0.72;
        spoonRef.current.position.set(Math.cos(angle) * radius, 0.74, Math.sin(angle) * radius);
        spoonRef.current.rotation.set(0.35, -angle, 0.2);
      }
    }

    // 2. Parabolic arc drop for sliced tomatoes (staggered from side tray x=3.6, z=-0.35).
    if (showTomato && tomatoAnim.current < 1) {
      tomatoAnim.current = Math.min(1, tomatoAnim.current + clampedDt * 0.95);
    }
    if (tomatoGroupRef.current && showTomato) {
      tomatoGroupRef.current.children.forEach((child, i) => {
        const target = TOMATO_TARGETS[i];
        if (!target) return;
        const delay = i * 0.11;
        const local = MathUtils.clamp((tomatoAnim.current - delay) / (1 - delay * 0.7), 0, 1);
        const p = easeOutCubic(local);
        const arc = Math.sin(local * Math.PI) * 1.55;
        child.position.set(MathUtils.lerp(3.6, target[0], p), 0.57 + arc, MathUtils.lerp(-0.35, target[1], p));
        child.rotation.z = (1 - p) * 0.8;
        child.visible = local > 0.01;
      });
    }

    // 3. Parabolic arc drop for green pepper rings (staggered from side tray x=3.6, z=0.65).
    if (showPepper && pepperAnim.current < 1) {
      pepperAnim.current = Math.min(1, pepperAnim.current + clampedDt * 0.95);
    }
    if (pepperGroupRef.current && showPepper) {
      pepperGroupRef.current.children.forEach((child, i) => {
        const target = PEPPER_TARGETS[i];
        if (!target) return;
        const delay = i * 0.13;
        const local = MathUtils.clamp((pepperAnim.current - delay) / (1 - delay * 0.7), 0, 1);
        const p = easeOutCubic(local);
        const arc = Math.sin(local * Math.PI) * 1.65;
        child.position.set(MathUtils.lerp(3.6, target[0], p), 0.6 + arc, MathUtils.lerp(0.65, target[1], p));
        child.rotation.set(Math.PI / 2 + (1 - p) * 1.2, (1 - p) * 1.6, 0);
        child.visible = local > 0.01;
      });
    }

    // 4. Sprinkling mozzarella cheese strands falling gently from above!
    if (showCheese && cheeseAnim.current < 1) {
      cheeseAnim.current = Math.min(1, cheeseAnim.current + clampedDt * 0.95);
    }
    if (cheeseGroupRef.current && showCheese) {
      cheeseGroupRef.current.children.forEach((child, i) => {
        const strand = CHEESE_STRANDS[i];
        if (!strand) return;
        const local = MathUtils.clamp((cheeseAnim.current - strand.delay * 0.6) / 0.45, 0, 1);
        const p = easeOutCubic(local);
        child.position.set(strand.x, (1 - p) * 1.9, strand.z);
        child.rotation.set((1 - p) * 1.2, strand.rot + (1 - p) * 1.4, (1 - p) * 0.7);
        child.visible = local > 0.01;
      });
    }

    // 5. Bake & cool visual effects (browning, melting bubbles, steam, cooling mini-fan & breeze).
    if (crustMatRef.current) {
      crustMatRef.current.color.lerpColors(rawCrust, bakedCrust, crustFactor);
    }
    if (meltedCheeseMatRef.current) {
      meltedCheeseMatRef.current.color.lerpColors(meltedGold, cooledCheese, cool);
      meltedCheeseMatRef.current.roughness = 0.16 + cool * 0.48;
    }
    if (meltedCheeseRef.current && !reducedMotion) {
      const bubble = state.heatPhase === 'baking' || state.heatPhase === 'baked' ? Math.sin(t * 5) * 0.012 : 0;
      meltedCheeseRef.current.position.y = 0.64 + bubble;
    }
    if (bubblesRef.current) {
      const bubbling = stage === 'bake' && (state.heatPhase === 'baking' || state.heatPhase === 'baked') && meltFactor > 0.45;
      bubblesRef.current.visible = bubbling;
      if (bubbling && !reducedMotion) {
        bubblesRef.current.children.forEach((b, i) => {
          const s = 0.65 + Math.abs(Math.sin(t * 3.8 + i * 1.3)) * 0.55;
          b.scale.set(s, s * 0.45, s);
        });
      }
    }
    if (heaterMatRef.current) {
      heaterMatRef.current.emissiveIntensity = state.heatPhase === 'baking' || state.heatPhase === 'baked' ? 0.95 : 0;
    }
    if (steamRef.current) {
      const steaming = stage === 'bake' && (state.heatPhase === 'baking' || state.heatPhase === 'baked');
      steamRef.current.visible = steaming;
      if (steaming && !reducedMotion) {
        steamRef.current.children.forEach((child, i) => {
          const phase = (t * 0.9 + i * 0.35) % 1;
          child.position.y = 0.9 + phase * 1.45;
          child.scale.setScalar(0.55 + phase * 0.7);
        });
      }
    }
    if (fanBladesRef.current && stage === 'bake' && state.heatPhase === 'cooling' && !reducedMotion) {
      fanBladesRef.current.rotation.x += clampedDt * 18;
    }
    if (breezeRef.current) {
      const blowing = stage === 'bake' && state.heatPhase === 'cooling';
      breezeRef.current.visible = blowing;
      if (blowing && !reducedMotion) {
        breezeRef.current.children.forEach((streak, i) => {
          const phase = (t * 1.8 + i * 0.33) % 1;
          streak.position.x = MathUtils.lerp(-2.4, 1.5, phase);
          streak.scale.setScalar(Math.sin(phase * Math.PI));
        });
      }
    }
  });

  const crumbColor = useMemo(() => new Color().lerpColors(rawCrumb, bakedCrumb, crustFactor), [rawCrumb, bakedCrumb, crustFactor]);

  return (
    <group>
      {/* Oven heating tray / base */}
      <mesh position={[0, 0.09, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.8, 0.18, 4.4]} />
        <meshStandardMaterial color="#495057" metalness={0.4} roughness={0.45} />
      </mesh>
      {/* Baking parchment */}
      <mesh position={[0, 0.19, 0]} receiveShadow>
        <boxGeometry args={[4.1, 0.02, 3.7]} />
        <meshStandardMaterial color="#f8f4ea" roughness={0.9} />
      </mesh>

      {/* Oven heater bars visible at sides in bake stage */}
      {stage === 'bake' && (
        <group position={[0, 0.06, 0]}>
          {[-2.55, 2.55].map((x, i) => (
            <mesh key={i} position={[x, 0.22, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.09, 0.09, 3.8, 12]} />
              <meshStandardMaterial
                ref={i === 0 ? heaterMatRef : undefined}
                color="#6b2b2b"
                emissive="#ff4500"
                emissiveIntensity={state.heatPhase === 'baking' || state.heatPhase === 'baked' ? 0.95 : 0}
                roughness={0.4}
              />
            </mesh>
          ))}
        </group>
      )}

      {/* Mini blue desk fan (Webtoon p4 cut 1!) visible during cooling / cooled */}
      {stage === 'bake' && (state.heatPhase === 'cooling' || state.heatPhase === 'cooled') && (
        <group position={[-3.35, 0, 0.1]}>
          <mesh position={[0, 0.08, 0]} castShadow>
            <cylinderGeometry args={[0.45, 0.52, 0.16, 20]} />
            <meshStandardMaterial color="#4dabf7" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.62, 0]} castShadow>
            <cylinderGeometry args={[0.1, 0.12, 0.95, 14]} />
            <meshStandardMaterial color="#74c0fc" roughness={0.4} />
          </mesh>
          <mesh position={[0.05, 1.15, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.62, 0.06, 10, 26]} />
            <meshStandardMaterial color="#339af0" roughness={0.35} />
          </mesh>
          <group ref={fanBladesRef} position={[0.1, 1.15, 0]}>
            {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((ang, i) => (
              <mesh key={i} rotation={[ang, 0, 0]}>
                <boxGeometry args={[0.06, 0.95, 0.2]} />
                <meshStandardMaterial color="#a5d8ff" roughness={0.35} />
              </mesh>
            ))}
          </group>
        </group>
      )}

      {/* Cool breeze streaks while cooling */}
      <group ref={breezeRef} visible={false}>
        {[-0.7, 0.0, 0.7].map((z, i) => (
          <mesh key={i} position={[-1.5, 0.95 + (i % 2) * 0.2, z]} rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.05, 0.65, 6, 10]} />
            <meshStandardMaterial color="#74c0fc" transparent opacity={0.65} roughness={0.3} depthWrite={false} />
          </mesh>
        ))}
      </group>

      {/* Square toast bread slice */}
      <group position={[0, 0.34, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[3.15, 0.28, 3.15]} />
          <meshStandardMaterial ref={crustMatRef} color="#c98e4b" roughness={0.78} />
        </mesh>
        <mesh position={[0, 0.02, 0]} receiveShadow>
          <boxGeometry args={[2.82, 0.28, 2.82]} />
          <meshStandardMaterial color={crumbColor} roughness={0.85} />
        </mesh>
      </group>

      {/* Layer 1: Tomato sauce spread (grows smoothly as spoon swirls) */}
      {showSauce && (
        <mesh ref={sauceMeshRef} position={[0, 0.51, 0]} receiveShadow>
          <boxGeometry args={[2.52, 0.05, 2.52]} />
          <meshStandardMaterial color="#c92a2a" roughness={0.32} />
        </mesh>
      )}

      {/* Animated 3D spreading spoon (visible while sauce spreads) */}
      <group ref={spoonRef} visible={false}>
        <mesh position={[0, 0, 0]} castShadow>
          <sphereGeometry args={[0.24, 16, 12]} />
          <meshStandardMaterial color="#c92a2a" roughness={0.3} />
        </mesh>
        <mesh position={[0.45, 0.45, 0]} rotation={[0, 0, -0.75]} castShadow>
          <cylinderGeometry args={[0.055, 0.07, 1.25, 12]} />
          <meshStandardMaterial color="#d8b98a" roughness={0.65} />
        </mesh>
      </group>

      {/* Layer 2: Sliced cherry tomatoes (parabolic drop-in) */}
      {showTomato && (
        <group ref={tomatoGroupRef}>
          {TOMATO_TARGETS.map(([x, z], i) => (
            <group key={i} position={[x, 0.57, z]}>
              <mesh castShadow receiveShadow>
                <cylinderGeometry args={[0.31, 0.31, 0.09, 20]} />
                <meshStandardMaterial color={hasBaked ? '#bf2d22' : '#e04235'} roughness={0.3} />
              </mesh>
              <mesh position={[0, 0.05, 0]}>
                <cylinderGeometry args={[0.21, 0.21, 0.015, 16]} />
                <meshStandardMaterial color="#f58a7a" roughness={0.4} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* Layer 3: Sliced green bell pepper rings (parabolic spin-in) */}
      {showPepper && (
        <group ref={pepperGroupRef}>
          {PEPPER_TARGETS.map(([x, z], i) => (
            <mesh key={i} position={[x, 0.6, z]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
              <torusGeometry args={[0.28, 0.07, 10, 20]} />
              <meshStandardMaterial color={hasBaked ? '#237a35' : '#2f9e44'} roughness={0.35} />
            </mesh>
          ))}
        </group>
      )}

      {/* Layer 4: Shredded cheese (sprinkles down from above, fades into melted blanket on bake) */}
      {showCheese && meltFactor < 0.85 && (
        <group ref={cheeseGroupRef} position={[0, 0.66 - meltFactor * 0.05, 0]} scale={[1, 1 - meltFactor * 0.65, 1]}>
          {CHEESE_STRANDS.map((s, i) => (
            <mesh key={i} position={[s.x, 0, s.z]} rotation={[0, s.rot, 0]} castShadow>
              <boxGeometry args={[s.len, 0.08, 0.14]} />
              <meshStandardMaterial color="#fff3bf" roughness={0.55} />
            </mesh>
          ))}
        </group>
      )}

      {/* Melted / re-solidified cheese blanket during & after baking */}
      {showCheese && meltFactor > 0.15 && (
        <mesh
          ref={meltedCheeseRef}
          position={[0, 0.64, 0]}
          scale={[0.72 + meltFactor * 0.28, 0.4 + meltFactor * 0.6, 0.72 + meltFactor * 0.28]}
          castShadow
          receiveShadow
        >
          <cylinderGeometry args={[1.38, 1.46, 0.12, 28]} />
          <meshStandardMaterial ref={meltedCheeseMatRef} color="#f7c948" roughness={0.18} transparent opacity={Math.min(0.94, meltFactor)} />
        </mesh>
      )}

      {/* Sizzling cheese bubbles while hot */}
      <group ref={bubblesRef} visible={false}>
        {CHEESE_BUBBLES.map(([x, z, r], i) => (
          <mesh key={i} position={[x, 0.71, z]}>
            <sphereGeometry args={[r, 12, 10]} />
            <meshStandardMaterial color="#ffe066" roughness={0.16} />
          </mesh>
        ))}
      </group>

      {/* Side ingredient prep tray in assemble stage (clickable!) */}
      {stage === 'assemble' && (
        <group position={[3.6, 0, 0]}>
          {!state.sauceAdded && (
            <group
              position={[0, 0.28, -1.4]}
              onClick={(e) => {
                e.stopPropagation();
                onAction?.('add-sauce');
              }}
            >
              <mesh castShadow>
                <cylinderGeometry args={[0.55, 0.42, 0.5, 20]} />
                <meshStandardMaterial color="#f5f7fa" roughness={0.4} />
              </mesh>
              <mesh position={[0, 0.18, 0]}>
                <cylinderGeometry args={[0.48, 0.48, 0.16, 20]} />
                <meshStandardMaterial color="#c92a2a" roughness={0.3} />
              </mesh>
            </group>
          )}
          {!state.tomatoAdded && (
            <group
              position={[0, 0.16, -0.35]}
              onClick={(e) => {
                e.stopPropagation();
                onAction?.('add-tomato');
              }}
            >
              <mesh castShadow>
                <cylinderGeometry args={[0.52, 0.42, 0.26, 20]} />
                <meshStandardMaterial color="#f5f7fa" roughness={0.4} />
              </mesh>
              <mesh position={[0, 0.14, 0]} castShadow>
                <cylinderGeometry args={[0.38, 0.38, 0.12, 20]} />
                <meshStandardMaterial color="#e04235" roughness={0.3} />
              </mesh>
            </group>
          )}
          {!state.pepperAdded && (
            <group
              position={[0, 0.16, 0.65]}
              onClick={(e) => {
                e.stopPropagation();
                onAction?.('add-pepper');
              }}
            >
              <mesh castShadow>
                <cylinderGeometry args={[0.52, 0.42, 0.26, 20]} />
                <meshStandardMaterial color="#f5f7fa" roughness={0.4} />
              </mesh>
              <mesh position={[0, 0.16, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <torusGeometry args={[0.32, 0.085, 10, 20]} />
                <meshStandardMaterial color="#2f9e44" roughness={0.35} />
              </mesh>
            </group>
          )}
          {!state.cheeseAdded && (
            <group
              position={[0, 0.16, 1.65]}
              onClick={(e) => {
                e.stopPropagation();
                onAction?.('add-cheese');
              }}
            >
              <mesh castShadow>
                <cylinderGeometry args={[0.56, 0.44, 0.26, 20]} />
                <meshStandardMaterial color="#f5f7fa" roughness={0.4} />
              </mesh>
              <mesh position={[0, 0.24, 0]} castShadow>
                <coneGeometry args={[0.48, 0.36, 16]} />
                <meshStandardMaterial color="#fff3bf" roughness={0.55} />
              </mesh>
            </group>
          )}
        </group>
      )}

      {/* Gentle steam puffs while hot */}
      <group ref={steamRef} visible={false}>
        {[-0.6, 0.0, 0.65].map((x, i) => (
          <mesh key={i} position={[x, 1.2 + i * 0.2, (i - 1) * 0.35]}>
            <sphereGeometry args={[0.22, 12, 10]} />
            <meshStandardMaterial color="#ffffff" transparent opacity={0.38} roughness={1} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/**
 * Interactive 3D Cooking Workspace (lazy chunk). Supports orbit/zoom, WebGL context-loss recovery,
 * and stage-specific 3D cooking animations (knife chopping, spoon spreading, parabolic toppings,
 * cheese sprinkling, oven baking & fan cooling).
 */
export default function CookingWorkspace(props: CookingWorkspaceProps) {
  const {
    quality = 'auto',
    contrast = 'normal',
    reducedMotion = false,
    onWebglUnavailable,
    onContextLost,
    onContextRestored,
    onReady,
    className,
  } = props;
  const [webgl] = useState(() => hasWebGL());
  const controls = useRef<CameraControls>(null);
  const root = useRef<RootState | null>(null);
  const [ready, setReady] = useState(false);
  const [autoDrop, setAutoDrop] = useState<{ quality: ResolvedQuality; fps: number } | null>(null);
  const resolved: ResolvedQuality = quality === 'auto' ? (autoDrop?.quality ?? 'high') : quality;
  const profile = qualityProfile(resolved);

  const invalidate = useCallback(() => root.current?.invalidate(), []);

  useEffect(() => {
    if (!webgl) onWebglUnavailable?.();
  }, [webgl, onWebglUnavailable]);

  useEffect(() => {
    const canvas = root.current?.gl.domElement;
    if (!ready || !canvas) return;
    return watchContextLoss(canvas, {
      onLost: () => onContextLost?.(),
      onRestored: () => onContextRestored?.(),
      onGiveUp: () => onWebglUnavailable?.(),
      invalidate,
    });
  }, [ready, onContextLost, onContextRestored, onWebglUnavailable, invalidate]);

  useEffect(() => {
    invalidate();
  }, [props.dish, props.stage, props.state, contrast, resolved, invalidate]);

  if (!webgl) return null;

  return (
    <div className={className} style={{ width: '100%', height: '100%' }}>
      <Canvas
        frameloop={reducedMotion ? 'demand' : 'always'}
        dpr={typeof profile.dpr === 'number' ? profile.dpr : [profile.dpr[0], profile.dpr[1]]}
        shadows={profile.shadows}
        camera={{ position: [0.3, 6.0, 7.4], fov: 38, near: 0.1, far: 120 }}
        gl={{ antialias: profile.antialias, powerPreference: 'high-performance' }}
        onCreated={(r) => {
          root.current = r;
          setReady(true);
          onReady?.();
        }}
      >
        <WorkspaceScene controlsRef={controls} contrast={contrast} shadows={profile.shadows} />
        {quality === 'auto' && !autoDrop && (
          <QualityGovernor
            onResolve={(q, fps) => {
              if (q === 'low') setAutoDrop({ quality: q, fps });
            }}
          />
        )}
        {props.dish === 'mini-pizza' ? (
          props.stage === 'prep' ? (
            <PrepScene state={props.state} onAction={props.onAction} reducedMotion={reducedMotion} />
          ) : (
            <PizzaTrayScene stage={props.stage} state={props.state} onAction={props.onAction} reducedMotion={reducedMotion} />
          )
        ) : props.dish === 'egg-soup' ? (
          <EggSoupScene stage={props.stage} state={props.state} onAction={props.onAction} reducedMotion={reducedMotion} />
        ) : (
          <KoreanDishesScene dish={props.dish} stage={props.stage} state={props.state} reducedMotion={reducedMotion} />
        )}
      </Canvas>
    </div>
  );
}
