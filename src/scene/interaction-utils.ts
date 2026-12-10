import { Quaternion, Vector3 } from 'three';
import type { InstanceId, Pose, PortRef } from '@/contracts';
import type { AssemblyEngine } from '@/engine';

/** Rigidly re-poses a cluster so `refId` lands on `pose` (preview only). */
export function clusterPoses(engine: AssemblyEngine, ids: readonly InstanceId[], refId: InstanceId, pose: Pose): { id: string; partId: string; pose: Pose }[] {
  const a = engine.store.getState().assembly;
  const ref = a.instances[refId]!;
  const qRef = new Quaternion(...(ref.pose.rotation as [number, number, number, number]));
  const qNew = new Quaternion(...(pose.rotation as [number, number, number, number]));
  const dq = qNew.clone().multiply(qRef.clone().invert());
  const pivot = new Vector3(...ref.pose.position);
  const target = new Vector3(...pose.position);
  return ids.map((id) => {
    const inst = a.instances[id]!;
    const p = new Vector3(...inst.pose.position).sub(pivot).applyQuaternion(dq).add(target);
    const q = dq.clone().multiply(new Quaternion(...(inst.pose.rotation as [number, number, number, number])));
    return { id, partId: inst.partId, pose: { position: [p.x, p.y, p.z], rotation: [q.x, q.y, q.z, q.w] } };
  });
}

export interface AttachMarker {
  readonly key: string;
  /** The stationary port this marker targets (passed to querySnap as `target`). */
  readonly port: PortRef;
  readonly position: [number, number, number];
}

/**
 * Lowest free axial slot along a male shaft (U from its origin), given the intervals already
 * taken by connected female ports. QA S2 final: a pin with offset 0 occupied must show its
 * marker where the next part will actually go, not at the shaft origin.
 */
export function firstFreeOffset(taken: readonly { offset: number; depth: number }[], step = 0.5): number {
  let o = 0;
  for (let guard = 0; guard < 64; guard++) {
    const hit = taken.find((t) => o + 1e-6 > t.offset && o < t.offset + t.depth - 1e-6);
    if (!hit) return o;
    o = Math.ceil((hit.offset + hit.depth - 1e-6) / step) * step;
  }
  return o;
}

/** Free ports on placed parts that the tray part could attach to (tap-to-attach markers). */
export function attachMarkers(engine: AssemblyEngine, partId: string): AttachMarker[] {
  const def = engine.catalog.parts.find((p) => p.id === partId);
  if (!def) return [];
  const compat = engine.catalog.compatibility;
  const ok = (type: string, gender: 'male' | 'female') =>
    def.ports.some((p) =>
      gender === 'female' ? p.gender === 'male' && compat.some((c) => c.male === p.type && c.female === type) : p.gender === 'female' && compat.some((c) => c.female === p.type && c.male === type),
    );
  const a = engine.store.getState().assembly;
  const conns = Object.values(a.connections);
  const out: AttachMarker[] = [];
  for (const id of a.order) {
    const inst = a.instances[id]!;
    const pdef = engine.catalog.parts.find((p) => p.id === inst.partId);
    for (const port of pdef?.ports ?? []) {
      const on = conns.filter((c) => (c.male.instance === id && c.male.port === port.id) || (c.female.instance === id && c.female.port === port.id));
      if (on.length >= (port.capacity ?? 1) || !ok(port.type, port.gender)) continue;
      const ref = { instance: id, port: port.id };
      const wp = engine.portWorldPose(ref);
      if (!wp) continue;
      let along = 0;
      if (port.gender === 'male' && on.length) {
        const depthOf = (inst: string, pid: string) => {
          const d = engine.catalog.parts.find((p) => p.id === a.instances[inst]?.partId);
          return d?.ports.find((q) => q.id === pid)?.depth ?? 1;
        };
        along = firstFreeOffset(on.map((c) => ({ offset: c.axialOffset ?? 0, depth: depthOf(c.female.instance, c.female.port) })));
      }
      const position = wp.position.map((v, i) => v + wp.axis[i]! * along) as [number, number, number];
      out.push({ key: `${id}.${port.id}`, port: ref, position });
    }
  }
  return out;
}

