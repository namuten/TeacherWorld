import type { GoalReport, InstanceId, PartSelector, PortSelector, StepGoal } from '@/contracts';
import type { Derived } from './assembly/derived';
import { components } from './assembly/topology';
import type { CatalogIndex } from './catalog-index';
import type { AssemblyState, SimOutputs } from './types';

type Bindings = Map<string, InstanceId | null>;

interface Facts {
  readonly state: AssemblyState;
  readonly idx: CatalogIndex;
  readonly derived: Derived;
  readonly clusterOf: Map<InstanceId, number>;
  readonly sim?: SimOutputs;
}

const MAX_NODES = 20000;

function matches(f: Facts, id: InstanceId, sel: PartSelector): boolean {
  const inst = f.state.instances[id];
  if (!inst) return false;
  if ('partId' in sel) return inst.partId === sel.partId;
  if ('role' in sel) return inst.role === sel.role;
  const def = f.idx.part(inst.partId);
  if ('tag' in sel) return !!def?.tags?.includes(sel.tag);
  return def?.category === sel.category;
}

/** Ports accepted by a selector, expanded by the part's symmetry classes unless disabled. */
function portSet(f: Facts, id: InstanceId, sel?: PortSelector): Set<string> | null {
  if (!sel?.ports) return null;
  const set = new Set(sel.ports);
  if (sel.useSymmetry !== false) {
    const def = f.idx.part(f.state.instances[id]?.partId ?? '');
    for (const cls of def?.portSymmetry ?? []) if (cls.some((p) => set.has(p))) cls.forEach((p) => set.add(p));
  }
  return set;
}

interface End {
  bind?: string;
  part: PartSelector;
  port?: PortSelector;
}

/** Instances an end may refer to under the current bindings. */
function endCandidates(f: Facts, b: Bindings, end: End): InstanceId[] {
  if (end.bind !== undefined && b.has(end.bind)) {
    const id = b.get(end.bind);
    return id && matches(f, id, end.part) ? [id] : [];
  }
  return f.state.order.filter((id) => matches(f, id, end.part));
}

function compare(op: 'eq' | 'gt' | 'lt' | 'between', actual: number | string | undefined, value: number | string | readonly [number, number]): boolean {
  if (actual === undefined) return false;
  if (typeof value === 'string' || typeof actual === 'string') return op === 'eq' && actual === value;
  if (op === 'between') return Array.isArray(value) && actual >= value[0] - 1e-6 && actual <= value[1] + 1e-6;
  const v = value as number;
  if (op === 'eq') return Math.abs(actual - v) <= Math.max(1e-6, Math.abs(v) * 1e-3);
  return op === 'gt' ? actual > v : actual < v;
}

function simValue(f: Facts, b: Bindings, g: Extract<StepGoal, { kind: 'simOutput' }>): number | string | undefined {
  const sim = f.sim;
  if (!sim) return undefined;
  if (g.target !== undefined) {
    const id = b.get(g.target) ?? g.target;
    const per = sim.perInstance[id];
    if (g.output === 'rpm') return per?.rpm;
    if (g.output === 'direction') return per?.direction;
    const group = f.derived.groupOf[id];
    if (g.output === 'turns') return group ? sim.perGroup[group]?.turns : undefined;
  }
  if (g.output === 'ratio') return sim.ratio;
  if (g.output === 'linearSpeed') return sim.vehicle?.linearSpeed;
  if (g.output === 'distance') return sim.vehicle?.distance;
  return sim.scalars?.[g.output];
}

function evaluate(f: Facts, b: Bindings, g: StepGoal): boolean {
  switch (g.kind) {
    case 'all':
      return g.goals.every((x) => evaluate(f, b, x));
    case 'any':
      return g.goals.some((x) => evaluate(f, b, x));
    case 'hasPart': {
      if (g.count) {
        const n = f.state.order.filter((id) => matches(f, id, g.part)).length;
        if ((g.count.min !== undefined && n < g.count.min) || (g.count.max !== undefined && n > g.count.max)) return false;
      }
      return endCandidates(f, b, g).length > 0 || (g.count?.min === 0 && g.bind === undefined);
    }
    case 'connected': {
      const as = endCandidates(f, b, g.a);
      const bs = endCandidates(f, b, g.b);
      if (g.direct === false) return as.some((x) => bs.some((y) => x !== y && f.clusterOf.get(x) === f.clusterOf.get(y)));
      return Object.values(f.state.connections).some((c) => {
        if (g.joint && c.joint !== g.joint) return false;
        const fits = (end: End, cands: InstanceId[], ref: { instance: string; port: string }) => {
          if (!cands.includes(ref.instance)) return false;
          const ports = portSet(f, ref.instance, end.port);
          return !ports || ports.has(ref.port);
        };
        return (
          (fits(g.a, as, c.male) && fits(g.b, bs, c.female)) || (fits(g.a, as, c.female) && fits(g.b, bs, c.male))
        );
      });
    }
    case 'meshes': {
      const as = endCandidates(f, b, g.a);
      const bs = endCandidates(f, b, g.b);
      return f.derived.meshes.some((m) => (as.includes(m.a) && bs.includes(m.b)) || (as.includes(m.b) && bs.includes(m.a)));
    }
    case 'coaxial': {
      const as = endCandidates(f, b, g.a);
      const bs = endCandidates(f, b, g.b);
      return as.some((x) => bs.some((y) => x !== y && !!f.derived.groupOf[x] && f.derived.groupOf[x] === f.derived.groupOf[y]));
    }
    case 'simOutput':
      return compare(g.op, simValue(f, b, g), g.value);
  }
}

