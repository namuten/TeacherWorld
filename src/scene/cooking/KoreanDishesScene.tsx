import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { Color, MathUtils, type Group, type MeshStandardMaterial } from 'three';
import type { KoreanDishId, KoreanDishStage } from './cooking-src';

/**
 * Shared 3D interactive step state for the 6 Korean dishes:
 * `step` = 0..maxSteps completed sequentially (plus `animTick` to trigger action animations).
 */
export interface KoreanDishState {
  readonly step: number;
  readonly heatOn: boolean;
  readonly progress: number; // 0..1 continuous cook/timer progress
}

const easeOutCubic = (t: number) => 1 - Math.pow(1 - MathUtils.clamp(t, 0, 1), 3);

/** Reusable vertical-edge animated kitchen knife (yaw -> pitch -> roll so cutting edge faces -Y). */
function AnimatedKnife({
  trigger,
  targetX,
  restPos,
  reducedMotion,
}: {
  trigger: number;
  targetX: number;
  restPos: readonly [number, number, number];
  reducedMotion: boolean;
}) {
  const outer = useRef<Group>(null);
  const pitch = useRef<Group>(null);
  const roll = useRef<Group>(null);
  const anim = useRef(0);
  const lastTrigger = useRef(trigger);

  useEffect(() => {
    if (trigger > lastTrigger.current && !reducedMotion) anim.current = 0.001;
    lastTrigger.current = trigger;
  }, [trigger, reducedMotion]);

  useFrame((_, dt) => {
    const k = outer.current;
    const kp = pitch.current;
    const kr = roll.current;
    if (!k || !kp || !kr) return;
    if (anim.current > 0 && !reducedMotion) {
      anim.current += Math.min(dt, 0.05) * 1.15;
      const t = anim.current;
      if (t < 0.16) {
        const p = easeOutCubic(t / 0.16);
        k.position.set(MathUtils.lerp(restPos[0], targetX - 0.5, p), MathUtils.lerp(restPos[1], 1.28, p), MathUtils.lerp(restPos[2], 0.25, p));
        k.rotation.set(0, MathUtils.lerp(0.05, -Math.PI / 2, p), 0);
        kp.rotation.set(0, 0, MathUtils.lerp(0, 0.24, p));
        kr.rotation.set(MathUtils.lerp(0, Math.PI / 2, p), 0, 0);
      } else if (t < 0.8) {
        const phase = ((t - 0.16) / 0.64) * 4;
        const idx = Math.floor(phase);
        const down = Math.sin((phase % 1) * Math.PI);
        k.position.set(targetX - 0.5 + idx * 0.34, 1.22 - down * 0.68, 0.25);
        k.rotation.set(0, -Math.PI / 2, 0);
        kp.rotation.set(0, 0, 0.26 - down * 0.24);
        kr.rotation.set(Math.PI / 2, 0, 0);
      } else if (t < 1.0) {
        const p = easeOutCubic((t - 0.8) / 0.2);
        k.position.set(MathUtils.lerp(targetX + 0.5, restPos[0], p), MathUtils.lerp(1.22, restPos[1], p), MathUtils.lerp(0.25, restPos[2], p));
        k.rotation.set(0, MathUtils.lerp(-Math.PI / 2, 0.05, p), 0);
        kp.rotation.set(0, 0, MathUtils.lerp(0.22, 0, p));
        kr.rotation.set(MathUtils.lerp(Math.PI / 2, 0, p), 0, 0);
      } else {
        anim.current = 0;
        k.position.set(restPos[0], restPos[1], restPos[2]);
        k.rotation.set(0, 0.05, 0);
        kp.rotation.set(0, 0, 0);
        kr.rotation.set(0, 0, 0);
      }
    } else {
      k.position.set(restPos[0], restPos[1], restPos[2]);
      k.rotation.set(0, 0.05, 0);
      kp.rotation.set(0, 0, 0);
      kr.rotation.set(0, 0, 0);
    }
  });

  return (
    <group ref={outer} position={[restPos[0], restPos[1], restPos[2]]} rotation={[0, 0.05, 0]}>
      <group ref={pitch}>
        <group ref={roll}>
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
  );
}

