import { useFrame, useThree } from '@react-three/fiber';
import { memo, useEffect, useMemo, type RefObject } from 'react';
import type { Group, Object3D } from 'three';
import { Quaternion, Vector3 } from 'three';
import { useStore } from 'zustand';
import { useShallow } from 'zustand/react/shallow';
import type { InstanceId, PartCatalog, Pose, SavedAssembly } from '@/contracts';
import type { AssemblyEngine, Simulation } from '@/engine';
import { partGeometry } from './geometry';
import { highlightMaterials, partMaterial, type Variant } from './materials';
import type { SceneStore } from './scene-store';

/** Per-instance pose tweens driven by GSAP (solution playback). `p` goes 0 → 1. */
export interface Tween {
  readonly from: Pose;
  readonly progress: { p: number };
}
export type TweenMap = Map<InstanceId, Tween>;

const _q = new Quaternion();
const _q2 = new Quaternion();
const _v = new Vector3();
const _pivot = new Vector3();
const _axis = new Vector3();

function setPose(o: Object3D, p: Pose) {
  o.position.set(p.position[0], p.position[1], p.position[2]);
  o.quaternion.set(p.rotation[0], p.rotation[1], p.rotation[2], p.rotation[3]);
}

interface PartProps {
  readonly engine: AssemblyEngine;
  readonly id: InstanceId;
  readonly objects: Map<InstanceId, Object3D>;
  readonly sceneStore: SceneStore;
  readonly invalidate: () => void;
}

const PartMesh = memo(function PartMesh({ engine, id, objects, sceneStore, invalidate }: PartProps) {
  const inst = useStore(engine.store, (s) => s.assembly.instances[id]);
  const highlighted = useStore(sceneStore, (s) => s.highlights.includes(id) || s.selection === id);
  const def = inst ? engine.catalog.parts.find((p) => p.id === inst.partId) : undefined;
  const geometry = useMemo(() => (def ? partGeometry(def) : null), [def]);
  useEffect(() => invalidate(), [inst, highlighted, invalidate]);
  if (!inst || !geometry) return null;
  return (
    <mesh
      ref={(o) => {
        if (o) {
          objects.set(id, o);
          setPose(o, inst.pose);
        } else objects.delete(id);
      }}
      name={id}
      castShadow
      receiveShadow
      userData={{ instanceId: id }}
      geometry={geometry}
      material={partMaterial(inst.color, highlighted ? 'highlight' : 'normal')}
    />
  );
});

/** Translucent copies (drag/placement preview, or the step's target build). */
export function GhostParts({ catalog, parts, variant }: { catalog: PartCatalog; parts: readonly { id: string; partId: string; pose: Pose }[]; variant: Variant }) {
  return (
    <>
      {parts.map((p) => {
        const def = catalog.parts.find((d) => d.id === p.partId);
        if (!def) return null;
        return (
          <mesh
            key={p.id}
            raycast={() => null}
            position={[...p.pose.position]}
            quaternion={[...p.pose.rotation] as [number, number, number, number]}
            geometry={partGeometry(def)}
            material={partMaterial('gray', variant)}
          />
        );
      })}
    </>
  );
}

export interface AssemblyProps {
  readonly engine: AssemblyEngine;
  readonly simulation?: Simulation;
  readonly sceneStore: SceneStore;
  readonly tweens: TweenMap;
  readonly objects: Map<InstanceId, Object3D>;
  readonly rootRef: RefObject<Group | null>;
  readonly target?: SavedAssembly;
  readonly onSimFrame?: () => void;
}

/**
 * Renders every instance and composes its displayed pose each frame:
 * rest pose (engine) → solution tween → simulation rotation/override → vehicle root offset.
 * Per-frame data never goes through React state (ADR-04).
 */
