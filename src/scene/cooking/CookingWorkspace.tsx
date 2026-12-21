import type { CameraControls } from '@react-three/drei';
import { Canvas, useFrame, type RootState } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Color, type Group, type Mesh, type MeshStandardMaterial } from 'three';
import { watchContextLoss } from '../context-loss';
import { qualityProfile, type ResolvedQuality } from '../quality';
import { QualityGovernor } from '../QualityGovernor';
import { hasWebGL } from '../webgl';
import { WorkspaceScene } from '../WorkspaceScene';
import type { MiniPizzaStage } from './cooking-src';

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

export interface CookingWorkspaceProps {
  readonly stage: MiniPizzaStage;
  readonly state: MiniPizzaState;
  readonly onAction?: (action: 'slice-tomato' | 'slice-pepper' | 'add-sauce' | 'add-tomato' | 'add-pepper' | 'add-cheese') => void;
  readonly quality?: 'auto' | 'low' | 'high';
  readonly contrast?: 'normal' | 'high';
  readonly reducedMotion?: boolean;
  readonly onWebglUnavailable?: () => void;
  readonly onContextLost?: () => void;
  readonly onContextRestored?: () => void;
  readonly onReady?: () => void;
  readonly className?: string;
}

const TOMATO_POSITIONS: readonly [number, number][] = [
  [-0.85, -0.55],
  [0.75, -0.6],
  [-0.55, 0.7],
  [0.7, 0.65],
  [0.05, 0.05],
];

const PEPPER_POSITIONS: readonly [number, number][] = [
  [-0.8, 0.15],
  [0.85, 0.05],
  [0.0, -0.75],
  [0.1, 0.78],
];

const CHEESE_STRANDS: readonly { x: number; z: number; rot: number; len: number }[] = [
  { x: -0.95, z: -0.8, rot: 0.4, len: 0.55 },
  { x: -0.4, z: -0.9, rot: -0.3, len: 0.6 },
  { x: 0.25, z: -0.85, rot: 0.8, len: 0.5 },
  { x: 0.9, z: -0.75, rot: -0.6, len: 0.55 },
  { x: -1.0, z: -0.2, rot: 1.1, len: 0.52 },
  { x: -0.35, z: -0.25, rot: -0.8, len: 0.62 },
  { x: 0.35, z: -0.2, rot: 0.25, len: 0.58 },
  { x: 0.95, z: -0.15, rot: -1.1, len: 0.52 },
  { x: -0.9, z: 0.45, rot: -0.4, len: 0.56 },
  { x: -0.25, z: 0.4, rot: 0.9, len: 0.6 },
  { x: 0.4, z: 0.45, rot: -0.2, len: 0.58 },
  { x: 0.9, z: 0.5, rot: 0.7, len: 0.5 },
  { x: -0.6, z: 0.92, rot: 0.15, len: 0.55 },
  { x: 0.15, z: 0.9, rot: -0.5, len: 0.58 },
  { x: 0.7, z: 0.88, rot: 0.55, len: 0.5 },
  { x: 0.0, z: 0.1, rot: -0.95, len: 0.6 },
];