function leaves(g: StepGoal): number {
  return g.kind === 'all' || g.kind === 'any' ? g.goals.reduce((n, x) => n + leaves(x), 0) : 1;
}

function satisfiedLeaves(f: Facts, b: Bindings, g: StepGoal): number {
  if (g.kind === 'all' || g.kind === 'any') return g.goals.reduce((n, x) => n + satisfiedLeaves(f, b, x), 0);
  return evaluate(f, b, g) ? 1 : 0;
}

/** Bind name → selectors that constrain it (every end that names the bind). */
function collectBinds(goals: readonly StepGoal[], out = new Map<string, PartSelector[]>()): Map<string, PartSelector[]> {
  const add = (bind: string | undefined, sel: PartSelector) => {
    if (bind === undefined) return;
    out.set(bind, [...(out.get(bind) ?? []), sel]);
  };
  for (const g of goals) {
    if (g.kind === 'all' || g.kind === 'any') collectBinds(g.goals, out);
    else if (g.kind === 'hasPart') add(g.bind, g.part);
    else if (g.kind !== 'simOutput') {
      add(g.a.bind, g.a.part);
      add(g.b.bind, g.b.part);
    }
  }
  return out;
}

/**
 * Tolerant goal validation (contract §6): finds an injective bind → instance assignment that
 * satisfies the most goals. Poses are never compared.
 *
 * Pinning (QA S2 recheck): a bind whose name equals an instance id present in the state may bind
 * only to that instance (or stay unbound), and such instances are reserved for their own bind.
 * Compiled content uses instanceId = bind name and earlier steps' parts arrive via
 * loadAssembly(start) with those ids, so a step can never be "satisfied" at its start by re-binding
 * existing parts symmetrically. Student-added parts have engine ids and still go through the
 * tolerant search.
 */
export function validateGoals(
  goals: readonly StepGoal[],
  state: AssemblyState,
  idx: CatalogIndex,
  derived: Derived,
  sim?: SimOutputs,
): GoalReport {
  const clusterOf = new Map<InstanceId, number>();
  components(state).forEach((comp, i) => comp.forEach((id) => clusterOf.set(id, i)));
  const facts: Facts = { state, idx, derived, clusterOf, ...(sim ? { sim } : {}) };

  const collected = [...collectBinds(goals)];
  const reserved = new Set(collected.map(([name]) => name).filter((name) => state.instances[name]));
  const binds = collected.map(([name, sels]) => {
    const fits = (id: InstanceId) => sels.every((s) => matches(facts, id, s));
    const cands = reserved.has(name) ? (fits(name) ? [name] : []) : state.order.filter((id) => !reserved.has(id) && fits(id));
    return { name, cands: [...cands, null] as (InstanceId | null)[] };
  });

  const score = (b: Bindings) => goals.map((g) => evaluate(facts, b, g));
  let best: Bindings = new Map(binds.map((x) => [x.name, null]));
  let bestScore = -1;
  let nodes = 0;
  const total = goals.length;

  const search = (i: number, b: Bindings, used: Set<InstanceId>): boolean => {
    if (++nodes > MAX_NODES) return true;
    if (i === binds.length) {
      const s = score(b).filter(Boolean).length;
      if (s > bestScore) {
        bestScore = s;
        best = new Map(b);
      }
      return s === total;
    }
    const { name, cands } = binds[i]!;
    for (const c of cands) {
      if (c && used.has(c)) continue;
      b.set(name, c);
      if (c) used.add(c);
      const done = search(i + 1, b, used);
      if (c) used.delete(c);
      b.delete(name);
      if (done) return true;
    }
    return false;
  };
  search(0, new Map(), new Set());

  const results = goals.map((g, goalIndex) => {
    const satisfied = evaluate(facts, best, g);
    const bindings: Record<string, InstanceId> = {};
    for (const [k, v] of best) if (v) bindings[k] = v;
    return { goalIndex, satisfied, bindings };
  });
  const leafTotal = goals.reduce((n, g) => n + leaves(g), 0);
  const leafOk = goals.reduce((n, g) => n + satisfiedLeaves(facts, best, g), 0);
  return {
    satisfied: results.every((r) => r.satisfied),
    results,
    progress: leafTotal === 0 ? 1 : leafOk / leafTotal,
  };
}
