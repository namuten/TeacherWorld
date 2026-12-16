import type { ColliderShape, InstanceId, Pose, Vec3 } from '@/contracts';
import type { CatalogIndex } from './catalog-index';
import { cross, dot, localToWorld, normalize, perpendicular, rotate, sub } from './math';
import type { AssemblyState } from './types';

/** World-space oriented box: centre, three unit axes, half extents. */
export interface Obb {
  readonly center: Vec3;
  readonly axes: readonly [Vec3, Vec3, Vec3];
  readonly half: Vec3;
}

export const COLLISION_SHRINK = 0.1;

function colliderObb(pose: Pose, c: ColliderShape, shrink: number): Obb {
  const center = localToWorld(pose, c.center);
  if (c.kind === 'box') {
    const axes: [Vec3, Vec3, Vec3] = [rotate(pose.rotation, [1, 0, 0]), rotate(pose.rotation, [0, 1, 0]), rotate(pose.rotation, [0, 0, 1])];
    return { center, axes, half: [c.size[0] / 2 - shrink, c.size[1] / 2 - shrink, c.size[2] / 2 - shrink] };
  }
  const a = normalize(rotate(pose.rotation, c.axis));
  const p = perpendicular(a);
  return { center, axes: [p, cross(a, p), a], half: [c.radius - shrink, c.radius - shrink, c.length / 2 - shrink] };
}

/** World OBBs of an instance (its colliders, or one box of `size` centred at the origin). */
export function instanceObbs(idx: CatalogIndex, partId: string, pose: Pose, shrink = COLLISION_SHRINK): Obb[] {
  const def = idx.part(partId);
  if (!def) return [];
  const shapes: readonly ColliderShape[] = def.colliders ?? [{ kind: 'box', center: [0, 0, 0], size: def.size }];
  return shapes.map((c) => colliderObb(pose, c, shrink));
}

/** Separating-axis test for two OBBs (15 axes). Touching faces do not count as overlap. */
export function obbOverlap(a: Obb, b: Obb): boolean {
  if (a.half.some((h) => h <= 0) || b.half.some((h) => h <= 0)) return false;
  const t = sub(b.center, a.center);
  const axes: Vec3[] = [...a.axes, ...b.axes];
  for (const u of a.axes) for (const v of b.axes) {
    const c = cross(u, v);
    if (Math.hypot(c[0], c[1], c[2]) > 1e-6) axes.push(normalize(c));
  }
  const radius = (o: Obb, l: Vec3) => o.axes.reduce((s, ax, i) => s + o.half[i]! * Math.abs(dot(ax, l)), 0);
  return axes.every((l) => Math.abs(dot(t, l)) < radius(a, l) + radius(b, l) - 1e-9);
}

/** Male port types that pass through other parts by design (simulation-contract §8: axles/pins). */
const SHAFT_PORT_TYPES: ReadonlySet<string> = new Set(['pin', 'axle']);

/** Pins and axles; a body part with other male ports (e.g. `tab`) still collides. */
function isShaft(idx: CatalogIndex, partId: string): boolean {
  return !!idx.part(partId)?.ports.some((p) => p.gender === 'male' && SHAFT_PORT_TYPES.has(p.type));
}

/**
 * True if any instance in `moving` overlaps a non-moving instance. Exempt: directly connected
 * pairs, and shaft parts (pins/axles) which pass through other parts by design.
 */
export function collides(state: AssemblyState, idx: CatalogIndex, moving: readonly InstanceId[]): boolean {
  const set = new Set(moving);
  const linked = new Set<string>();
  for (const c of Object.values(state.connections)) {
    linked.add(`${c.male.instance}|${c.female.instance}`);
    linked.add(`${c.female.instance}|${c.male.instance}`);
  }
  const others = state.order.filter((id) => !set.has(id));
  for (const m of moving) {
    const mi = state.instances[m];
    if (!mi || isShaft(idx, mi.partId)) continue;
    const mObbs = instanceObbs(idx, mi.partId, mi.pose);
    for (const o of others) {
      const oi = state.instances[o]!;
      if (isShaft(idx, oi.partId) || linked.has(`${m}|${o}`)) continue;
      const oObbs = instanceObbs(idx, oi.partId, oi.pose);
      if (mObbs.some((a) => oObbs.some((b) => obbOverlap(a, b)))) return true;
    }
  }
  return false;
}