/** Animated rising steam puffs. */
function Steam({ active, yBase = 1.4, reducedMotion }: { active: boolean; yBase?: number; reducedMotion: boolean }) {
  const ref = useRef<Group>(null);
  useFrame((s) => {
    if (!ref.current) return;
    ref.current.visible = active;
    if (active && !reducedMotion) {
      const t = s.clock.elapsedTime;
      ref.current.children.forEach((c, i) => {
        const phase = (t * 0.9 + i * 0.34) % 1;
        c.position.y = yBase + phase * 1.4;
        c.scale.setScalar(0.5 + phase * 0.7);
      });
    }
  });
  return (
    <group ref={ref} visible={false}>
      {([-0.55, 0, 0.55] as const).map((x, i) => (
        <mesh key={i} position={[x, yBase + i * 0.2, (i - 1) * 0.3]}>
          <sphereGeometry args={[0.23, 12, 10]} />
          <meshStandardMaterial color="#ffffff" transparent opacity={0.36} roughness={1} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

/** 1. 당근 달걀볶음 (carrot-egg) */
function CarrotEggScene({ stage, state, reducedMotion }: { stage: KoreanDishStage; state: KoreanDishState; reducedMotion: boolean }) {
  const spatulaRef = useRef<Group>(null);
  const carrotGroupRef = useRef<Group>(null);

  useFrame((s) => {
    const t = s.clock.elapsedTime;
    if (spatulaRef.current && stage === 'cook') {
      const stirring = (state.step === 1 || state.step === 3) && !reducedMotion;
      spatulaRef.current.visible = stirring;
      if (stirring) {
        spatulaRef.current.position.set(Math.cos(t * 4) * 0.65, 0.85, Math.sin(t * 4) * 0.55);
        spatulaRef.current.rotation.set(0.25, -t * 4, 0.2);
      }
    }
    if (carrotGroupRef.current && stage === 'cook') {
      // Step >= 2 pushes carrots neatly to the left half of the pan!
      const targetX = state.step >= 2 ? -0.78 : 0;
      carrotGroupRef.current.position.x = MathUtils.lerp(carrotGroupRef.current.position.x, targetX, 0.14);
    }
  });

  if (stage === 'prep') {
    return (
      <group>
        {/* Cutting board + carrot */}
        <mesh position={[-1.2, 0.14, 0]} castShadow receiveShadow>
          <boxGeometry args={[4.4, 0.28, 3.6]} />
          <meshStandardMaterial color="#d9b382" roughness={0.75} />
        </mesh>
        {state.step < 1 ? (
          <group position={[-1.2, 0.48, 0.2]} rotation={[0, 0, Math.PI / 2]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.14, 0.34, 2.2, 18]} />
              <meshStandardMaterial color="#f76707" roughness={0.45} />
            </mesh>
            <mesh position={[0, -1.2, 0]}>
              <cylinderGeometry args={[0.06, 0.16, 0.35, 8]} />
              <meshStandardMaterial color="#2f9e44" roughness={0.6} />
            </mesh>
          </group>
        ) : (
          <group position={[-1.2, 0.34, 0.2]}>
            {Array.from({ length: 14 }, (_, i) => (
              <mesh key={i} position={[((i % 7) - 3) * 0.34, 0, (Math.floor(i / 7) - 0.5) * 0.65]} rotation={[0, (i % 3) * 0.15 - 0.15, 0]} castShadow>
                <boxGeometry args={[0.1, 0.09, 1.05]} />
                <meshStandardMaterial color="#fd7e14" roughness={0.4} />
              </mesh>
            ))}
          </group>
        )}
        <AnimatedKnife trigger={state.step >= 1 ? 1 : 0} targetX={-1.2} restPos={[-1.2, 0.36, -1.35]} reducedMotion={reducedMotion} />

        {/* Right: Glass bowl with 3 eggs + salt */}
        <group position={[2.55, 0, 0.15]}>
          <mesh position={[0, 0.55, 0]} castShadow>
            <cylinderGeometry args={[1.22, 0.88, 1.05, 28, 1, true]} />
            <meshStandardMaterial color="#e8f1f8" transparent opacity={0.48} roughness={0.15} side={2} />
          </mesh>
          <mesh position={[0, 0.06, 0]}>
            <cylinderGeometry args={[0.88, 0.88, 0.1, 24]} />
            <meshStandardMaterial color="#dce8f2" transparent opacity={0.65} />
          </mesh>
          {state.step < 2 ? (
            <>
              <mesh position={[0, 0.26, 0]}>
                <cylinderGeometry args={[0.92, 0.86, 0.26, 24]} />
                <meshStandardMaterial color="#f5f0d8" transparent opacity={0.65} />
              </mesh>
              {([
                [-0.36, -0.18],
                [0.36, -0.15],
                [0, 0.32],
              ] as const).map(([x, z], i) => (
                <mesh key={i} position={[x, 0.4, z]} castShadow>
                  <sphereGeometry args={[0.25, 16, 14]} />
                  <meshStandardMaterial color="#f59f00" roughness={0.22} />
                </mesh>
              ))}
            </>
          ) : (
            <mesh position={[0, 0.36, 0]}>
              <cylinderGeometry args={[1.02, 0.88, 0.48, 26]} />
              <meshStandardMaterial color="#ffd43b" roughness={0.22} />
            </mesh>
          )}
        </group>
      </group>
    );
  }

  // Cook stage: Frying pan
  const flameOn = state.step >= 1 && state.step < 4;
  return (
    <group>
      <mesh position={[0, 0.09, 0]} castShadow>
        <cylinderGeometry args={[2.1, 2.25, 0.18, 28]} />
        <meshStandardMaterial color="#343a40" roughness={0.55} />
      </mesh>
      {flameOn && (
        <mesh position={[0, 0.22, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.35, 0.09, 8, 28]} />
          <meshStandardMaterial color="#339af0" emissive="#228be6" emissiveIntensity={1.2} />
        </mesh>
      )}
      {/* Frying pan */}
      <group position={[0, 0.28, 0]}>
        <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[2.1, 1.85, 0.46, 32, 1, true]} />
          <meshStandardMaterial color="#3a404c" roughness={0.45} side={2} />
        </mesh>
        <mesh position={[0, 0.07, 0]} receiveShadow>
          <cylinderGeometry args={[1.85, 1.85, 0.08, 32]} />
          <meshStandardMaterial color="#495057" roughness={0.4} />
        </mesh>
        <mesh position={[2.85, 0.38, 0]} rotation={[0, 0, 0.14]} castShadow>
          <boxGeometry args={[1.7, 0.16, 0.32]} />
          <meshStandardMaterial color="#2b2f36" roughness={0.55} />
        </mesh>

        {/* Carrot strips */}
        {state.step >= 1 && (
          <group ref={carrotGroupRef} position={[0, 0.16, 0]}>
            {Array.from({ length: 14 }, (_, i) => (
              <mesh key={i} position={[((i % 5) - 2) * 0.26, 0, (Math.floor(i / 5) - 1) * 0.55]} rotation={[0, i * 0.5, 0]} castShadow>
                <boxGeometry args={[0.1, 0.08, 0.92]} />
                <meshStandardMaterial color={state.step >= 2 ? '#e8590c' : '#fd7e14'} roughness={0.32} />
              </mesh>
            ))}
          </group>
        )}

        {/* Fluffy scrambled eggs on right half / mixed */}
        {state.step >= 3 && (
          <group position={[0.68, 0.22, 0]}>
            {([
              [-0.25, -0.55, 0.36],
              [0.32, -0.25, 0.4],
              [-0.1, 0.25, 0.38],
              [0.35, 0.52, 0.34],
              [0.05, -0.1, 0.42],
            ] as const).map(([x, z, r], i) => (
              <mesh key={i} position={[x, 0, z]} scale={[1, 0.55, 1]} castShadow>
                <sphereGeometry args={[r, 14, 10]} />
                <meshStandardMaterial color="#ffe066" roughness={0.42} />
              </mesh>
            ))}
          </group>
        )}

        {/* Sesame seeds & sesame oil sheen after heat off (step 4) */}
        {state.step >= 4 && (
          <group position={[0, 0.34, 0]}>
            {Array.from({ length: 16 }, (_, i) => (
              <mesh key={i} position={[Math.cos(i * 1.7) * 1.05, 0, Math.sin(i * 1.7) * 0.95]}>
                <sphereGeometry args={[0.045, 8, 6]} />
                <meshStandardMaterial color="#fff3bf" roughness={0.4} />
              </mesh>
            ))}
          </group>
        )}
      </group>

      <group ref={spatulaRef} visible={false}>
        <mesh position={[0, 0.55, 0]} castShadow>
          <cylinderGeometry args={[0.055, 0.065, 1.5, 10]} />
          <meshStandardMaterial color="#c99a62" roughness={0.65} />
        </mesh>
        <mesh position={[0, -0.22, 0]} castShadow>
          <boxGeometry args={[0.42, 0.45, 0.08]} />
          <meshStandardMaterial color="#c99a62" roughness={0.65} />
        </mesh>
      </group>
      <Steam active={flameOn} yBase={0.95} reducedMotion={reducedMotion} />
    </group>
  );
}

/** 2. 팽이버섯전 (enoki-jeon) — with 3D 180° pancake flip! */
function EnokiJeonScene({ stage, state, reducedMotion }: { stage: KoreanDishStage; state: KoreanDishState; reducedMotion: boolean }) {
  const pattiesRef = useRef<Group>(null);
  const flipAnim = useRef(0);
  const prevStep = useRef(state.step);

  useEffect(() => {
    if (stage === 'cook' && state.step === 3 && prevStep.current < 3 && !reducedMotion) {
      flipAnim.current = 0.001;
    }
    prevStep.current = state.step;
  }, [stage, state.step, reducedMotion]);

  useFrame((_, dt) => {
    if (pattiesRef.current && flipAnim.current > 0) {
      flipAnim.current = Math.min(1, flipAnim.current + Math.min(dt, 0.05) * 1.35);
      const p = flipAnim.current;
      const hop = Math.sin(p * Math.PI) * 1.15;
      pattiesRef.current.children.forEach((c) => {
        c.position.y = 0.2 + hop;
        c.rotation.z = p * Math.PI;
      });
      if (flipAnim.current >= 1) flipAnim.current = 0;
    }
  });

  if (stage === 'prep') {
    return (
      <group>
        <mesh position={[-1.2, 0.14, 0]} castShadow receiveShadow>
          <boxGeometry args={[4.4, 0.28, 3.6]} />
          <meshStandardMaterial color="#d9b382" roughness={0.75} />
        </mesh>
        {/* Enoki bundle -> chopped 3cm */}
        {state.step < 1 ? (
          <group position={[-1.8, 0.42, 0.2]} rotation={[0, 0, Math.PI / 2]}>
            <mesh position={[0, 0.5, 0]} castShadow>
              <cylinderGeometry args={[0.32, 0.42, 0.55, 16]} />
              <meshStandardMaterial color="#c9b89c" roughness={0.8} />
            </mesh>
            {Array.from({ length: 9 }, (_, i) => (
              <mesh key={i} position={[Math.cos(i) * 0.2, -0.35, Math.sin(i) * 0.2]} castShadow>
                <cylinderGeometry args={[0.045, 0.05, 1.3, 8]} />
                <meshStandardMaterial color="#f8f5ec" roughness={0.45} />
              </mesh>
            ))}
          </group>
        ) : (
          <group position={[-1.8, 0.34, 0.2]}>
            {Array.from({ length: 12 }, (_, i) => (
              <mesh key={i} position={[((i % 4) - 1.5) * 0.35, 0, (Math.floor(i / 4) - 1) * 0.45]} rotation={[0, i * 0.6, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.045, 0.045, 0.65, 8]} />
                <meshStandardMaterial color="#f8f5ec" roughness={0.45} />
              </mesh>
            ))}
          </group>
        )}

        {/* Carrot & chives -> finely minced */}
        {state.step < 2 ? (
          <group position={[-0.1, 0.4, 0.3]}>
            <mesh position={[0, 0, -0.3]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.12, 0.22, 1.1, 14]} />
              <meshStandardMaterial color="#f76707" roughness={0.45} />
            </mesh>
            <mesh position={[0, 0, 0.3]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.06, 0.07, 1.3, 12]} />
              <meshStandardMaterial color="#2f9e44" roughness={0.45} />
            </mesh>
          </group>
        ) : (
          <group position={[-0.1, 0.33, 0.3]}>
            {Array.from({ length: 14 }, (_, i) => (
              <mesh key={i} position={[((i % 5) - 2) * 0.2, 0, (Math.floor(i / 5) - 1) * 0.3]} castShadow>
                <boxGeometry args={[0.12, 0.08, 0.12]} />
                <meshStandardMaterial color={i % 2 === 0 ? '#fd7e14' : '#37b24d'} roughness={0.4} />
              </mesh>
            ))}
          </group>
        )}
        <AnimatedKnife trigger={state.step >= 2 ? 2 : state.step >= 1 ? 1 : 0} targetX={state.step >= 2 ? -0.1 : -1.8} restPos={[-1.2, 0.36, -1.35]} reducedMotion={reducedMotion} />

        {/* Right: Batter bowl */}
        <group position={[2.55, 0, 0.15]}>
          <mesh position={[0, 0.55, 0]} castShadow>
            <cylinderGeometry args={[1.25, 0.9, 1.05, 28, 1, true]} />
            <meshStandardMaterial color="#f1f3f5" roughness={0.4} side={2} />
          </mesh>
          <mesh position={[0, 0.06, 0]}>
            <cylinderGeometry args={[0.9, 0.9, 0.1, 24]} />
            <meshStandardMaterial color="#e9ecef" />
          </mesh>
          {state.step >= 3 && (
            <mesh position={[0, 0.42, 0]}>
              <cylinderGeometry args={[1.05, 0.92, 0.52, 26]} />
              <meshStandardMaterial color="#ffe8a3" roughness={0.45} />
            </mesh>
          )}
        </group>
      </group>
    );
  }

  // Cook stage: 4 thin golden enoki patties flipping in pan + dipping sauce!
  const flameOn = state.step >= 2 && state.step < 4;
  const pattyColor = state.step >= 3 ? '#d49032' : state.step >= 2 ? '#e8b95b' : '#f5e2a4';
  return (
    <group>
      <mesh position={[0, 0.09, 0]} castShadow>
        <cylinderGeometry args={[2.1, 2.25, 0.18, 28]} />
        <meshStandardMaterial color="#343a40" roughness={0.55} />
      </mesh>
      {flameOn && (
        <mesh position={[0, 0.22, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.35, 0.09, 8, 28]} />
          <meshStandardMaterial color="#339af0" emissive="#228be6" emissiveIntensity={1.2} />
        </mesh>
      )}
      <group position={[0, 0.28, 0]}>
        <mesh position={[0, 0.28, 0]} castShadow>
          <cylinderGeometry args={[2.1, 1.85, 0.46, 32, 1, true]} />
          <meshStandardMaterial color="#3a404c" roughness={0.45} side={2} />
        </mesh>
        <mesh position={[0, 0.07, 0]} receiveShadow>
          <cylinderGeometry args={[1.85, 1.85, 0.08, 32]} />
          <meshStandardMaterial color="#495057" roughness={0.4} />
        </mesh>
        {state.step >= 1 && (
          <group ref={pattiesRef}>
            {([
              [-0.75, -0.65],
              [0.75, -0.65],
              [-0.75, 0.65],
              [0.75, 0.65],
            ] as const).map(([x, z], i) => (
              <group key={i} position={[x, 0.2, z]}>
                <mesh castShadow receiveShadow>
                  <cylinderGeometry args={[0.62, 0.65, 0.14, 22]} />
                  <meshStandardMaterial color={pattyColor} roughness={0.55} />
                </mesh>
                {/* Visible orange/green bits inside patty */}
                <mesh position={[0.18, 0.075, 0.1]}>
                  <boxGeometry args={[0.12, 0.02, 0.12]} />
                  <meshStandardMaterial color="#f76707" />
                </mesh>
                <mesh position={[-0.2, 0.075, -0.12]}>
                  <boxGeometry args={[0.12, 0.02, 0.12]} />
                  <meshStandardMaterial color="#2f9e44" />
                </mesh>
              </group>
            ))}
          </group>
        )}
      </group>

      {/* Vinegar-soy dipping sauce dish (step 4) */}
      {state.step >= 4 && (
        <group position={[3.2, 0, 0.4]}>
          <mesh position={[0, 0.2, 0]} castShadow>
            <cylinderGeometry args={[0.72, 0.56, 0.36, 22]} />
            <meshStandardMaterial color="#f8f9fa" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.32, 0]}>
            <cylinderGeometry args={[0.6, 0.6, 0.08, 22]} />
            <meshStandardMaterial color="#3b1f14" roughness={0.2} />
          </mesh>
        </group>
      )}
      <Steam active={flameOn} yBase={0.95} reducedMotion={reducedMotion} />
    </group>
  );
}