export function Assembly({ engine, simulation, sceneStore, tweens, objects, rootRef, target }: AssemblyProps) {
  const ids = useStore(engine.store, useShallow((s) => s.assembly.order));
  const preview = useStore(sceneStore, (s) => s.preview);
  const showTarget = useStore(sceneStore, (s) => s.showTarget);
  const dragging = useStore(sceneStore, (s) => s.dragging);
  const pulsing = useStore(sceneStore, (s) => s.highlights.length > 0 && s.highlightStyle === 'pulse');
  const invalidate = useThree((s) => s.invalidate);

  const targetParts = useMemo(() => {
    if (!showTarget || !target) return [];
    const cur = engine.store.getState().assembly.instances;
    return target.instances.filter((t) => {
      const c = cur[t.id];
      return !c || c.pose.position.some((v, i) => Math.abs(v - t.pose.position[i]!) > 1e-3);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recompute when the build changes
  }, [showTarget, target, engine, ids]);

  useFrame((state, delta) => {
    const sim = simulation;
    // The frame applies whenever a simulation is given: at rest it carries scenario set-up poses
    // (a hanging pulley block, a follower resting on its cam); reset() returns it to that rest.
    const active = !!sim;
    // Tab-switch spikes: clamp here too (the shell also clamps to 1/20 s, then applies setTimeScale).
    if (sim?.status === 'running') sim.step(Math.min(delta, 1 / 20));
    const frame = active ? sim.frame() : null;
    const groups = frame ? engine.derived().rotationGroups : [];
    const assembly = engine.store.getState().assembly;
    let tweening = false;
    for (const [id, o] of objects) {
      const inst = assembly.instances[id];
      if (!inst) continue;
      // Solution tween (from → rest).
      const tw = tweens.get(id);
      if (tw && tw.progress.p < 1) {
        tweening = true;
        const t = tw.progress.p;
        o.position.set(
          tw.from.position[0] + (inst.pose.position[0] - tw.from.position[0]) * t,
          tw.from.position[1] + (inst.pose.position[1] - tw.from.position[1]) * t,
          tw.from.position[2] + (inst.pose.position[2] - tw.from.position[2]) * t,
        );
        _q.set(...(tw.from.rotation as [number, number, number, number]));
        _q2.set(...(inst.pose.rotation as [number, number, number, number]));
        o.quaternion.copy(_q.slerp(_q2, t));
      } else {
        if (tw) tweens.delete(id);
        setPose(o, inst.pose);
      }
      if (!frame) continue;
      const override = frame.overrides[id];
      if (override) {
        setPose(o, override);
        continue;
      }
      const gi = frame.groupIndexOf[id];
      const g = gi === undefined ? undefined : groups[gi];
      if (g && gi !== undefined) {
        _axis.set(...(g.axisWorld as [number, number, number]));
        _pivot.set(...(g.pivotWorld as [number, number, number]));
        _q.setFromAxisAngle(_axis, frame.angle[gi]!);
        _v.copy(o.position).sub(_pivot).applyQuaternion(_q).add(_pivot);
        o.position.copy(_v);
        o.quaternion.premultiply(_q);
      }
    }
    const root = rootRef.current;
    if (root) {
      const off = frame?.rootOffset ?? [0, 0, 0];
      root.position.x = off[0];
      // y = the workspace floor lift (liftRoot) + the scenario's lift (a turning cam clears the floor).
      root.position.y = ((root.userData['floorLift'] as number | undefined) ?? 0) + off[1];
      root.position.z = off[2];
    }
    if (pulsing) {
      const k = 0.35 + 0.3 * Math.sin(state.clock.elapsedTime * 5);
      highlightMaterials.forEach((m) => (m.emissiveIntensity = k));
    }
    if (sim?.status === 'running' || tweening || pulsing) invalidate();
  });

  return (
    <>
      {ids.map((id) => (
        <PartMesh key={id} engine={engine} id={id} objects={objects} sceneStore={sceneStore} invalidate={invalidate} />
      ))}
      {preview && <GhostParts catalog={engine.catalog} parts={preview.parts} variant={`ghost-${preview.status}`} />}
      {!dragging && targetParts.length > 0 && <GhostParts catalog={engine.catalog} parts={targetParts} variant="ghost-target" />}
    </>
  );
}
