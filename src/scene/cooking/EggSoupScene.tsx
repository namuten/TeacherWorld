import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { Color, MathUtils, type Group, type Mesh, type MeshStandardMaterial } from 'three';
import type { EggSoupStage } from './cooking-src';

export interface EggSoupState {
  /** Prep stage */
  readonly scallionSliced: boolean;
  readonly eggWhisked: boolean;
  /** Boil stage */
  readonly sauteed: boolean;
  readonly waterAdded: boolean;
  readonly seasoned: boolean;
  /** 0 (room 22°C) .. 1 (boiling 100°C) */
  readonly boilProgress: number;
  /** Pour stage: idle -> pouring -> waiting (20s) -> stirred-fluffy | stirred-cloudy */
  readonly pourPhase: 'idle' | 'pouring' | 'waiting' | 'fluffy' | 'cloudy';
  /** 0 .. 20 simulated seconds after pouring egg */
  readonly waitSeconds: number;
  readonly saltAdded: boolean;
}

export type EggSoupAction =
  | 'slice-scallion'
  | 'whisk-egg'
  | 'saute-scallion'
  | 'add-water'
  | 'season-broth'
  | 'pour-egg'
  | 'stir-now'
  | 'stir-after-wait'
  | 'add-salt';

const SCALLION_RINGS: readonly [number, number, number][] = [
  [-0.95, -0.35, 0],
  [-0.55, -0.1, 0.2],
  [-0.15, -0.4, -0.15],
  [0.25, -0.05, 0.3],
  [0.65, -0.35, -0.25],
  [-0.75, 0.35, 0.1],
  [-0.3, 0.42, -0.2],
  [0.15, 0.38, 0.25],
  [0.6, 0.3, -0.1],
  [0.95, 0.05, 0.15],
];

const POT_SCALLIONS: readonly [number, number][] = [
  [-0.75, -0.45],
  [-0.2, -0.65],
  [0.55, -0.5],
  [-0.85, 0.2],
  [-0.1, 0.1],
  [0.7, 0.15],
  [-0.45, 0.65],
  [0.35, 0.6],
];

const EGG_CLOUDS: readonly [number, number, number][] = [
  [-0.65, -0.3, 0.34],
  [0.1, -0.55, 0.38],
  [0.68, -0.15, 0.32],
  [-0.4, 0.45, 0.36],
  [0.42, 0.48, 0.34],
  [0.0, 0.05, 0.42],
  [-0.82, 0.18, 0.26],
  [0.65, -0.58, 0.28],
];

const BURST_DIRS: readonly [number, number, number][] = [
  [-0.8, 1.1, -0.5],
  [0.8, 1.2, -0.4],
  [-0.5, 1.3, 0.65],
  [0.7, 1.0, 0.6],
  [0.0, 1.35, -0.75],
];