/** Wooden cutting board + interactive tomato/pepper slicing in 3D. */
function PrepScene({ state, onAction, reducedMotion }: { state: MiniPizzaState; onAction?: CookingWorkspaceProps['onAction']; reducedMotion: boolean }) {
  const knifeRef = useRef<Group>(null);
  const chopAnim = useRef(0);
  const prevSliced = useRef({ t: state.tomatoSliced, p: state.pepperSliced });

  useEffect(() => {
    if (state.tomatoSliced !== prevSliced.current.t || state.pepperSliced !== prevSliced.current.p) {
      if (state.tomatoSliced || state.pepperSliced) chopAnim.current = 1;
      prevSliced.current = { t: state.tomatoSliced, p: state.pepperSliced };
    }
  }, [state.tomatoSliced, state.pepperSliced]);

  useFrame((_, dt) => {
    const k = knifeRef.current;
    if (!k) return;
    if (chopAnim.current > 0 && !reducedMotion) {
      chopAnim.current = Math.max(0, chopAnim.current - dt * 2.6);
      const swing = Math.sin(chopAnim.current * Math.PI * 2) * 0.45;
      k.position.y = 0.55 + Math.max(0, swing);
      k.rotation.z = -swing * 0.35;
    } else {
      k.position.y = 0.42;
      k.rotation.z = 0;
    }
  });

  return (
    <group>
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
                {/* Green stem star */}
                <mesh position={[0, 0.37, 0]}>
                  <cylinderGeometry args={[0.06, 0.14, 0.08, 6]} />
                  <meshStandardMaterial color="#2f7d32" roughness={0.6} />
                </mesh>
              </group>
            ))}
          </>
        ) : (
          <>
            {([
              [-0.75, -0.55],
              [-0.05, -0.5],
              [0.65, -0.45],
              [-0.55, 0.35],
              [0.15, 0.4],
              [0.75, 0.35],
            ] as const).map(([x, z], i) => (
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
          </>
        )}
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
          <>
            {([
              [-0.55, -0.45],
              [0.4, -0.4],
              [-0.4, 0.45],
              [0.5, 0.4],
            ] as const).map(([x, z], i) => (
              <mesh key={i} position={[x, 0.09, z]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
                <torusGeometry args={[0.34, 0.085, 10, 22]} />
                <meshStandardMaterial color="#2f9e44" roughness={0.35} />
              </mesh>
            ))}
          </>
        )}
      </group>

      {/* Safe kid-friendly kitchen knife resting at back of board */}
      <group ref={knifeRef} position={[-0.2, 0.42, -1.42]} rotation={[0, 0.06, 0]}>
        <mesh position={[-0.6, 0, 0]} castShadow>
          <boxGeometry args={[2.1, 0.06, 0.48]} />
          <meshStandardMaterial color="#cfd6de" metalness={0.55} roughness={0.28} />
        </mesh>
        <mesh position={[0.95, 0, 0]} castShadow>
          <boxGeometry args={[1.05, 0.16, 0.28]} />
          <meshStandardMaterial color="#2f6fd6" roughness={0.55} />
        </mesh>
      </group>

      {/* Small bowl of red tomato sauce next to board */}
      <group position={[-3.35, 0, -1.25]}>
        <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.85, 0.62, 0.7, 24]} />
          <meshStandardMaterial color="#f5f7fa" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.56, 0]}>
          <cylinderGeometry args={[0.74, 0.74, 0.12, 24]} />
          <meshStandardMaterial color="#c92a2a" roughness={0.3} />
        </mesh>
      </group>
    </group>
  );
}

