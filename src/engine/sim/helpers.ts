import type { AssemblyConnection, InstanceId, PartCatalog, Pose, Vec3 } from '@/contracts';
import { indexCatalog, type CatalogIndex } from '../catalog-index';
import { add, dot, quatFromAxisAngle, scale, sub, transformPose } from '../math';
import { worldPort } from '../assembly/topology';
import type { AssemblyState } from '../types';
import type { SimParams } from './scenarios';

export const UP: Vec3 = [0, 1, 0];
export const num = (v: unknown, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);
export const str = (v: unknown): string | undefined => (typeof v === 'string' && v.length > 0 ? v : undefined);

/** Instances reachable from `start` without crossing the `cut` connections. */
export function reach(state: AssemblyState, start: InstanceId, cut: ReadonlySet<string> = new Set()): InstanceId[] {
  const adj = new Map<InstanceId, InstanceId[]>();
  for (const c of Object.values(state.connections)) {
    if (cut.has(c.id)) continue;
    adj.set(c.male.instance, [...(adj.get(c.male.instance) ?? []), c.female.instance]);
    adj.set(c.female.instance, [...(adj.get(c.female.instance) ?? []), c.male.instance]);
  }
  const seen = new Set([start]);
  const stack = [start];
  while (stack.length) {
    for (const n of adj.get(stack.pop()!) ?? []) {
      if (seen.has(n)) continue;
      seen.add(n);
      stack.push(n);
    }
  }
  return [...seen];
}

/** Rigid rotation of a set of instances about a world axis through `pivot` (absolute override poses). */
export function rotatedPoses(state: AssemblyState, ids: readonly InstanceId[], axis: Vec3, pivot: Vec3, angle: number): Record<InstanceId, Pose> {
  const q = quatFromAxisAngle(axis, angle);
  const out: Record<InstanceId, Pose> = {};
  for (const id of ids) out[id] = transformPose(state.instances[id]!.pose, q, pivot, pivot);
  return out;
}

/** Rigid translation of a set of instances. */
export function translatedPoses(state: AssemblyState, ids: readonly InstanceId[], by: Vec3): Record<InstanceId, Pose> {
  const out: Record<InstanceId, Pose> = {};
  for (const id of ids) {
    const p = state.instances[id]!.pose;
    out[id] = { position: add(p.position, by), rotation: p.rotation };
  }
  return out;
}

/** Point on a rotation axis (line through `p` with direction `k`) closest to `q`. */
export const projectOnAxis = (p: Vec3, k: Vec3, q: Vec3): Vec3 => add(p, scale(k, dot(sub(q, p), k)));

/** Instances whose part has `tag`, or the instance named by `params[key]` if present. */
export function pick(state: AssemblyState, idx: CatalogIndex, params: SimParams, key: string, tag: string): InstanceId[] {
  const named = str(params[key]);
  if (named) return state.instances[named] ? [named] : [];
  return state.order.filter((id) => idx.part(state.instances[id]!.partId)?.tags?.includes(tag));
}

export interface SimContext {
  readonly state: AssemblyState;
  readonly idx: CatalogIndex;
}
export const context = (state: AssemblyState, catalog: PartCatalog): SimContext => ({ state, idx: indexCatalog(catalog) });

/** The connection joining an axle (male) to `instance` on any of its ports, if any. */
export function axleConnections(ctx: SimContext, instance: InstanceId): AssemblyConnection[] {
  return Object.values(ctx.state.connections).filter(
    (c) => c.female.instance === instance && ctx.idx.port(ctx.state.instances[c.male.instance]!.partId, c.male.port)?.type === 'axle',
  );
}

export const portPos = (ctx: SimContext, instance: InstanceId, port: string): Vec3 | undefined => worldPort(ctx.state, ctx.idx, { instance, port })?.position;

/** Smooth 0→1 ease over `duration` seconds. */
export const ease = (t: number, duration: number): number => {
  const x = Math.min(1, Math.max(0, t / duration));
  return x * x * (3 - 2 * x);
};

/** Rank of a dense matrix by Gaussian elimination with partial pivoting. */
export function rank(rows: number[][], eps = 1e-9): number {
  const m = rows.map((r) => [...r]);
  const cols = m[0]?.length ?? 0;
  let r = 0;
  for (let c = 0; c < cols && r < m.length; c++) {
    let p = r;
    for (let i = r + 1; i < m.length; i++) if (Math.abs(m[i]![c]!) > Math.abs(m[p]![c]!)) p = i;
    if (Math.abs(m[p]![c]!) < eps) continue;
    [m[r], m[p]] = [m[p]!, m[r]!];
    for (let i = r + 1; i < m.length; i++) {
      const k = m[i]![c]! / m[r]![c]!;
      for (let j = c; j < cols; j++) m[i]![j] = m[i]![j]! - k * m[r]![j]!;
    }
    r++;
  }
  return r;
}
