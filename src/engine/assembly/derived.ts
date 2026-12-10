import type { InstanceId, Vec3 } from '@/contracts';
import type { CatalogIndex } from '../catalog-index';
import { EPS_GEAR, add, dot, gearMeshDistance, localToWorld, rotate, scale, sub, length } from '../math';
import type { AssemblyState, GearMesh, RotationGroup } from '../types';
import { components, worldPort } from './topology';

export interface Derived {
  readonly meshes: readonly GearMesh[];
  readonly rotationGroups: readonly RotationGroup[];
  /** instance → rotation group id (only instances that belong to a rotating group). */
  readonly groupOf: Readonly<Record<InstanceId, string>>;
}

/** Flip an axis so its largest component is positive: a stable "viewer side" for cw/ccw. */
export function canonicalAxis(a: Vec3): Vec3 {
  const i = [0, 1, 2].reduce((m, k) => (Math.abs(a[k]!) > Math.abs(a[m]!) + 1e-9 ? k : m), 0);
  return a[i]! < 0 ? scale(a, -1) : a;
}

interface GearInfo {
  readonly id: InstanceId;
  readonly teeth: number;
  readonly center: Vec3;
  readonly axis: Vec3;
}

function gearInfo(state: AssemblyState, idx: CatalogIndex, id: InstanceId): GearInfo | undefined {
  const inst = state.instances[id]!;
  const def = idx.part(inst.partId);
  const teeth = def?.mechanics?.gear?.teeth;
  const hub = def?.ports.find((p) => p.gender === 'female');
  if (!teeth || !def || !hub) return undefined;
  const entry = localToWorld(inst.pose, hub.position);
  const axis = rotate(inst.pose.rotation, hub.axis);
  return { id, teeth, center: add(entry, scale(axis, hub.depth / 2)), axis };
}

/**
 * Rotation groups: components over rigid connections that have a spin axis (a connected shaft).
 * Gear meshes: spur gears with parallel axes, coplanar (≤ 0.25 U) and centre distance (tA+tB)/16 ± EPS_GEAR.
 */
export function computeDerived(state: AssemblyState, idx: CatalogIndex): Derived {
  const groups: RotationGroup[] = [];
  const groupOf: Record<InstanceId, string> = {};
  for (const comp of components(state, (c) => c.joint === 'rigid')) {
    const set = new Set(comp);
    // Axis: a shaft of this group with connections, else a shaft this group turns on.
    const shaft = Object.values(state.connections).find((c) => set.has(c.male.instance)) ??
      Object.values(state.connections).find((c) => set.has(c.female.instance) && c.joint === 'revolute');
    if (!shaft) continue;
    const wp = worldPort(state, idx, shaft.male);
    if (!wp) continue;
    const id = `g:${comp[0]!}`;
    groups.push({
      id,
      members: comp,
      axisWorld: canonicalAxis(wp.axis),
      pivotWorld: wp.position,
      grounded: comp.some((m) => state.instances[m]?.locked),
    });
    for (const m of comp) groupOf[m] = id;
  }

  const gears = state.order.map((id) => gearInfo(state, idx, id)).filter((g): g is GearInfo => !!g);
  const meshes: GearMesh[] = [];
  for (let i = 0; i < gears.length; i++) {
    for (let j = i + 1; j < gears.length; j++) {
      const a = gears[i]!;
      const b = gears[j]!;
      if (Math.abs(dot(a.axis, b.axis)) < 1 - 1e-3) continue;
      const d = sub(b.center, a.center);
      const along = dot(d, a.axis);
      if (Math.abs(along) > 0.25) continue;
      const radial = length(sub(d, scale(a.axis, along)));
      if (Math.abs(radial - gearMeshDistance(a.teeth, b.teeth)) > EPS_GEAR) continue;
      if (groupOf[a.id] && groupOf[a.id] === groupOf[b.id]) continue;
      meshes.push({ a: a.id, b: b.id, ratio: -a.teeth / b.teeth });
    }
  }
  return { meshes, rotationGroups: groups, groupOf };
}