/** 3. 진미채 무침 (squid-strips — NO FIRE!) */
function SquidStripsScene({ stage, state, reducedMotion }: { stage: KoreanDishStage; state: KoreanDishState; reducedMotion: boolean }) {
  const scissorRef = useRef<Group>(null);
  const snipAnim = useRef(0);
  const prevStep = useRef(state.step);

  useEffect(() => {
    if (stage === 'prep' && state.step === 1 && prevStep.current < 1 && !reducedMotion) snipAnim.current = 0.001;
    prevStep.current = state.step;
  }, [stage, state.step, reducedMotion]);

  useFrame((_, dt) => {
    if (scissorRef.current && snipAnim.current > 0) {
      snipAnim.current = Math.min(1, snipAnim.current + Math.min(dt, 0.05) * 1.4);
      const bob = Math.sin(snipAnim.current * Math.PI * 6) * 0.25;
      scissorRef.current.position.set(-1.1 + (snipAnim.current - 0.5) * 1.2, 0.85 + Math.abs(bob), 0.2);
      if (snipAnim.current >= 1) snipAnim.current = 0;
    }
  });

  if (stage === 'prep') {
    return (
      <group>
        <mesh position={[-1.1, 0.14, 0]} castShadow receiveShadow>
          <boxGeometry args={[4.4, 0.28, 3.6]} />
          <meshStandardMaterial color="#d9b382" roughness={0.75} />
        </mesh>
        {/* Dried squid strips: long -> snipped short */}
        <group position={[-1.1, 0.34, 0.15]}>
          {Array.from({ length: 12 }, (_, i) => (
            <mesh key={i} position={[((i % 4) - 1.5) * (state.step >= 1 ? 0.55 : 0.28), 0, (Math.floor(i / 4) - 1) * 0.45]} rotation={[0, (i % 3) * 0.25 - 0.2, 0]} castShadow>
              <boxGeometry args={[state.step >= 1 ? 0.65 : 1.75, 0.07, 0.1]} />
              <meshStandardMaterial color={state.step >= 2 ? '#f7e6c4' : '#e6cfa3'} roughness={state.step >= 2 ? 0.38 : 0.72} />
            </mesh>
          ))}
        </group>
        {/* Scissors */}
        <group ref={scissorRef} position={[-1.1, 0.36, -1.25]}>
          <mesh position={[-0.4, 0, 0]} rotation={[0, 0.18, 0]} castShadow>
            <boxGeometry args={[1.3, 0.05, 0.16]} />
            <meshStandardMaterial color="#ced4da" metalness={0.7} roughness={0.25} />
          </mesh>
          <mesh position={[-0.4, 0.04, 0]} rotation={[0, -0.18, 0]} castShadow>
            <boxGeometry args={[1.3, 0.05, 0.16]} />
            <meshStandardMaterial color="#ced4da" metalness={0.7} roughness={0.25} />
          </mesh>
          <mesh position={[0.45, 0, -0.16]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.18, 0.05, 8, 16]} />
            <meshStandardMaterial color="#e03131" roughness={0.5} />
          </mesh>
          <mesh position={[0.45, 0, 0.16]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.18, 0.05, 8, 16]} />
            <meshStandardMaterial color="#e03131" roughness={0.5} />
          </mesh>
        </group>
        {/* Lukewarm rinse bowl on right */}
        <group position={[2.6, 0, 0.15]}>
          <mesh position={[0, 0.5, 0]} castShadow>
            <cylinderGeometry args={[1.18, 0.86, 0.95, 26, 1, true]} />
            <meshStandardMaterial color="#e8f1f8" transparent opacity={0.55} side={2} />
          </mesh>
          <mesh position={[0, 0.36, 0]}>
            <cylinderGeometry args={[1.04, 0.88, 0.55, 24]} />
            <meshStandardMaterial color="#a5d8ff" transparent opacity={0.55} roughness={0.15} />
          </mesh>
        </group>
      </group>
    );
  }

  // Mix stage: Glass mixing bowl (mayo coating -> red spicy-sweet sauce -> sesame!)
  const stripColor = state.step >= 2 ? '#c93822' : state.step >= 1 ? '#fff4d6' : '#e6cfa3';
  const stripRough = state.step >= 1 ? 0.25 : 0.68;
  return (
    <group>
      <mesh position={[0, 0.65, 0]} castShadow>
        <cylinderGeometry args={[1.95, 1.4, 1.25, 32, 1, true]} />
        <meshStandardMaterial color="#e8f1f8" transparent opacity={0.48} roughness={0.15} side={2} />
      </mesh>
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <cylinderGeometry args={[1.4, 1.4, 0.12, 28]} />
        <meshStandardMaterial color="#dce8f2" transparent opacity={0.68} />
      </mesh>
      <group position={[0, 0.42, 0]}>
        {Array.from({ length: 22 }, (_, i) => {
          const ang = (i / 22) * Math.PI * 2;
          const rad = 0.25 + (i % 4) * 0.26;
          return (
            <mesh key={i} position={[Math.cos(ang) * rad, (i % 3) * 0.12, Math.sin(ang) * rad]} rotation={[0.2 * (i % 2), ang + 0.5, 0.15]} castShadow>
              <boxGeometry args={[0.78, 0.09, 0.12]} />
              <meshStandardMaterial color={stripColor} roughness={stripRough} />
            </mesh>
          );
        })}
        {state.step >= 3 &&
          Array.from({ length: 14 }, (_, i) => (
            <mesh key={i} position={[Math.cos(i * 1.9) * 0.9, 0.36, Math.sin(i * 1.9) * 0.9]}>
              <sphereGeometry args={[0.045, 8, 6]} />
              <meshStandardMaterial color="#fff3bf" />
            </mesh>
          ))}
      </group>
    </group>
  );
}