const easeOutCubic = (t: number) => 1 - Math.pow(1 - MathUtils.clamp(t, 0, 1), 3);
const easeOutBack = (t: number) => {
  const x = MathUtils.clamp(t, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};

/** Stage 1: Chopping scallion with vertical knife edge + whisking 2 eggs in glass bowl. */
function EggSoupPrep({
  state,
  onAction,
  reducedMotion,
}: {
  state: EggSoupState;
  onAction?: (a: EggSoupAction) => void;
  reducedMotion: boolean;
}) {
  const boardRef = useRef<Group>(null);
  const knifeRef = useRef<Group>(null);
  const knifePitchRef = useRef<Group>(null);
  const knifeRollRef = useRef<Group>(null);
  const ringsRef = useRef<Group>(null);
  const burstRef = useRef<Group>(null);
  const chopsticksRef = useRef<Group>(null);
  const whiskLiquidRef = useRef<Mesh>(null);
  const scallionHintRef = useRef<Mesh>(null);
  const bowlHintRef = useRef<Mesh>(null);

  const knifeAnim = useRef(0);
  const ringAnim = useRef(state.scallionSliced ? 1 : 0);
  const whiskAnim = useRef(state.eggWhisked ? 1 : 0);
  const prev = useRef({ s: state.scallionSliced, e: state.eggWhisked });

  useEffect(() => {
    if (state.scallionSliced && !prev.current.s) {
      ringAnim.current = reducedMotion ? 1 : 0;
      knifeAnim.current = reducedMotion ? 0 : 0.001;
    } else if (!state.scallionSliced) {
      ringAnim.current = 0;
      knifeAnim.current = 0;
    }
    if (state.eggWhisked && !prev.current.e) {
      whiskAnim.current = reducedMotion ? 1 : 0.001;
    } else if (!state.eggWhisked) {
      whiskAnim.current = 0;
    }
    prev.current = { s: state.scallionSliced, e: state.eggWhisked };
  }, [state.scallionSliced, state.eggWhisked, reducedMotion]);

  useFrame((clockState, dt) => {
    const cdt = Math.min(dt, 0.05);
    const elapsed = clockState.clock.elapsedTime;

    if (scallionHintRef.current) {
      scallionHintRef.current.visible = !state.scallionSliced;
      scallionHintRef.current.scale.setScalar(reducedMotion ? 1 : 1 + Math.sin(elapsed * 3.4) * 0.06);
    }
    if (bowlHintRef.current) {
      bowlHintRef.current.visible = !state.eggWhisked;
      bowlHintRef.current.scale.setScalar(reducedMotion ? 1 : 1 + Math.sin(elapsed * 3.4 + 1.2) * 0.06);
    }

    // Knife chops scallion vertically with sharp edge (-Y).
    const k = knifeRef.current;
    const kp = knifePitchRef.current;
    const kr = knifeRollRef.current;
    if (k && kp && kr) {
      if (knifeAnim.current > 0 && !reducedMotion) {
        knifeAnim.current += cdt * 1.1;
        const kt = knifeAnim.current;
        const tx = -1.2;
        const tz = 0.25;
        if (kt < 0.16) {
          const p = easeOutCubic(kt / 0.16);
          k.position.set(MathUtils.lerp(-1.2, tx - 0.7, p), MathUtils.lerp(0.36, 1.3, p), MathUtils.lerp(-1.35, tz, p));
          k.rotation.set(0, MathUtils.lerp(0.05, -Math.PI / 2, p), 0);
          kp.rotation.set(0, 0, MathUtils.lerp(0, 0.24, p));
          kr.rotation.set(MathUtils.lerp(0, Math.PI / 2, p), 0, 0);
        } else if (kt < 0.8) {
          const phase = ((kt - 0.16) / 0.64) * 4;
          const idx = Math.floor(phase);
          const local = phase % 1;
          const down = Math.sin(local * Math.PI);
          k.position.set(tx - 0.7 + idx * 0.45, 1.22 - down * 0.68, tz);
          k.rotation.set(0, -Math.PI / 2, 0);
          kp.rotation.set(0, 0, 0.26 - down * 0.24);
          kr.rotation.set(Math.PI / 2, 0, 0);
          if (boardRef.current) boardRef.current.position.y = down > 0.85 ? -0.024 : 0;
        } else if (kt < 1.0) {
          const p = easeOutCubic((kt - 0.8) / 0.2);
          k.position.set(MathUtils.lerp(tx + 0.65, -1.2, p), MathUtils.lerp(1.22, 0.36, p), MathUtils.lerp(tz, -1.35, p));
          k.rotation.set(0, MathUtils.lerp(-Math.PI / 2, 0.05, p), 0);
          kp.rotation.set(0, 0, MathUtils.lerp(0.22, 0, p));
          kr.rotation.set(MathUtils.lerp(Math.PI / 2, 0, p), 0, 0);
          if (boardRef.current) boardRef.current.position.y = 0;
        } else {
          knifeAnim.current = 0;
          k.position.set(-1.2, 0.36, -1.35);
          k.rotation.set(0, 0.05, 0);
          kp.rotation.set(0, 0, 0);
          kr.rotation.set(0, 0, 0);
          if (boardRef.current) boardRef.current.position.y = 0;
        }
      } else {
        k.position.set(-1.2, 0.36, -1.35);
        k.rotation.set(0, 0.05, 0);
        kp.rotation.set(0, 0, 0);
        kr.rotation.set(0, 0, 0);
        if (boardRef.current) boardRef.current.position.y = 0;
      }
    }

    if (state.scallionSliced && ringAnim.current < 1) {
      ringAnim.current = Math.min(1, ringAnim.current + cdt * 1.4);
    }
    if (ringsRef.current && state.scallionSliced) {
      const p = easeOutBack(MathUtils.clamp((ringAnim.current - 0.15) / 0.85, 0, 1));
      ringsRef.current.children.forEach((child, i) => {
        const target = SCALLION_RINGS[i];
        if (!target) return;
        const hop = Math.sin(MathUtils.clamp((ringAnim.current - 0.15) / 0.65, 0, 1) * Math.PI) * 0.25;
        child.position.set(target[0] * p, 0.07 + hop, target[1] * p);
        child.scale.setScalar(0.35 + p * 0.65);
      });
    }
    if (burstRef.current) {
      const active = state.scallionSliced && ringAnim.current > 0.12 && ringAnim.current < 0.82 && !reducedMotion;
      burstRef.current.visible = active;
      if (active) {
        const bp = (ringAnim.current - 0.12) / 0.7;
        burstRef.current.children.forEach((pMesh, i) => {
          const dir = BURST_DIRS[i];
          if (!dir) return;
          pMesh.position.set(dir[0] * bp, Math.max(0.05, dir[1] * bp - 1.5 * bp * bp), dir[2] * bp);
          pMesh.scale.setScalar(Math.max(0.01, 1 - bp));
        });
      }
    }

    // Whisking chopsticks swirling rapidly inside the glass bowl.
    if (state.eggWhisked && whiskAnim.current > 0 && whiskAnim.current < 1) {
      whiskAnim.current = Math.min(1, whiskAnim.current + cdt * 0.95);
    }
    if (chopsticksRef.current) {
      const whisking = state.eggWhisked && whiskAnim.current < 0.99 && !reducedMotion;
      if (whisking) {
        const ang = whiskAnim.current * Math.PI * 10;
        chopsticksRef.current.position.set(Math.cos(ang) * 0.32, 0.95, Math.sin(ang) * 0.32);
        chopsticksRef.current.rotation.set(0.18, -ang, 0.22);
      } else {
        chopsticksRef.current.position.set(0.75, 0.85, -0.55);
        chopsticksRef.current.rotation.set(0.35, 0.4, -0.75);
      }
    }
    if (whiskLiquidRef.current && state.eggWhisked) {
      const sp = easeOutCubic(whiskAnim.current);
      whiskLiquidRef.current.scale.set(0.65 + sp * 0.35, 1, 0.65 + sp * 0.35);
    }
  });

  return (
    <group>
      {/* Left: Wooden cutting board with green onion (대파) */}
      <group ref={boardRef} position={[-1.2, 0, 0]}>
        <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
          <boxGeometry args={[4.4, 0.28, 3.6]} />
          <meshStandardMaterial color="#d9b382" roughness={0.75} />
        </mesh>

        <mesh ref={scallionHintRef} position={[0, 0.29, 0.15]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.1, 1.2, 32]} />
          <meshBasicMaterial color="#2f9e44" transparent opacity={0.45} />
        </mesh>

        <group
          position={[0, 0.28, 0.15]}
          onClick={(e) => {
            e.stopPropagation();
            if (!state.scallionSliced) onAction?.('slice-scallion');
          }}
        >
          {!state.scallionSliced ? (
            <group position={[0, 0.18, 0]} rotation={[0, 0, Math.PI / 2]}>
              {/* White root stalk */}
              <mesh position={[0, 0.85, 0]} castShadow>
                <cylinderGeometry args={[0.16, 0.18, 1.25, 16]} />
                <meshStandardMaterial color="#f1f5ec" roughness={0.55} />
              </mesh>
              {/* Green upper stalks */}
              <mesh position={[0, -0.45, 0]} castShadow>
                <cylinderGeometry args={[0.15, 0.16, 1.5, 16]} />
                <meshStandardMaterial color="#379e49" roughness={0.45} />
              </mesh>
              <mesh position={[0.08, -1.1, 0.06]} rotation={[0.1, 0, -0.12]} castShadow>
                <cylinderGeometry args={[0.1, 0.14, 0.85, 14]} />
                <meshStandardMaterial color="#2f8a3e" roughness={0.45} />
              </mesh>
            </group>
          ) : (
            <group ref={ringsRef}>
              {SCALLION_RINGS.map(([x, z, rot], i) => (
                <mesh key={i} position={[x, 0.07, z]} rotation={[Math.PI / 2, 0, rot]} castShadow>
                  <torusGeometry args={[0.16, 0.055, 8, 18]} />
                  <meshStandardMaterial color={i < 3 ? '#d8f0c8' : '#379e49'} roughness={0.4} />
                </mesh>
              ))}
            </group>
          )}
          <group ref={burstRef} visible={false}>
            {BURST_DIRS.map((_, i) => (
              <mesh key={i}>
                <boxGeometry args={[0.09, 0.09, 0.09]} />
                <meshStandardMaterial color="#51cf66" roughness={0.35} />
              </mesh>
            ))}
          </group>
        </group>

        {/* Vertical-edge kitchen knife */}
        <group ref={knifeRef} position={[0, 0.36, -1.35]} rotation={[0, 0.05, 0]}>
          <group ref={knifePitchRef}>
            <group ref={knifeRollRef}>
              <mesh position={[-0.55, 0, -0.02]} castShadow>
                <boxGeometry args={[1.95, 0.05, 0.4]} />
                <meshStandardMaterial color="#cfd6de" metalness={0.55} roughness={0.28} />
              </mesh>
              <mesh position={[-0.57, 0, 0.2]} castShadow>
                <boxGeometry args={[1.9, 0.025, 0.065]} />
                <meshStandardMaterial color="#eef2f6" metalness={0.8} roughness={0.14} />
              </mesh>
              <mesh position={[0.88, 0, -0.07]} castShadow>
                <boxGeometry args={[0.98, 0.15, 0.25]} />
                <meshStandardMaterial color="#2f6fd6" roughness={0.55} />
              </mesh>
            </group>
          </group>
        </group>
      </group>

      {/* Right: Glass bowl with 2 eggs + chopsticks */}
      <group
        position={[2.55, 0, 0.15]}
        onClick={(e) => {
          e.stopPropagation();
          if (!state.eggWhisked) onAction?.('whisk-egg');
        }}
      >
        <mesh ref={bowlHintRef} position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.28, 1.38, 32]} />
          <meshBasicMaterial color="#f59f00" transparent opacity={0.5} />
        </mesh>
        {/* Translucent glass mixing bowl */}
        <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.22, 0.88, 1.05, 28, 1, true]} />
          <meshStandardMaterial color="#e8f1f8" transparent opacity={0.48} roughness={0.15} side={2} />
        </mesh>
        <mesh position={[0, 0.06, 0]} receiveShadow>
          <cylinderGeometry args={[0.88, 0.88, 0.1, 24]} />
          <meshStandardMaterial color="#dce8f2" transparent opacity={0.65} roughness={0.2} />
        </mesh>

        {!state.eggWhisked ? (
          <>
            {/* Raw translucent egg whites + 2 yolks */}
            <mesh position={[0, 0.24, 0]}>
              <cylinderGeometry args={[0.92, 0.86, 0.24, 24]} />
              <meshStandardMaterial color="#f5f0d8" transparent opacity={0.65} roughness={0.2} />
            </mesh>
            <mesh position={[-0.32, 0.38, -0.08]} castShadow>
              <sphereGeometry args={[0.28, 18, 14]} />
              <meshStandardMaterial color="#f59f00" roughness={0.22} />
            </mesh>
            <mesh position={[0.3, 0.38, 0.12]} castShadow>
              <sphereGeometry args={[0.28, 18, 14]} />
              <meshStandardMaterial color="#f59f00" roughness={0.22} />
            </mesh>
          </>
        ) : (
          <mesh ref={whiskLiquidRef} position={[0, 0.34, 0]}>
            <cylinderGeometry args={[1.0, 0.88, 0.44, 26]} />
            <meshStandardMaterial color="#ffd43b" roughness={0.24} />
          </mesh>
        )}

        {/* Pair of wooden chopsticks */}
        <group ref={chopsticksRef} position={[0.75, 0.85, -0.55]} rotation={[0.35, 0.4, -0.75]}>
          <mesh position={[-0.06, 0.45, 0]} castShadow>
            <cylinderGeometry args={[0.032, 0.048, 2.0, 10]} />
            <meshStandardMaterial color="#b07d4f" roughness={0.65} />
          </mesh>
          <mesh position={[0.06, 0.45, 0]} castShadow>
            <cylinderGeometry args={[0.032, 0.048, 2.0, 10]} />
            <meshStandardMaterial color="#b07d4f" roughness={0.65} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/** Stages 2 & 3: Stainless pot on stove — sautéing scallion, pouring water, boiling, egg stream & 20s wait vs immediate stir! */