/** Bread mini pizza assembly & baking/cooling 3D model. */
function PizzaTrayScene({
  stage,
  state,
  onAction,
  reducedMotion,
}: {
  stage: 'assemble' | 'bake';
  state: MiniPizzaState;
  onAction?: CookingWorkspaceProps['onAction'];
  reducedMotion: boolean;
}) {
  const crustMatRef = useRef<MeshStandardMaterial>(null);
  const meltedCheeseRef = useRef<Mesh>(null);
  const meltedCheeseMatRef = useRef<MeshStandardMaterial>(null);
  const heaterMatRef = useRef<MeshStandardMaterial>(null);
  const steamRef = useRef<Group>(null);

  const showSauce = stage === 'bake' || state.sauceAdded;
  const showTomato = stage === 'bake' || state.tomatoAdded;
  const showPepper = stage === 'bake' || state.pepperAdded;
  const showCheese = stage === 'bake' || state.cheeseAdded;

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

  useFrame((clockState) => {
    const t = clockState.clock.elapsedTime;
    if (crustMatRef.current) {
      crustMatRef.current.color.lerpColors(rawCrust, bakedCrust, crustFactor);
    }
    if (meltedCheeseMatRef.current) {
      meltedCheeseMatRef.current.color.lerpColors(meltedGold, cooledCheese, cool);
      // Melted cheese is glossy & stretchy; cooled cheese becomes firmer & more matte.
      meltedCheeseMatRef.current.roughness = 0.18 + cool * 0.44;
    }
    if (meltedCheeseRef.current && !reducedMotion) {
      const bubble = state.heatPhase === 'baking' || state.heatPhase === 'baked' ? Math.sin(t * 5) * 0.012 : 0;
      meltedCheeseRef.current.position.y = 0.64 + bubble;
    }
    if (heaterMatRef.current) {
      const glow = state.heatPhase === 'baking' || state.heatPhase === 'baked' ? 0.9 : 0;
      heaterMatRef.current.emissiveIntensity = glow;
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

      {/* Oven heater bars visible at back/sides in bake stage */}
      {stage === 'bake' && (
        <group position={[0, 0.06, 0]}>
          {[-2.55, 2.55].map((x, i) => (
            <mesh key={i} position={[x, 0.22, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.09, 0.09, 3.8, 12]} />
              <meshStandardMaterial ref={i === 0 ? heaterMatRef : undefined} color="#6b2b2b" emissive="#ff4500" emissiveIntensity={state.heatPhase === 'baking' || state.heatPhase === 'baked' ? 0.9 : 0} roughness={0.4} />
            </mesh>
          ))}
        </group>
      )}

      {/* Square toast bread slice: crust frame + soft interior */}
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

      {/* Layer 1: Tomato sauce spread */}
      {showSauce && (
        <mesh position={[0, 0.51, 0]} receiveShadow>
          <boxGeometry args={[2.52, 0.05, 2.52]} />
          <meshStandardMaterial color="#c92a2a" roughness={0.35} />
        </mesh>
      )}

      {/* Layer 2: Sliced cherry tomatoes */}
      {showTomato &&
        TOMATO_POSITIONS.map(([x, z], i) => (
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

      {/* Layer 3: Sliced green bell pepper rings */}
      {showPepper &&
        PEPPER_POSITIONS.map(([x, z], i) => (
          <mesh key={i} position={[x, 0.6, z]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
            <torusGeometry args={[0.28, 0.07, 10, 20]} />
            <meshStandardMaterial color={hasBaked ? '#237a35' : '#2f9e44'} roughness={0.35} />
          </mesh>
        ))}

      {/* Layer 4: Shredded cheese (fades into melted cheese sheet as heat rises) */}
      {showCheese && meltFactor < 0.85 && (
        <group position={[0, 0.66 - meltFactor * 0.05, 0]} scale={[1, 1 - meltFactor * 0.65, 1]}>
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
        <mesh ref={meltedCheeseRef} position={[0, 0.64, 0]} scale={[0.72 + meltFactor * 0.28, 0.4 + meltFactor * 0.6, 0.72 + meltFactor * 0.28]} castShadow receiveShadow>
          <cylinderGeometry args={[1.38, 1.46, 0.12, 28]} />
          <meshStandardMaterial ref={meltedCheeseMatRef} color="#f7c948" roughness={0.2} transparent opacity={Math.min(0.92, meltFactor)} />
        </mesh>
      )}

      {/* Side ingredient tray in assemble stage (clickable!) */}
      {stage === 'assemble' && (
        <group position={[3.8, 0, 0]}>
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
            <mesh
              position={[0, 0.14, -0.35]}
              castShadow
              onClick={(e) => {
                e.stopPropagation();
                onAction?.('add-tomato');
              }}
            >
              <cylinderGeometry args={[0.42, 0.42, 0.18, 20]} />
              <meshStandardMaterial color="#e04235" roughness={0.3} />
            </mesh>
          )}
          {!state.pepperAdded && (
            <mesh
              position={[0, 0.14, 0.65]}
              rotation={[Math.PI / 2, 0, 0]}
              castShadow
              onClick={(e) => {
                e.stopPropagation();
                onAction?.('add-pepper');
              }}
            >
              <torusGeometry args={[0.35, 0.09, 10, 20]} />
              <meshStandardMaterial color="#2f9e44" roughness={0.35} />
            </mesh>
          )}
          {!state.cheeseAdded && (
            <mesh
              position={[0, 0.22, 1.65]}
              castShadow
              onClick={(e) => {
                e.stopPropagation();
                onAction?.('add-cheese');
              }}
            >
              <coneGeometry args={[0.55, 0.42, 16]} />
              <meshStandardMaterial color="#fff3bf" roughness={0.55} />
            </mesh>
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
 * and stage-specific 3D cooking interactions (prep slicing, topping assembly, oven baking & cooling).
 */
export default function CookingWorkspace({
  stage,
  state,
  onAction,
  quality = 'auto',
  contrast = 'normal',
  reducedMotion = false,
  onWebglUnavailable,
  onContextLost,
  onContextRestored,
  onReady,
  className,
}: CookingWorkspaceProps) {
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
  }, [stage, state, contrast, resolved, invalidate]);

  if (!webgl) return null;

  const animating = stage === 'prep' || state.heatPhase === 'baking' || state.heatPhase === 'baked' || state.heatPhase === 'cooling';

  return (
    <div className={className} style={{ width: '100%', height: '100%' }}>
      <Canvas
        frameloop={animating && !reducedMotion ? 'always' : 'demand'}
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
        {stage === 'prep' ? (
          <PrepScene state={state} onAction={onAction} reducedMotion={reducedMotion} />
        ) : (
          <PizzaTrayScene stage={stage} state={state} onAction={onAction} reducedMotion={reducedMotion} />
        )}
      </Canvas>
    </div>
  );
}