/** 4. 시금치나물 (spinach-namul) */
function SpinachNamulScene({ stage, state, reducedMotion }: { stage: KoreanDishStage; state: KoreanDishState; reducedMotion: boolean }) {
  if (stage === 'blanch') {
    const inIceBowl = state.step >= 3;
    const blanched = state.step >= 2;
    const leafColor = inIceBowl ? '#2b8a3e' : blanched ? '#2f9e44' : '#51cf66';
    return (
      <group>
        {/* Left: Boiling pot */}
        <group position={[-1.4, 0, 0]}>
          <mesh position={[0, 0.09, 0]} castShadow>
            <cylinderGeometry args={[1.75, 1.9, 0.18, 28]} />
            <meshStandardMaterial color="#343a40" />
          </mesh>
          {state.step >= 2 && state.step < 3 && (
            <mesh position={[0, 0.22, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[1.15, 0.08, 8, 24]} />
              <meshStandardMaterial color="#339af0" emissive="#228be6" emissiveIntensity={1.2} />
            </mesh>
          )}
          <mesh position={[0, 0.85, 0]} castShadow>
            <cylinderGeometry args={[1.55, 1.4, 1.25, 28, 1, true]} />
            <meshStandardMaterial color="#adb5bd" metalness={0.65} roughness={0.28} side={2} />
          </mesh>
          <mesh position={[0, 0.65, 0]}>
            <cylinderGeometry args={[1.46, 1.36, 0.85, 28]} />
            <meshStandardMaterial color="#bfe3f7" transparent opacity={0.58} roughness={0.18} />
          </mesh>
          {!inIceBowl && (
            <group position={[0, 0.95, 0]}>
              {Array.from({ length: 12 }, (_, i) => (
                <mesh key={i} position={[Math.cos(i) * 0.65, (i % 2) * 0.08, Math.sin(i) * 0.65]} rotation={[0.2, i, 0.3]} castShadow>
                  <boxGeometry args={[0.75, 0.08, 0.28]} />
                  <meshStandardMaterial color={leafColor} roughness={0.45} />
                </mesh>
              ))}
            </group>
          )}
          <Steam active={state.step === 2} yBase={1.65} reducedMotion={reducedMotion} />
        </group>

        {/* Right: Cold ice-water cooling bowl */}
        <group position={[2.25, 0, 0.1]}>
          <mesh position={[0, 0.55, 0]} castShadow>
            <cylinderGeometry args={[1.38, 1.0, 1.0, 28, 1, true]} />
            <meshStandardMaterial color="#e8f1f8" transparent opacity={0.52} side={2} />
          </mesh>
          <mesh position={[0, 0.44, 0]}>
            <cylinderGeometry args={[1.24, 1.02, 0.68, 26]} />
            <meshStandardMaterial color="#74c0fc" transparent opacity={0.55} roughness={0.15} />
          </mesh>
          {/* Ice cubes */}
          {([
            [-0.45, -0.3],
            [0.5, -0.25],
            [0.1, 0.5],
          ] as const).map(([x, z], i) => (
            <mesh key={i} position={[x, 0.78, z]} rotation={[0.2, i, 0.15]}>
              <boxGeometry args={[0.28, 0.22, 0.28]} />
              <meshStandardMaterial color="#e7f5ff" transparent opacity={0.85} roughness={0.12} />
            </mesh>
          ))}
          {inIceBowl && (
            <group position={[0, 0.68, 0]}>
              {Array.from({ length: 12 }, (_, i) => (
                <mesh key={i} position={[Math.cos(i) * 0.55, (i % 2) * 0.06, Math.sin(i) * 0.55]} rotation={[0.1, i, 0.2]} castShadow>
                  <boxGeometry args={[0.68, 0.08, 0.24]} />
                  <meshStandardMaterial color="#2b8a3e" roughness={0.32} />
                </mesh>
              ))}
            </group>
          )}
        </group>
      </group>
    );
  }

  // Mix stage: Squeezed & chopped spinach tossed with seasoning + sesame
  return (
    <group>
      <mesh position={[0, 0.58, 0]} castShadow>
        <cylinderGeometry args={[1.9, 1.4, 1.1, 30, 1, true]} />
        <meshStandardMaterial color="#f5f7fa" roughness={0.35} side={2} />
      </mesh>
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <cylinderGeometry args={[1.4, 1.4, 0.1, 28]} />
        <meshStandardMaterial color="#e9ecef" />
      </mesh>
      <group position={[0, 0.4, 0]}>
        {Array.from({ length: 18 }, (_, i) => {
          const ang = (i / 18) * Math.PI * 2;
          const rad = 0.25 + (i % 4) * 0.24;
          return (
            <mesh key={i} position={[Math.cos(ang) * rad, (i % 3) * 0.1, Math.sin(ang) * rad]} rotation={[0.15, ang, 0.1]} castShadow>
              <boxGeometry args={[state.step >= 1 ? 0.65 : 1.15, 0.08, 0.2]} />
              <meshStandardMaterial color={state.step >= 2 ? '#236e32' : '#2b8a3e'} roughness={state.step >= 2 ? 0.24 : 0.5} />
            </mesh>
          );
        })}
        {state.step >= 3 &&
          Array.from({ length: 14 }, (_, i) => (
            <mesh key={i} position={[Math.cos(i * 1.8) * 0.85, 0.34, Math.sin(i * 1.8) * 0.85]}>
              <sphereGeometry args={[0.045, 8, 6]} />
              <meshStandardMaterial color="#fff3bf" />
            </mesh>
          ))}
      </group>
    </group>
  );
}

/** 5. 메추리알 조림 (quail-eggs) */
function QuailEggsScene({ stage, state, reducedMotion }: { stage: KoreanDishStage; state: KoreanDishState; reducedMotion: boolean }) {
  const eggColorRef = useRef<MeshStandardMaterial>(null);
  const whiteCol = new Color('#f8f9fa');
  const braisedCol = new Color('#7a4826');

  useFrame(() => {
    if (eggColorRef.current && stage === 'braise') {
      const f = state.step >= 2 ? Math.max(0.3, state.progress) : 0;
      eggColorRef.current.color.lerpColors(whiteCol, braisedCol, f);
      eggColorRef.current.roughness = state.step >= 3 ? 0.14 : 0.42; // Oligosaccharide glossy finish!
    }
  });

  if (stage === 'prep') {
    const peeled = state.step >= 2;
    return (
      <group>
        {/* Left: Quail eggs bowl (speckled shells -> peeled white eggs) */}
        <group position={[-1.4, 0, 0.1]}>
          <mesh position={[0, 0.5, 0]} castShadow>
            <cylinderGeometry args={[1.45, 1.05, 0.95, 28, 1, true]} />
            <meshStandardMaterial color="#e8f1f8" transparent opacity={0.55} side={2} />
          </mesh>
          <mesh position={[0, 0.38, 0]}>
            <cylinderGeometry args={[1.32, 1.08, 0.62, 26]} />
            <meshStandardMaterial color="#a5d8ff" transparent opacity={0.48} />
          </mesh>
          {Array.from({ length: 10 }, (_, i) => {
            const ang = (i / 10) * Math.PI * 2;
            const r = i < 3 ? 0.25 : 0.72;
            return (
              <mesh key={i} position={[Math.cos(ang) * r, 0.56 + (i % 2) * 0.16, Math.sin(ang) * r]} scale={[0.85, 1.12, 0.85]} castShadow>
                <sphereGeometry args={[0.24, 16, 14]} />
                <meshStandardMaterial color={peeled ? '#f8f9fa' : i % 2 === 0 ? '#c4b49a' : '#8c7a62'} roughness={peeled ? 0.26 : 0.65} />
              </mesh>
            );
          })}
        </group>

        {/* Right: Cutting board with shishito peppers (꽈리고추) */}
        <group position={[2.0, 0, 0]}>
          <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
            <boxGeometry args={[3.2, 0.28, 3.2]} />
            <meshStandardMaterial color="#d9b382" roughness={0.75} />
          </mesh>
          {Array.from({ length: 5 }, (_, i) => (
            <mesh key={i} position={[(i - 2) * 0.45, 0.36, 0.1]} rotation={[0.1, 0.2, state.step >= 3 ? 0.35 : 0]} castShadow>
              <capsuleGeometry args={[0.1, state.step >= 3 ? 0.45 : 0.95, 6, 12]} />
              <meshStandardMaterial color="#2f9e44" roughness={0.38} />
            </mesh>
          ))}
        </group>
      </group>
    );
  }

  // Braise stage: Soy sauce simmering pot
  const flameOn = state.step >= 1;
  return (
    <group>
      <mesh position={[0, 0.09, 0]} castShadow>
        <cylinderGeometry args={[2.0, 2.15, 0.18, 28]} />
        <meshStandardMaterial color="#343a40" />
      </mesh>
      {flameOn && (
        <mesh position={[0, 0.22, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.25, 0.085, 8, 28]} />
          <meshStandardMaterial color="#339af0" emissive="#228be6" emissiveIntensity={1.2} />
        </mesh>
      )}
      <group position={[0, 0.25, 0]}>
        <mesh position={[0, 0.65, 0]} castShadow>
          <cylinderGeometry args={[1.68, 1.52, 1.25, 30, 1, true]} />
          <meshStandardMaterial color="#adb5bd" metalness={0.65} roughness={0.28} side={2} />
        </mesh>
        {/* Soy braising liquid reduces slightly as it braises */}
        {state.step >= 1 && (
          <mesh position={[0, state.step >= 2 ? 0.42 : 0.56, 0]}>
            <cylinderGeometry args={[1.58, 1.48, state.step >= 2 ? 0.65 : 0.92, 28]} />
            <meshStandardMaterial color="#3b1d0e" transparent opacity={0.88} roughness={0.18} />
          </mesh>
        )}
        {/* Quail eggs turning glossy brown */}
        {state.step >= 2 &&
          Array.from({ length: 12 }, (_, i) => {
            const ang = (i / 12) * Math.PI * 2;
            const r = i < 4 ? 0.36 : 0.96;
            return (
              <mesh key={i} position={[Math.cos(ang) * r, 0.72, Math.sin(ang) * r]} scale={[0.85, 1.1, 0.85]} castShadow>
                <sphereGeometry args={[0.24, 16, 14]} />
                <meshStandardMaterial ref={i === 0 ? eggColorRef : undefined} color={state.step >= 3 ? '#7a4826' : '#9c663d'} roughness={state.step >= 3 ? 0.14 : 0.4} />
              </mesh>
            );
          })}
        {/* Shishito peppers + sesame in final step */}
        {state.step >= 3 &&
          ([
            [-0.6, -0.5],
            [0.65, -0.4],
            [-0.4, 0.65],
            [0.55, 0.55],
            [0.0, 0.05],
          ] as const).map(([x, z], i) => (
            <mesh key={i} position={[x, 0.85, z]} rotation={[Math.PI / 2, 0.4, i]} castShadow>
              <capsuleGeometry args={[0.09, 0.42, 6, 10]} />
              <meshStandardMaterial color="#2b8a3e" roughness={0.22} />
            </mesh>
          ))}
      </group>
      <Steam active={flameOn} yBase={1.65} reducedMotion={reducedMotion} />
    </group>
  );
}

/** 6. 닭볶음탕 (dakbokkeumtang) */
function DakbokkeumtangScene({ stage, state, reducedMotion }: { stage: KoreanDishStage; state: KoreanDishState; reducedMotion: boolean }) {
  if (stage === 'prep') {
    return (
      <group>
        {/* Left: Blanched chicken bowl */}
        <group position={[-2.1, 0, 0.1]}>
          <mesh position={[0, 0.52, 0]} castShadow>
            <cylinderGeometry args={[1.25, 0.92, 0.98, 26, 1, true]} />
            <meshStandardMaterial color="#f1f3f5" roughness={0.4} side={2} />
          </mesh>
          {Array.from({ length: 6 }, (_, i) => (
            <mesh key={i} position={[Math.cos(i) * 0.45, 0.45 + (i % 2) * 0.18, Math.sin(i) * 0.45]} castShadow>
              <dodecahedronGeometry args={[0.3, 0]} />
              <meshStandardMaterial color={state.step >= 1 ? '#f2d9c2' : '#ebb5a3'} roughness={0.55} />
            </mesh>
          ))}
        </group>

        {/* Center: Cutting board with chunky potato, carrot, onion, scallions */}
        <group position={[0.7, 0, 0]}>
          <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
            <boxGeometry args={[3.4, 0.28, 3.2]} />
            <meshStandardMaterial color="#d9b382" roughness={0.75} />
          </mesh>
          {state.step < 2 ? (
            <>
              <mesh position={[-0.7, 0.5, 0.1]} castShadow>
                <sphereGeometry args={[0.42, 16, 14]} />
                <meshStandardMaterial color="#d9b97c" roughness={0.7} />
              </mesh>
              <mesh position={[0.25, 0.46, 0.15]} rotation={[0, 0, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.16, 0.28, 1.1, 14]} />
                <meshStandardMaterial color="#f76707" roughness={0.45} />
              </mesh>
              <mesh position={[0.95, 0.5, -0.3]} castShadow>
                <sphereGeometry args={[0.36, 16, 14]} />
                <meshStandardMaterial color="#f5e6cc" roughness={0.55} />
              </mesh>
            </>
          ) : (
            <>
              {([
                [-0.9, -0.4],
                [-0.35, -0.3],
                [-0.75, 0.4],
              ] as const).map(([x, z], i) => (
                <mesh key={`p${i}`} position={[x, 0.42, z]} castShadow>
                  <boxGeometry args={[0.42, 0.34, 0.4]} />
                  <meshStandardMaterial color="#f3d98c" roughness={0.6} />
                </mesh>
              ))}
              {([
                [0.25, -0.4],
                [0.7, -0.35],
                [0.35, 0.35],
              ] as const).map(([x, z], i) => (
                <mesh key={`c${i}`} position={[x, 0.4, z]} castShadow>
                  <cylinderGeometry args={[0.24, 0.24, 0.26, 14]} />
                  <meshStandardMaterial color="#fd7e14" roughness={0.42} />
                </mesh>
              ))}
              {([
                [0.95, 0.35],
                [1.1, -0.15],
              ] as const).map(([x, z], i) => (
                <mesh key={`g${i}`} position={[x, 0.36, z]} rotation={[0, 0.5, Math.PI / 2]} castShadow>
                  <cylinderGeometry args={[0.1, 0.1, 0.55, 10]} />
                  <meshStandardMaterial color="#2f9e44" roughness={0.45} />
                </mesh>
              ))}
            </>
          )}
          <AnimatedKnife trigger={state.step >= 2 ? 1 : 0} targetX={0.0} restPos={[0.0, 0.36, -1.25]} reducedMotion={reducedMotion} />
        </group>

        {/* Right: Red spicy sauce bowl */}
        <group position={[3.3, 0, -0.2]}>
          <mesh position={[0, 0.35, 0]} castShadow>
            <cylinderGeometry args={[0.75, 0.55, 0.65, 22]} />
            <meshStandardMaterial color="#f5f7fa" />
          </mesh>
          {state.step >= 3 && (
            <mesh position={[0, 0.54, 0]}>
              <cylinderGeometry args={[0.66, 0.66, 0.14, 22]} />
              <meshStandardMaterial color="#a61e1e" roughness={0.35} />
            </mesh>
          )}
        </group>
      </group>
    );
  }

  // Braise stage: Big pot with sequential ingredient additions (chicken+potato+carrot -> onion -> scallion+chili)
  const flameOn = state.step >= 1;
  return (
    <group>
      <mesh position={[0, 0.09, 0]} castShadow>
        <cylinderGeometry args={[2.25, 2.4, 0.18, 28]} />
        <meshStandardMaterial color="#343a40" />
      </mesh>
      {flameOn && (
        <mesh position={[0, 0.22, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.45, 0.095, 8, 28]} />
          <meshStandardMaterial color="#ff6b35" emissive="#e8590c" emissiveIntensity={1.1} />
        </mesh>
      )}
      <group position={[0, 0.25, 0]}>
        <mesh position={[0, 0.72, 0]} castShadow>
          <cylinderGeometry args={[1.95, 1.78, 1.38, 32, 1, true]} />
          <meshStandardMaterial color="#868e96" metalness={0.6} roughness={0.32} side={2} />
        </mesh>
        {/* Spicy red broth reducing as it braises */}
        {state.step >= 1 && (
          <mesh position={[0, state.step >= 2 ? 0.55 : 0.68, 0]}>
            <cylinderGeometry args={[1.84, 1.72, state.step >= 2 ? 0.88 : 1.12, 30]} />
            <meshStandardMaterial color={state.step >= 2 ? '#a61e1e' : '#c92a2a'} transparent opacity={0.92} roughness={0.25} />
          </mesh>
        )}
        {/* Step 1: Chicken + chunky potatoes + carrots */}
        {state.step >= 1 && (
          <group position={[0, 0.98, 0]}>
            {([
              [-0.65, -0.35],
              [0.6, -0.3],
              [0.0, 0.45],
            ] as const).map(([x, z], i) => (
              <mesh key={`ch${i}`} position={[x, 0.08, z]} castShadow>
                <dodecahedronGeometry args={[0.38, 0]} />
                <meshStandardMaterial color="#b54328" roughness={0.4} />
              </mesh>
            ))}
            {([
              [-0.7, 0.55],
              [0.75, 0.45],
              [0.05, -0.7],
            ] as const).map(([x, z], i) => (
              <mesh key={`po${i}`} position={[x, 0.02, z]} castShadow>
                <boxGeometry args={[0.45, 0.36, 0.42]} />
                <meshStandardMaterial color="#e8a846" roughness={0.5} />
              </mesh>
            ))}
            {([
              [-0.2, 0.0],
              [0.95, -0.05],
            ] as const).map(([x, z], i) => (
              <mesh key={`ca${i}`} position={[x, 0.02, z]} castShadow>
                <cylinderGeometry args={[0.24, 0.24, 0.26, 14]} />
                <meshStandardMaterial color="#e8590c" roughness={0.4} />
              </mesh>
            ))}
          </group>
        )}
        {/* Step 2: Onions added mid-way */}
        {state.step >= 2 &&
          ([
            [-0.45, 0.15],
            [0.4, 0.2],
            [0.0, -0.3],
          ] as const).map(([x, z], i) => (
            <mesh key={i} position={[x, 1.12, z]} rotation={[0.2, i, 0.3]} castShadow>
              <boxGeometry args={[0.42, 0.08, 0.34]} />
              <meshStandardMaterial color="#fff4e6" roughness={0.35} />
            </mesh>
          ))}
        {/* Step 3: Scallions & green chili added last (3 min) */}
        {state.step >= 3 &&
          ([
            [-0.5, -0.1],
            [0.1, 0.1],
            [0.55, -0.2],
            [-0.15, 0.4],
          ] as const).map(([x, z], i) => (
            <mesh key={i} position={[x, 1.2, z]} rotation={[0.1, i * 0.8, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.09, 0.09, 0.52, 10]} />
              <meshStandardMaterial color="#2f9e44" roughness={0.35} />
            </mesh>
          ))}
      </group>
      <Steam active={flameOn} yBase={1.8} reducedMotion={reducedMotion} />
    </group>
  );
}

export function KoreanDishesScene({
  dish,
  stage,
  state,
  reducedMotion,
}: {
  dish: KoreanDishId;
  stage: KoreanDishStage;
  state: KoreanDishState;
  reducedMotion: boolean;
}) {
  switch (dish) {
    case 'carrot-egg':
      return <CarrotEggScene stage={stage} state={state} reducedMotion={reducedMotion} />;
    case 'enoki-jeon':
      return <EnokiJeonScene stage={stage} state={state} reducedMotion={reducedMotion} />;
    case 'squid-strips':
      return <SquidStripsScene stage={stage} state={state} reducedMotion={reducedMotion} />;
    case 'spinach-namul':
      return <SpinachNamulScene stage={stage} state={state} reducedMotion={reducedMotion} />;
    case 'quail-eggs':
      return <QuailEggsScene stage={stage} state={state} reducedMotion={reducedMotion} />;
    case 'dakbokkeumtang':
      return <DakbokkeumtangScene stage={stage} state={state} reducedMotion={reducedMotion} />;
  }
}