function EggSoupPot({
  stage,
  state,
  reducedMotion,
}: {
  stage: 'boil' | 'pour';
  state: EggSoupState;
  reducedMotion: boolean;
}) {
  const spatulaRef = useRef<Group>(null);
  const ladleRef = useRef<Group>(null);
  const eggBowlRef = useRef<Group>(null);
  const eggStreamRef = useRef<Mesh>(null);
  const brothMatRef = useRef<MeshStandardMaterial>(null);
  const bubblesRef = useRef<Group>(null);
  const steamRef = useRef<Group>(null);
  const cloudsRef = useRef<Group>(null);
  const saltRef = useRef<Group>(null);

  const sauteAnim = useRef(state.sauteed ? 1 : 0);
  const waterAnim = useRef(stage === 'pour' || state.waterAdded ? 1 : 0);
  const saltAnim = useRef(state.saltAdded ? 1 : 0);
  const prev = useRef({ s: state.sauteed, w: state.waterAdded, salt: state.saltAdded });

  useEffect(() => {
    if (state.sauteed && !prev.current.s) sauteAnim.current = reducedMotion ? 1 : 0;
    else if (!state.sauteed) sauteAnim.current = 0;

    if (state.waterAdded && !prev.current.w) waterAnim.current = reducedMotion ? 1 : 0;
    else if (!state.waterAdded && stage === 'boil') waterAnim.current = 0;

    if (state.saltAdded && !prev.current.salt) saltAnim.current = reducedMotion ? 1 : 0;
    else if (!state.saltAdded) saltAnim.current = 0;

    prev.current = { s: state.sauteed, w: state.waterAdded, salt: state.saltAdded };
  }, [stage, state.sauteed, state.waterAdded, state.saltAdded, reducedMotion]);

  const clearWater = useMemo(() => new Color('#d6ecf5'), []);
  const seasonedBroth = useMemo(() => new Color('#d4b26a'), []);
  const cloudyBroth = useMemo(() => new Color('#e8d58a'), []);

  const showScallions = stage === 'pour' || state.sauteed;
  const showWater = stage === 'pour' || state.waterAdded;
  const isBoiling = stage === 'pour' || (state.waterAdded && state.boilProgress > 0.35);
  const isSeasoned = stage === 'pour' || state.seasoned;
  const showFluffyClouds = stage === 'pour' && (state.pourPhase === 'waiting' || state.pourPhase === 'fluffy');
  const isCloudy = stage === 'pour' && state.pourPhase === 'cloudy';

  useFrame((clockState, dt) => {
    const cdt = Math.min(dt, 0.05);
    const t = clockState.clock.elapsedTime;

    if (state.sauteed && sauteAnim.current < 1) sauteAnim.current = Math.min(1, sauteAnim.current + cdt * 0.9);
    if (showWater && waterAnim.current < 1) waterAnim.current = Math.min(1, waterAnim.current + cdt * 1.1);
    if (state.saltAdded && saltAnim.current < 1) saltAnim.current = Math.min(1, saltAnim.current + cdt * 1.2);

    // Sautéing wooden spatula swirl in stage 2.
    if (spatulaRef.current) {
      const stirring = stage === 'boil' && state.sauteed && !state.waterAdded && sauteAnim.current < 0.99 && !reducedMotion;
      spatulaRef.current.visible = stirring;
      if (stirring) {
        const ang = sauteAnim.current * Math.PI * 5;
        spatulaRef.current.position.set(Math.cos(ang) * 0.55, 0.95, Math.sin(ang) * 0.55);
        spatulaRef.current.rotation.set(0.3, -ang, 0.25);
      }
    }

    // Broth colour: clear water -> amber soy broth -> opaque pale yellow if stirred immediately!
    if (brothMatRef.current) {
      if (isCloudy) {
        brothMatRef.current.color.copy(cloudyBroth);
        brothMatRef.current.opacity = 0.94;
      } else if (isSeasoned) {
        brothMatRef.current.color.copy(seasonedBroth);
        brothMatRef.current.opacity = 0.72;
      } else {
        brothMatRef.current.color.copy(clearWater);
        brothMatRef.current.opacity = 0.58;
      }
    }

    // Boiling bubbles + steam.
    if (bubblesRef.current) {
      bubblesRef.current.visible = isBoiling;
      if (isBoiling && !reducedMotion) {
        bubblesRef.current.children.forEach((b, i) => {
          const s = 0.5 + Math.abs(Math.sin(t * 6 + i * 1.4)) * 0.75;
          b.scale.setScalar(s);
        });
      }
    }
    if (steamRef.current) {
      const steaming = isBoiling || (stage === 'boil' && state.sauteed);
      steamRef.current.visible = steaming;
      if (steaming && !reducedMotion) {
        steamRef.current.children.forEach((p, i) => {
          const phase = (t * 0.85 + i * 0.34) % 1;
          p.position.y = 1.65 + phase * 1.45;
          p.scale.setScalar(0.5 + phase * 0.75);
        });
      }
    }

    // Pouring egg bowl tilt & thin golden stream circling around pot!
    const pouring = stage === 'pour' && state.pourPhase === 'pouring';
    if (eggBowlRef.current) {
      eggBowlRef.current.visible = stage === 'pour' && (state.pourPhase === 'idle' || state.pourPhase === 'pouring');
      if (pouring && !reducedMotion) {
        const ang = t * 2.6;
        eggBowlRef.current.position.set(Math.cos(ang) * 0.85, 2.35, Math.sin(ang) * 0.85);
        eggBowlRef.current.rotation.set(0, -ang, 0.78);
      } else {
        eggBowlRef.current.position.set(2.5, 1.35, -0.4);
        eggBowlRef.current.rotation.set(0, 0, 0);
      }
    }
    if (eggStreamRef.current) {
      eggStreamRef.current.visible = pouring;
      if (pouring && !reducedMotion) {
        const ang = t * 2.6;
        eggStreamRef.current.position.set(Math.cos(ang) * 0.55, 1.55, Math.sin(ang) * 0.55);
      }
    }

    // Fluffy egg clouds rising gently as the 20s coagulation progresses.
    if (cloudsRef.current && showFluffyClouds) {
      const p = state.pourPhase === 'fluffy' ? 1 : MathUtils.clamp(state.waitSeconds / 20, 0.25, 1);
      cloudsRef.current.children.forEach((c, i) => {
        const drift = !reducedMotion ? Math.sin(t * 2.2 + i) * 0.03 : 0;
        c.scale.set(p, p * 0.55, p);
        c.position.y = 1.12 + drift;
      });
    }

    // Ladle stirring gently when finished.
    if (ladleRef.current) {
      const showLadle = stage === 'pour' && (state.pourPhase === 'fluffy' || state.pourPhase === 'cloudy');
      ladleRef.current.visible = showLadle;
      if (showLadle && !reducedMotion) {
        const speed = state.pourPhase === 'cloudy' ? 5.5 : 1.4;
        const ang = t * speed;
        ladleRef.current.position.set(Math.cos(ang) * 0.42, 1.35, Math.sin(ang) * 0.42);
        ladleRef.current.rotation.set(0.22, -ang, 0.18);
      }
    }

    // Falling salt crystals.
    if (saltRef.current) {
      const sprinkling = stage === 'pour' && state.saltAdded && saltAnim.current < 0.99 && !reducedMotion;
      saltRef.current.visible = sprinkling;
      if (sprinkling) {
        saltRef.current.children.forEach((grain, i) => {
          const p = MathUtils.clamp((saltAnim.current - i * 0.06) / 0.55, 0, 1);
          grain.position.y = MathUtils.lerp(2.4, 1.18, p);
        });
      }
    }
  });

  const flameOn = stage === 'pour' || state.sauteed;

  return (
    <group>
      {/* Burner base */}
      <mesh position={[0, 0.09, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[2.1, 2.25, 0.18, 28]} />
        <meshStandardMaterial color="#343a40" roughness={0.55} />
      </mesh>
      {/* Blue gas flame ring */}
      {flameOn && (
        <mesh position={[0, 0.22, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.28, 0.09, 8, 28]} />
          <meshStandardMaterial color="#339af0" emissive="#228be6" emissiveIntensity={1.2} />
        </mesh>
      )}

      {/* Stainless pot body + handles */}
      <group position={[0, 0.25, 0]}>
        <mesh position={[0, 0.68, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.72, 1.56, 1.32, 32, 1, true]} />
          <meshStandardMaterial color="#adb5bd" metalness={0.65} roughness={0.28} side={2} />
        </mesh>
        <mesh position={[0, 0.05, 0]} receiveShadow>
          <cylinderGeometry args={[1.56, 1.56, 0.08, 32]} />
          <meshStandardMaterial color="#868e96" metalness={0.55} roughness={0.35} />
        </mesh>
        {/* Pot rim */}
        <mesh position={[0, 1.34, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.72, 0.055, 10, 32]} />
          <meshStandardMaterial color="#dee2e6" metalness={0.75} roughness={0.2} />
        </mesh>
        {/* Left & right pot handles */}
        {([-1.92, 1.92] as const).map((x, i) => (
          <mesh key={i} position={[x, 1.12, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[0.28, 0.06, 8, 18]} />
            <meshStandardMaterial color="#495057" roughness={0.5} />
          </mesh>
        ))}

        {/* Sesame oil sheen at bottom when sautéed */}
        {showScallions && (
          <mesh position={[0, 0.11, 0]}>
            <cylinderGeometry args={[1.45, 1.45, 0.03, 28]} />
            <meshStandardMaterial color="#c99a32" transparent opacity={0.55} roughness={0.2} />
          </mesh>
        )}

        {/* Water / broth volume */}
        {showWater && (
          <mesh position={[0, 0.56, 0]} scale={[1, Math.max(0.1, waterAnim.current), 1]}>
            <cylinderGeometry args={[1.64, 1.52, 0.98, 32]} />
            <meshStandardMaterial ref={brothMatRef} color="#d6ecf5" transparent opacity={0.65} roughness={0.18} />
          </mesh>
        )}

        {/* Floating scallion rings */}
        {showScallions &&
          POT_SCALLIONS.map(([x, z], i) => (
            <mesh key={i} position={[x, showWater ? 1.06 : 0.18, z]} rotation={[Math.PI / 2, 0, i]} castShadow>
              <torusGeometry args={[0.16, 0.055, 8, 16]} />
              <meshStandardMaterial color={i % 3 === 0 ? '#d8f0c8' : '#379e49'} roughness={0.4} />
            </mesh>
          ))}

        {/* Fluffy coagulated egg clouds (after waiting 20s!) */}
        {showFluffyClouds && (
          <group ref={cloudsRef}>
            {EGG_CLOUDS.map(([x, z, r], i) => (
              <mesh key={i} position={[x, 1.12, z]} castShadow>
                <sphereGeometry args={[r, 14, 10]} />
                <meshStandardMaterial color="#ffe066" roughness={0.45} />
              </mesh>
            ))}
          </group>
        )}

        {/* Boiling bubbles */}
        <group ref={bubblesRef} visible={false}>
          {([
            [-0.5, -0.3],
            [0.45, -0.35],
            [-0.25, 0.45],
            [0.55, 0.35],
            [0.05, -0.05],
          ] as const).map(([x, z], i) => (
            <mesh key={i} position={[x, 1.07, z]}>
              <sphereGeometry args={[0.1, 10, 8]} />
              <meshStandardMaterial color="#ffffff" transparent opacity={0.7} roughness={0.15} />
            </mesh>
          ))}
        </group>
      </group>

      {/* Sautéing wooden spatula */}
      <group ref={spatulaRef} visible={false}>
        <mesh position={[0, 0.55, 0]} castShadow>
          <cylinderGeometry args={[0.055, 0.065, 1.5, 10]} />
          <meshStandardMaterial color="#c99a62" roughness={0.65} />
        </mesh>
        <mesh position={[0, -0.25, 0]} castShadow>
          <boxGeometry args={[0.42, 0.48, 0.08]} />
          <meshStandardMaterial color="#c99a62" roughness={0.65} />
        </mesh>
      </group>

      {/* Pouring egg bowl & thin golden stream */}
      <group ref={eggBowlRef} position={[2.5, 1.35, -0.4]} visible={false}>
        <mesh castShadow>
          <cylinderGeometry args={[0.62, 0.44, 0.55, 22]} />
          <meshStandardMaterial color="#f5f7fa" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.14, 0]}>
          <cylinderGeometry args={[0.54, 0.54, 0.16, 20]} />
          <meshStandardMaterial color="#ffd43b" roughness={0.22} />
        </mesh>
      </group>
      <mesh ref={eggStreamRef} position={[0, 1.55, 0]} visible={false}>
        <cylinderGeometry args={[0.045, 0.06, 1.3, 10]} />
        <meshStandardMaterial color="#ffd43b" roughness={0.2} />
      </mesh>

      {/* Ladle stirring finished soup */}
      <group ref={ladleRef} visible={false}>
        <mesh position={[0, 0.6, 0]} castShadow>
          <cylinderGeometry args={[0.05, 0.055, 1.6, 10]} />
          <meshStandardMaterial color="#ced4da" metalness={0.7} roughness={0.25} />
        </mesh>
        <mesh position={[0, -0.18, 0]} castShadow>
          <sphereGeometry args={[0.26, 14, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
          <meshStandardMaterial color="#ced4da" metalness={0.7} roughness={0.25} side={2} />
        </mesh>
      </group>

      {/* Salt crystals sprinkling */}
      <group ref={saltRef} visible={false}>
        {([
          [-0.4, -0.2],
          [0.2, -0.35],
          [0.45, 0.25],
          [-0.25, 0.4],
          [0.05, 0.0],
        ] as const).map(([x, z], i) => (
          <mesh key={i} position={[x, 2.2, z]}>
            <boxGeometry args={[0.08, 0.08, 0.08]} />
            <meshStandardMaterial color="#ffffff" roughness={0.3} />
          </mesh>
        ))}
      </group>

      {/* Steam puffs */}
      <group ref={steamRef} visible={false}>
        {[-0.55, 0.0, 0.55].map((x, i) => (
          <mesh key={i} position={[x, 1.8, (i - 1) * 0.3]}>
            <sphereGeometry args={[0.24, 12, 10]} />
            <meshStandardMaterial color="#ffffff" transparent opacity={0.38} roughness={1} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

export function EggSoupScene({
  stage,
  state,
  onAction,
  reducedMotion,
}: {
  stage: EggSoupStage;
  state: EggSoupState;
  onAction?: (a: EggSoupAction) => void;
  reducedMotion: boolean;
}) {
  return stage === 'prep' ? (
    <EggSoupPrep state={state} onAction={onAction} reducedMotion={reducedMotion} />
  ) : (
    <EggSoupPot stage={stage} state={state} reducedMotion={reducedMotion} />
  );
}
