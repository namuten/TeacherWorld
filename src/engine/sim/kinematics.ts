import type { InstanceId, PartCatalog } from '@/contracts';
import { computeDerived, type Derived } from '../assembly/derived';
import { indexCatalog, type CatalogIndex } from '../catalog-index';
import { dot } from '../math';
import type { AssemblyState, RotationGroup, SimDirection, SimInput, SimInputSpec, SimOutputs } from '../types';
import type { FrameState } from './shell';

export const RPM = (2 * Math.PI) / 60;

export interface KinematicSolution {
  readonly idx: CatalogIndex;
  readonly derived: Derived;
  readonly groups: readonly RotationGroup[];
  readonly indexOf: Record<InstanceId, number>;
  /** rad/s about each group's canonical axis. */
  readonly omega: Float64Array;
  readonly jammed: readonly string[];
  readonly driverGroups: readonly number[];
}

export interface DriverInput {
  readonly group: number;
  readonly omega: number;
}

/** Groups that turn together and the gear-mesh ratio edges between them. */
export function analyse(state: AssemblyState, catalog: PartCatalog) {
  const idx = indexCatalog(catalog);
  const derived = computeDerived(state, idx);
  const groups = derived.rotationGroups;
  const indexOf: Record<InstanceId, number> = {};
  groups.forEach((g, i) => g.members.forEach((m) => (indexOf[m] = i)));
  return { idx, derived, groups, indexOf };
}

/**
 * Propagates angular velocity from drivers across gear meshes (ω_b = −ω_a·tA/tB for parallel,
 * same-direction canonical axes). A second, different value for a group, or a driven grounded
 * group, marks the loop as jammed and freezes it.
 */
export function propagate(a: ReturnType<typeof analyse>, drivers: readonly DriverInput[]): KinematicSolution {
  const { groups, indexOf, derived } = a;
  const omega = new Float64Array(groups.length);
  const known = new Array<boolean>(groups.length).fill(false);
  const jammed = new Set<number>();
  const edges = new Map<number, { to: number; ratio: number }[]>();
  for (const m of derived.meshes) {
    const ga = indexOf[m.a];
    const gb = indexOf[m.b];
    if (ga === undefined || gb === undefined) continue;
    const same = dot(groups[ga]!.axisWorld, groups[gb]!.axisWorld) > 0 ? 1 : -1;
    edges.set(ga, [...(edges.get(ga) ?? []), { to: gb, ratio: m.ratio * same }]);
    edges.set(gb, [...(edges.get(gb) ?? []), { to: ga, ratio: (1 / m.ratio) * same }]);
  }
  const queue: number[] = [];
  for (const d of drivers) {
    if (known[d.group] && Math.abs(omega[d.group]! - d.omega) > 1e-9) jammed.add(d.group);
    omega[d.group] = d.omega;
    known[d.group] = true;
    queue.push(d.group);
  }
  while (queue.length) {
    const g = queue.shift()!;
    for (const e of edges.get(g) ?? []) {
      const w = omega[g]! * e.ratio;
      if (!known[e.to]) {
        omega[e.to] = w;
        known[e.to] = true;
        queue.push(e.to);
      } else if (Math.abs(omega[e.to]! - w) > 1e-9 * Math.max(1, Math.abs(w))) {
        jammed.add(g).add(e.to);
      }
    }
  }
  for (let i = 0; i < groups.length; i++) if (groups[i]!.grounded && Math.abs(omega[i]!) > 0) jammed.add(i);
  if (jammed.size) {
    // Everything connected to a jam stops.
    const stack = [...jammed];
    while (stack.length) {
      const g = stack.pop()!;
      for (const e of edges.get(g) ?? []) if (!jammed.has(e.to)) {
        jammed.add(e.to);
        stack.push(e.to);
      }
    }
    for (const g of jammed) omega[g] = 0;
  }
  return {
    ...a,
    omega,
    jammed: [...jammed].map((i) => groups[i]!.id),
    driverGroups: drivers.map((d) => d.group),
  };
}

export const directionOf = (w: number): SimDirection => (Math.abs(w) < 1e-9 ? 'still' : w > 0 ? 'ccw' : 'cw');

/** Driver inputs: explicit SimInputs, else every instance tagged 'driver' at `defaultRpm`. */
export function resolveDrivers(
  a: ReturnType<typeof analyse>,
  state: AssemblyState,
  inputs: readonly SimInput[],
  defaultRpm: number,
): { drivers: DriverInput[]; specs: SimInputSpec[] } {
  const specs: SimInputSpec[] = inputs.length
    ? inputs.map((i) => ({ id: i.id, target: i.target, min: -120, max: 120, step: 5, value: i.value }))
    : state.order
        .filter((id) => a.idx.part(state.instances[id]!.partId)?.tags?.includes('driver'))
        .map((id) => ({ id, target: id, min: -120, max: 120, step: 5, value: defaultRpm }));
  const drivers = specs
    .filter((s) => a.indexOf[s.target] !== undefined)
    .map((s) => ({ group: a.indexOf[s.target]!, omega: s.value * RPM }));
  return { drivers, specs: specs.filter((s) => a.indexOf[s.target] !== undefined) };
}

export function rotationOutputs(sol: KinematicSolution, f: FrameState): Pick<SimOutputs, 'perGroup' | 'perInstance'> {
  const perGroup: Record<string, { rpm: number; direction: SimDirection; turns: number }> = {};
  const perInstance: Record<InstanceId, { rpm: number; direction: SimDirection }> = {};
  sol.groups.forEach((g, i) => {
    const w = sol.omega[i]!;
    const entry = { rpm: Math.abs(w) / RPM, direction: directionOf(w), turns: Math.abs(f.angle[i]!) / (2 * Math.PI) };
    perGroup[g.id] = entry;
    for (const m of g.members) perInstance[m] = { rpm: entry.rpm, direction: entry.direction };
  });
  return { perGroup, perInstance };
}
