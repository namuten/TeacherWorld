import type { AssemblyConnection, ConnectorPort, InstanceId, PartInstance, PortRef, Vec3 } from '@/contracts';
import type { CatalogIndex } from '../catalog-index';
import { add, localToWorld, negate, rotate, scale } from '../math';
import type { AssemblyState } from '../types';

export interface WorldPort {
  readonly ref: PortRef;
  readonly port: ConnectorPort;
  /** Port origin in world space. */
  readonly position: Vec3;
  /** Port axis in world space (male: out of the part; female: into the hole). */
  readonly axis: Vec3;
}

/** A female port's usable entry: its front face, or (through holes) its back face reversed. */
export interface FemaleEntry {
  readonly position: Vec3;
  readonly direction: Vec3;
  readonly flipped: boolean;
}

export function instanceOf(state: AssemblyState, id: InstanceId): PartInstance | undefined {
  return state.instances[id];
}

export function worldPort(state: AssemblyState, idx: CatalogIndex, ref: PortRef): WorldPort | undefined {
  const inst = state.instances[ref.instance];
  if (!inst) return undefined;
  const port = idx.port(inst.partId, ref.port);
  if (!port) return undefined;
  return { ref, port, position: localToWorld(inst.pose, port.position), axis: rotate(inst.pose.rotation, port.axis) };
}

export function femaleEntries(fp: WorldPort): FemaleEntry[] {
  const front: FemaleEntry = { position: fp.position, direction: fp.axis, flipped: false };
  if (!fp.port.through) return [front];
  return [front, { position: add(fp.position, scale(fp.axis, fp.port.depth)), direction: negate(fp.axis), flipped: true }];
}

export function connectionsOf(state: AssemblyState, id: InstanceId): AssemblyConnection[] {
  return Object.values(state.connections).filter((c) => c.male.instance === id || c.female.instance === id);
}

export function connectionsOnPort(state: AssemblyState, ref: PortRef): AssemblyConnection[] {
  return Object.values(state.connections).filter(
    (c) =>
      (c.male.instance === ref.instance && c.male.port === ref.port) ||
      (c.female.instance === ref.instance && c.female.port === ref.port),
  );
}

/** Instances reachable from `id` over any connection (the movement unit, contract §5). */
export function cluster(state: AssemblyState, id: InstanceId): InstanceId[] {
  if (!state.instances[id]) return [];
  const adj = adjacency(state);
  const seen = new Set([id]);
  const queue = [id];
  while (queue.length) {
    const cur = queue.shift()!;
    for (const n of adj.get(cur) ?? []) {
      if (!seen.has(n)) {
        seen.add(n);
        queue.push(n);
      }
    }
  }
  return state.order.filter((i) => seen.has(i));
}

export function adjacency(state: AssemblyState, filter?: (c: AssemblyConnection) => boolean): Map<InstanceId, InstanceId[]> {
  const adj = new Map<InstanceId, InstanceId[]>();
  for (const c of Object.values(state.connections)) {
    if (filter && !filter(c)) continue;
    const a = c.male.instance;
    const b = c.female.instance;
    adj.set(a, [...(adj.get(a) ?? []), b]);
    adj.set(b, [...(adj.get(b) ?? []), a]);
  }
  return adj;
}

/** Connected components over connections passing `filter`, in `order` order. */
export function components(state: AssemblyState, filter?: (c: AssemblyConnection) => boolean): InstanceId[][] {
  const adj = adjacency(state, filter);
  const seen = new Set<InstanceId>();
  const out: InstanceId[][] = [];
  for (const start of state.order) {
    if (seen.has(start)) continue;
    const comp: InstanceId[] = [];
    const queue = [start];
    seen.add(start);
    while (queue.length) {
      const cur = queue.shift()!;
      comp.push(cur);
      for (const n of adj.get(cur) ?? []) {
        if (!seen.has(n)) {
          seen.add(n);
          queue.push(n);
        }
      }
    }
    const set = new Set(comp);
    out.push(state.order.filter((i) => set.has(i)));
  }
  return out;
}
